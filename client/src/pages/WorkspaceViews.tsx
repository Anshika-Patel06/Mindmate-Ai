import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Brain,
  Check,
  ChevronDown,
  Copy,
  Download,
  FileText,
  Globe2,
  HelpCircle,
  Loader2,
  MessageSquare,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  Pencil,
  Clock3,
  CalendarDays,
  Moon,
  Sun,
  LockKeyhole,
  SlidersHorizontal,
  History,
} from "lucide-react";
import { Link } from "wouter";
import { Streamdown } from "streamdown";
import { toast } from "sonner";
import {
  BrandMark,
  Composer,
  EmptyState,
  Modal,
  SourceIcon,
  AuthenticatedImage,
} from "@/components/mindmate/ui";
import { useTheme } from "@/contexts/ThemeContext";
import type { WorkspaceController } from "@/lib/useWorkspace";
import {
  dayLabel,
  timeLabel,
  formatBytes,
  isImageExtension,
  validateAttachmentFile,
  MAX_ATTACHMENTS_PER_MESSAGE,
  type ChatAttachment,
  type PendingAttachment,
  type Memory,
  type Reminder,
  type DocumentItem,
  type Source,
} from "@/lib/workspace";

type Shared = { w: WorkspaceController };

export function ChatPage({
  w,
  initialValue,
  initialAll,
  onSend,
  onOpen,
  onSource,
  onOpenAttachment,
}: Shared & {
  initialValue: string;
  initialAll: boolean;
  onSend: (
    text: string,
    web: boolean,
    all: boolean,
    pendingFiles?: PendingAttachment[]
  ) => Promise<boolean>;
  onOpen: (id: string) => void;
  onSource: (source: Source) => void;
  onOpenAttachment: (attachment: ChatAttachment) => void;
}) {
  const [all, setAll] = useState(initialAll);
  useEffect(() => setAll(initialAll), [initialAll]);
  const [menu, setMenu] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [rename, setRename] = useState<{ id: string; title: string } | null>(
    null
  );
  const [deleting, setDeleting] = useState<string | null>(null);
  const [pendingAttachments, setPendingAttachments] = useState<
    PendingAttachment[]
  >([]);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [chatDragOver, setChatDragOver] = useState(false);
  const pendingRef = useRef<PendingAttachment[]>([]);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    pendingRef.current = pendingAttachments;
  }, [pendingAttachments]);

  useEffect(
    () => () => {
      for (const att of pendingRef.current) {
        if (att.previewUrl) URL.revokeObjectURL(att.previewUrl);
      }
    },
    []
  );

  const clearPendingAttachments = () => {
    for (const att of pendingRef.current) {
      if (att.previewUrl) URL.revokeObjectURL(att.previewUrl);
    }
    setPendingAttachments([]);
    setAttachmentError(null);
  };

  const handleAddFiles = (filesInput: FileList | File[]) => {
    const incoming = Array.from(filesInput);
    if (!incoming.length) return;
    setAttachmentError(null);
    const errors: string[] = [];
    const nextItems: PendingAttachment[] = [];
    const availableSlots =
      MAX_ATTACHMENTS_PER_MESSAGE - pendingRef.current.length;
    if (availableSlots <= 0) {
      const msg = `You can attach up to ${MAX_ATTACHMENTS_PER_MESSAGE} files per message. Remove one to add another.`;
      setAttachmentError(msg);
      toast.error(msg);
      return;
    }
    for (const file of incoming) {
      if (nextItems.length >= availableSlots) {
        errors.push(
          `Only ${MAX_ATTACHMENTS_PER_MESSAGE} files can be attached per message.`
        );
        break;
      }
      const check = validateAttachmentFile(file);
      if (!check.ok) {
        errors.push(check.error);
        continue;
      }
      nextItems.push({
        localId: `att-${crypto.randomUUID()}`,
        file,
        name: file.name,
        type: check.ext,
        size: file.size,
        isImage: check.isImage,
        previewUrl: check.isImage ? URL.createObjectURL(file) : undefined,
      });
    }
    if (nextItems.length > 0) {
      setPendingAttachments(prev => [...prev, ...nextItems]);
    }
    if (errors.length > 0) {
      const message = errors[0];
      setAttachmentError(message);
      toast.error(message);
    }
  };

  const handleRemoveAttachment = (localId: string) => {
    setPendingAttachments(prev => {
      const target = prev.find(item => item.localId === localId);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter(item => item.localId !== localId);
    });
    setAttachmentError(null);
  };

  const handleSubmitMessage = async (text: string, web: boolean) => {
    const staged = [...pendingRef.current];
    setAttachmentError(null);
    if (staged.length > 0) {
      setPendingAttachments([]);
      pendingRef.current = [];
    }
    const ok = await onSend(text, web, all, staged);
    if (staged.length > 0) {
      if (ok) {
        for (const att of staged) {
          if (att.previewUrl) URL.revokeObjectURL(att.previewUrl);
        }
      } else {
        setPendingAttachments(prev => [...staged, ...prev]);
      }
    }
  };

  const conversationAttachmentCount = new Set(
    w.messages.flatMap(m => (m.attachments || []).map(a => a.id))
  ).size;

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [w.messages.length, w.pending]);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied to clipboard");
    } catch {
      toast.error("Clipboard access isn't available in this browser");
    }
  };

  const speak = (text: string) => {
    if (!("speechSynthesis" in window)) {
      toast.error("Voice playback isn't supported in this browser");
      return;
    }
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(
      new SpeechSynthesisUtterance(text.replace(/[#*`]/g, ""))
    );
  };

  return (
    <div className="chat-page page-enter">
      <div className="page-heading compact-heading">
        <div>
          <div className="greeting-eyebrow">
            <Sparkles size={14} /> YOUR THINKING PARTNER
          </div>
          <h1>A calm space to think.</h1>
          <p>Ask, research the web, or connect your documents and memories.</p>
        </div>
        <div className="chat-header-actions">
          <button
            className="outline-button mobile-history-toggle"
            onClick={() => setHistoryOpen(!historyOpen)}
          >
            <History size={15} />
            History ({w.data.conversations.length})
          </button>
          <button
            className="primary-button"
            disabled={w.pending}
            onClick={() => {
              clearPendingAttachments();
              w.newChat();
              setHistoryOpen(false);
            }}
          >
            <Plus size={15} />
            New chat
          </button>
        </div>
      </div>

      <div className="chat-workspace">
        <aside className={`chat-history ${historyOpen ? "history-open" : ""}`}>
          <div className="history-heading">
            <span>CONVERSATIONS</span>
            <span className="history-count">{w.data.conversations.length}</span>
          </div>
          <div className="history-list">
            {w.data.conversations.map(c => (
              <div
                key={c.id}
                className={`history-item ${w.conversationId === c.id ? "active" : ""}`}
              >
                <button
                  className="history-title"
                  onClick={() => {
                    clearPendingAttachments();
                    onOpen(c.id);
                    setHistoryOpen(false);
                  }}
                >
                  <MessageSquare size={15} />
                  <span>{c.title}</span>
                </button>
                <button
                  className="icon-button history-more"
                  aria-label={`Options for ${c.title}`}
                  onClick={() => setMenu(menu === c.id ? null : c.id)}
                >
                  <MoreHorizontal size={15} />
                </button>
                {menu === c.id && (
                  <div className="row-menu">
                    <button
                      onClick={() => {
                        setRename({ id: c.id, title: c.title });
                        setMenu(null);
                      }}
                    >
                      <Pencil size={14} />
                      Rename
                    </button>
                    <button
                      className="danger"
                      onClick={() => {
                        setDeleting(c.id);
                        setMenu(null);
                      }}
                    >
                      <Trash2 size={14} />
                      Delete
                    </button>
                  </div>
                )}
              </div>
            ))}
            {!w.data.conversations.length && (
              <p className="history-empty">Your conversations will live here.</p>
            )}
          </div>
          <div className="history-note">
            <ShieldCheck size={14} />
            <span>Only you can see your conversations.</span>
          </div>
        </aside>

        <section
          className={`chat-main ${chatDragOver ? "chat-drag-over" : ""}`}
          onDragOver={e => {
            e.preventDefault();
            setChatDragOver(true);
          }}
          onDragLeave={e => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              setChatDragOver(false);
            }
          }}
          onDrop={e => {
            e.preventDefault();
            setChatDragOver(false);
            if (e.dataTransfer.files?.length) {
              handleAddFiles(e.dataTransfer.files);
            }
          }}
        >
          <div className="chat-topline">
            <span className="chat-status">
              <span className="status-dot" />
              {w.isSample ? "Explore your assistant" : "MindMate AI"}
            </span>
            <div className="chat-badges">
              <span className="model-pill">
                <Sparkles size={12} />
                Gemini Flash Lite
              </span>
              {conversationAttachmentCount > 0 && (
                <span className="chat-files-pill">
                  <FileText size={12} />
                  {conversationAttachmentCount}{" "}
                  {conversationAttachmentCount === 1 ? "file" : "files"} in chat
                </span>
              )}
              {all && (
                <span className="context-active-pill">
                  <Brain size={12} />
                  All my information
                </span>
              )}
            </div>
          </div>

          <div className="chat-message-area">
            {w.loadingChat ? (
              <div className="loading-state">
                <Loader2 size={24} className="animate-spin" />
                <span>Opening your conversation…</span>
              </div>
            ) : !w.messages.length && !w.pending ? (
              <div className="chat-empty">
                <div className="chat-empty-art">
                  <img
                    src="/assets/art/thinking-cat.gif"
                    alt="Animated cute cat thinking of a question"
                  />
                </div>
                <span className="eyebrow">
                  A CLEARER MIND STARTS WITH A CONVERSATION
                </span>
                <h2>What’s on your mind?</h2>
                <p>
                  Ask about your week, analyze an uploaded document, or toggle
                  live web search for up-to-date answers.
                </p>
                <div className="chat-suggestions">
                  {[
                    {
                      icon: <CalendarDays size={17} />,
                      text: "What do I need to complete this week?",
                      all: true,
                      web: false,
                    },
                    {
                      icon: <Brain size={17} />,
                      text: "What do you remember about me?",
                      all: true,
                      web: false,
                    },
                    {
                      icon: <FileText size={17} />,
                      text: "Summarize my documents",
                      all: true,
                      web: false,
                    },
                    {
                      icon: <Globe2 size={17} />,
                      text: "Search the web for today’s top tech updates",
                      all: false,
                      web: true,
                    },
                  ].map(s => (
                    <button
                      key={s.text}
                      onClick={() => onSend(s.text, s.web, s.all)}
                    >
                      <span className="suggestion-icon">{s.icon}</span>
                      <span>{s.text}</span>
                      <ArrowUpRight size={14} className="suggestion-arrow" />
                    </button>
                  ))}
                </div>
                {w.isSample && (
                  <p className="sample-chat-note">
                    Send a message to sign in to your private workspace. Every
                    assistant reply comes from real Gemini.
                  </p>
                )}
              </div>
            ) : (
              <div className="messages">
                {w.messages.map((m, i) => (
                  <div key={m.id} className={`message ${m.role}`}>
                    <div className="message-avatar">
                      {m.role === "assistant" ? (
                        <BrandMark small />
                      ) : (
                        <span>
                          {(
                            w.data.preferences.name ||
                            w.auth.user?.name ||
                            "You"
                          ).slice(0, 1)}
                        </span>
                      )}
                    </div>
                    <div className="message-body">
                      <div className="message-label">
                        <strong>
                          {m.role === "assistant" ? "MindMate" : "You"}
                        </strong>
                        <span>{timeLabel(m.createdAt)}</span>
                      </div>
                      {!!m.attachments?.length && (
                        <div
                          className="message-attachments"
                          aria-label="Message attachments"
                        >
                          {m.attachments.map(att => (
                            <button
                              key={att.id}
                              type="button"
                              className={`message-attachment-card ${att.isImage ? "is-image" : ""}`}
                              onClick={() => onOpenAttachment(att)}
                              title={`Open ${att.name}`}
                            >
                              {att.isImage ? (
                                <AuthenticatedImage
                                  documentId={att.id}
                                  fallbackUrl={att.previewUrl}
                                  alt={att.name}
                                  className="message-attachment-thumb"
                                />
                              ) : (
                                <span
                                  className={`file-badge ${att.type.toLowerCase()}`}
                                >
                                  {att.type.toUpperCase()}
                                </span>
                              )}
                              <div className="message-attachment-meta">
                                <strong>{att.name}</strong>
                                <span>
                                  {att.type.toUpperCase()} ·{" "}
                                  {formatBytes(att.size)}
                                  {att.pages ? ` · ${att.pages}p` : ""}
                                </span>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="message-content">
                        <Streamdown>{m.content}</Streamdown>
                      </div>
                      {!!m.sources?.length && (
                        <div className="message-sources">
                          <span className="sources-heading">
                            CONNECTED SOURCES
                          </span>
                          <div className="source-pill-list">
                            {m.sources.map((s, j) => (
                              <button
                                key={j}
                                className={`source-pill source-${s.type}`}
                                onClick={() => onSource(s)}
                              >
                                <SourceIcon type={s.type} />
                                <span>{s.title}</span>
                                {s.url && <ArrowUpRight size={12} />}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      {m.role === "assistant" && (
                        <div className="message-actions">
                          <button
                            onClick={() => copy(m.content)}
                            title="Copy response"
                            aria-label="Copy response"
                          >
                            <Copy size={14} />
                          </button>
                          <button
                            onClick={() => speak(m.content)}
                            title="Read aloud"
                            aria-label="Read response aloud"
                          >
                            <Volume2 size={14} />
                          </button>
                          <button
                            onClick={() =>
                              w.saveMemory({
                                content: m.content.slice(0, 1500),
                                category: "Conversation",
                              })
                            }
                            title="Save as memory"
                            aria-label="Save response as memory"
                          >
                            <Brain size={14} />
                          </button>
                          {i === w.messages.length - 1 && (
                            <button
                              disabled={w.pending}
                              onClick={() => {
                                const last = [...w.messages]
                                  .reverse()
                                  .find(x => x.role === "user");
                                if (last)
                                  w.send(last.content, false, all, [], true);
                              }}
                              title="Regenerate response"
                              aria-label="Regenerate response"
                            >
                              <RefreshCw size={14} />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {w.pending && (
                  <div className="message assistant">
                    <div className="message-avatar">
                      <BrandMark small />
                    </div>
                    <div className="thinking">
                      <span />
                      <span />
                      <span />
                      <small>{w.uploadStatus || "Connecting the dots…"}</small>
                    </div>
                  </div>
                )}
                <div ref={end} />
              </div>
            )}
          </div>

          <div className="chat-composer-area">
            <Composer
              onSend={handleSubmitMessage}
              attachments={pendingAttachments}
              onAddFiles={handleAddFiles}
              onRemoveAttachment={handleRemoveAttachment}
              attachmentError={attachmentError}
              onClearAttachmentError={() => setAttachmentError(null)}
              statusLabel={w.uploadStatus}
              pending={w.pending}
              initialValue={initialValue}
              allInformation={all}
              onAllInformationChange={setAll}
              webEnabled={w.data.integration.webSearch}
            />
            <div className="chat-disclaimer">
              <span className="disclaimer-lock">
                <ShieldCheck size={12} /> Private by design
              </span>
              <span>
                MindMate can make mistakes. Double-check important details.
              </span>
            </div>
          </div>
        </section>
      </div>

      {rename && (
        <Modal title="Rename conversation" onClose={() => setRename(null)}>
          <form
            onSubmit={async e => {
              e.preventDefault();
              if (await w.renameConversation(rename.id, rename.title))
                setRename(null);
            }}
          >
            <label className="field-label">Conversation name</label>
            <input
              className="form-input"
              value={rename.title}
              maxLength={100}
              required
              onChange={e => setRename({ ...rename, title: e.target.value })}
            />
            <div className="modal-actions">
              <button
                className="outline-button"
                type="button"
                onClick={() => setRename(null)}
              >
                Cancel
              </button>
              <button className="primary-button" type="submit">
                Save name
              </button>
            </div>
          </form>
        </Modal>
      )}

      {deleting && (
        <Modal
          title="Delete this conversation?"
          subtitle="This removes the conversation and its messages. Saved memories are kept separately."
          onClose={() => setDeleting(null)}
        >
          <div className="modal-actions">
            <button
              className="outline-button"
              onClick={() => setDeleting(null)}
            >
              Keep conversation
            </button>
            <button
              className="danger-button"
              onClick={async () => {
                if (await w.deleteConversation(deleting)) setDeleting(null);
              }}
            >
              Delete conversation
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

export function DocumentsPage({
  w,
  onUpload,
  onDocument,
  onDrop,
}: Shared & {
  onUpload: () => void;
  onDocument: (d: DocumentItem) => void;
  onDrop: (files: FileList) => void;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All files");
  const [drag, setDrag] = useState(false);
  const [deleting, setDeleting] = useState<DocumentItem | null>(null);
  const docs = w.data.documents.filter(
    d =>
      d.name.toLowerCase().includes(search.toLowerCase()) &&
      (filter === "All files" ||
        (filter === "Images"
          ? Boolean(d.isImage || isImageExtension(d.type))
          : d.type.toLowerCase() === filter.toLowerCase()))
  );

  return (
    <div className="page-enter">
      <div className="page-heading">
        <div>
          <div className="greeting-eyebrow">
            <FileText size={14} /> YOUR INFORMATION, UNDERSTOOD
          </div>
          <h1>A cozy home for your documents.</h1>
          <p>
            Upload PDFs, Word files, or notes to summarize, find deadlines, and
            ask grounded questions.
          </p>
        </div>
        <button className="primary-button" onClick={onUpload}>
          <Plus size={16} />
          Upload document
        </button>
      </div>

      <div className="docs-hero-split">
        <div
          className={`upload-dropzone ${drag ? "dragging" : ""}`}
          onDragOver={e => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={e => {
            e.preventDefault();
            setDrag(false);
            onDrop(e.dataTransfer.files);
          }}
        >
          <span className="dropzone-icon">
            <Upload size={24} />
          </span>
          <div className="dropzone-copy">
            <h3>Drop a little knowledge here.</h3>
            <p>
              Drag and drop your files, or{" "}
              <button type="button" onClick={onUpload}>
                browse documents
              </button>
            </p>
            <span className="dropzone-meta">
              PDF, DOCX, TXT, PNG, JPG · Up to 10 MB per file
            </span>
          </div>
          <span className="upload-security">
            <LockKeyhole size={14} />
            Private & secure
          </span>
        </div>

        <div className="docs-hero-art">
          <img
            src="/assets/art/bunny-reading.jpg"
            alt="Cute white bunny reading a pastel book on a cozy stack of books"
          />
        </div>
      </div>

      <div className="module-toolbar">
        <div className="filter-tabs">
          {["All files", "PDF", "DOCX", "TXT", "Images"].map(f => (
            <button
              key={f}
              className={filter === f ? "active" : ""}
              onClick={() => setFilter(f)}
            >
              {f}
              {f === "All files" && <span>{w.data.documents.length}</span>}
            </button>
          ))}
        </div>
        <div className="inline-search">
          <Search size={15} />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Find a document…"
            aria-label="Search documents"
          />
        </div>
      </div>

      <div className="document-grid">
        {docs.map(d => (
          <div className="document-card" key={d.id}>
            <div className="document-card-top">
              <span className={`file-badge large ${d.type.toLowerCase()}`}>
                {d.type.toUpperCase()}
              </span>
              <button
                className="icon-button"
                aria-label={`Delete ${d.name}`}
                onClick={() => setDeleting(d)}
              >
                <Trash2 size={16} />
              </button>
            </div>
            <button
              className="document-card-content"
              onClick={() => onDocument(d)}
            >
              {(d.isImage || isImageExtension(d.type)) && (
                <div className="doc-card-thumb-wrap">
                  <AuthenticatedImage
                    documentId={d.id}
                    alt={d.name}
                    className="doc-card-thumb"
                  />
                </div>
              )}
              <h3>{d.name}</h3>
              <p className="doc-meta-line">
                {d.pages ? `${d.pages} pages · ` : ""}
                {formatBytes(d.size)} · Added{" "}
                {dayLabel(d.createdAt).toLowerCase()}
              </p>
              {d.summary && <p className="document-summary">{d.summary}</p>}
            </button>
            <button className="document-ask" onClick={() => onDocument(d)}>
              <Sparkles size={14} />
              <span>Explore this document</span>
              <ArrowRight size={14} />
            </button>
          </div>
        ))}
      </div>

      {!docs.length && (
        <div className="panel">
          <EmptyState
            icon={<FileText size={24} />}
            imageSrc="/assets/art/bunny-reading.jpg"
            imageAlt="Bunny reading books"
            title={search ? "No documents found" : "Your reading shelf is open"}
            description={
              search
                ? "Try a different file name or filter tab."
                : "Upload a PDF, DOCX, or TXT file to summarize it, find deadlines, or ask questions."
            }
            action={
              !search && (
                <button className="small-button" onClick={onUpload}>
                  <Plus size={14} />
                  Add your first document
                </button>
              )
            }
          />
        </div>
      )}

      <div className="info-strip">
        <ShieldCheck size={18} />
        <div>
          <strong>Your information belongs to you.</strong>
          <p>
            Documents are private to your account. MindMate uses only the files
            you choose as context and preserves page references when available.
          </p>
        </div>
      </div>

      {deleting && (
        <Modal
          title="Delete this document?"
          subtitle={`“${deleting.name}” will be removed from your workspace.`}
          onClose={() => setDeleting(null)}
        >
          <div className="modal-actions">
            <button
              className="outline-button"
              onClick={() => setDeleting(null)}
            >
              Keep document
            </button>
            <button
              className="danger-button"
              onClick={async () => {
                if (await w.deleteDocument(deleting.id)) setDeleting(null);
              }}
            >
              Delete document
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

export function MemoryPage({
  w,
  onMemory,
}: Shared & { onMemory: (m?: Memory) => void }) {
  const [filter, setFilter] = useState("All memories");
  const [search, setSearch] = useState("");
  const [deleting, setDeleting] = useState<Memory | null>(null);
  const categories = [
    "All memories",
    ...new Set(w.data.memories.map(m => m.category)),
  ];
  const memories = w.data.memories.filter(
    m =>
      (filter === "All memories" || m.category === filter) &&
      m.content.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="page-enter">
      <div className="page-heading">
        <div>
          <div className="greeting-eyebrow">
            <Brain size={14} /> THE THINGS THAT MAKE YOU, YOU
          </div>
          <h1>A little more understanding.</h1>
          <p>
            Useful details, preferences, and goals. Remembered deliberately, on
            your terms.
          </p>
        </div>
        <button className="primary-button" onClick={() => onMemory()}>
          <Plus size={16} />
          Add a memory
        </button>
      </div>

      <div className="memory-banner">
        <div className="memory-banner-art">
          <img
            src="/assets/art/noted-memory.jpg"
            alt="Cute character taking notes with NOTED caption"
          />
        </div>
        <div className="memory-banner-copy">
          <h3>
            {w.data.preferences.memoryEnabled
              ? "MindMate remembers what matters."
              : "Memory is taking a pause."}
          </h3>
          <p>
            {w.data.preferences.memoryEnabled
              ? "Only the details you save here are used to personalize future responses."
              : "Your memories stay saved, but won't be used to personalize new answers."}
          </p>
        </div>
        <div className="memory-toggle-label">
          <span>Memory {w.data.preferences.memoryEnabled ? "on" : "off"}</span>
          <button
            className={`toggle ${w.data.preferences.memoryEnabled ? "on" : ""}`}
            role="switch"
            aria-checked={w.data.preferences.memoryEnabled}
            aria-label="Enable memory"
            onClick={() =>
              w.savePreferences({
                memoryEnabled: !w.data.preferences.memoryEnabled,
              })
            }
          >
            <span />
          </button>
        </div>
      </div>

      <div className="module-toolbar">
        <div className="filter-tabs">
          {categories.map(c => (
            <button
              key={c}
              className={filter === c ? "active" : ""}
              onClick={() => setFilter(c)}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="inline-search">
          <Search size={15} />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Find a memory…"
            aria-label="Search memories"
          />
        </div>
      </div>

      <div className="memory-grid">
        {memories.map((m, i) => (
          <article className="memory-card" key={m.id}>
            <div className="memory-card-header">
              <span className={`memory-category category-${i % 4}`}>
                <Brain size={12} />
                {m.category}
              </span>
              <div className="memory-card-actions">
                <button
                  className="icon-button"
                  aria-label="Edit memory"
                  onClick={() => onMemory(m)}
                >
                  <Pencil size={15} />
                </button>
                <button
                  className="icon-button"
                  aria-label="Delete memory"
                  onClick={() => setDeleting(m)}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
            <p>{m.content}</p>
            <span className="memory-date">
              Saved {dayLabel(m.createdAt).toLowerCase()}
            </span>
          </article>
        ))}
      </div>

      {!memories.length && (
        <div className="panel">
          <EmptyState
            icon={<Brain size={24} />}
            imageSrc="/assets/art/bear-notebook.jpg"
            imageAlt="Cute bear holding a spiral notebook"
            title="A memory worth keeping"
            description="Tell MindMate about a goal, preference, or useful detail. You choose what stays."
            action={
              <button className="small-button" onClick={() => onMemory()}>
                Add a memory <Plus size={14} />
              </button>
            }
          />
        </div>
      )}

      <div className="info-strip">
        <ShieldCheck size={18} />
        <div>
          <strong>Remembered deliberately, never automatically.</strong>
          <p>
            Not every conversation becomes a permanent memory. View, edit, or
            delete any saved detail whenever you like.
          </p>
        </div>
      </div>

      {deleting && (
        <Modal
          title="Forget this memory?"
          subtitle="MindMate will no longer use this detail in future conversations."
          onClose={() => setDeleting(null)}
        >
          <p className="quoted-memory">{deleting.content}</p>
          <div className="modal-actions">
            <button
              className="outline-button"
              onClick={() => setDeleting(null)}
            >
              Keep memory
            </button>
            <button
              className="danger-button"
              onClick={async () => {
                if (await w.deleteMemory(deleting.id)) setDeleting(null);
              }}
            >
              Forget memory
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

export function RemindersPage({
  w,
  onReminder,
}: Shared & { onReminder: (r?: Reminder) => void }) {
  const [tab, setTab] = useState("Upcoming");
  const [deleting, setDeleting] = useState<Reminder | null>(null);
  const list = w.data.reminders
    .filter(r => (tab === "Completed" ? r.completed : !r.completed))
    .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime());
  const groups = [...new Set(list.map(r => dayLabel(r.dueAt)))];

  return (
    <div className="page-enter">
      <div className="page-heading reminders-heading">
        <div>
          <div className="greeting-eyebrow">
            <Bell size={14} /> LESS TO HOLD IN YOUR HEAD
          </div>
          <h1>Make room for the important things.</h1>
          <p>A thoughtful nudge, right when you need it.</p>
        </div>
        <div className="reminders-heading-right">
          <div className="study-nudge-badge">
            <img
              src="/assets/art/go-study-nudge.jpg"
              alt="Playful Go Study reminder illustration"
            />
            <span>Gentle focus nudge</span>
          </div>
          <button className="primary-button" onClick={() => onReminder()}>
            <Plus size={16} />
            New reminder
          </button>
        </div>
      </div>

      <div className="reminder-overview">
        <div className="stat-tile">
          <span className="action-icon honey">
            <CalendarDays size={20} />
          </span>
          <div>
            <strong>{w.data.reminders.filter(r => !r.completed).length}</strong>
            <span>Upcoming reminders</span>
          </div>
        </div>
        <div className="stat-tile">
          <span className="action-icon sage">
            <Check size={20} />
          </span>
          <div>
            <strong>{w.data.reminders.filter(r => r.completed).length}</strong>
            <span>Little things completed</span>
          </div>
        </div>
        <div className="stat-tile">
          <span className="action-icon blush">
            <RefreshCw size={19} />
          </span>
          <div>
            <strong>
              {w.data.reminders.filter(r => r.recurrence !== "none").length}
            </strong>
            <span>Recurring routines</span>
          </div>
        </div>
      </div>

      <div className="module-toolbar">
        <div className="filter-tabs">
          {["Upcoming", "Completed"].map(t => (
            <button
              className={tab === t ? "active" : ""}
              key={t}
              onClick={() => setTab(t)}
            >
              {t}
              <span>
                {
                  w.data.reminders.filter(r =>
                    t === "Completed" ? r.completed : !r.completed
                  ).length
                }
              </span>
            </button>
          ))}
        </div>
        <span className="small-muted">
          <Clock3 size={13} />
          Times shown in your local timezone
        </span>
      </div>

      <div className="reminder-timeline">
        {groups.map(group => (
          <section key={group}>
            <div className="timeline-day">
              <span>{group}</span>
              <span className="timeline-count">
                {list.filter(r => dayLabel(r.dueAt) === group).length}
              </span>
            </div>
            <div className="panel reminder-group-panel">
              {list
                .filter(r => dayLabel(r.dueAt) === group)
                .map(r => (
                  <div
                    className={`reminder-table-row ${r.completed ? "completed" : ""}`}
                    key={r.id}
                  >
                    <button
                      className={`reminder-checkbox ${r.completed ? "checked" : ""}`}
                      aria-label={
                        r.completed
                          ? `Restore ${r.title}`
                          : `Complete ${r.title}`
                      }
                      onClick={() => w.completeReminder(r.id, !r.completed)}
                    >
                      {r.completed && <Check size={12} />}
                    </button>
                    <button
                      className="reminder-table-title"
                      onClick={() => onReminder(r)}
                    >
                      <strong>{r.title}</strong>
                      {r.recurrence !== "none" && (
                        <span className="recurrence-pill">
                          <RefreshCw size={11} />
                          {r.recurrence}
                        </span>
                      )}
                    </button>
                    <span className="reminder-time">
                      <Clock3 size={13} />
                      {timeLabel(r.dueAt)}
                    </span>
                    <div className="reminder-row-actions">
                      <button
                        className="icon-button"
                        onClick={() => onReminder(r)}
                        aria-label="Edit reminder"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        className="icon-button"
                        onClick={() => setDeleting(r)}
                        aria-label="Delete reminder"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </section>
        ))}
      </div>

      {!list.length && (
        <div className="panel">
          <EmptyState
            icon={
              tab === "Completed" ? <Check size={24} /> : <Bell size={24} />
            }
            imageSrc={
              tab === "Completed"
                ? "/assets/art/winking-panda.jpg"
                : "/assets/art/cozy-rest-cat.jpg"
            }
            imageAlt={
              tab === "Completed"
                ? "Cheerful panda celebrating progress"
                : "Resting cat taking a well-earned break"
            }
            title={
              tab === "Completed"
                ? "Small wins will live here"
                : "A little breathing room"
            }
            description={
              tab === "Completed"
                ? "Complete a reminder to start collecting your progress."
                : "You're all caught up. Add a reminder for whatever comes next."
            }
            action={
              tab !== "Completed" && (
                <button className="small-button" onClick={() => onReminder()}>
                  <Plus size={14} />
                  Create a reminder
                </button>
              )
            }
          />
        </div>
      )}

      <div className="info-strip">
        <Bell size={18} />
        <div>
          <strong>A gentle nudge, not another distraction.</strong>
          <p>
            Enable notifications in <Link href="/settings">Settings</Link> for
            browser alerts. Reliable backend scheduling is available in your
            published private workspace.
          </p>
        </div>
      </div>

      {deleting && (
        <Modal
          title="Delete this reminder?"
          subtitle={`MindMate will stop keeping track of “${deleting.title}”.`}
          onClose={() => setDeleting(null)}
        >
          <div className="modal-actions">
            <button
              className="outline-button"
              onClick={() => setDeleting(null)}
            >
              Keep reminder
            </button>
            <button
              className="danger-button"
              onClick={async () => {
                if (await w.deleteReminder(deleting.id)) setDeleting(null);
              }}
            >
              Delete reminder
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

export function SettingsPage({ w, onLogin }: Shared & { onLogin: () => void }) {
  const { theme, toggleTheme } = useTheme();
  const [name, setName] = useState(
    w.data.preferences.name || w.auth.user?.name || ""
  );
  const [deleting, setDeleting] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [permission, setPermission] = useState(
    typeof Notification !== "undefined"
      ? Notification.permission
      : "unsupported"
  );

  useEffect(
    () => setName(w.data.preferences.name || w.auth.user?.name || ""),
    [w.isSample, w.data.preferences.name]
  );

  const allowNotifications = async () => {
    if (typeof Notification === "undefined") {
      toast.error("This browser doesn't support desktop notifications");
      return;
    }
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === "granted")
      toast.success("Browser notifications enabled while MindMate is open");
    else
      toast.error(
        "Notifications weren't allowed. You can change this in browser settings."
      );
  };

  return (
    <div className="settings-page page-enter">
      <div className="settings-hero-card">
        <div className="settings-hero-copy">
          <div className="greeting-eyebrow">
            <SlidersHorizontal size={14} /> MAKE MINDMATE YOURS
          </div>
          <h1>A space that feels like you.</h1>
          <p>
            Customize your profile, light or dark study desk theme, memory,
            voice playback, and privacy controls.
          </p>
        </div>
        <div className="settings-hero-art">
          <img
            src="/assets/art/penguin-panda.jpg"
            alt="Cute penguin and baby panda companions"
          />
        </div>
      </div>

      <div className="settings-grid">
        <section className="panel settings-panel">
          <div className="panel-header">
            <h2>Personal profile</h2>
            <span className="settings-section-icon">
              <Settings2 size={16} />
            </span>
          </div>
          <div className="settings-content">
            <div className="profile-preview">
              <span className="large-avatar">
                {name
                  .split(" ")
                  .map(n => n[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase() || "YO"}
              </span>
              <div>
                <strong>{name || "Your profile"}</strong>
                <span>
                  {w.isSample
                    ? "Sample workspace profile"
                    : w.auth.user?.email || "Your private account"}
                </span>
              </div>
            </div>
            <form
              onSubmit={e => {
                e.preventDefault();
                w.savePreferences({ name: name.trim() });
              }}
            >
              <label className="field-label">What should we call you?</label>
              <input
                className="form-input"
                value={name}
                maxLength={80}
                onChange={e => setName(e.target.value)}
                placeholder="Your name"
              />
              <button className="primary-button" type="submit">
                Save profile
                <Check size={15} />
              </button>
            </form>
          </div>
        </section>

        <section className="panel settings-panel">
          <div className="panel-header">
            <h2>Your experience</h2>
            <Sparkles size={17} />
          </div>
          <div className="settings-row">
            <div>
              <strong>Appearance</strong>
              <p>Warm oat stationery light, or cozy evening dark.</p>
            </div>
            <button className="theme-selector" onClick={toggleTheme}>
              {theme === "light" ? <Sun size={15} /> : <Moon size={15} />}
              <span>{theme === "light" ? "Light" : "Dark"}</span>
              <ChevronDown size={13} />
            </button>
          </div>
          <div className="settings-row">
            <div>
              <strong>Smart memory</strong>
              <p>Use saved memories to personalize responses.</p>
            </div>
            <button
              className={`toggle ${w.data.preferences.memoryEnabled ? "on" : ""}`}
              role="switch"
              aria-checked={w.data.preferences.memoryEnabled}
              aria-label="Enable smart memory"
              onClick={() =>
                w.savePreferences({
                  memoryEnabled: !w.data.preferences.memoryEnabled,
                })
              }
            >
              <span />
            </button>
          </div>
          <div className="settings-row">
            <div>
              <strong>Read responses aloud</strong>
              <p>Hear MindMate's answers in your browser.</p>
            </div>
            <button
              className={`toggle ${w.data.preferences.voiceEnabled ? "on" : ""}`}
              role="switch"
              aria-checked={w.data.preferences.voiceEnabled}
              aria-label="Read responses aloud"
              onClick={() =>
                w.savePreferences({
                  voiceEnabled: !w.data.preferences.voiceEnabled,
                })
              }
            >
              <span />
            </button>
          </div>
        </section>

        <section className="panel settings-panel">
          <div className="panel-header">
            <h2>Thoughtful notifications</h2>
            <Bell size={17} />
          </div>
          <div className="settings-row">
            <div>
              <strong>Browser notifications</strong>
              <p>
                {permission === "granted"
                  ? "Enabled while this browser is open."
                  : "Get a nudge when a reminder is due."}
              </p>
            </div>
            <button className="small-button" onClick={allowNotifications}>
              {permission === "granted" ? (
                <>
                  <Check size={13} />
                  Enabled
                </>
              ) : (
                "Enable"
              )}
            </button>
          </div>
          <div className="settings-row">
            <div>
              <strong>Reliable scheduling</strong>
              <p>Scheduled backend checks every five minutes.</p>
            </div>
            <button
              className="small-button"
              disabled={
                w.isSample ||
                !w.auth.user ||
                (!w.data.integration.schedulerAvailable &&
                  !w.data.integration.scheduler)
              }
              onClick={() =>
                w.data.integration.scheduler
                  ? w.stopScheduler()
                  : w.enableScheduler()
              }
            >
              {w.data.integration.scheduler
                ? "Disable"
                : w.data.integration.schedulerAvailable
                  ? "Enable"
                  : "After publication"}
            </button>
          </div>
          <p className="settings-note">
            Closed-browser push delivery needs a separate Web Push service. Your
            in-app inbox keeps notifications until you return.
          </p>
        </section>

        <section className="panel settings-panel privacy-panel">
          <div className="privacy-art-banner">
            <img
              src="/assets/art/nazar-pattern.jpg"
              alt="Protective blue floral pattern"
            />
            <div className="privacy-art-overlay">
              <ShieldCheck size={18} />
              <div>
                <h2>Privacy & your data</h2>
                <span>Protected by private per-user isolation</span>
              </div>
            </div>
          </div>
          <div className="settings-row">
            <div>
              <strong>Take your information with you</strong>
              <p>Export your workspace as a JSON file.</p>
            </div>
            <button className="small-button" onClick={w.exportData}>
              <Download size={14} />
              Export
            </button>
          </div>
          <div className="settings-row">
            <div>
              <strong>
                {w.isSample
                  ? "Explore your real workspace"
                  : "Signed in securely"}
              </strong>
              <p>
                {w.isSample
                  ? "Sample data is stored locally, separately from your account."
                  : "Your records are private to your authenticated account."}
              </p>
            </div>
            <button
              className="small-button"
              onClick={() => {
                if (w.isSample) {
                  if (!w.switchPersonal()) onLogin();
                } else
                  w.auth.logout().then(() => {
                    w.setIsSample(true);
                    toast.success("You're signed out");
                  });
              }}
            >
              {w.isSample ? "Switch" : "Sign out"}
              <ArrowRight size={14} />
            </button>
          </div>
          <div className="settings-row danger-row">
            <div>
              <strong>Delete account & data</strong>
              <p>Permanently remove your MindMate workspace.</p>
            </div>
            <button
              className="danger-text"
              disabled={w.isSample}
              onClick={() => setDeleting(true)}
            >
              Delete
            </button>
          </div>
        </section>
      </div>

      {deleting && (
        <Modal
          title="Delete your MindMate account?"
          subtitle="All MindMate conversations, messages, memories, reminders and documents will be permanently removed. Your Manus sign-in identity is not deleted. This cannot be undone."
          onClose={() => setDeleting(false)}
        >
          <label className="field-label">Type DELETE to confirm</label>
          <input
            className="form-input"
            value={confirmation}
            onChange={e => setConfirmation(e.target.value)}
            placeholder="DELETE"
          />
          <div className="modal-actions">
            <button
              className="outline-button"
              onClick={() => setDeleting(false)}
            >
              Keep my account
            </button>
            <button
              className="danger-button"
              disabled={confirmation !== "DELETE"}
              onClick={async () => {
                if (await w.eraseAccount()) setDeleting(false);
              }}
            >
              Delete account & data
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

export function HelpPage({ w, onLogin }: Shared & { onLogin: () => void }) {
  const [expanded, setExpanded] = useState<number | null>(0);
  const faqs = [
    {
      q: "What makes MindMate different?",
      a: "MindMate connects your conversations, uploaded documents, explicitly saved memories, and reminders. The One Question workflow brings your authorized information together, and asks the assistant to separate confirmed details from inference and missing information.",
    },
    {
      q: "Is the sample workspace my private data?",
      a: "No. The sample workspace is an interactive product walkthrough with example content saved only in this browser. Switch to your personal workspace to use your private database-backed records and real Gemini conversations.",
    },
    {
      q: "How does MindMate remember information?",
      a: "Only information you deliberately save as a memory is used as persistent memory. You can add, edit or delete memories, save a response as a memory, or disable memory completely in Settings.",
    },
    {
      q: "Which documents can I upload?",
      a: "PDF, DOCX and TXT files up to 10 MB each. Text is extracted on the backend. Questions use selected document text and identify the document source. Scanned PDFs without extractable text need OCR, which is not currently connected.",
    },
    {
      q: "How are my reminders delivered?",
      a: "Due reminders appear in your persistent in-app inbox. Browser notifications require permission and an open supported browser. Reliable backend checks use managed scheduled callbacks in a published workspace. Closed-browser push is not currently available.",
    },
    {
      q: "How do I sign in or reset my password?",
      a: "MindMate uses secure managed Manus authentication rather than maintaining a second password database. Continue to the identity provider to sign up, sign in, or use its account recovery options.",
    },
  ];

  return (
    <div className="page-enter">
      <div className="page-heading">
        <div>
          <div className="greeting-eyebrow">
            <HelpCircle size={14} /> A LITTLE HELP GOES A LONG WAY
          </div>
          <h1>Let’s make things clearer.</h1>
          <p>Everything you need to feel right at home with MindMate.</p>
        </div>
      </div>

      <div className="help-grid">
        <section className="panel faq-panel">
          <div className="faq-banner">
            <img
              src="/assets/art/curious-questions.jpg"
              alt="Curious character thinking through questions"
            />
            <div>
              <h2>Good questions, clear answers</h2>
              <p>
                Straightforward explanations of how MindMate handles AI,
                documents, memory, and privacy.
              </p>
            </div>
          </div>
          <div className="faq-list">
            {faqs.map((f, i) => (
              <div className="faq" key={f.q}>
                <button onClick={() => setExpanded(expanded === i ? null : i)}>
                  <span>{f.q}</span>
                  <ChevronDown
                    size={16}
                    className={expanded === i ? "rotated" : ""}
                  />
                </button>
                {expanded === i && <p>{f.a}</p>}
              </div>
            ))}
          </div>
        </section>

        <div className="help-side-column">
          <section className="panel integration-panel">
            <div className="integration-header">
              <div className="helper-badge-art">
                <img
                  src="/assets/art/chibi-helper.jpg"
                  alt="Chibi helper checking workspace status"
                />
              </div>
              <div>
                <h2>Your connections</h2>
                <p>Live status for your current workspace</p>
              </div>
            </div>
            {[
              { label: "Secure authentication", value: !!w.auth.user },
              {
                label: "Private database",
                value: !!w.auth.user && !w.isSample,
              },
              {
                label: "Gemini assistant",
                value: !w.isSample && w.data.integration.ai,
              },
              {
                label: "Live web search",
                value: !w.isSample && w.data.integration.webSearch,
              },
              {
                label: "Backend reminders",
                value: !w.isSample && w.data.integration.scheduler,
              },
            ].map(s => (
              <div className="integration-row" key={s.label}>
                <span>{s.label}</span>
                <span
                  className={`integration-status ${s.value ? "ready" : ""}`}
                >
                  <i />
                  {s.value ? "Connected" : "Not active"}
                </span>
              </div>
            ))}
            <p className="settings-note">
              Sample mode never claims that example content is connected to your
              account.
            </p>
          </section>

          <div className="help-note">
            <div className="help-note-copy">
              <BrandMark />
              <h3>A more personal assistant.</h3>
              <p>Your life, your information, one intelligent assistant.</p>
              <button
                className="primary-button"
                onClick={() => {
                  if (!w.switchPersonal()) onLogin();
                }}
              >
                Open your workspace
                <ArrowRight size={15} />
              </button>
            </div>
            <div className="help-peeking-art" aria-hidden="true">
              <img
                src="/assets/art/peeking-friends.jpg"
                alt=""
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
