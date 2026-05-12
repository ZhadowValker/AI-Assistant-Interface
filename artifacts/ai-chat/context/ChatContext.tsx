import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { storageGet, storageSet } from "@/lib/storage";
import type { ChatMessage } from "@/lib/ai-stream";

const STORAGE_KEY = "conversations_v1";

export type Conversation = {
  id: string;
  title: string;
  messages: ChatMessage[];
  model: string;
  createdAt: number;
  updatedAt: number;
};

type ChatContextValue = {
  conversations: Conversation[];
  activeId: string | null;
  activeConversation: Conversation | null;
  createConversation: () => Conversation;
  setActiveId: (id: string | null) => void;
  addMessage: (convId: string, msg: ChatMessage) => void;
  updateLastMessage: (convId: string, content: string) => void;
  deleteConversation: (id: string) => void;
  clearAll: () => void;
};

const ChatContext = createContext<ChatContextValue>({} as ChatContextValue);

function genId() {
  return Date.now().toString() + Math.random().toString(36).slice(2, 9);
}

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    storageGet<Conversation[]>(STORAGE_KEY).then((saved) => {
      if (saved && saved.length > 0) setConversations(saved);
    });
  }, []);

  const persist = useCallback((convs: Conversation[]) => {
    setConversations(convs);
    storageSet(STORAGE_KEY, convs);
  }, []);

  const createConversation = useCallback((): Conversation => {
    const conv: Conversation = {
      id: genId(),
      title: "New conversation",
      messages: [],
      model: "",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setConversations((prev) => {
      const next = [conv, ...prev];
      storageSet(STORAGE_KEY, next);
      return next;
    });
    setActiveId(conv.id);
    return conv;
  }, []);

  const addMessage = useCallback(
    (convId: string, msg: ChatMessage) => {
      setConversations((prev) => {
        const next = prev.map((c) => {
          if (c.id !== convId) return c;
          const msgs = [...c.messages, msg];
          const title =
            c.title === "New conversation" && msg.role === "user"
              ? msg.content.slice(0, 48).trim()
              : c.title;
          return { ...c, messages: msgs, title, updatedAt: Date.now() };
        });
        storageSet(STORAGE_KEY, next);
        return next;
      });
    },
    []
  );

  const updateLastMessage = useCallback(
    (convId: string, content: string) => {
      setConversations((prev) => {
        const next = prev.map((c) => {
          if (c.id !== convId) return c;
          const msgs = [...c.messages];
          if (msgs.length === 0) return c;
          msgs[msgs.length - 1] = { ...msgs[msgs.length - 1], content };
          return { ...c, messages: msgs, updatedAt: Date.now() };
        });
        storageSet(STORAGE_KEY, next);
        return next;
      });
    },
    []
  );

  const deleteConversation = useCallback(
    (id: string) => {
      setConversations((prev) => {
        const next = prev.filter((c) => c.id !== id);
        storageSet(STORAGE_KEY, next);
        return next;
      });
      setActiveId((prev) => (prev === id ? null : prev));
    },
    []
  );

  const clearAll = useCallback(() => {
    persist([]);
    setActiveId(null);
  }, [persist]);

  const activeConversation =
    conversations.find((c) => c.id === activeId) ?? null;

  return (
    <ChatContext.Provider
      value={{
        conversations,
        activeId,
        activeConversation,
        createConversation,
        setActiveId,
        addMessage,
        updateLastMessage,
        deleteConversation,
        clearAll,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export function useChat() {
  return useContext(ChatContext);
}
