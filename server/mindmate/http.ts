import type { Express, Request, Response } from "express";
import Busboy from "busboy";
import { and, eq } from "drizzle-orm";
import { workspaceDocuments, workspacePreferences } from "../../drizzle/schema";
import { getDb } from "../db";
import { sdk } from "../_core/sdk";
import {
  extractDocument,
  acceptedDocumentType,
  documentExtension,
  isImageMime,
  MAX_DOCUMENT_BYTES,
} from "./documents";
import { processDueReminders } from "./router";

function fail(res: Response, status: number, message: string) { res.status(status).json({ error: message }); }
function safeFileName(name: string) { return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 180) || "document"; }

async function requireDb() {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured");
  return db;
}

async function upload(req: Request, res: Response) {
  let user;
  try { user = await sdk.authenticateRequest(req); } catch { return fail(res, 401, "Authentication required"); }
  if (user.isCron) return fail(res, 403, "Scheduled identities cannot upload documents");
  const contentType = String(req.headers["content-type"] || "");
  if (!contentType.toLowerCase().startsWith("multipart/form-data")) return fail(res, 400, "Expected multipart/form-data");

  let settled = false;
  let fileName = "";
  let fileMime = "";
  const chunks: Buffer[] = [];
  let total = 0;
  try {
    const busboy = Busboy({ headers: req.headers, limits: { files: 1, fileSize: MAX_DOCUMENT_BYTES + 1, fields: 10 } });
    busboy.on("file", (_field, stream, info) => {
      fileName = info.filename || "";
      fileMime = info.mimeType;
      stream.on("data", (chunk: Buffer) => { total += chunk.length; if (total <= MAX_DOCUMENT_BYTES) chunks.push(chunk); });
      stream.on("limit", () => { settled = true; fail(res, 413, "File exceeds the 10 MB size limit"); stream.resume(); });
    });
    busboy.on("error", error => { if (!settled) { settled = true; fail(res, 400, `Malformed upload: ${String(error)}`); } });
    busboy.on("finish", async () => {
      if (settled) return;
      try {
        if (!fileName || total === 0) return fail(res, 400, "A file is required");
        if (total > MAX_DOCUMENT_BYTES) return fail(res, 413, "File exceeds the 10 MB size limit");
        const type = acceptedDocumentType(fileName, fileMime);
        if (!type) return fail(res, 415, "Only PDF, DOCX, TXT, PNG, JPG, and JPEG files are accepted");
        const bytes = Buffer.concat(chunks);
        const extracted = await extractDocument(fileName, type, bytes);
        const db = await requireDb();
        const cleanedName = safeFileName(fileName);
        const encodedBytes = bytes.toString("base64");
        const existing = await db
          .select()
          .from(workspaceDocuments)
          .where(
            and(
              eq(workspaceDocuments.userId, user.id),
              eq(workspaceDocuments.name, cleanedName),
              eq(workspaceDocuments.type, type),
              eq(workspaceDocuments.size, bytes.length)
            )
          )
          .limit(5);
        const duplicate = existing.find(
          doc => doc.originalBytes === encodedBytes
        );
        if (duplicate) {
          settled = true;
          return res.status(200).json({
            id: duplicate.id,
            name: duplicate.name,
            type: documentExtension(duplicate.type, duplicate.name),
            mimeType: duplicate.type,
            size: duplicate.size,
            pages: duplicate.pages,
            summary: duplicate.summary,
            isImage: isImageMime(duplicate.type),
            createdAt: duplicate.createdAt,
          });
        }
        const id = crypto.randomUUID();
        await db.insert(workspaceDocuments).values({ id, userId: user.id, name: cleanedName, type, size: bytes.length, pages: extracted.pages, summary: null, extractedText: extracted.text, originalBytes: encodedBytes });
        settled = true;
        res.status(201).json({
          id,
          name: cleanedName,
          type: documentExtension(type, cleanedName),
          mimeType: type,
          size: bytes.length,
          pages: extracted.pages,
          summary: null,
          isImage: isImageMime(type),
          createdAt: new Date(),
        });
      } catch (error) {
        if (!settled) { settled = true; fail(res, 422, error instanceof Error ? error.message : "Could not process file"); }
      }
    });
    req.pipe(busboy);
  } catch (error) { if (!settled) fail(res, 400, error instanceof Error ? error.message : "Could not parse upload"); }
}

async function download(req: Request, res: Response) {
  let user;
  try { user = await sdk.authenticateRequest(req); } catch { return fail(res, 401, "Authentication required"); }
  if (user.isCron) return fail(res, 403, "Scheduled identities cannot download documents");
  try {
    const db = await requireDb();
    const rows = await db.select().from(workspaceDocuments).where(and(eq(workspaceDocuments.id, req.params.id), eq(workspaceDocuments.userId, user.id))).limit(1);
    const document = rows[0];
    if (!document) return fail(res, 404, "Document not found");
    const bytes = Buffer.from(document.originalBytes, "base64");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", document.type);
    res.setHeader("Content-Length", String(bytes.length));
    const inline = req.query.inline === "1" && isImageMime(document.type);
    res.setHeader(
      "Content-Disposition",
      `${inline ? "inline" : "attachment"}; filename="${safeFileName(document.name)}"`
    );
    return res.send(bytes);
  } catch (error) { return fail(res, 500, error instanceof Error ? error.message : "Could not download document"); }
}

async function scheduledReminders(req: Request, res: Response) {
  let user;
  try {
    user = await sdk.authenticateRequest(req);
  } catch (error) {
    return fail(res, 401, error instanceof Error ? error.message : "Invalid scheduled callback");
  }
  if (!user.isCron || !user.taskUid) return fail(res, 401, "Heartbeat identity required");
  try {
    const db = await requireDb();
    const rows = await db.select().from(workspacePreferences).where(eq(workspacePreferences.schedulerTaskUid, user.taskUid)).limit(1);
    if (!rows[0]) return fail(res, 404, "Heartbeat task is not registered for a workspace");
    const result = await processDueReminders(db, rows[0].userId);
    return res.status(200).json({ ok: true, ...result });
  } catch (error) {
    return fail(res, 500, error instanceof Error ? error.message : "Could not process reminders");
  }
}

export function registerMindmateHttpRoutes(app: Express) {
  app.post("/api/documents/upload", upload);
  app.get("/api/documents/:id/download", download);
  app.post("/api/scheduled/reminders", scheduledReminders);
}
