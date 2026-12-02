import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLocation } from "react-router-dom";
import { ChevronDown, Gem, Package, Percent, RotateCcw, Sparkles, Sun, X } from "lucide-react";
import { useAssistantChat } from "../../hooks/useAssistantChat";
import { useGetUserByIdQuery } from "../../lib/api/userApi";
import { STARTER_PROMPTS } from "../../lib/assistant/assistantClient";
import { AssistantAvatar } from "./AssistantParts";
import AssistantMessage from "./AssistantMessage";
import AssistantComposer from "./AssistantComposer";

const STARTER_ICONS = { gem: Gem, sun: Sun, percent: Percent, package: Package };
const TEASER_KEY = "fb-assistant-teaser-seen";

// true on laptops/desktops (the panel floats), false on phones (it fills the screen)
const desktopQuery = "(min-width: 1024px)";
const subscribe = (callback) => {
  const media = window.matchMedia(desktopQuery);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
};
const useIsDesktop = () => useSyncExternalStore(subscribe, () => window.matchMedia(desktopQuery).matches);

const readFlag = (key) => {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return true;
  }
};
const saveFlag = (key) => {
  try {
    localStorage.setItem(key, "1");
  } catch {
    // ignore
  }
};

// The floating "Ask AI" button and the chat panel it opens
function ShoppingAssistant() {
  const [open, setOpen] = useState(false);
  const [showTeaser, setShowTeaser] = useState(false);
  const { messages, isStreaming, send, stop, retry, reset, isLoggedIn } = useAssistantChat();
  const { data: user } = useGetUserByIdQuery(undefined, { skip: !isLoggedIn });
  const isDesktop = useIsDesktop();
  const { pathname } = useLocation();

  const launcherRef = useRef(null);
  const composerRef = useRef(null);
  const listRef = useRef(null);
  const stickToBottom = useRef(true);

  // checkout has its own focus (paying), so the button stays out of the way there
  const hidden = pathname.startsWith("/checkout");

  const openPanel = useCallback(() => {
    setOpen(true);
    setShowTeaser(false);
    saveFlag(TEASER_KEY);
  }, []);

  const closePanel = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => launcherRef.current?.focus());
  }, []);

  // a one-time hint for first-time visitors on big screens
  useEffect(() => {
    if (!isDesktop || readFlag(TEASER_KEY)) return;
    const timer = setTimeout(() => setShowTeaser(true), 6000);
    return () => clearTimeout(timer);
  }, [isDesktop]);

  // Esc closes; on phones the page behind doesn't scroll while the chat is open
  useEffect(() => {
    if (!open) return;
    const onKey = (event) => event.key === "Escape" && closePanel();
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    if (!isDesktop) document.body.style.overflow = "hidden";
    // on phones the keyboard would cover the welcome screen, so only focus on desktop
    if (isDesktop) requestAnimationFrame(() => composerRef.current?.focus());
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, isDesktop, closePanel]);

  // follow new text to the bottom, unless the shopper scrolled up to read
  useLayoutEffect(() => {
    const list = listRef.current;
    if (list && stickToBottom.current) list.scrollTop = list.scrollHeight;
  }, [messages, open]);

  const handleScroll = () => {
    const list = listRef.current;
    if (list) stickToBottom.current = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
  };

  const handleSend = (text) => {
    stickToBottom.current = true;
    send(text);
  };

  // opening a product on a phone closes the full-screen chat so the page is visible
  const handleNavigate = () => {
    if (!isDesktop) setOpen(false);
  };

  if (hidden) return null;

  const firstName = user?.firstName?.trim();
  const lastIndex = messages.length - 1;

  return (
    <>
      {/* ---------- launcher ---------- */}
      {!open && (
        <div className="group-has-[[data-mobile-cta]]/layout:bottom-[calc(10rem+env(safe-area-inset-bottom))] fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-40 flex flex-col items-end gap-3 lg:bottom-6 lg:right-6 lg:group-has-[[data-mobile-cta]]/layout:bottom-6">
          {showTeaser && (
            <div className="relative w-64 animate-fade-up rounded-2xl border border-line bg-white p-4 pr-9 shadow-[0_20px_50px_-20px_rgba(28,23,20,0.35)]">
              <button
                type="button"
                onClick={() => {
                  setShowTeaser(false);
                  saveFlag(TEASER_KEY);
                }}
                aria-label="Hide this tip"
                className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full text-subtle hover:bg-mist hover:text-ink"
              >
                <X size={14} />
              </button>
              <p className="font-display text-[16px] leading-snug text-ink">Not sure what to wear?</p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
                Tell me the occasion and budget, and I'll find pieces from the shop.
              </p>
            </div>
          )}
          <button
            ref={launcherRef}
            type="button"
            onClick={openPanel}
            aria-haspopup="dialog"
            aria-expanded={open}
            className="group flex h-12 items-center gap-2.5 rounded-full bg-ink pl-1.5 pr-5 text-white shadow-[0_14px_34px_-10px_rgba(28,23,20,0.55)] transition-all hover:-translate-y-0.5 hover:bg-ink-hover active:scale-95"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-gradient text-sun">
              <Sparkles size={16} strokeWidth={1.8} className="transition-transform duration-500 group-hover:rotate-12" />
            </span>
            <span className="text-[13px] font-medium tracking-wide">Ask AI</span>
          </button>
        </div>
      )}

      {/* ---------- chat panel ---------- */}
      {open && (
        <section
          role="dialog"
          aria-modal={!isDesktop}
          aria-label="Fashion Bazar style assistant"
          className="fixed inset-0 z-[70] flex animate-assistant-in flex-col overflow-hidden bg-white lg:inset-auto lg:bottom-6 lg:right-6 lg:h-[min(720px,calc(100dvh-3rem))] lg:w-[410px] lg:rounded-3xl lg:border lg:border-line lg:shadow-[0_40px_90px_-25px_rgba(28,23,20,0.45)]"
        >
          <header className="flex items-center gap-3 border-b border-line bg-white px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <AssistantAvatar size="md" />
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-[17px] leading-tight text-ink">Style Assistant</h2>
              <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-success" />
                Finds products · tracks orders
              </p>
            </div>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={reset}
                aria-label="Start a new chat"
                title="New chat"
                className="flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-mist hover:text-ink"
              >
                <RotateCcw size={16} />
              </button>
            )}
            <button
              type="button"
              onClick={closePanel}
              aria-label="Close the assistant"
              className="flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-mist hover:text-ink"
            >
              {isDesktop ? <X size={18} /> : <ChevronDown size={20} />}
            </button>
          </header>

          <div
            ref={listRef}
            onScroll={handleScroll}
            role="log"
            aria-live="polite"
            aria-busy={isStreaming}
            className="flex-1 overflow-y-auto overscroll-contain"
          >
            {messages.length === 0 ? (
              <div className="flex min-h-full flex-col px-5 pb-5 pt-8">
                <AssistantAvatar size="lg" />
                <h3 className="mt-5 font-display text-[28px] leading-[1.12] text-ink">
                  {firstName ? `Hi ${firstName},` : "Hello there,"}
                  <br />
                  what are you <span className="text-gradient">shopping</span> for?
                </h3>
                <p className="mt-3 text-[13.5px] leading-relaxed text-muted">
                  Describe an occasion, a budget, a colour or a size. I'll pull matching pieces from the shop, and I
                  can track your orders too.
                </p>

                <div className="mt-6 grid grid-cols-2 gap-2.5">
                  {STARTER_PROMPTS.map(({ label, prompt, icon }, i) => {
                    const Icon = STARTER_ICONS[icon];
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => handleSend(prompt)}
                        style={{ animationDelay: `${80 + i * 60}ms` }}
                        className="group flex animate-fade-up flex-col items-start gap-3 rounded-2xl border border-line bg-snow p-3.5 text-left transition-all hover:-translate-y-0.5 hover:border-ink hover:bg-white"
                      >
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-brand shadow-sm transition-colors group-hover:bg-brand group-hover:text-white">
                          <Icon size={15} />
                        </span>
                        <span className="text-[13px] font-medium leading-snug text-ink">{label}</span>
                      </button>
                    );
                  })}
                </div>

                <p className="mt-auto pt-6 text-[12px] text-subtle">
                  Try:{" "}
                  <button
                    type="button"
                    onClick={() => handleSend("Black shirt in size M under ₹1000")}
                    className="text-ink-soft underline decoration-line-hover underline-offset-4 hover:text-ink hover:decoration-ink"
                  >
                    "black shirt in size M under ₹1000"
                  </button>
                </p>
              </div>
            ) : (
              <div className="space-y-5 px-4 py-5">
                {messages.map((message, i) => (
                  <AssistantMessage
                    key={message.id}
                    message={message}
                    isLast={i === lastIndex}
                    onSuggestion={handleSend}
                    onRetry={retry}
                    onNavigate={handleNavigate}
                  />
                ))}
              </div>
            )}
          </div>

          <AssistantComposer ref={composerRef} onSend={handleSend} onStop={stop} isStreaming={isStreaming} />
        </section>
      )}
    </>
  );
}

export default ShoppingAssistant;
