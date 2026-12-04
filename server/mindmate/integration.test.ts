import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { and, eq } from "drizzle-orm";
import type { Request, Response } from "express";
import {
  users,
  workspaceConversations,
  workspaceDocuments,
  workspaceMemories,
  workspaceMessages,
  workspaceNotifications,
  workspacePreferences,
  workspaceReminders,
  type User,
} from "../../drizzle/schema";
import { getDb } from "../db";
import { workspaceRouter } from "./router";
import { askGemini } from "./ai";
import { removeHeartbeatForUser } from "./scheduler";

vi.mock("./ai", () => ({
  MINDMATE_MODEL: "gemini-3.5-flash-lite",
  askGemini: vi.fn(),
}));
vi.mock("./scheduler", () => ({
  createHeartbeatForUser: vi.fn(),
  removeHeartbeatForUser: vi.fn().mockResolvedValue(undefined),
}));

vi.setConfig({ testTimeout: 20000, hookTimeout: 20000 });
const testRun = crypto.randomUUID();
let db: NonNullable<Awaited<ReturnType<typeof getDb>>>;
let first: User;
let second: User;
function caller(user: User | null) {
  return workspaceRouter.createCaller({
    user,
    req: { headers: {} } as Request,
    res: { clearCookie: vi.fn() } as unknown as Response,
  });
}
async function cleanup(userId: number) {
  for (const table of [
    workspaceMessages,
    workspaceConversations,
    workspaceMemories,
    workspaceDocuments,
    workspaceReminders,
    workspaceNotifications,
    workspacePreferences,
  ])
    await db.delete(table).where(eq(table.userId, userId));
  await db.delete(users).where(eq(users.id, userId));
}

beforeAll(async () => {
  const connection = await getDb();
  if (!connection)
    throw new Error("Integration tests require the managed test connection");
  db = connection;
  for (const suffix of ["first", "second"])
    await db
      .insert(users)
      .values({
        openId: `test-${testRun}-${suffix}`,
        name: `MindMate test ${suffix}`,
      });
  const [a] = await db
    .select()
    .from(users)
    .where(eq(users.openId, `test-${testRun}-first`));
  const [b] = await db
    .select()
    .from(users)
    .where(eq(users.openId, `test-${testRun}-second`));
  first = a;
  second = b;
});
afterAll(async () => {
  if (db && first) await cleanup(first.id);
  if (db && second) await cleanup(second.id);
});
beforeEach(() => {
  vi.mocked(askGemini).mockReset();
  vi.mocked(askGemini).mockResolvedValue({
    content: "A mocked test answer, not a live AI call.",
    sources: [],
  });
});

