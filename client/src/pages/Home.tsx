import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Brain,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  FileText,
  HelpCircle,
  LayoutDashboard,
  Loader2,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  X,
  Download,
  LockKeyhole,
} from "lucide-react";
import { toast } from "sonner";
import Dashboard from "./Dashboard";
import {
  ChatPage,
  DocumentsPage,
  MemoryPage,
  RemindersPage,
  SettingsPage,
  HelpPage,
} from "./WorkspaceViews";
import {
  BrandMark,
  EmptyState,
  Modal,
  SourceIcon,
  AuthenticatedImage,
} from "@/components/mindmate/ui";
import { useTheme } from "@/contexts/ThemeContext";
import { authRequestHeaders, useWorkspace } from "@/lib/useWorkspace";
import {
  dayLabel,
  timeLabel,
  formatBytes,
  isImageExtension,
  validateAttachmentFile,
  ACCEPTED_FILE_INPUT,
  type ChatAttachment,
  type PendingAttachment,
  type Memory,
  type Reminder,
  type DocumentItem,
  type Source,
} from "@/lib/workspace";
import { startLogin } from "@/const";

const nav = [
  { path: "/", label: "Dashboard", icon: LayoutDashboard },
  { path: "/chat", label: "AI Chat", icon: MessageSquare },
  { path: "/documents", label: "Documents", icon: FileText },
  { path: "/memory", label: "Smart Memory", icon: Brain },
  { path: "/reminders", label: "Reminders", icon: Bell },
];

