import {
  ArrowUpRight,
  ArrowRight,
  Sparkles,
  FileText,
  Brain,
  Bell,
  MessageSquare,
  Plus,
  Sun,
  ChevronRight,
  Clock3,
  ShieldCheck,
  Upload,
  Globe2,
} from "lucide-react";
import { useState } from "react";
import { Link } from "wouter";
import { toast } from "sonner";
import type { WorkspaceController } from "@/lib/useWorkspace";
import {
  dayLabel,
  timeLabel,
  formatBytes,
  validateAttachmentFile,
  MAX_ATTACHMENTS_PER_MESSAGE,
  type DocumentItem,
  type PendingAttachment,
  type Reminder,
} from "@/lib/workspace";
import { Composer, EmptyState } from "@/components/mindmate/ui";

export type DashboardProps = {
  w: WorkspaceController;
  startChat: (
    prompt?: string,
    all?: boolean,
    docId?: string,
    web?: boolean,
    pendingFiles?: PendingAttachment[]
  ) => void;
  onOpenConversation: (id: string) => void;
  onUpload: () => void;
  onReminder: (r?: Reminder) => void;
  onDocument: (d: DocumentItem) => void;
  onMemory: () => void;
};

export default function Dashboard({
  w,
  startChat,
  onOpenConversation,
  onUpload,
  onReminder,
  onDocument,
  onMemory,
}: DashboardProps) {
  const { data } = w;
  const [quickAttachments, setQuickAttachments] = useState<PendingAttachment[]>(
    []
  );
  const [quickError, setQuickError] = useState<string | null>(null);

  const addQuickFiles = (filesInput: FileList | File[]) => {
    setQuickError(null);
    const incoming = Array.from(filesInput);
    const slots = MAX_ATTACHMENTS_PER_MESSAGE - quickAttachments.length;
    if (slots <= 0) {
      const msg = `You can attach up to ${MAX_ATTACHMENTS_PER_MESSAGE} files per message.`;
      setQuickError(msg);
      toast.error(msg);
      return;
    }
    const valid: PendingAttachment[] = [];
    for (const file of incoming.slice(0, slots)) {
      const check = validateAttachmentFile(file);
      if (!check.ok) {
        setQuickError(check.error);
        toast.error(check.error);
        continue;
      }
      valid.push({
        localId: `quick-${crypto.randomUUID()}`,
        file,
        name: file.name,
        type: check.ext,
        size: file.size,
        isImage: check.isImage,
        previewUrl: check.isImage ? URL.createObjectURL(file) : undefined,
      });
    }
    if (valid.length) setQuickAttachments(prev => [...prev, ...valid]);
  };

  const removeQuickAttachment = (localId: string) => {
    setQuickAttachments(prev => {
      const found = prev.find(a => a.localId === localId);
      if (found?.previewUrl) URL.revokeObjectURL(found.previewUrl);
      return prev.filter(a => a.localId !== localId);
    });
    setQuickError(null);
  };
  const name = data.preferences.name || w.auth.user?.name || "there";
  const firstName = name.split(" ")[0];
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const upcoming = data.reminders
    .filter(r => !r.completed)
    .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime());
  const today = data.reminders.filter(
    r => new Date(r.dueAt).toDateString() === new Date().toDateString()
  );
  const completed = today.filter(r => r.completed).length;
  const percentage = today.length
    ? Math.round((completed / today.length) * 100)
    : 0;

  return (
    <div className="dashboard-page page-enter">
      <div className="page-heading welcome-heading">
        <div className="welcome-lead">
          <div className="welcome-companion">
            <img
              src="/assets/art/welcome-wave.jpg"
              alt="Friendly MindMate companion waving hello"
            />
          </div>
          <div>
            <div className="greeting-eyebrow">
              <Sun size={14} /> A LITTLE CLARITY, EVERY DAY
            </div>
            <h1>
              {greeting}, {firstName}
              <span className="heading-dot">.</span>
            </h1>
            <p>
              Your life, your information, one intelligent assistant.
            </p>
          </div>
        </div>
        <span className="personal-space">
          <ShieldCheck size={15} />
          {w.isSample ? "Sample walkthrough" : "Your private space"}
        </span>
      </div>

      <section className="one-question-card">
        <div className="one-question-content">
          <div className="feature-eyebrow">
            <Sparkles size={13} /> THE MINDMATE ADVANTAGE
          </div>
          <h2>
            One question.
            <br />
            <span>All your information.</span>
          </h2>
          <p>
            Connect the dots across your chats, uploaded documents, saved
            memories, and upcoming reminders—with clear sources every time.
          </p>
          <div className="hero-cta-row">
            <button
              className="primary-button"
              onClick={() =>
                startChat("What do I need to complete this week?", true)
              }
            >
              What’s on my plate this week? <ArrowUpRight size={16} />
            </button>
            <button
              className="outline-button hero-secondary-btn"
              onClick={() =>
                startChat(
                  "Search the web for the most useful productivity updates this week",
                  false,
                  undefined,
                  true
                )
              }
            >
              <Globe2 size={15} />
              Live web research
            </button>
          </div>
          <div className="hero-pillars">
            <span>
              <FileText size={13} /> {data.documents.length} documents
            </span>
            <span>
              <Brain size={13} /> {data.memories.length} memories
            </span>
            <span>
              <Bell size={13} /> {upcoming.length} upcoming
            </span>
          </div>
        </div>

        <div className="hero-artwork-stage">
          <div className="hero-artwork-frame">
            <img
              src="/assets/art/study-workspace.jpg"
              alt="Cozy desk workspace connecting notes, books, charts, and ideas"
            />
          </div>
          <div className="hero-float-chip chip-docs">
            <FileText size={14} />
            <span>Documents</span>
          </div>
          <div className="hero-float-chip chip-mem">
            <Brain size={14} />
            <span>Smart Memory</span>
          </div>
          <div className="hero-float-chip chip-rem">
            <Bell size={14} />
            <span>Reminders</span>
          </div>
        </div>
      </section>

      <section className="quick-section">
        <div className="section-heading">
          <h2>A good place to start</h2>
          <span>Little actions. A lighter mind.</span>
        </div>
        <div className="quick-actions">
          <button onClick={() => startChat()} className="quick-action">
            <span className="action-icon blush">
              <MessageSquare size={20} />
            </span>
            <div>
              <strong>Start a conversation</strong>
              <span>Think it through together</span>
            </div>
            <ArrowUpRight size={16} className="action-arrow" />
          </button>
          <button onClick={onUpload} className="quick-action">
            <span className="action-icon sky">
              <Upload size={20} />
            </span>
            <div>
              <strong>Upload a document</strong>
              <span>Turn PDFs into answers</span>
            </div>
            <ArrowUpRight size={16} className="action-arrow" />
          </button>
          <button onClick={() => onReminder()} className="quick-action">
            <span className="action-icon honey">
              <Bell size={20} />
            </span>
            <div>
              <strong>Set a reminder</strong>
              <span>Never miss a deadline</span>
            </div>
            <ArrowUpRight size={16} className="action-arrow" />
          </button>
          <button onClick={onMemory} className="quick-action">
            <span className="action-icon sage">
              <Brain size={20} />
            </span>
            <div>
              <strong>Remember something</strong>
              <span>Keep useful details close</span>
            </div>
            <ArrowUpRight size={16} className="action-arrow" />
          </button>
        </div>
      </section>

      <div className="dashboard-columns">
        <div className="dashboard-main-column">
          <section className="panel recent-panel">
            <div className="panel-header">
              <h2>
                <MessageSquare size={17} />
                Recent conversations
              </h2>
              <Link href="/chat" className="text-link">
                View all <ArrowRight size={14} />
              </Link>
            </div>
            {data.conversations.length ? (
              <div className="conversation-list">
                {data.conversations.slice(0, 3).map((c, i) => (
                  <button
                    className="conversation-row"
                    key={c.id}
                    onClick={() => onOpenConversation(c.id)}
                  >
                    <span
                      className={`conversation-icon conversation-color-${i % 3}`}
                    >
                      <MessageSquare size={17} />
                    </span>
                    <div className="conversation-copy">
                      <strong>{c.title}</strong>
                      <span>
                        {i === 0
                          ? "A little planning goes a long way"
                          : i === 1
                            ? "Bringing your next idea to life"
                            : "Space for your everyday thoughts"}
                      </span>
                    </div>
                    <span className="row-date">{dayLabel(c.updatedAt)}</span>
                    <ChevronRight size={16} className="row-chevron" />
                  </button>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<MessageSquare size={22} />}
                imageSrc="/assets/art/thinking-cat.gif"
                imageAlt="Curious cat thinking of a new question"
                title="Your next good idea starts here"
                description="Start a conversation and it will stay organized right here."
                action={
                  <button className="small-button" onClick={() => startChat()}>
                    New conversation <Plus size={14} />
                  </button>
                }
              />
            )}
          </section>

          <section className="panel documents-panel">
            <div className="panel-header">
              <h2>
                <FileText size={17} />
                Your documents
              </h2>
              <Link href="/documents" className="text-link">
                View all <ArrowRight size={14} />
              </Link>
            </div>
            <div className="dashboard-documents-wrap">
              <div className="dashboard-documents">
                {data.documents.slice(0, 2).map(d => (
                  <button
                    key={d.id}
                    onClick={() => onDocument(d)}
                    className="mini-document"
                  >
                    <span className={`file-badge ${d.type.toLowerCase()}`}>
                      {d.type.toUpperCase()}
                    </span>
                    <div className="mini-doc-copy">
                      <strong>{d.name}</strong>
                      <span>
                        {formatBytes(d.size)} ·{" "}
                        {d.pages ? `${d.pages} pages` : "Ready to explore"}
                      </span>
                    </div>
                    <ArrowUpRight size={15} className="action-arrow" />
                  </button>
                ))}
                <button className="upload-document-tile" onClick={onUpload}>
                  <span className="upload-tile-plus">
                    <Plus size={18} />
                  </span>
                  <strong>Add a document</strong>
                  <small>PDF, DOCX, TXT or image up to 10 MB</small>
                </button>
              </div>
              <Link href="/documents" className="docs-shelf-art" aria-label="Open document library">
                <img
                  src="/assets/art/bunny-reading.jpg"
                  alt="Cozy bunny reading stacked books"
                />
                <span>Reading shelf</span>
              </Link>
            </div>
          </section>
        </div>

        <aside className="dashboard-context-column">
          <section className="panel day-panel">
            <div className="panel-header">
              <h2>
                <Sun size={17} />A little progress
              </h2>
              <span className="today-pill">Today</span>
            </div>
            <div className="day-progress">
              <div
                className="progress-circle"
                style={{
                  background: `conic-gradient(var(--brand) ${percentage}%, var(--progress-track) 0)`,
                }}
              >
                <span>
                  {completed}
                  <small>of {today.length}</small>
                </span>
              </div>
              <div className="progress-copy">
                <strong>You’re making space.</strong>
                <p>
                  {completed
                    ? `${completed} reminder${completed > 1 ? "s" : ""} completed today.`
                    : "One small step is all it takes."}
                </p>
                <span className="progress-note">
                  <span className="progress-dot" />
                  {upcoming.length} upcoming reminder
                  {upcoming.length !== 1 ? "s" : ""}
                </span>
              </div>
              <div className="progress-panda">
                <img
                  src="/assets/art/winking-panda.jpg"
                  alt="Cheerful winking panda companion"
                />
              </div>
            </div>
          </section>

          <section className="panel reminders-panel">
            <div className="panel-header">
              <h2>
                <Bell size={17} />
                Coming up
              </h2>
              <button
                className="icon-button"
                onClick={() => onReminder()}
                aria-label="Add reminder"
              >
                <Plus size={17} />
              </button>
            </div>
            <div className="upcoming-list">
              {upcoming.slice(0, 3).map((r, i) => (
                <div className="upcoming-item" key={r.id}>
                  <button
                    className="reminder-checkbox"
                    onClick={() => w.completeReminder(r.id, true)}
                    aria-label={`Complete ${r.title}`}
                  />
                  <button
                    className="reminder-content"
                    onClick={() => onReminder(r)}
                  >
                    <strong>{r.title}</strong>
                    <span className={i === 0 ? "time-accent" : ""}>
                      <Clock3 size={12} />
                      {dayLabel(r.dueAt)} · {timeLabel(r.dueAt)}
                      {r.recurrence !== "none" && (
                        <span className="recurrence-tiny">{r.recurrence}</span>
                      )}
                    </span>
                  </button>
                </div>
              ))}
              {!upcoming.length && (
                <div className="quiet-empty-card">
                  <img
                    src="/assets/art/cozy-rest-cat.jpg"
                    alt="Resting cat enjoying a calm schedule"
                  />
                  <p className="quiet-empty">
                    Nothing due soon. Add a reminder whenever something comes up.
                  </p>
                </div>
              )}
            </div>
            <Link href="/reminders" className="reminder-footer">
              See all reminders <ArrowRight size={14} />
            </Link>
          </section>
        </aside>
      </div>

      <section className="dashboard-composer-card">
        <div className="dashboard-composer-inner">
          <div className="assistant-hint">
            <span className="tiny-spark">
              <Sparkles size={13} />
            </span>
            <strong>Your assistant is right here.</strong>
            <span>Ask a question, search the web, or dictate with voice.</span>
          </div>
          <Composer
            compact
            attachments={quickAttachments}
            onAddFiles={addQuickFiles}
            onRemoveAttachment={removeQuickAttachment}
            attachmentError={quickError}
            onClearAttachmentError={() => setQuickError(null)}
            onSend={(text, web) => {
              const staged = [...quickAttachments];
              setQuickAttachments([]);
              startChat(text, false, undefined, web, staged);
            }}
            placeholder="Ask MindMate anything…"
          />
          <p className="composer-footnote">
            <ShieldCheck size={12} /> Your space is private. You’re always in
            control of what MindMate remembers.
          </p>
        </div>
        <div className="composer-peeking-art" aria-hidden="true">
          <img
            src="/assets/art/peeking-friends.jpg"
            alt=""
          />
        </div>
      </section>
    </div>
  );
}
