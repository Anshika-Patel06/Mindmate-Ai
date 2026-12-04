import { afterEach, describe, expect, it, vi } from "vitest";
import { readFile } from "node:fs/promises";
import type { Request } from "express";
import { askGemini } from "./ai";
import { acceptedDocumentType, extractDocument } from "./documents";
import { parseReminderDraft } from "./router";
import { createHeartbeatForUser } from "./scheduler";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("MindMate backend primitives", () => {
  it("sends the built-in web search tool and preserves only returned citations", async () => {
    vi.stubEnv("MANUS_API_URL", "https://api.example");
    vi.stubEnv("MANUS_API_KEY", "server-test-key");
    const request = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: "A grounded answer.",
                metadata: {
                  annotations: [
                    {
                      type: "url_citation",
                      url_citation: {
                        title: "Actual source",
                        url: "https://source.example/article",
                      },
                    },
                    { type: "url_citation", url_citation: { title: "No URL" } },
                  ],
                },
              },
            },
          ],
        })
      )
    );
    vi.stubGlobal("fetch", request);

    const result = await askGemini({
      messages: [{ role: "user", content: "A current question" }],
      webSearch: true,
    });
    const body = JSON.parse(request.mock.calls[0]?.[1]?.body as string);
    expect(body.model).toBe("gemini-3.5-flash-lite");
    expect(body.tools).toEqual([
      {
        type: "web_search",
        web_search_tool_conf: { max_uses: 3, search_context_size: "low" },
      },
    ]);
    expect(result.sources).toEqual([
      {
        title: "Actual source",
        url: "https://source.example/article",
        type: "web",
      },
    ]);
  });

  it("does not fabricate a reminder save and parses only a valid draft marker", () => {
    const parsed = parseReminderDraft(
      'I can remind you. [[REMINDER_DRAFT {"title":"Call Sam","dueAt":"2026-12-05T10:00:00.000Z","recurrence":"weekly"}]]'
    );
    expect(parsed.cleanContent).toBe("I can remind you.");
    expect(parsed.draft).toEqual({
      title: "Call Sam",
      dueAt: "2026-12-05T10:00:00.000Z",
      recurrence: "weekly",
    });
    expect(parseReminderDraft("No structured reminder here")).toEqual({
      cleanContent: "No structured reminder here",
    });
  });

  it("validates supported document types and extracts TXT without AI", async () => {
    expect(acceptedDocumentType("notes.TXT", "application/octet-stream")).toBe(
      "text/plain"
    );
    expect(
      acceptedDocumentType("notes.exe", "application/octet-stream")
    ).toBeNull();
    expect(acceptedDocumentType("notes.exe", "text/plain")).toBeNull();
    await expect(
      extractDocument("notes.txt", "text/plain", Buffer.from("private notes"))
    ).resolves.toEqual({ text: "private notes", pages: null });
  });
  it("extracts actual PDF page references and DOCX text", async () => {
    const pdf = await extractDocument(
      "deadline.pdf",
      "application/pdf",
      await readFile("server/mindmate/fixtures/deadline.pdf")
    );
    expect(pdf.pages).toBe(1);
    expect(pdf.text).toContain("[Page 1]");
    expect(pdf.text).toContain("December 18, 2026");
    const docx = await extractDocument(
      "notes.docx",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      await readFile("server/mindmate/fixtures/notes.docx")
    );
    expect(docx.text).toContain("Review the proposal first");
  });
  it("rejects binary TXT and malformed PDF files", async () => {
    await expect(
      extractDocument("fake.txt", "text/plain", Buffer.from([1, 0, 2]))
    ).rejects.toThrow("binary");
    await expect(
      extractDocument("fake.pdf", "application/pdf", Buffer.from("not a PDF"))
    ).rejects.toThrow("valid PDF");
  });
  it("validates PNG and JPG/JPEG images by magic bytes and rejects spoofed image files", async () => {
    expect(acceptedDocumentType("diagram.PNG", "image/png")).toBe("image/png");
    expect(acceptedDocumentType("photo.jpg", "image/jpeg")).toBe("image/jpeg");
    expect(acceptedDocumentType("photo.JPEG", "image/jpeg")).toBe("image/jpeg");
    const validPng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
    ]);
    await expect(
      extractDocument("diagram.png", "image/png", validPng)
    ).resolves.toEqual({
      text: "[Image attachment: diagram.png]",
      pages: null,
    });
    const validJpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    await expect(
      extractDocument("photo.jpg", "image/jpeg", validJpg)
    ).resolves.toEqual({
      text: "[Image attachment: photo.jpg]",
      pages: null,
    });
    await expect(
      extractDocument("fake.png", "image/png", Buffer.from("not a png"))
    ).rejects.toThrow("valid PNG");
    await expect(
      extractDocument("fake.jpg", "image/jpeg", Buffer.from("not a jpg"))
    ).rejects.toThrow("valid JPG/JPEG");
  });
  it("sends multimodal image_url content parts to Gemini intact", async () => {
    vi.stubEnv("MANUS_API_URL", "https://api.example");
    vi.stubEnv("MANUS_API_KEY", "server-test-key");
    const request = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: "I see a smiling panda." } }],
        })
      )
    );
    vi.stubGlobal("fetch", request);
    const result = await askGemini({
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: "What is in this photo?" },
            {
              type: "image_url",
              image_url: {
                url: "data:image/jpeg;base64,/9j/4AAQ",
                detail: "auto",
              },
            },
          ],
        },
      ],
    });
    const body = JSON.parse(request.mock.calls[0]?.[1]?.body as string);
    expect(Array.isArray(body.messages[0].content)).toBe(true);
    expect(body.messages[0].content[1]).toEqual({
      type: "image_url",
      image_url: {
        url: "data:image/jpeg;base64,/9j/4AAQ",
        detail: "auto",
      },
    });
    expect(result.content).toBe("I see a smiling panda.");
  });
  it("uses the exact scheduler callback-path contract and session attribution", async () => {
    const request = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ taskUid: "test-task-uid" }))
      );
    vi.stubGlobal("fetch", request);
    await createHeartbeatForUser(
      { headers: { authorization: "Bearer test-session" } } as Request,
      123
    );
    const body = JSON.parse(request.mock.calls[0][1].body);
    expect(body.callbackPath).toBe("/api/scheduled/reminders");
    expect(body.callbackMethod).toBe("POST");
    expect(body.cronExpression).toBe("0 */5 * * * *");
    expect(request.mock.calls[0][1].headers["connect-protocol-version"]).toBe(
      "1"
    );
    expect(request.mock.calls[0][1].headers["x-manus-user-session"]).toBe(
      "test-session"
    );
  });
  it("surfaces explicit provider errors without fabricating an answer", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            JSON.stringify({ error: { message: "Usage exhausted" } }),
            { status: 412 }
          )
        )
    );
    await expect(
      askGemini({ messages: [{ role: "user", content: "Test" }] })
    ).rejects.toThrow("Usage exhausted");
  });
});
