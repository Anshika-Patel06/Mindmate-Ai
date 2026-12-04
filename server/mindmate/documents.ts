import { PDFParse } from "pdf-parse";
import mammoth from "mammoth";

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
const MIME_BY_EXTENSION: Record<string, string> = {
  ".pdf": "application/pdf",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".txt": "text/plain",
};
export function acceptedDocumentType(
  name: string,
  _mime: string | undefined
): string | null {
  const extension = name.toLowerCase().slice(name.lastIndexOf("."));
  return MIME_BY_EXTENSION[extension] || null;
}
export function documentExtension(mime: string): string {
  return mime === "application/pdf"
    ? "pdf"
    : mime === MIME_BY_EXTENSION[".docx"]
      ? "docx"
      : "txt";
}
export async function extractDocument(
  name: string,
  mime: string,
  bytes: Buffer
): Promise<{ text: string; pages: number | null }> {
  const extension = name.toLowerCase().slice(name.lastIndexOf("."));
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
  throw new Error("Unsupported document type");
}
