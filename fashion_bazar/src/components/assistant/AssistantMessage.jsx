import { Link } from "react-router-dom";
import { ArrowRight, RotateCcw } from "lucide-react";
import { AssistantAvatar, OrderCard, ProductRail, RichText, StatusLine, TypingDots } from "./AssistantParts";

// One message in the chat: the shopper's bubble, or the assistant's answer with its cards
function AssistantMessage({ message, isLast, onSuggestion, onRetry, onNavigate }) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end animate-fade-up">
        <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-ink px-3.5 py-2.5 text-[14px] leading-relaxed text-white">
          {message.text}
        </p>
      </div>
    );
  }

  const { text, status, streaming, products, seeAllHref, total, orders, actions, suggestions, error } = message;
  const waiting = streaming && !text && !status;

  return (
    <div className="flex gap-2.5">
      <div className="pt-0.5">
        <AssistantAvatar />
      </div>

      <div className="min-w-0 flex-1">
        {waiting && <TypingDots />}
        {status && <StatusLine text={status} />}

        {text && (
          <div className={error ? "rounded-xl bg-danger-50 px-3 py-2.5 [&_p]:text-danger" : ""}>
            <RichText text={text} showCaret={streaming && !status} />
          </div>
        )}

        {products?.length > 0 && (
          <ProductRail products={products} seeAllHref={seeAllHref} total={total} onNavigate={onNavigate} />
        )}

        {orders?.map((order) => (
          <OrderCard key={order._id} order={order} onNavigate={onNavigate} />
        ))}

        {actions?.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {actions.map((action) => (
              <Link
                key={action.to + action.label}
                to={action.to}
                onClick={onNavigate}
                className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-[12px] font-medium text-white transition-colors hover:bg-ink-hover"
              >
                {action.label}
                <ArrowRight size={13} />
              </Link>
            ))}
          </div>
        )}

        {error && isLast && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-medium text-ink underline-offset-4 hover:underline"
          >
            <RotateCcw size={12} /> Try again
          </button>
        )}

        {/* quick replies only under the newest finished answer */}
        {isLast && !streaming && suggestions?.length > 0 && (
          <div className="mt-3.5 flex flex-wrap gap-1.5">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => onSuggestion(suggestion)}
                className="rounded-full border border-line-strong bg-white px-3 py-1.5 text-[12px] text-ink-soft transition-all hover:border-ink hover:text-ink active:scale-95"
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default AssistantMessage;
