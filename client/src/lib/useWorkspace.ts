import { useEffect, useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  emptyWorkspace,
  loadSample,
  type ChatMessage,
  type WorkspaceData,
} from "./workspace";

const api = trpc.workspace;
export function useWorkspace() {
  const auth = useAuth();
  const utils = trpc.useUtils();
  const [isSample, setIsSample] = useState(
    () => localStorage.getItem("mindmate-workspace-mode") !== "personal"
  );
  const [sample, setSample] = useState(loadSample);
  const [selectedDocuments, setSelectedDocuments] = useState<string[]>([]);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingChat, setLoadingChat] = useState(false);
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
    setConversationId(undefined);
    setSelectedDocuments([]);
    setMessages([]);
  }, [isSample, auth.user?.id]);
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
  };
  const openConversation = async (id: string) => {
    if (isSample) return false;
    setLoadingChat(true);
    setConversationId(id);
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
  const send = async (
    text: string,
    web: boolean,
    allInformation: boolean,
    documentIds: string[] = [],
    regenerate = false
  ) => {
    if (!auth.user || chat.isPending) return false;
    setIsSample(false);
    const before = messages;
    const contextDocs = documentIds.length ? documentIds : selectedDocuments;
    if (documentIds.length) setSelectedDocuments(documentIds);
    if (!regenerate)
      setMessages(prev => [
        ...prev,
        {
          id: `pending-${Date.now()}`,
          role: "user",
          content: text,
          createdAt: new Date(),
        },
      ]);
    try {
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
    pending: chat.isPending,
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
