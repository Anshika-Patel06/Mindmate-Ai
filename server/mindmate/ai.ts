import { ENV } from "../_core/env";

export const MINDMATE_MODEL = "gemini-3.5-flash-lite";

export type Source = { title: string; url?: string; type: string; id?: string };

export type LlmContentPart =
  | { type: "text"; text: string }
  | {
      type: "image_url";
      image_url: { url: string; detail?: "auto" | "low" | "high" };
    };

export type LlmMessage = {
  role: "system" | "user" | "assistant";
  content: string | LlmContentPart[];
};

type LlmResponse = {
  choices?: Array<{
    message?: {
      content?: string | Array<{ type?: string; text?: string }>;
      metadata?: {
        annotations?: Array<{
          type?: string;
          url_citation?: { title?: string; url?: string; domain?: string };
        }>;
      };
    };
  }>;
};

type LlmContent = string | Array<{ type?: string; text?: string }> | undefined;

export type AiAnswer = { content: string; sources: Source[] };

const webSearchTool = {
  type: "web_search",
  web_search_tool_conf: { max_uses: 3, search_context_size: "low" },
};

function textFromContent(content: LlmContent): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) return content.map(part => part.text ?? "").join("");
  return "";
}

function parseSources(response: LlmResponse): Source[] {
  const annotations = response.choices?.[0]?.message?.metadata?.annotations ?? [];
  const seen = new Set<string>();
  const sources: Source[] = [];
  for (const annotation of annotations) {
    const citation = annotation.url_citation;
    if (!citation?.url || seen.has(citation.url)) continue;
    seen.add(citation.url);
    sources.push({
      title: citation.title || citation.domain || citation.url,
      url: citation.url,
      type: "web",
    });
  }
  return sources;
}

export async function askGemini(options: {
  messages: LlmMessage[];
  webSearch?: boolean;
}): Promise<AiAnswer> {
  if (!ENV.forgeApiUrl || !ENV.forgeApiKey) {
    throw new Error("Managed AI is not configured");
  }

  const payload: Record<string, unknown> = {
    model: MINDMATE_MODEL,
    messages: options.messages,
    max_tokens: 1400,
  };
  if (options.webSearch) {
    payload.tools = [webSearchTool];
    payload.tool_choice = "auto";
  }

  const response = await fetch(`${ENV.forgeApiUrl.replace(/\/$/, "")}/v1/chat/completions`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${ENV.forgeApiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const raw = await response.text();
  let data: LlmResponse & { error?: { message?: string } };
  try {
    data = JSON.parse(raw) as LlmResponse & { error?: { message?: string } };
  } catch {
    throw new Error(`Managed AI returned invalid JSON (${response.status})`);
  }
  if (!response.ok || data.error) {
    throw new Error(data.error?.message || `Managed AI failed (${response.status})`);
  }
  const content = textFromContent(data.choices?.[0]?.message?.content);
  if (!content.trim()) throw new Error("Managed AI returned no answer");
  return { content: content.trim(), sources: options.webSearch ? parseSources(data) : [] };
}
