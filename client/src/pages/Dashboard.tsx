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
  Check,
  ChevronRight,
  Clock3,
  ShieldCheck,
  Upload,
  Globe2,
  CalendarDays,
} from "lucide-react";
import { Link } from "wouter";
import type { WorkspaceController } from "@/lib/useWorkspace";
import {
  dayLabel,
  timeLabel,
  formatBytes,
  type DocumentItem,
  type Reminder,
} from "@/lib/workspace";
import { BrandMark, Composer, EmptyState } from "@/components/mindmate/ui";

export type DashboardProps = {
  w: WorkspaceController;
  startChat: (
    prompt?: string,
    all?: boolean,
    docId?: string,
    web?: boolean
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
      <div className="page-heading">
        <div>
          <div className="greeting-eyebrow">
            <Sun size={15} /> A LITTLE CLARITY, EVERY DAY
          </div>
          <h1>
            {greeting}, {firstName}
            <span className="heading-dot">.</span>
          </h1>
          <p>Your thoughts, plans, and information. Beautifully connected.</p>
        </div>
        <span className="personal-space">
          <ShieldCheck size={14} />
          {w.isSample ? "Your sample space" : "Your private space"}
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
            Connect the dots across your chats, documents,
            <br className="desktop-break" /> memories, and reminders. Just ask.
          </p>
          <button
            className="primary-button"
            onClick={() =>
              startChat("What do I need to complete this week?", true)
            }
          >
            What’s on my plate this week? <ArrowUpRight size={16} />
          </button>
        </div>
        <div className="knowledge-orbit" aria-hidden="true">
          <div className="orbit-circle orbit-outer" />
          <div className="orbit-circle orbit-inner" />
          <div className="orb-glow" />
          <div className="orbit-center">
            <BrandMark />
          </div>
          <div className="orbit-node orbit-doc">
            <FileText size={17} />
            <span>Documents</span>
          </div>
          <div className="orbit-node orbit-memory">
            <Brain size={17} />
            <span>Memories</span>
          </div>
          <div className="orbit-node orbit-chats">
            <MessageSquare size={17} />
            <span>Conversations</span>
          </div>
          <div className="orbit-node orbit-reminders">
            <Bell size={17} />
            <span>Reminders</span>
          </div>
          <span className="orbit-dot dot-a" />
          <span className="orbit-dot dot-b" />
          <span className="orbit-dot dot-c" />
        </div>
        <span className="feature-tag">
          <span />
          PERSONAL INTELLIGENCE
        </span>
      </section>
      <section className="quick-section">
        <div className="section-heading">
          <h2>A good place to start</h2>
          <span>Little actions. A lighter mind.</span>
        </div>
        <div className="quick-actions">
          <button onClick={() => startChat()} className="quick-action">
            <span className="action-icon purple">
              <MessageSquare size={20} />
            </span>
            <div>
              <strong>Start a conversation</strong>
              <span>Think it through together</span>
            </div>
            <ArrowUpRight size={16} />
          </button>
          <button onClick={onUpload} className="quick-action">
            <span className="action-icon blue">
              <Upload size={20} />
            </span>
            <div>
              <strong>Upload a document</strong>
              <span>Turn information into insight</span>
            </div>
            <ArrowUpRight size={16} />
          </button>
          <button onClick={() => onReminder()} className="quick-action">
            <span className="action-icon peach">
              <Bell size={20} />
            </span>
            <div>
              <strong>Set a reminder</strong>
              <span>Make room for what matters</span>
            </div>
            <ArrowUpRight size={16} />
          </button>
          <button onClick={onMemory} className="quick-action">
            <span className="action-icon sage">
              <Brain size={20} />
            </span>
            <div>
              <strong>Remember something</strong>
              <span>Keep the useful things close</span>
            </div>
            <ArrowUpRight size={16} />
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
                      className={`conversation-icon conversation-color-${i}`}
                    >
                      <MessageSquare size={18} />
                    </span>
                    <div>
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
                    <ChevronRight size={16} />
                  </button>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<MessageSquare size={22} />}
                title="Your next good idea starts here"
                description="Start a conversation and it will be saved here."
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
                  <div>
                    <strong>{d.name}</strong>
                    <span>
                      {formatBytes(d.size)} <i />{" "}
                      {d.pages ? `${d.pages} pages` : "Ready to explore"}
                    </span>
                  </div>
                  <ArrowUpRight size={15} />
                </button>
              ))}
              <button className="upload-document-tile" onClick={onUpload}>
                <span>
                  <Plus size={17} />
                </span>
                <strong>Add a document</strong>
                <small>PDF, DOCX or TXT</small>
              </button>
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
                  background: `conic-gradient(var(--iris) ${percentage}%, var(--progress-track) 0)`,
                }}
              >
                <span>
                  {completed}
                  <small>of {today.length}</small>
                </span>
              </div>
              <div>
                <strong>You’re making space.</strong>
                <p>
                  {completed
                    ? `${completed} reminder${completed > 1 ? "s" : ""} completed today.`
                    : "One small step is all it takes."}
                </p>
                <span className="progress-note">
                  <span />
                  {upcoming.length} upcoming reminder
                  {upcoming.length !== 1 ? "s" : ""}
                </span>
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
                    <span className={i === 0 ? "time-purple" : ""}>
                      <Clock3 size={11} />
                      {dayLabel(r.dueAt)} · {timeLabel(r.dueAt)}
                      {r.recurrence !== "none" && (
                        <span className="recurrence-tiny">{r.recurrence}</span>
                      )}
                    </span>
                  </button>
                </div>
              ))}
              {!upcoming.length && (
                <p className="quiet-empty">
                  Nothing on your mind? Add a reminder and let MindMate keep
                  track.
                </p>
              )}
            </div>
            <Link href="/reminders" className="reminder-footer">
              See all reminders <ArrowRight size={14} />
            </Link>
          </section>
        </aside>
      </div>
      <div className="dashboard-composer">
        <div className="assistant-hint">
          <span className="tiny-spark">
            <Sparkles size={12} />
          </span>
          <strong>Your assistant is right here.</strong>
          <span>What’s on your mind?</span>
        </div>
        <Composer
          compact
          onSend={(text, web) => startChat(text, false, undefined, web)}
          onUpload={onUpload}
          placeholder="Ask MindMate anything…"
        />
        <p className="composer-footnote">
          <ShieldCheck size={11} /> Your space is private. You’re always in
          control of what MindMate remembers.
        </p>
      </div>
    </div>
  );
}
