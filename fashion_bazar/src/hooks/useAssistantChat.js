import { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { streamReply } from "../lib/assistant/assistantClient";

// The chat is kept for this browser tab, so it survives page changes and a refresh
const STORAGE_KEY = "fb-assistant-chat";
const MAX_SAVED = 40;

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

const loadSaved = () => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
};

// Message shape:
//   { id, role: "user", text }
//   { id, role: "assistant", text, status, products, seeAllHref, orders, actions, suggestions,
//     search, streaming, error }
export function useAssistantChat() {
  const dispatch = useDispatch();
  const isLoggedIn = Boolean(useSelector((state) => state.auth.token));
  const [messages, setMessages] = useState(loadSaved);
  const [isStreaming, setIsStreaming] = useState(false);
  const controllerRef = useRef(null);
  const messagesRef = useRef(messages);

  useEffect(() => {
    messagesRef.current = messages;
    if (isStreaming) return; // save finished answers only
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-MAX_SAVED)));
    } catch {
      // storage full or blocked: the chat still works, it just won't be remembered
    }
  }, [messages, isStreaming]);

  // stop a running reply if the chat is removed from the page
  useEffect(() => () => controllerRef.current?.abort(), []);

  const send = useCallback(
    async (rawText) => {
      const text = rawText.trim();
      if (!text || controllerRef.current) return;

      const history = messagesRef.current;
      const userMessage = { id: newId(), role: "user", text };
      const replyId = newId();
      setMessages((all) => [
        ...all,
        userMessage,
        { id: replyId, role: "assistant", text: "", streaming: true },
      ]);
      setIsStreaming(true);

      const controller = new AbortController();
      controllerRef.current = controller;

      // change the reply that is being written
      const update = (change) =>
        setMessages((all) => all.map((m) => (m.id === replyId ? { ...m, ...change(m) } : m)));

      const onEvent = (event) => {
        if (controller.signal.aborted) return;
        switch (event.type) {
          case "status":
            update(() => ({ status: event.text }));
            break;
          case "text":
            update((m) => ({ text: m.text + event.delta }));
            break;
          case "products":
            update(() => ({ products: event.items, seeAllHref: event.seeAllHref, total: event.total }));
            break;
          case "orders":
            update(() => ({ orders: event.items }));
            break;
          case "action":
            update((m) => ({ actions: [...(m.actions ?? []), { label: event.label, to: event.to }] }));
            break;
          case "suggestions":
            update(() => ({ suggestions: event.items }));
            break;
          case "memory":
            update(() => ({ search: event.search }));
            break;
          default:
            break;
        }
      };

      try {
        await streamReply({ text, history: [...history, userMessage], dispatch, isLoggedIn, signal: controller.signal, onEvent });
      } catch (error) {
        if (error?.name === "AbortError") {
          update((m) => ({ stopped: true, text: m.text || "Stopped." }));
        } else {
          console.error("Assistant failed:", error);
          update(() => ({
            error: true,
            text: "Sorry, I couldn't reach the shop just now. Please check your connection and try again.",
          }));
        }
      } finally {
        update(() => ({ streaming: false, status: null }));
        controllerRef.current = null;
        setIsStreaming(false);
      }
    },
    [dispatch, isLoggedIn]
  );

  const stop = useCallback(() => controllerRef.current?.abort(), []);

  // ask the last question again (used by "Try again" on a failed answer)
  const retry = useCallback(() => {
    const all = messagesRef.current;
    const lastUser = [...all].reverse().find((m) => m.role === "user");
    if (!lastUser || controllerRef.current) return;
    const cut = all.lastIndexOf(lastUser);
    setMessages(all.slice(0, cut));
    messagesRef.current = all.slice(0, cut);
    send(lastUser.text);
  }, [send]);

  const reset = useCallback(() => {
    controllerRef.current?.abort();
    setMessages([]);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  return { messages, isStreaming, send, stop, retry, reset, isLoggedIn };
}