describe("MindMate real database integration (isolated fixtures, mocked AI)", () => {
  it("rejects an unauthenticated workspace caller", async () => {
    await expect(caller(null).get()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });
  it("persists a memory and isolates it from another user", async () => {
    const saved = await caller(first).saveMemory({
      content: "I like concise answers",
      category: "Preference",
    });
    expect(
      (await caller(first).get()).memories.some(m => m.id === saved.id)
    ).toBe(true);
    expect(
      (await caller(second).get()).memories.some(m => m.id === saved.id)
    ).toBe(false);
    await expect(
      caller(second).deleteMemory({ id: saved.id })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
  it("persists a conversation and messages across a fresh caller, with ownership checks", async () => {
    const result = await caller(first).chat({ message: "Help me focus" });
    const messages = await caller(first).messages({
      conversationId: result.conversationId,
    });
    expect(messages.map(m => m.role)).toEqual(["user", "assistant"]);
    await expect(
      caller(second).messages({ conversationId: result.conversationId })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      caller(second).renameConversation({
        id: result.conversationId,
        title: "Not mine",
      })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
  it("uses deliberate memory in a new conversation, and respects memory-off", async () => {
    await caller(first).preferences({ memoryEnabled: true });
    await caller(first).chat({ message: "How do I prefer answers?" });
    expect(
      vi.mocked(askGemini).mock.calls.at(-1)?.[0].messages[0].content
    ).toContain("I like concise answers");
    await caller(first).preferences({ memoryEnabled: false });
    await caller(first).chat({ message: "A new conversation without memory" });
    expect(
      vi.mocked(askGemini).mock.calls.at(-1)?.[0].messages[0].content
    ).not.toContain("I like concise answers");
    await caller(first).preferences({ memoryEnabled: true });
  });
  it("regenerates the last answer without duplicating the user's message", async () => {
    const result = await caller(first).chat({
      message: "Explain a daily plan",
    });
    await caller(first).chat({
      conversationId: result.conversationId,
      message: "Explain a daily plan",
      regenerate: true,
    });
    expect(
      (
        await caller(first).messages({ conversationId: result.conversationId })
      ).map(m => m.role)
    ).toEqual(["user", "assistant"]);
  });
  it("does not persist a failed AI turn or create an orphan conversation", async () => {
    const before = (await caller(first).get()).conversations.length;
    vi.mocked(askGemini).mockRejectedValueOnce(new Error("AI is unavailable"));
    await expect(
      caller(first).chat({ message: "This should fail" })
    ).rejects.toThrow("AI is unavailable");
    expect((await caller(first).get()).conversations).toHaveLength(before);
  });
  it("normalizes private document metadata, grounds selected documents, and rejects foreign documents", async () => {
    const id = crypto.randomUUID();
    await db
      .insert(workspaceDocuments)
      .values({
        id,
        userId: first.id,
        name: "deadline.pdf",
        type: "application/pdf",
        size: 80,
        pages: 1,
        extractedText: "[Page 1] Launch deadline: December 18, 2026",
        originalBytes: "cHJpdmF0ZQ==",
      });
    expect(
      (await caller(first).get()).documents.find(d => d.id === id)?.type
    ).toBe("pdf");
    vi.mocked(askGemini).mockResolvedValueOnce({
      content: `Confirmed deadline: December 18, 2026, page 1 [document:${id}]`,
      sources: [],
    });
    const result = await caller(first).chat({
      message: "What is the deadline?",
      documentIds: [id],
    });
    expect(result.message.sources).toContainEqual({
      id,
      title: "deadline.pdf",
      type: "document",
    });
    await expect(
      caller(second).chat({ message: "Show private file", documentIds: [id] })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await caller(first).chat({
      message: "A plain conversation",
      allInformation: false,
    });
    expect(
      vi.mocked(askGemini).mock.calls.at(-1)?.[0].messages[0].content
    ).not.toContain("Launch deadline: December 18");
  });
  it("attaches PDF and image files in an ongoing conversation, persists them on messages, and preserves them for follow-up questions", async () => {
    const started = await caller(first).chat({
      message: "Starting an ongoing project discussion",
    });
    const pdfId = crypto.randomUUID();
    const imgId = crypto.randomUUID();
    await db.insert(workspaceDocuments).values([
      {
        id: pdfId,
        userId: first.id,
        name: "roadmap.pdf",
        type: "application/pdf",
        size: 120,
        pages: 2,
        extractedText: "[Page 1] Secret milestone code: AURORA-42",
        originalBytes: "JVBERi0xLjQK",
      },
      {
        id: imgId,
        userId: first.id,
        name: "sketch.png",
        type: "image/png",
        size: 64,
        pages: null,
        extractedText: "[Image attachment: sketch.png]",
        originalBytes: "iVBORw0KGgo=",
      },
    ]);

    const withFiles = await caller(first).chat({
      conversationId: started.conversationId,
      message: "What is the milestone code and what is in the sketch?",
      documentIds: [pdfId, imgId],
    });
    expect(withFiles.conversationId).toBe(started.conversationId);

    const turnCall = vi.mocked(askGemini).mock.calls.at(-1)?.[0];
    expect(String(turnCall?.messages[0].content)).toContain("AURORA-42");
    const userTurn = turnCall?.messages.at(-1);
    expect(Array.isArray(userTurn?.content)).toBe(true);
    expect(
      (userTurn?.content as Array<{ type: string; image_url?: { url: string } }>).some(
        p => p.type === "image_url" && p.image_url?.url === "data:image/png;base64,iVBORw0KGgo="
      )
    ).toBe(true);

    // Simulate page reload: messages query must return persisted attachments
    const reloaded = await caller(first).messages({
      conversationId: started.conversationId,
    });
    const attachedUserMsg = reloaded.find(
      m => m.role === "user" && m.content.includes("milestone code")
    );
    expect(attachedUserMsg?.attachments?.map(a => a.name)).toEqual([
      "roadmap.pdf",
      "sketch.png",
    ]);
    expect(attachedUserMsg?.attachments?.[1].isImage).toBe(true);

    // Follow-up turn without re-attaching must still receive both PDF text and earlier image
    await caller(first).chat({
      conversationId: started.conversationId,
      message: "Repeat the milestone code from earlier",
    });
    const followUpCall = vi.mocked(askGemini).mock.calls.at(-1)?.[0];
    expect(String(followUpCall?.messages[0].content)).toContain("AURORA-42");
    const earlierUserMsgInFollowUp = followUpCall?.messages.find(
      m => m.role === "user" && Array.isArray(m.content)
    );
    expect(earlierUserMsgInFollowUp).toBeDefined();

    // Documents library reflects the single stored files with image flag
    const docs = (await caller(first).get()).documents;
    expect(docs.find(d => d.id === imgId)).toMatchObject({
      type: "png",
      isImage: true,
    });
  });
  it("connects One Question to reminders, memories, document excerpts, and prior conversations", async () => {
    await caller(first).saveReminder({
      title: "Review the project proposal",
      dueAt: "2026-12-18T10:00:00.000Z",
      recurrence: "none",
    });
    await caller(first).chat({
      message: "What must I complete this week?",
      allInformation: true,
    });
    const context =
      vi.mocked(askGemini).mock.calls.at(-1)?.[0].messages[0].content || "";
    expect(context).toContain("Review the project proposal");
    expect(context).toContain("I like concise answers");
    expect(context).toContain("Launch deadline: December 18");
    expect(context).toContain("Help me focus");
  });
  it("notifies an overdue reminder once, without falsely completing the task", async () => {
    const reminder = await caller(first).saveReminder({
      title: "Overdue isolated test",
      dueAt: new Date(Date.now() - 60000).toISOString(),
      recurrence: "none",
    });
    await caller(first).checkReminders();
    await caller(first).checkReminders();
    const [record] = await db
      .select()
      .from(workspaceReminders)
      .where(eq(workspaceReminders.id, reminder.id));
    expect(record.completed).toBe(0);
    const notifications = await db
      .select()
      .from(workspaceNotifications)
      .where(
        and(
          eq(workspaceNotifications.userId, first.id),
          eq(workspaceNotifications.body, "Overdue isolated test")
        )
      );
    expect(notifications).toHaveLength(1);
    await caller(first).completeReminder({ id: reminder.id, completed: true });
    expect(
      (await caller(first).get()).reminders.find(r => r.id === reminder.id)
        ?.completed
    ).toBe(true);
  });
  it("advances daily recurrence into the future and keeps it open", async () => {
    const saved = await caller(first).saveReminder({
      title: "Daily isolated test",
      dueAt: new Date(Date.now() - 86400000).toISOString(),
      recurrence: "daily",
    });
    await caller(first).checkReminders();
    const item = (await caller(first).get()).reminders.find(
      r => r.id === saved.id
    );
    expect(item?.completed).toBe(false);
    expect(item!.dueAt.getTime()).toBeGreaterThan(Date.now());
  });
  it("requires explicit confirmation before deleting workspace account data", async () => {
    await expect(
      caller(second).deleteAccount({ confirm: "NO" as "DELETE" })
    ).rejects.toThrow();
    const userId = second.id;
    await caller(second).deleteAccount({ confirm: "DELETE" });
    expect(
      await db.select().from(users).where(eq(users.id, userId))
    ).toHaveLength(0);
  });
});
