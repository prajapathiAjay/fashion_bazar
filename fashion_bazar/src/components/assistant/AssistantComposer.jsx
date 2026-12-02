import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { ArrowUp, Square } from "lucide-react";

const MAX_HEIGHT = 120;

// The message box: grows with the text, Enter sends, Shift+Enter adds a new line,
// and while an answer is being written the send button becomes Stop.
const AssistantComposer = forwardRef(function AssistantComposer({ onSend, onStop, isStreaming }, ref) {
  const [value, setValue] = useState("");
  const textareaRef = useRef(null);

  useImperativeHandle(ref, () => ({ focus: () => textareaRef.current?.focus() }), []);

  const resize = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT)}px`;
  };

  const submit = (event) => {
    event?.preventDefault();
    if (isStreaming || !value.trim()) return;
    onSend(value);
    setValue("");
    requestAnimationFrame(resize);
  };

  const handleKeyDown = (event) => {
    // isComposing: don't send halfway through typing with an IME (Hindi, Japanese keyboards...)
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      submit(event);
    }
  };

  const canSend = value.trim().length > 0;

  return (
    <form onSubmit={submit} className="border-t border-line bg-white px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="flex items-end gap-2 rounded-2xl border border-line-strong bg-snow py-1.5 pl-3.5 pr-1.5 transition-colors focus-within:border-ink focus-within:bg-white">
        <label htmlFor="assistant-input" className="sr-only">
          Message the style assistant
        </label>
        <textarea
          id="assistant-input"
          ref={textareaRef}
          rows={1}
          value={value}
          maxLength={500}
          onChange={(event) => {
            setValue(event.target.value);
            resize();
          }}
          onKeyDown={handleKeyDown}
          placeholder="Ask for an outfit, a size, an order…"
          className="max-h-[120px] min-h-9 flex-1 resize-none bg-transparent py-2 text-[16px] leading-snug text-ink outline-none placeholder:text-subtle sm:text-[14px]"
        />
        {isStreaming ? (
          <button
            type="button"
            onClick={onStop}
            aria-label="Stop the answer"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-white transition-transform hover:bg-ink-hover active:scale-90"
          >
            <Square size={12} fill="currentColor" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!canSend}
            aria-label="Send message"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-white transition-all hover:bg-ink-hover active:scale-90 disabled:cursor-not-allowed disabled:bg-line-strong disabled:text-white"
          >
            <ArrowUp size={17} strokeWidth={2.2} />
          </button>
        )}
      </div>
      <p className="mt-2 text-center text-[10.5px] text-subtle">AI preview · answers may not always be right</p>
    </form>
  );
});

export default AssistantComposer;
