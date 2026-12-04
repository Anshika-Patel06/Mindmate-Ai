import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowUp,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  Globe2,
  ChevronDown,
  X,
  Sparkles,
  Loader2,
  Brain,
  Check,
  FileText,
  MessageSquare,
  Bell,
  Image as ImageIcon,
  AlertCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  ACCEPTED_FILE_INPUT,
  formatBytes,
  type PendingAttachment,
} from "@/lib/workspace";
import { authRequestHeaders } from "@/lib/useWorkspace";

const imageBlobCache = new Map<string, string>();

export function AuthenticatedImage({
  documentId,
  fallbackUrl,
  alt,
  className,
}: {
  documentId: string;
  fallbackUrl?: string;
  alt: string;
  className?: string;
}) {
  const [src, setSrc] = useState<string | null>(
    () => fallbackUrl || imageBlobCache.get(documentId) || null
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (fallbackUrl) {
      setSrc(fallbackUrl);
      setFailed(false);
      return;
    }
    const cached = imageBlobCache.get(documentId);
    if (cached) {
      setSrc(cached);
      setFailed(false);
      return;
    }
    let cancelled = false;
    fetch(`/api/documents/${encodeURIComponent(documentId)}/download?inline=1`, {
      headers: authRequestHeaders(),
      credentials: "include",
    })
      .then(async res => {
        if (!res.ok) throw new Error("Could not load image");
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        imageBlobCache.set(documentId, url);
        if (!cancelled) {
          setSrc(url);
          setFailed(false);
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [documentId, fallbackUrl]);

  if (failed || !src) {
    return (
      <span className={`auth-image-fallback ${className || ""}`}>
        <ImageIcon size={18} />
      </span>
    );
  }
  return <img src={src} alt={alt} className={className} />;
}

export function BrandMark({ small = false }: { small?: boolean }) {
  return (
    <span className={`brand-mark ${small ? "small" : ""}`} aria-hidden="true">
      <svg viewBox="0 0 40 40" fill="none">
        <path
          d="M20 20C10 20 8 15 10 11C12 7 19 9 20 20ZM20 20C20 10 25 8 29 10C33 12 31 19 20 20ZM20 20C30 20 32 25 30 29C28 33 21 31 20 20ZM20 20C20 30 15 32 11 30C7 28 9 21 20 20Z"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

export function Modal({
  title,
  subtitle,
  children,
  onClose,
  wide = false,
  heroImage,
  heroAlt,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
  heroImage?: string;
  heroAlt?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    ref.current?.focus();
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && ref.current) {
        const controls = Array.from(
          ref.current.querySelectorAll<HTMLElement>(
            'button,input,textarea,select,[tabindex="0"]'
          )
        ).filter(el => !el.hasAttribute("disabled"));
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    window.addEventListener("keydown", handler);
    return () => {
      window.removeEventListener("keydown", handler);
      previous?.focus();
    };
  }, [onClose]);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        tabIndex={-1}
        className={`modal ${wide ? "modal-wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <button
          className="icon-button modal-close"
          onClick={onClose}
          aria-label="Close dialog"
        >
          <X size={20} />
        </button>
        {heroImage && (
          <div className="modal-hero-art">
            <img src={heroImage} alt={heroAlt || ""} />
          </div>
        )}
        <h2>{title}</h2>
        {subtitle && <p className="modal-subtitle">{subtitle}</p>}
        {children}
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  imageSrc,
  imageAlt,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  imageSrc?: string;
  imageAlt?: string;
}) {
  return (
    <div className="empty-state">
      {imageSrc ? (
        <div className="empty-art">
          <img src={imageSrc} alt={imageAlt || title} loading="lazy" />
        </div>
      ) : (
        <span className="empty-icon">{icon}</span>
      )}
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}

export function SourceIcon({
  type,
  size = 14,
}: {
  type: string;
  size?: number;
}) {
  return type === "memory" ? (
    <Brain size={size} />
  ) : type === "reminder" ? (
    <Bell size={size} />
  ) : type === "conversation" ? (
    <MessageSquare size={size} />
  ) : type === "web" ? (
    <Globe2 size={size} />
  ) : (
    <FileText size={size} />
  );
}

export function Composer({
  onSend,
  onUpload,
  attachments = [],
  onAddFiles,
  onRemoveAttachment,
  attachmentError,
  onClearAttachmentError,
  statusLabel,
  pending = false,
  placeholder = "Ask anything, or bring your information together…",
  compact = false,
  initialValue = "",
  allInformation = false,
  onAllInformationChange,
  webEnabled = true,
}: {
  onSend: (text: string, web: boolean) => void;
  onUpload?: () => void;
  attachments?: PendingAttachment[];
  onAddFiles?: (files: FileList | File[]) => void;
  onRemoveAttachment?: (localId: string) => void;
  attachmentError?: string | null;
  onClearAttachmentError?: () => void;
  statusLabel?: string | null;
  pending?: boolean;
  placeholder?: string;
  compact?: boolean;
  initialValue?: string;
  allInformation?: boolean;
  onAllInformationChange?: (value: boolean) => void;
  webEnabled?: boolean;
}) {
  const [text, setText] = useState(initialValue);
  const [web, setWeb] = useState(false);
  const [listening, setListening] = useState(false);
  const [menu, setMenu] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const recognition = useRef<any>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const menuWrap = useRef<HTMLDivElement>(null);
  const filePickerRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setText(initialValue);
    if (initialValue) textarea.current?.focus();
  }, [initialValue]);

  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => {
      if (menuWrap.current && !menuWrap.current.contains(e.target as Node)) {
        setMenu(false);
      }
    };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [menu]);

  useEffect(
    () => () => {
      recognition.current?.abort();
    },
    []
  );

  const canSubmit = Boolean((text.trim() || attachments.length > 0) && !pending);

  const submit = () => {
    if (!canSubmit) return;
    onSend(text.trim(), web);
    setText("");
  };

  const handleAttachClick = () => {
    if (pending) return;
    if (onAddFiles) {
      filePickerRef.current?.click();
      return;
    }
    onUpload?.();
  };

  const startVoice = () => {
    if (listening) {
      recognition.current?.stop();
      setListening(false);
      return;
    }
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast.error(
        "Voice input isn't supported in this browser. Try Chrome, or keep typing."
      );
      return;
    }
    const rec = new SpeechRecognition();
    rec.lang = "en-US";
    rec.continuous = false;
    rec.interimResults = true;
    recognition.current = rec;
    rec.onresult = (e: any) => {
      const transcript = Array.from(e.results)
        .map((result: any) => result[0].transcript)
        .join(" ");
      setText(transcript);
    };
    rec.onerror = (e: any) => {
      setListening(false);
      toast.error(
        e.error === "not-allowed"
          ? "Microphone permission was denied. Allow microphone access in your browser settings."
          : `Voice input stopped: ${e.error}. You can keep typing.`
      );
    };
    rec.onend = () => setListening(false);
    try {
      rec.start();
      setListening(true);
    } catch {
      toast.error("The microphone couldn't start. Please try again.");
    }
  };

  return (
    <div
      className={`composer ${compact ? "compact" : ""} ${listening ? "listening" : ""} ${dragOver ? "drag-over" : ""}`}
      onDragOver={e => {
        if (!onAddFiles) return;
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={e => {
        if (!onAddFiles) return;
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setDragOver(false);
        }
      }}
      onDrop={e => {
        if (!onAddFiles) return;
        e.preventDefault();
        setDragOver(false);
        if (e.dataTransfer.files?.length) {
          onAddFiles(e.dataTransfer.files);
        }
      }}
    >
      {onAddFiles && (
        <input
          ref={filePickerRef}
          type="file"
          multiple
          accept={ACCEPTED_FILE_INPUT}
          className="hidden"
          data-testid="chat-file-input"
          onChange={e => {
            if (e.target.files?.length) {
              onAddFiles(e.target.files);
            }
            e.target.value = "";
          }}
        />
      )}

      {attachments.length > 0 && (
        <div className="composer-attachments" aria-label="Attached files">
          {attachments.map(att => (
            <div
              key={att.localId}
              className={`composer-attachment-card ${att.isImage ? "is-image" : ""}`}
            >
              {att.isImage && att.previewUrl ? (
                <img
                  src={att.previewUrl}
                  alt={att.name}
                  className="composer-att-thumb"
                />
              ) : (
                <span className={`file-badge ${att.type.toLowerCase()}`}>
                  {att.type.toUpperCase()}
                </span>
              )}
              <div className="composer-att-meta">
                <strong title={att.name}>{att.name}</strong>
                <span>
                  {att.type.toUpperCase()} · {formatBytes(att.size)}
                </span>
              </div>
              {onRemoveAttachment && !pending && (
                <button
                  type="button"
                  className="composer-att-remove"
                  onClick={() => onRemoveAttachment(att.localId)}
                  aria-label={`Remove ${att.name}`}
                  title="Remove attachment"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {attachmentError && (
        <div className="composer-error" role="alert">
          <AlertCircle size={15} />
          <span>{attachmentError}</span>
          {onClearAttachmentError && (
            <button
              type="button"
              onClick={onClearAttachmentError}
              aria-label="Dismiss error"
            >
              <X size={13} />
            </button>
          )}
        </div>
      )}

      {statusLabel && (
        <div className="composer-status" role="status" aria-live="polite">
          <Loader2 size={14} className="animate-spin" />
          <span>{statusLabel}</span>
        </div>
      )}

      <textarea
        ref={textarea}
        value={text}
        onChange={e => setText(e.target.value)}
        onPaste={e => {
          if (!onAddFiles) return;
          const files = Array.from(e.clipboardData?.files || []);
          if (files.length > 0) {
            e.preventDefault();
            onAddFiles(files);
          }
        }}
        onKeyDown={e => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            submit();
          }
        }}
        placeholder={
          listening
            ? "Listening to your voice…"
            : attachments.length > 0
              ? "Ask a question about your attached file…"
              : placeholder
        }
        rows={compact ? 2 : 2}
        aria-label="Message MindMate"
        disabled={pending}
      />
      <div className="composer-toolbar">
        <div className="composer-tools">
          {(onAddFiles || onUpload) && (
            <button
              type="button"
              className={`composer-chip-btn attach-btn ${attachments.length > 0 ? "has-attachments" : ""}`}
              aria-label="Attach file"
              title="Attach PDF, DOCX, TXT, or image (PNG, JPG, JPEG)"
              disabled={pending}
              onClick={handleAttachClick}
            >
              {onAddFiles ? <Plus size={16} /> : <Paperclip size={16} />}
              <span>Attach</span>
            </button>
          )}
          <button
            type="button"
            className={`composer-chip-btn ${web ? "web-active" : ""}`}
            title={
              webEnabled
                ? "Include live web search results"
                : "Search availability is checked in your workspace"
            }
            aria-label="Toggle web search"
            aria-pressed={web}
            onClick={() => setWeb(!web)}
          >
            <Globe2 size={16} />
            <span>{web ? "Web on" : "Web"}</span>
          </button>
          {onAllInformationChange && (
            <div className="context-menu-wrap" ref={menuWrap}>
              <button
                type="button"
                className={`context-button ${allInformation ? "selected" : ""}`}
                onClick={() => setMenu(!menu)}
              >
                <Sparkles size={14} />
                <span>
                  {allInformation ? "All my information" : "Personal context"}
                </span>
                <ChevronDown size={13} />
              </button>
              {menu && (
                <div className="context-popover">
                  <button
                    type="button"
                    onClick={() => {
                      onAllInformationChange(false);
                      setMenu(false);
                    }}
                  >
                    <MessageSquare size={15} />
                    <span>Conversation & memory</span>
                    {!allInformation && <Check size={14} className="check-end" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onAllInformationChange(true);
                      setMenu(false);
                    }}
                  >
                    <Brain size={15} />
                    <span>All my information</span>
                    {allInformation && <Check size={14} className="check-end" />}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
        <div className="composer-actions">
          {listening && (
            <span className="voice-live-pill">
              <span className="voice-live-dot" /> Listening
            </span>
          )}
          <button
            type="button"
            className={`icon-button voice-btn ${listening ? "tool-active" : ""}`}
            onClick={startVoice}
            aria-label={listening ? "Stop recording" : "Start voice input"}
            title={listening ? "Stop voice input" : "Speak to MindMate"}
          >
            {listening ? <MicOff size={18} /> : <Mic size={18} />}
          </button>
          <button
            type="button"
            className="send-button"
            onClick={submit}
            disabled={!canSubmit}
            aria-label="Send message"
          >
            {pending ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <ArrowUp size={18} />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
