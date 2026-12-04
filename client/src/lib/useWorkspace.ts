import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { COOKIE_NAME } from "@shared/const";
import {
  emptyWorkspace,
  loadSample,
  type ChatAttachment,
  type ChatMessage,
  type PendingAttachment,
  type WorkspaceData,
} from "./workspace";

const api = trpc.workspace;
const ACTIVE_CHAT_STORAGE_KEY = "mindmate-active-conversation";
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function authRequestHeaders(): Record<string, string> {
  try {
    const raw = sessionStorage.getItem("manus-cookie");
    const prefix = `${COOKIE_NAME}=`;
    const token = raw
      ?.split(";")
      .find(s => s.trim().startsWith(prefix))
      ?.trim()
      .slice(prefix.length);
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

function readPersistedConversationId(): string | undefined {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get("c");
    if (fromUrl && UUID_PATTERN.test(fromUrl)) return fromUrl;
    const fromSession = sessionStorage.getItem(ACTIVE_CHAT_STORAGE_KEY);
    if (fromSession && UUID_PATTERN.test(fromSession)) return fromSession;
  } catch {
    // ignore storage errors
  }
  return undefined;
}

function persistConversationId(id: string | undefined) {
  try {
    if (id) sessionStorage.setItem(ACTIVE_CHAT_STORAGE_KEY, id);
    else sessionStorage.removeItem(ACTIVE_CHAT_STORAGE_KEY);
    if (window.location.pathname === "/chat") {
      const target = id ? `/chat?c=${encodeURIComponent(id)}` : "/chat";
      if (`${window.location.pathname}${window.location.search}` !== target) {
        window.history.replaceState(null, "", target);
      }
    }
  } catch {
    // ignore history/storage errors
  }
}

export function useWorkspace() {
  const auth = useAuth();
  const utils = trpc.useUtils();
  const [isSample, setIsSample] = useState(
    () => localStorage.getItem("mindmate-workspace-mode") !== "personal"
  );
  const [sample, setSample] = useState(loadSample);
  const [selectedDocuments, setSelectedDocuments] = useState<string[]>([]);
  const [conversationId, setConversationId] = useState<string | undefined>(() =>
    localStorage.getItem("mindmate-workspace-mode") === "personal"
      ? readPersistedConversationId()
      : undefined
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingChat, setLoadingChat] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const prevUserId = useRef<number | undefined>(undefined);
  const restoredConversation = useRef(false);
  const [reminderDraft, setReminderDraft] = useState<{
    title: string;
    dueAt: string;
    recurrence: "none" | "daily" | "weekly";
  } | null>(null);
  const workspaceQuery = api.get.useQuery(
    { cacheKey: auth.user?.id },
    {
      enabled: !!auth.user && !isSample,
      retry: false,
      refetchOnWindowFocus: false,
    }
  );
  const chat = api.chat.useMutation();
  const rename = api.renameConversation.useMutation();
  const removeChat = api.deleteConversation.useMutation();
  const memory = api.saveMemory.useMutation();
  const removeMemory = api.deleteMemory.useMutation();
  const reminder = api.saveReminder.useMutation();
  const complete = api.completeReminder.useMutation();
  const removeReminder = api.deleteReminder.useMutation();
  const removeDocument = api.deleteDocument.useMutation();
  const preferences = api.preferences.useMutation();
  const markNotification = api.markNotification.useMutation();
  const scheduler = api.enableScheduler.useMutation();
  const disableScheduler = api.disableScheduler.useMutation();
  const checkReminders = api.checkReminders.useMutation();
  const deleteAccount = api.deleteAccount.useMutation();
  const data: WorkspaceData = isSample
    ? sample
    : (workspaceQuery.data ?? emptyWorkspace);
  useEffect(() => {
    localStorage.setItem(
      "mindmate-workspace-mode",
      isSample ? "sample" : "personal"
    );
    if (isSample) {
      setConversationId(undefined);
      setSelectedDocuments([]);
      setMessages([]);
      restoredConversation.current = false;
      return;
    }
    if (
      prevUserId.current !== undefined &&
      auth.user?.id !== undefined &&
      prevUserId.current !== auth.user.id
    ) {
      setConversationId(undefined);
      setSelectedDocuments([]);
      setMessages([]);
      persistConversationId(undefined);
      restoredConversation.current = false;
    }
    if (auth.user?.id !== undefined) {
      prevUserId.current = auth.user.id;
    }
  }, [isSample, auth.user?.id]);

  useEffect(() => {
    if (isSample || !auth.user || restoredConversation.current) return;
    const savedId = conversationId || readPersistedConversationId();
    restoredConversation.current = true;
    if (!savedId) return;
    setLoadingChat(true);
    setConversationId(savedId);
    utils.workspace.messages
      .fetch({ conversationId: savedId })
      .then(list => {
        setMessages(list);
        persistConversationId(savedId);
      })
      .catch(() => {
        setConversationId(undefined);
        setMessages([]);
        persistConversationId(undefined);
      })
      .finally(() => setLoadingChat(false));
  }, [auth.user?.id, isSample]);
  useEffect(() => {
    localStorage.setItem(
      "mindmate-sample-workspace-v1",
      JSON.stringify(sample)
    );
  }, [sample]);
  useEffect(() => {
    if (!auth.user || isSample) return;
    const check = () => {
      checkReminders.mutate(undefined, {
        onSuccess: () => utils.workspace.get.invalidate(),
      });
    };
    check();
    const timer = setInterval(check, 60000);
    return () => clearInterval(timer);
  }, [auth.user?.id, isSample]);
  const refresh = async () => {
    if (!isSample) await utils.workspace.get.invalidate();
  };
  const run = async (operation: () => Promise<any>, success: string) => {
    try {
      await operation();
      await refresh();
      if (success) toast.success(success);
      return true;
    } catch (e: any) {
      toast.error(e.message || "Something went wrong. Please try again.");
      return false;
    }
  };
  const switchPersonal = () => {
    if (!auth.user) return false;
    setIsSample(false);
    return true;
  };
  const newChat = () => {
    setConversationId(undefined);
    setSelectedDocuments([]);
    setMessages([]);
    setReminderDraft(null);
    persistConversationId(undefined);
  };
  const openConversation = async (id: string) => {
    if (isSample) return false;
    setLoadingChat(true);
    setConversationId(id);
    persistConversationId(id);
    setSelectedDocuments([]);
    try {
      const list = await utils.workspace.messages.fetch({ conversationId: id });
      setMessages(list);
      return true;
    } catch (e: any) {
      toast.error(e.message);
      return false;
    } finally {
      setLoadingChat(false);
    }
  };
  const uploadDocumentFile = async (file: File): Promise<ChatAttachment> => {
    const form = new FormData();
    form.append("file", file);
    const response = await fetch("/api/documents/upload", {
      method: "POST",
      headers: authRequestHeaders(),
      credentials: "include",
      body: form,
    });
    let result: any = {};
    try {
      result = await response.json();
    } catch {
      // non-JSON response
    }
    if (!response.ok) {
      throw new Error(
        result.error || `Could not upload ${file.name} (${response.status})`
      );
    }
    return {
      id: result.id,
      name: result.name || file.name,
      type: result.type,
      mimeType: result.mimeType || file.type,
      size: result.size ?? file.size,
      pages: result.pages ?? null,
      isImage: Boolean(result.isImage),
    };
  };
  const send = async (
    text: string,
    web: boolean,
    allInformation: boolean,
    documentIds: string[] = [],
    regenerate = false,
    pendingFiles: PendingAttachment[] = []
  ) => {
    if (!auth.user || chat.isPending || uploadStatus) return false;
    setIsSample(false);
    restoredConversation.current = true;
    const before = messages;
    const optimisticAttachments: ChatAttachment[] = pendingFiles.map(att => ({
      id: att.localId,
      name: att.name,
      type: att.type,
      mimeType:
        att.file.type ||
        (att.isImage ? `image/${att.type}` : "application/octet-stream"),
      size: att.size,
      pages: null,
      isImage: att.isImage,
      previewUrl: att.previewUrl,
    }));
    const displayMessage =
      text.trim() ||
      (pendingFiles.length === 1
        ? "Please analyze this attached file."
        : pendingFiles.length > 1
          ? "Please analyze these attached files."
          : "");
    if (!regenerate)
      setMessages(prev => [
        ...prev,
        {
          id: `pending-${Date.now()}`,
          role: "user",
          content: displayMessage,
          createdAt: new Date(),
          ...(optimisticAttachments.length
            ? { attachments: optimisticAttachments }
            : {}),
        },
      ]);
    try {
      const uploadedIds: string[] = [];
      if (pendingFiles.length > 0) {
        for (let idx = 0; idx < pendingFiles.length; idx++) {
          const att = pendingFiles[idx];
          setUploadStatus(
            pendingFiles.length === 1
              ? `Uploading & processing ${att.name}…`
              : `Uploading & processing file ${idx + 1} of ${pendingFiles.length} (${att.name})…`
          );
          const uploaded = await uploadDocumentFile(att.file);
          uploadedIds.push(uploaded.id);
        }
        setUploadStatus(
          pendingFiles.length === 1
            ? "Reading your file & generating response…"
            : "Reading your files & generating response…"
        );
      }
      const contextDocs = Array.from(
        new Set([
          ...uploadedIds,
          ...(documentIds.length ? documentIds : selectedDocuments),
        ])
      );
      if (documentIds.length) setSelectedDocuments(documentIds);
      const result = await chat.mutateAsync({
        conversationId,
        message: text,
        webSearch: web,
        allInformation,
        documentIds: contextDocs,
        regenerate,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      setConversationId(result.conversationId);
      persistConversationId(result.conversationId);
      setMessages(
        await utils.workspace.messages.fetch({
          conversationId: result.conversationId,
        })
      );
      if (result.reminderDraft) setReminderDraft(result.reminderDraft);
      await utils.workspace.get.invalidate();
      if (data.preferences.voiceEnabled && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(
          result.message.content.replace(/[#*`]/g, "")
        );
        window.speechSynthesis.speak(utterance);
      }
      return true;
    } catch (e: any) {
      setMessages(before);
      toast.error(e.message || "MindMate couldn't respond. Please try again.");
      return false;
    } finally {
      setUploadStatus(null);
    }
  };
  const saveMemory = (value: {
    id?: string;
    content: string;
    category: string;
  }) =>
    run(
      async () => {
        if (isSample) {
          setSample(prev => ({
            ...prev,
            memories: value.id
              ? prev.memories.map(m =>
                  m.id === value.id ? { ...m, ...value } : m
                )
              : [
                  { ...value, id: crypto.randomUUID(), createdAt: new Date() },
                  ...prev.memories,
                ],
          }));
        } else await memory.mutateAsync(value);
      },
      isSample ? "Saved in the sample workspace" : "Memory saved"
    );
  const deleteMemory = (id: string) =>
    run(async () => {
      if (isSample)
        setSample(prev => ({
          ...prev,
          memories: prev.memories.filter(m => m.id !== id),
        }));
      else await removeMemory.mutateAsync({ id });
    }, "Memory deleted");
  const saveReminder = (value: {
    id?: string;
    title: string;
    dueAt: string;
    recurrence: "none" | "daily" | "weekly";
  }) =>
    run(
      async () => {
        if (isSample) {
          const item = {
            ...value,
            id: value.id ?? crypto.randomUUID(),
            dueAt: new Date(value.dueAt),
            completed: false,
          };
          setSample(prev => ({
            ...prev,
            reminders: value.id
              ? prev.reminders.map(r => (r.id === value.id ? item : r))
              : [...prev.reminders, item],
          }));
        } else await reminder.mutateAsync(value);
      },
      isSample ? "Reminder saved in the sample workspace" : "Reminder saved"
    );
  const completeReminder = (id: string, completed: boolean) =>
    run(
      async () => {
        if (isSample)
          setSample(prev => ({
            ...prev,
            reminders: prev.reminders.map(r =>
              r.id === id ? { ...r, completed } : r
            ),
          }));
        else await complete.mutateAsync({ id, completed });
      },
      completed ? "Nice work. Reminder completed." : "Reminder restored"
    );
  const deleteReminder = (id: string) =>
    run(async () => {
      if (isSample)
        setSample(prev => ({
          ...prev,
          reminders: prev.reminders.filter(r => r.id !== id),
        }));
      else await removeReminder.mutateAsync({ id });
    }, "Reminder deleted");
  const deleteDocument = (id: string) =>
    run(async () => {
      if (isSample)
        setSample(prev => ({
          ...prev,
          documents: prev.documents.filter(d => d.id !== id),
        }));
      else await removeDocument.mutateAsync({ id });
    }, "Document deleted");
  const renameConversation = (id: string, title: string) =>
    run(async () => {
      if (isSample)
        setSample(prev => ({
          ...prev,
          conversations: prev.conversations.map(c =>
            c.id === id ? { ...c, title } : c
          ),
        }));
      else await rename.mutateAsync({ id, title });
    }, "Conversation renamed");
  const deleteConversation = (id: string) =>
    run(async () => {
      if (isSample)
        setSample(prev => ({
          ...prev,
          conversations: prev.conversations.filter(c => c.id !== id),
        }));
      else await removeChat.mutateAsync({ id });
      if (conversationId === id) newChat();
    }, "Conversation deleted");
  const savePreferences = (value: {
    name?: string;
    memoryEnabled?: boolean;
    voiceEnabled?: boolean;
  }) =>
    run(async () => {
      if (isSample)
        setSample(prev => ({
          ...prev,
          preferences: { ...prev.preferences, ...value },
        }));
      else await preferences.mutateAsync(value);
    }, "Preferences updated");
  const readNotification = (id: string) =>
    run(() => markNotification.mutateAsync({ id }), "");
  const enableScheduler = () =>
    run(() => scheduler.mutateAsync(), "Reliable reminder scheduling enabled");
  const stopScheduler = () =>
    run(
      () => disableScheduler.mutateAsync(),
      "Background reminder scheduling disabled"
    );
  const exportData = async () => {
    try {
      const value = isSample ? sample : await utils.workspace.export.fetch();
      const blob = new Blob([JSON.stringify(value, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "mindmate-workspace.json";
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Your workspace was exported");
    } catch (e: any) {
      toast.error(e.message);
    }
  };
  const eraseAccount = async () => {
    const ok = await run(
      () => deleteAccount.mutateAsync({ confirm: "DELETE" }),
      "Your account and workspace data were deleted"
    );
    if (ok) {
      sessionStorage.removeItem("manus-cookie");
      await auth.logout();
      utils.workspace.get.setData(undefined, undefined);
      setIsSample(true);
      newChat();
    }
    return ok;
  };
  return {
    auth,
    isSample,
    setIsSample,
    data,
    query: workspaceQuery,
    refresh,
    switchPersonal,
    newChat,
    openConversation,
    send,
    messages,
    conversationId,
    loadingChat,
    uploadStatus,
    pending: chat.isPending || Boolean(uploadStatus),
    uploadDocumentFile,
    reminderDraft,
    setReminderDraft,
    saveMemory,
    deleteMemory,
    saveReminder,
    completeReminder,
    deleteReminder,
    deleteDocument,
    renameConversation,
    deleteConversation,
    savePreferences,
    readNotification,
    enableScheduler,
    stopScheduler,
    exportData,
    eraseAccount,
  };
}
export type WorkspaceController = ReturnType<typeof useWorkspace>;
