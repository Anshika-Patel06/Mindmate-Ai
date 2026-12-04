export type Conversation = { id: string; title: string; updatedAt: Date };
export type Memory = {
  id: string;
  content: string;
  category: string;
  createdAt: Date;
};
export type DocumentItem = {
  id: string;
  name: string;
  type: string;
  mimeType?: string;
  isImage?: boolean;
  size: number;
  pages: number | null;
  summary: string | null;
  createdAt: Date;
};
export type Reminder = {
  id: string;
  title: string;
  dueAt: Date;
  recurrence: "none" | "daily" | "weekly";
  completed: boolean;
};
export type Source = { title: string; url?: string; type: string; id?: string };
export type ChatAttachment = {
  id: string;
  name: string;
  type: string;
  mimeType: string;
  size: number;
  pages: number | null;
  isImage: boolean;
  previewUrl?: string;
};
export type PendingAttachment = {
  localId: string;
  file: File;
  name: string;
  type: string;
  size: number;
  isImage: boolean;
  previewUrl?: string;
};
export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: Date;
  sources?: Source[];
  attachments?: ChatAttachment[];
};

export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export const MAX_ATTACHMENTS_PER_MESSAGE = 5;
export const ACCEPTED_ATTACHMENT_EXTENSIONS = [
  "pdf",
  "docx",
  "txt",
  "png",
  "jpg",
  "jpeg",
] as const;
export const ACCEPTED_FILE_INPUT =
  ".pdf,.docx,.txt,.png,.jpg,.jpeg,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,image/png,image/jpeg";

export function isImageExtension(ext: string) {
  return ["png", "jpg", "jpeg"].includes(ext.toLowerCase());
}

export function validateAttachmentFile(
  file: File
): { ok: true; ext: string; isImage: boolean } | { ok: false; error: string } {
  const ext = file.name.includes(".")
    ? file.name.split(".").pop()?.toLowerCase() || ""
    : "";
  if (
    !(ACCEPTED_ATTACHMENT_EXTENSIONS as readonly string[]).includes(ext)
  ) {
    return {
      ok: false,
      error: `${file.name}: unsupported file type. Please choose a PDF, DOCX, TXT, PNG, JPG, or JPEG file.`,
    };
  }
  if (file.size === 0) {
    return {
      ok: false,
      error: `${file.name} is empty and cannot be attached.`,
    };
  }
  if (file.size > MAX_ATTACHMENT_BYTES) {
    return {
      ok: false,
      error: `${file.name} exceeds the 10 MB size limit.`,
    };
  }
  return { ok: true, ext, isImage: isImageExtension(ext) };
}
export type NotificationItem = {
  id: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: Date;
};
export type WorkspaceData = {
  conversations: Conversation[];
  memories: Memory[];
  documents: DocumentItem[];
  reminders: Reminder[];
  preferences: {
    name: string | null;
    memoryEnabled: boolean;
    voiceEnabled: boolean;
  };
  notifications: NotificationItem[];
  integration: {
    ai: boolean;
    model: string;
    webSearch: boolean;
    scheduler: boolean;
    schedulerAvailable?: boolean;
  };
};

const dateAt = (days: number, hour: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d;
};
export const sampleWorkspace: WorkspaceData = {
  conversations: [
    {
      id: "sample-chat-1",
      title: "Planning a more focused week",
      updatedAt: dateAt(0, 9),
    },
    {
      id: "sample-chat-2",
      title: "Ideas for the website redesign",
      updatedAt: dateAt(-1, 15),
    },
    {
      id: "sample-chat-3",
      title: "A simpler morning routine",
      updatedAt: dateAt(-1, 10),
    },
  ],
  memories: [
    {
      id: "sample-memory-1",
      content: "I prefer concise answers with practical next steps.",
      category: "Preference",
      createdAt: dateAt(-5, 10),
    },
    {
      id: "sample-memory-2",
      content: "My current goal is to launch my personal website this month.",
      category: "Goal",
      createdAt: dateAt(-3, 10),
    },
    {
      id: "sample-memory-3",
      content: "I do my best creative work in the mornings.",
      category: "About me",
      createdAt: dateAt(-2, 10),
    },
    {
      id: "sample-memory-4",
      content: "I'm learning TypeScript and React.",
      category: "Interest",
      createdAt: dateAt(-1, 10),
    },
  ],
  documents: [
    {
      id: "sample-document-1",
      name: "Website project brief.pdf",
      type: "pdf",
      size: 245760,
      pages: 8,
      summary:
        "Sample project brief: prepare the homepage design, gather feedback on Thursday, and publish the website by the end of the month.",
      createdAt: dateAt(0, 9),
    },
    {
      id: "sample-document-2",
      name: "Meeting notes.docx",
      type: "docx",
      size: 36864,
      pages: null,
      summary:
        "Sample meeting notes: review the project proposal, share the first draft, and schedule a follow-up with the design team.",
      createdAt: dateAt(-1, 14),
    },
  ],
  reminders: [
    {
      id: "sample-reminder-1",
      title: "Review the project proposal",
      dueAt: dateAt(0, 14),
      recurrence: "none",
      completed: false,
    },
    {
      id: "sample-reminder-2",
      title: "Read for 20 minutes",
      dueAt: dateAt(0, 18),
      recurrence: "daily",
      completed: false,
    },
    {
      id: "sample-reminder-3",
      title: "Share website design feedback",
      dueAt: dateAt(1, 11),
      recurrence: "none",
      completed: false,
    },
    {
      id: "sample-reminder-4",
      title: "Plan this week's priorities",
      dueAt: dateAt(0, 8),
      recurrence: "weekly",
      completed: true,
    },
  ],
  preferences: {
    name: "Alex Morgan",
    memoryEnabled: true,
    voiceEnabled: false,
  },
  notifications: [],
  integration: {
    ai: false,
    model: "gemini-3.5-flash-lite",
    webSearch: false,
    scheduler: false,
  },
};
export const emptyWorkspace: WorkspaceData = {
  conversations: [],
  memories: [],
  documents: [],
  reminders: [],
  preferences: { name: null, memoryEnabled: true, voiceEnabled: false },
  notifications: [],
  integration: {
    ai: false,
    model: "gemini-3.5-flash-lite",
    webSearch: false,
    scheduler: false,
  },
};

export function loadSample(): WorkspaceData {
  try {
    const raw = localStorage.getItem("mindmate-sample-workspace-v1");
    if (!raw) return structuredClone(sampleWorkspace);
    return JSON.parse(raw, (key, value) =>
      ["updatedAt", "createdAt", "dueAt"].includes(key)
        ? new Date(value)
        : value
    );
  } catch {
    return structuredClone(sampleWorkspace);
  }
}
export function formatBytes(bytes: number) {
  return bytes < 1048576
    ? `${Math.round(bytes / 1024)} KB`
    : `${(bytes / 1048576).toFixed(1)} MB`;
}
export function timeLabel(date: Date) {
  return new Date(date).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}
export function dayLabel(date: Date) {
  const d = new Date(date);
  const now = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(now.getDate() + 1);
  return d.toDateString() === now.toDateString()
    ? "Today"
    : d.toDateString() === tomorrow.toDateString()
      ? "Tomorrow"
      : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
export const navigation = [
  { path: "/", label: "Dashboard", icon: "dashboard" },
  { path: "/chat", label: "AI Chat", icon: "chat" },
  { path: "/documents", label: "Documents", icon: "documents" },
  { path: "/memory", label: "Smart Memory", icon: "memory" },
  { path: "/reminders", label: "Reminders", icon: "reminders" },
] as const;
