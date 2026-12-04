import { PDFParse } from "pdf-parse";
import mammoth from "mammoth";

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
const MIME_BY_EXTENSION: Record<string, string> = {
  ".pdf": "application/pdf",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".txt": "text/plain",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
};

const IMAGE_MIME_TYPES = new Set(["image/png", "image/jpeg"]);

export function isImageMime(mime: string): boolean {
  return IMAGE_MIME_TYPES.has(mime.toLowerCase());
}

export function acceptedDocumentType(
  name: string,
  _mime: string | undefined
): string | null {
  const dot = name.lastIndexOf(".");
  if (dot < 0) return null;
  const extension = name.toLowerCase().slice(dot);
  return MIME_BY_EXTENSION[extension] || null;
}
export function documentExtension(mime: string, name?: string): string {
  if (mime === "image/png") return "png";
  if (mime === "image/jpeg") {
    if (name && name.toLowerCase().endsWith(".jpeg")) return "jpeg";
    return "jpg";
  }
  return mime === "application/pdf"
    ? "pdf"
    : mime === MIME_BY_EXTENSION[".docx"]
      ? "docx"
      : "txt";
}

function isValidPng(bytes: Buffer): boolean {
  return (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  );
}

function isValidJpeg(bytes: Buffer): boolean {
  return (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  );
}

export async function extractDocument(
  name: string,
  mime: string,
  bytes: Buffer
): Promise<{ text: string; pages: number | null }> {
  const dot = name.lastIndexOf(".");
  const extension = dot >= 0 ? name.toLowerCase().slice(dot) : "";
  if (extension === ".png" || mime === "image/png") {
    if (!isValidPng(bytes))
      throw new Error("This file is not a valid PNG image");
    return { text: `[Image attachment: ${name}]`, pages: null };
  }
  if (
    extension === ".jpg" ||
    extension === ".jpeg" ||
    mime === "image/jpeg"
  ) {
    if (!isValidJpeg(bytes))
      throw new Error("This file is not a valid JPG/JPEG image");
    return { text: `[Image attachment: ${name}]`, pages: null };
  }
  if (extension === ".txt" || mime === "text/plain") {
    if (bytes.includes(0))
      throw new Error("This TXT file appears to contain binary data");
    const text = bytes.toString("utf8").trim();
    if (!text) throw new Error("The document contains no readable text");
    return { text, pages: null };
  }
  if (extension === ".docx" || mime === MIME_BY_EXTENSION[".docx"]) {
    const result = await mammoth.extractRawText({ buffer: bytes });
    if (!result.value.trim())
      throw new Error("The document contains no readable text");
    return { text: result.value, pages: null };
  }
  if (extension === ".pdf" || mime === "application/pdf") {
    if (!bytes.subarray(0, 5).equals(Buffer.from("%PDF-")))
      throw new Error("This file is not a valid PDF");
    const parser = new PDFParse({ data: bytes });
    try {
      const result = await parser.getText();
      const pages = Array.isArray(result.pages) ? result.pages.length : null;
      const text = Array.isArray(result.pages)
        ? result.pages
            .map(
              (page, index) => `[Page ${page.num ?? index + 1}]\n${page.text}`
            )
            .join("\n\n")
        : result.text;
      if (!result.text.trim())
        throw new Error(
          "This PDF has no extractable text. Scanned documents need OCR, which isn't connected yet."
        );
      return { text, pages };
    } finally {
      await parser.destroy();
    }
  }
  throw new Error(
    "Unsupported file type. Please choose a PDF, DOCX, TXT, PNG, JPG, or JPEG file."
  );
}