function localDateValue(date: Date) {
  const d = new Date(date);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export default function Home() {
  const w = useWorkspace();
  const [path, navigate] = useLocation();
  const { theme, toggleTheme } = useTheme();
  const [mobile, setMobile] = useState(false);
  const [login, setLogin] = useState(false);
  const [notifications, setNotifications] = useState(false);
  const [profileMenu, setProfileMenu] = useState(false);
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const searchWrapRef = useRef<HTMLDivElement>(null);
  const profileWrapRef = useRef<HTMLDivElement>(null);

  const [memoryForm, setMemoryForm] = useState<{
    id?: string;
    content: string;
    category: string;
  } | null>(null);
  const [reminderForm, setReminderForm] = useState<{
    id?: string;
    title: string;
    dueAt: string;
    recurrence: "none" | "daily" | "weekly";
  } | null>(null);
  const [document, setDocument] = useState<DocumentItem | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const [initialMessage, setInitialMessage] = useState(() => {
    try {
      return sessionStorage.getItem("mindmate-pending-prompt") || "";
    } catch {
      return "";
    }
  });
  const [initialAll, setInitialAll] = useState(
    () => sessionStorage.getItem("mindmate-pending-all") === "true"
  );
  const [queued, setQueued] = useState<{
    text: string;
    all: boolean;
    web: boolean;
    docs: string[];
    pendingFiles?: PendingAttachment[];
  } | null>(null);
  const notified = useRef(new Set<string>());

  const title =
    nav.find(n => n.path === path)?.label ||
    (path === "/settings" ? "Settings" : "Help & Support");
  const name = w.data.preferences.name || w.auth.user?.name || "Your workspace";
  const initials = name
    .split(" ")
    .map(n => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const unread = w.data.notifications.filter(n => !n.read);

  useEffect(() => {
    setMobile(false);
    setProfileMenu(false);
    window.scrollTo(0, 0);
    window.document.title = `${title} · MindMate AI`;
  }, [path, title]);

  useEffect(() => {
    const closeOutside = (e: MouseEvent) => {
      if (
        searchWrapRef.current &&
        !searchWrapRef.current.contains(e.target as Node)
      ) {
        setSearchOpen(false);
      }
      if (
        profileWrapRef.current &&
        !profileWrapRef.current.contains(e.target as Node)
      ) {
        setProfileMenu(false);
      }
    };
    window.addEventListener("mousedown", closeOutside);
    return () => window.removeEventListener("mousedown", closeOutside);
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        searchRef.current?.focus();
        setSearchOpen(true);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "j") {
        e.preventDefault();
        startChat();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [w.auth.user]);

  useEffect(() => {
    if (!queued) return;
    const current = queued;
    setQueued(null);
    w.send(
      current.text,
      current.web,
      current.all,
      current.docs,
      false,
      current.pendingFiles || []
    ).then(ok => {
      if (!ok) setInitialMessage(current.text);
    });
  }, [queued]);

  useEffect(() => {
    if (w.isSample) return;
    for (const n of unread) {
      if (!notified.current.has(n.id)) {
        notified.current.add(n.id);
        if (
          typeof Notification !== "undefined" &&
          Notification.permission === "granted"
        ) {
          try {
            new Notification(n.title, {
              body: n.body,
              icon: "/mindmate-logo.svg",
            });
          } catch {
            toast(n.title, { description: n.body });
          }
        }
      }
    }
  }, [w.data.notifications, w.isSample]);

  useEffect(() => {
    if (w.auth.user && sessionStorage.getItem("mindmate-pending-prompt")) {
      navigate("/chat");
      setInitialMessage(
        sessionStorage.getItem("mindmate-pending-prompt") || ""
      );
    }
  }, [w.auth.user?.id]);

  const requirePersonal = () => {
    if (!w.auth.user) {
      setLogin(true);
      return false;
    }
    w.switchPersonal();
    return true;
  };

  const startChat = (
    prompt?: string,
    all = false,
    docId?: string,
    web = false,
    pendingFiles: PendingAttachment[] = []
  ) => {
    if (w.pending) {
      toast.info("Let MindMate finish this thought first.");
      return;
    }
    navigate("/chat");
    w.newChat();
    setInitialMessage(prompt || "");
    setInitialAll(all);
    if (prompt || pendingFiles.length > 0) {
      if (!requirePersonal()) {
        sessionStorage.setItem("mindmate-pending-all", String(all));
        return;
      }
      setInitialMessage("");
      setQueued({
        text: prompt || "",
        all,
        web,
        docs: docId ? [docId] : [],
        pendingFiles,
      });
    }
  };

  const sendChat = async (
    text: string,
    web: boolean,
    all: boolean,
    pendingFiles: PendingAttachment[] = []
  ) => {
    if (!requirePersonal()) {
      setInitialMessage(text);
      return false;
    }
    setInitialMessage("");
    sessionStorage.removeItem("mindmate-pending-prompt");
    const ok = await w.send(text, web, all, [], false, pendingFiles);
    if (!ok) setInitialMessage(text);
    return ok;
  };

  const openAttachment = (att: ChatAttachment) => {
    const existing = w.data.documents.find(d => d.id === att.id);
    if (existing) {
      setDocument(existing);
      return;
    }
    setDocument({
      id: att.id,
      name: att.name,
      type: att.type,
      mimeType: att.mimeType,
      isImage: att.isImage,
      size: att.size,
      pages: att.pages,
      summary: null,
      createdAt: new Date(),
    });
  };

  const openChat = (id: string) => {
    if (w.pending) {
      toast.info("Let MindMate finish this thought first.");
      return;
    }
    if (w.isSample) {
      const c = w.data.conversations.find(c => c.id === id);
      startChat(c?.title);
      return;
    }
    navigate("/chat");
    w.openConversation(id);
  };

  const onMemory = (m?: Memory) =>
    setMemoryForm(
      m
        ? { id: m.id, content: m.content, category: m.category }
        : { content: "", category: "Preference" }
    );

  const onReminder = (r?: Reminder) => {
    const d = new Date();
    d.setHours(d.getHours() + 1);
    setReminderForm(
      r
        ? {
            id: r.id,
            title: r.title,
            dueAt: localDateValue(r.dueAt),
            recurrence: r.recurrence,
          }
        : { title: "", dueAt: localDateValue(d), recurrence: "none" }
    );
  };

  const upload = () => {
    if (!requirePersonal()) return;
    fileInput.current?.click();
  };

  const uploadFiles = async (files: FileList) => {
    if (!requirePersonal()) return;
    setUploading(true);
    try {
      for (const file of Array.from(files).slice(0, 5)) {
        const check = validateAttachmentFile(file);
        if (!check.ok) {
          toast.error(check.error);
          continue;
        }
        await w.uploadDocumentFile(file);
        toast.success(`${file.name} is ready to explore.`);
      }
      await w.refresh();
    } catch (e: any) {
      toast.error(
        e.message || "The document couldn't be uploaded. Please try again."
      );
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const downloadDocument = async (d: DocumentItem) => {
    if (w.isSample) {
      const blob = new Blob([d.summary || "Sample document"], {
        type: "text/plain",
      });
      const url = URL.createObjectURL(blob);
      const a = window.document.createElement("a");
      a.href = url;
      a.download = `sample-${d.name}.txt`;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }
    try {
      const response = await fetch(`/api/documents/${d.id}/download`, {
        headers: authRequestHeaders(),
        credentials: "include",
      });
      if (!response.ok) throw new Error("This document couldn't be downloaded");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = window.document.createElement("a");
      a.href = url;
      a.download = d.name;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const openSource = (source: Source) => {
    if (source.url) {
      try {
        const url = new URL(source.url);
        if (["https:", "http:"].includes(url.protocol))
          window.open(url.href, "_blank", "noopener,noreferrer");
      } catch {
        toast.error("This source link is unavailable");
      }
      return;
    }
    if (source.type === "document") {
      const d = w.data.documents.find(d => d.id === source.id);
      if (d) setDocument(d);
      else navigate("/documents");
    } else if (source.type === "memory") navigate("/memory");
    else if (source.type === "reminder") navigate("/reminders");
    else if (source.type === "conversation" && source.id) openChat(source.id);
  };

  const results = search.trim()
    ? [
        ...w.data.conversations.map(c => ({
          id: c.id,
          title: c.title,
          type: "conversation",
        })),
        ...w.data.documents.map(d => ({
          id: d.id,
          title: d.name,
          type: "document",
        })),
        ...w.data.memories.map(m => ({
          id: m.id,
          title: m.content,
          type: "memory",
        })),
        ...w.data.reminders.map(r => ({
          id: r.id,
          title: r.title,
          type: "reminder",
        })),
      ]
        .filter(r => r.title.toLowerCase().includes(search.toLowerCase()))
        .slice(0, 8)
    : [];

  return (
    <div className="app-shell">
      {mobile && (
        <div className="sidebar-overlay" onClick={() => setMobile(false)} />
      )}
      <aside className={`sidebar ${mobile ? "mobile-open" : ""}`}>
        <div className="sidebar-top-row">
          <Link href="/" className="brand">
            <BrandMark />
            <span>
              MindMate<span className="brand-ai">AI</span>
            </span>
          </Link>
          <button
            className="icon-button sidebar-close-mobile"
            onClick={() => setMobile(false)}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <button
          className="sidebar-new-chat"
          onClick={() => {
            startChat();
            setMobile(false);
          }}
        >
          <Plus size={16} />
          <span>New conversation</span>
          <kbd>⌘J</kbd>
        </button>

        <div className="sidebar-label">YOUR WORKSPACE</div>
        <nav>
          {nav.map(n => (
            <Link
              href={n.path}
              key={n.path}
              className={`nav-link ${path === n.path ? "active" : ""}`}
            >
              <n.icon size={18} />
              <span>{n.label}</span>
              {n.path === "/memory" && <span className="nav-ai-dot" />}
              {n.path === "/reminders" &&
                w.data.reminders.filter(r => !r.completed).length > 0 && (
                  <span className="nav-count">
                    {w.data.reminders.filter(r => !r.completed).length}
                  </span>
                )}
            </Link>
          ))}
        </nav>

        <div className="sidebar-personal-card">
          <div className="sidebar-card-art">
            <img
              src="/assets/art/bear-notebook.jpg"
              alt="Bear and dino holding a notebook"
            />
          </div>
          <h3>A little more you.</h3>
          <p>
            Save preferences, goals, and notes so MindMate feels thoughtfully
            yours.
          </p>
          <Link href="/memory">
            Explore smart memory
            <ArrowUpRight size={14} />
          </Link>
        </div>

        <div className="sidebar-bottom">
          <Link
            href="/settings"
            className={`nav-link ${path === "/settings" ? "active" : ""}`}
          >
            <Settings size={18} />
            <span>Settings</span>
          </Link>
          <Link
            href="/help"
            className={`nav-link ${path === "/help" ? "active" : ""}`}
          >
            <HelpCircle size={18} />
            <span>Help & support</span>
            <ArrowUpRight size={13} className="nav-trailing" />
          </Link>
          <div className="sidebar-divider" />
          <div className="profile-area" ref={profileWrapRef}>
            <button
              className="profile-button"
              onClick={() => setProfileMenu(!profileMenu)}
            >
              <span className="avatar">{initials}</span>
              <span className="profile-meta">
                <strong>{name}</strong>
                <small>
                  {w.isSample ? "Sample workspace" : "Personal workspace"}
                </small>
              </span>
              <ChevronDown size={15} />
            </button>
            {profileMenu && (
              <div className="profile-popover">
                <button
                  onClick={() => {
                    if (!w.switchPersonal()) setLogin(true);
                    setProfileMenu(false);
                  }}
                >
                  <LockKeyhole size={14} />
                  Your private workspace
                </button>
                <button
                  onClick={() => {
                    w.setIsSample(true);
                    setProfileMenu(false);
                  }}
                >
                  <Sparkles size={14} />
                  Explore sample workspace
                </button>
                <Link href="/settings" onClick={() => setProfileMenu(false)}>
                  <Settings size={14} />
                  Profile & preferences
                </Link>
              </div>
            )}
          </div>
        </div>
      </aside>

      <div className="workspace-shell">
        <header className="topbar">
          <div className="topbar-page">
            <button
              className="icon-button mobile-menu"
              onClick={() => setMobile(!mobile)}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            <span className="breadcrumb-icon">
              {(() => {
                const Icon =
                  nav.find(n => n.path === path)?.icon ||
                  (path === "/help" ? HelpCircle : Settings);
                return <Icon size={16} />;
              })()}
            </span>
            <span className="topbar-title">{title}</span>
            <ChevronRight size={13} className="breadcrumb-chevron" />
            <small className="topbar-sub">Your workspace</small>
          </div>

          <div className="topbar-tools">
            <div className="global-search" ref={searchWrapRef}>
              <Search size={15} />
              <input
                ref={searchRef}
                value={search}
                onFocus={() => setSearchOpen(true)}
                onChange={e => {
                  setSearch(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search your space…"
                aria-label="Search your workspace"
              />
              <kbd>⌘K</kbd>
              {searchOpen && search && (
                <div className="search-results">
                  <div className="search-results-heading">
                    <span>IN YOUR WORKSPACE</span>
                    <button
                      onClick={() => setSearchOpen(false)}
                      aria-label="Close search"
                    >
                      <X size={14} />
                    </button>
                  </div>
                  {results.length ? (
                    results.map(r => (
                      <button
                        key={`${r.type}-${r.id}`}
                        className="search-result-row"
                        onClick={() => {
                          openSource(r);
                          setSearchOpen(false);
                          setSearch("");
                        }}
                      >
                        <SourceIcon type={r.type} />
                        <span>{r.title}</span>
                        <small>{r.type}</small>
                      </button>
                    ))
                  ) : (
                    <p className="search-empty">
                      No matches. Try a different keyword.
                    </p>
                  )}
                </div>
              )}
            </div>

            <button
              className="topbar-date"
              onClick={() => navigate("/reminders")}
            >
              <CalendarDays size={14} />
              <span>
                {new Date().toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                })}
              </span>
            </button>
            <span className="utility-divider" />
            <button
              className="icon-button theme-button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
              title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
            >
              {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
            </button>
            <button
              className="icon-button notification-button"
              onClick={() => setNotifications(true)}
              aria-label="View notifications"
              title="Notifications"
            >
              <Bell size={18} />
              {unread.length > 0 && <span className="notif-badge-dot" />}
            </button>
            <button
              className="topbar-avatar"
              onClick={() => navigate("/settings")}
              aria-label="Open profile"
              title="Profile & settings"
            >
              {initials}
            </button>
          </div>
        </header>

        <main className="main-canvas">
          {w.isSample && (
            <div className="sample-workspace-indicator">
              <div className="sample-indicator-left">
                <img
                  src="/assets/art/winking-panda.jpg"
                  alt=""
                  className="sample-avatar-thumb"
                />
                <span>
                  <strong>Sample workspace</strong>
                  <small> · Exploring example notes & reminders</small>
                </span>
              </div>
              <button
                className="sample-cta-btn"
                onClick={() => {
                  if (!w.switchPersonal()) setLogin(true);
                }}
              >
                Make it yours
                <ArrowRight size={13} />
              </button>
            </div>
          )}

          {!w.isSample && w.query.isLoading ? (
            <div className="workspace-loading">
              <BrandMark />
              <Loader2 className="animate-spin" size={24} />
              <p>Making room for your information…</p>
            </div>
          ) : !w.isSample && w.query.error ? (
            <div className="panel">
              <EmptyState
                icon={<ShieldCheck size={24} />}
                title="Your workspace needs a moment"
                description={
                  w.query.error.message ||
                  "Please sign in or retry loading your private information."
                }
                action={
                  <div className="empty-actions">
                    <button
                      className="primary-button"
                      onClick={() => w.query.refetch()}
                    >
                      Try again
                    </button>
                    <button
                      className="outline-button"
                      onClick={() => setLogin(true)}
                    >
                      Sign in
                    </button>
                  </div>
                }
              />
            </div>
          ) : (
            <>
              {path === "/" && (
                <Dashboard
                  w={w}
                  startChat={startChat}
                  onOpenConversation={openChat}
                  onUpload={upload}
                  onReminder={onReminder}
                  onDocument={setDocument}
                  onMemory={() => onMemory()}
                />
              )}
              {path === "/chat" && (
                <ChatPage
                  w={w}
                  initialValue={initialMessage}
                  initialAll={initialAll}
                  onSend={sendChat}
                  onOpen={openChat}
                  onSource={openSource}
                  onOpenAttachment={openAttachment}
                />
              )}
              {path === "/documents" && (
                <DocumentsPage
                  w={w}
                  onUpload={upload}
                  onDocument={setDocument}
                  onDrop={uploadFiles}
                />
              )}
              {path === "/memory" && <MemoryPage w={w} onMemory={onMemory} />}
              {path === "/reminders" && (
                <RemindersPage w={w} onReminder={onReminder} />
              )}
              {path === "/settings" && (
                <SettingsPage w={w} onLogin={() => setLogin(true)} />
              )}
              {path === "/help" && (
                <HelpPage w={w} onLogin={() => setLogin(true)} />
              )}
            </>
          )}
        </main>

        <footer className="workspace-footer">
          <span className="footer-brand">
            <BrandMark small />A calmer mind. A clearer day.
          </span>
          <span>MindMate AI · Made for your everyday.</span>
        </footer>
      </div>

      <input
        ref={fileInput}
        type="file"
        multiple
        accept={ACCEPTED_FILE_INPUT}
        className="hidden"
        onChange={e => {
          if (e.target.files) uploadFiles(e.target.files);
        }}
      />

      {login && (
        <Modal
          title="A space that’s truly yours."
          subtitle="Sign in securely to chat with real Gemini, upload your own documents, and keep your memories and reminders private across visits."
          heroImage="/assets/art/welcome-wave.jpg"
          heroAlt="Friendly MindMate companion welcoming you"
          onClose={() => setLogin(false)}
        >
          <div className="login-benefits">
            <span>
              <ShieldCheck size={17} />
              Private, database-backed workspace
            </span>
            <span>
              <Sparkles size={17} />
              Real Gemini & live web search
            </span>
            <span>
              <Brain size={17} />
              Memory & reminders you control
            </span>
          </div>
          <button
            className="primary-button full-width"
            onClick={() => {
              localStorage.setItem("mindmate-workspace-mode", "personal");
              if (initialMessage)
                sessionStorage.setItem(
                  "mindmate-pending-prompt",
                  initialMessage
                );
              startLogin();
            }}
          >
            Continue securely with Manus
            <ArrowRight size={16} />
          </button>
          <p className="login-note">
            New here? Your account is created automatically during sign-in.
            <br />
            Password recovery is managed securely by the sign-in provider.
          </p>
          <button
            className="subtle-button full-width"
            onClick={() => {
              w.setIsSample(true);
              setLogin(false);
            }}
          >
            Keep exploring the sample workspace
          </button>
        </Modal>
      )}

      {notifications && (
        <Modal
          title="Your gentle nudges."
          subtitle={
            w.isSample
              ? "Sample mode has no live notifications. Switch to your private workspace to receive real reminder alerts."
              : "A calm inbox of the reminders you scheduled."
          }
          onClose={() => setNotifications(false)}
        >
          {w.data.notifications.length ? (
            <div className="notification-list">
              {w.data.notifications.map(n => (
                <button
                  className={`notification-item ${n.read ? "read" : ""}`}
                  key={n.id}
                  onClick={() => w.readNotification(n.id)}
                >
                  <span className="action-icon honey">
                    <Bell size={18} />
                  </span>
                  <div className="notif-copy">
                    <strong>{n.title}</strong>
                    <p>{n.body}</p>
                    <small>
                      {dayLabel(n.createdAt)} · {timeLabel(n.createdAt)}
                    </small>
                  </div>
                  {!n.read && <span className="unread-dot" />}
                </button>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Bell size={24} />}
              imageSrc="/assets/art/cozy-rest-cat.jpg"
              imageAlt="Sleepy tabby cat resting peacefully"
              title="A little quiet is a good thing."
              description="Your reminder notifications will appear right here when they are due."
            />
          )}
          <Link
            href="/settings"
            className="outline-button full-width"
            onClick={() => setNotifications(false)}
          >
            Notification preferences
            <ArrowRight size={14} />
          </Link>
        </Modal>
      )}

      {memoryForm && (
        <Modal
          title={
            memoryForm.id
              ? "A little update to your memory."
              : "Something worth remembering."
          }
          subtitle="You choose what MindMate knows. Save a useful detail, preference, or goal."
          onClose={() => setMemoryForm(null)}
        >
          <form
            onSubmit={async e => {
              e.preventDefault();
              if (await w.saveMemory(memoryForm)) setMemoryForm(null);
            }}
          >
            <label className="field-label">
              What would you like to remember?
            </label>
            <textarea
              className="form-input form-textarea"
              value={memoryForm.content}
              maxLength={1500}
              rows={4}
              required
              placeholder="For example: I prefer short answers with practical next steps."
              onChange={e =>
                setMemoryForm({ ...memoryForm, content: e.target.value })
              }
            />
            <label className="field-label">Category</label>
            <select
              className="form-input"
              value={memoryForm.category}
              onChange={e =>
                setMemoryForm({ ...memoryForm, category: e.target.value })
              }
            >
              {[
                "Preference",
                "Goal",
                "About me",
                "Interest",
                "Conversation",
              ].map(c => (
                <option key={c}>{c}</option>
              ))}
            </select>
            {w.isSample && (
              <p className="form-note">
                This change is saved only in the local sample workspace.
              </p>
            )}
            <div className="modal-actions">
              <button
                type="button"
                className="outline-button"
                onClick={() => setMemoryForm(null)}
              >
                Cancel
              </button>
              <button type="submit" className="primary-button">
                <Brain size={15} />
                Save memory
              </button>
            </div>
          </form>
        </Modal>
      )}

      {reminderForm && (
        <Modal
          title={
            reminderForm.id
              ? "A thoughtful adjustment."
              : "Let it off your mind."
          }
          subtitle="Tell us what matters and when. We'll keep track of it for you."
          onClose={() => setReminderForm(null)}
        >
          <form
            onSubmit={async e => {
              e.preventDefault();
              if (
                await w.saveReminder({
                  ...reminderForm,
                  dueAt: new Date(reminderForm.dueAt).toISOString(),
                })
              )
                setReminderForm(null);
            }}
          >
            <label className="field-label">
              What should we remind you about?
            </label>
            <input
              className="form-input"
              value={reminderForm.title}
              maxLength={200}
              required
              placeholder="Review the project proposal"
              onChange={e =>
                setReminderForm({ ...reminderForm, title: e.target.value })
              }
            />
            <div className="form-two-column">
              <div>
                <label className="field-label">Date & time</label>
                <input
                  className="form-input"
                  type="datetime-local"
                  value={reminderForm.dueAt}
                  required
                  onChange={e =>
                    setReminderForm({ ...reminderForm, dueAt: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="field-label">Repeat</label>
                <select
                  className="form-input"
                  value={reminderForm.recurrence}
                  onChange={e =>
                    setReminderForm({
                      ...reminderForm,
                      recurrence: e.target.value as any,
                    })
                  }
                >
                  <option value="none">Doesn't repeat</option>
                  <option value="daily">Every day</option>
                  <option value="weekly">Every week</option>
                </select>
              </div>
            </div>
            <p className="form-note">
              {w.isSample
                ? "This reminder stays in your local sample workspace."
                : "Times use your local timezone. Enable browser notifications in Settings for alerts."}
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="outline-button"
                onClick={() => setReminderForm(null)}
              >
                Cancel
              </button>
              <button type="submit" className="primary-button">
                <Bell size={15} />
                Confirm reminder
              </button>
            </div>
          </form>
        </Modal>
      )}

      {w.reminderDraft && (
        <Modal
          title="Shall I keep track of that?"
          subtitle="MindMate interpreted this reminder. Please confirm the date and time before saving."
          onClose={() => w.setReminderDraft(null)}
        >
          <div className="reminder-confirm-card">
            <Bell size={20} />
            <div>
              <strong>{w.reminderDraft.title}</strong>
              <p>
                {new Date(w.reminderDraft.dueAt).toLocaleString()} ·{" "}
                {w.reminderDraft.recurrence === "none"
                  ? "One time"
                  : w.reminderDraft.recurrence}
              </p>
            </div>
          </div>
          <div className="modal-actions">
            <button
              className="outline-button"
              onClick={() => {
                const draft = w.reminderDraft;
                if (draft)
                  setReminderForm({
                    ...draft,
                    dueAt: localDateValue(new Date(draft.dueAt)),
                  });
                w.setReminderDraft(null);
              }}
            >
              Edit details
            </button>
            <button
              className="primary-button"
              onClick={async () => {
                if (w.reminderDraft && (await w.saveReminder(w.reminderDraft)))
                  w.setReminderDraft(null);
              }}
            >
              Confirm & save
              <Check size={15} />
            </button>
          </div>
        </Modal>
      )}

      {document && (
        <Modal
          wide
          title={document.name}
          subtitle={`${document.type.toUpperCase()} · ${formatBytes(document.size)}${document.pages ? ` · ${document.pages} pages` : ""}${w.isSample ? " · Sample content" : ""}`}
          onClose={() => setDocument(null)}
        >
          <div className="document-preview">
            {(document.isImage || isImageExtension(document.type)) && (
              <div className="doc-modal-image-wrap">
                <AuthenticatedImage
                  documentId={document.id}
                  alt={document.name}
                  className="doc-modal-image"
                />
              </div>
            )}
            <div className="doc-preview-title">
              <FileText size={20} />
              <strong>
                {w.isSample
                  ? "Sample document overview"
                  : document.isImage || isImageExtension(document.type)
                    ? "Your image is ready"
                    : "Your document is ready"}
              </strong>
            </div>
            <p>
              {document.summary ||
                (w.isSample
                  ? "Example content for the sample workspace."
                  : document.isImage || isImageExtension(document.type)
                    ? "Ask MindMate to analyze this image, read text inside it, or answer visual questions."
                    : "Ask MindMate to summarize this document, answer a specific question, or find key dates and tasks.")}
            </p>
          </div>
          <div className="document-prompts">
            {(document.isImage || isImageExtension(document.type)
              ? [
                  "Describe what is in this image",
                  "Extract any text or key details from this image",
                  "What are the main takeaways from this image?",
                ]
              : [
                  "Summarize this document",
                  "What are the important deadlines?",
                  "What are the key action items?",
                ]
            ).map(text => (
              <button
                key={text}
                onClick={() => {
                  const d = document;
                  setDocument(null);
                  if (path === "/chat" && !w.isSample && w.conversationId) {
                    w.send(text, false, false, [d.id]);
                  } else if (w.isSample) {
                    startChat(`I'd like help with a document. ${text}`, false);
                  } else startChat(text, false, d.id);
                }}
              >
                <Sparkles size={14} />
                <span>{text}</span>
                <ArrowUpRight size={14} />
              </button>
            ))}
          </div>
          <div className="modal-actions">
            <button
              className="outline-button"
              onClick={() => downloadDocument(document)}
            >
              <Download size={15} />
              {w.isSample ? "Download sample notes" : "Download original"}
            </button>
            <button
              className="primary-button"
              onClick={() => {
                const d = document;
                setDocument(null);
                if (path === "/chat" && !w.isSample && w.conversationId) {
                  w.send(
                    d.isImage || isImageExtension(d.type)
                      ? "Help me analyze this image"
                      : "Help me understand this document",
                    false,
                    false,
                    [d.id]
                  );
                  return;
                }
                startChat(
                  w.isSample
                    ? "Help me understand a document"
                    : d.isImage || isImageExtension(d.type)
                      ? "Help me analyze this image"
                      : "Help me understand this document",
                  false,
                  w.isSample ? undefined : d.id
                );
              }}
            >
              Ask about this file
              <ArrowRight size={15} />
            </button>
          </div>
        </Modal>
      )}

      {uploading && (
        <Modal
          title="Making sense of your document."
          subtitle="Uploading securely and extracting the useful information. This may take a moment."
          onClose={() => {}}
        >
          <div className="upload-loading">
            <Loader2 size={28} className="animate-spin" />
            <p>Connecting your information…</p>
          </div>
        </Modal>
      )}
    </div>
  );
}
