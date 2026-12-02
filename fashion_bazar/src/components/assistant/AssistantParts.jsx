import { Fragment } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, Package, Sparkles, Truck } from "lucide-react";
import SmartImage from "../SmartImage";
import { formatPrice } from "../../utils/formatPrice";
import { getPrices } from "../../utils/productPrice";
import { expectedDelivery } from "../../lib/assistant/assistantClient";

// Small building blocks of the assistant chat

export function AssistantAvatar({ size = "sm" }) {
  const box = { sm: "h-7 w-7", md: "h-9 w-9", lg: "h-14 w-14" }[size];
  const icon = { sm: 13, md: 16, lg: 24 }[size];
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full bg-brand-gradient text-sun shadow-[inset_0_1px_0_rgba(255,255,255,0.15)] ${box}`}
    >
      <Sparkles size={icon} strokeWidth={1.8} />
    </span>
  );
}

export function TypingDots() {
  return (
    <span className="inline-flex items-center gap-1 py-2" aria-label="Assistant is typing">
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          className="h-1.5 w-1.5 animate-dot rounded-full bg-muted"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
    </span>
  );
}

// "Searching the shop…" with a moving shine, like the model is working
export function StatusLine({ text }) {
  return (
    <p className="flex items-center gap-2 py-1 text-[12.5px] font-medium">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand/40" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-brand" />
      </span>
      <span className="animate-shimmer-text bg-[linear-gradient(90deg,var(--color-muted)_0%,var(--color-muted)_40%,var(--color-ink)_50%,var(--color-muted)_60%,var(--color-muted)_100%)] bg-[length:200%_100%] bg-clip-text text-transparent">
        {text}
      </span>
    </p>
  );
}

// Very small formatter: **bold**, line breaks and "• " bullet lines
export function RichText({ text, showCaret }) {
  const lines = text.split("\n");
  return (
    <div className="space-y-1.5 text-[14px] leading-relaxed text-ink-soft">
      {lines.map((line, i) => {
        if (!line.trim()) return null;
        const isBullet = line.startsWith("• ");
        const content = (isBullet ? line.slice(2) : line).split(/(\*\*[^*]+\*\*)/g).map((part, j) =>
          part.startsWith("**") && part.endsWith("**") ? (
            <strong key={j} className="font-semibold text-ink">
              {part.slice(2, -2)}
            </strong>
          ) : (
            <Fragment key={j}>{part}</Fragment>
          )
        );
        const caret =
          showCaret && i === lines.length - 1 ? (
            <span aria-hidden="true" className="ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[3px] animate-caret bg-brand" />
          ) : null;
        return isBullet ? (
          <p key={i} className="flex gap-2 pl-0.5">
            <span className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-brand" />
            <span>
              {content}
              {caret}
            </span>
          </p>
        ) : (
          <p key={i}>
            {content}
            {caret}
          </p>
        );
      })}
      {showCaret && !text.trim() && (
        <span aria-hidden="true" className="inline-block h-[1.05em] w-[2px] animate-caret bg-brand" />
      )}
    </div>
  );
}

// A sideways-scrolling row of small product cards
export function ProductRail({ products, seeAllHref, total, onNavigate }) {
  return (
    <div className="relative -mx-4 mt-3">
      <ul
        className="flex snap-x snap-mandatory gap-2.5 overflow-x-auto scroll-px-4 px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        aria-label="Suggested products"
      >
        {products.map((product, index) => {
          const { sale, original, discount } = getPrices(product);
          const image = product.image ?? product.images?.[0] ?? product.thumbnail;
          return (
            <li
              key={product._id}
              className="w-[138px] shrink-0 snap-start animate-fade-up"
              style={{ animationDelay: `${index * 60}ms` }}
            >
              <Link to={`/products/${product._id}`} onClick={onNavigate} className="group block">
                <div className="relative aspect-3/4 overflow-hidden rounded-lg bg-shimmer">
                  <SmartImage
                    src={image}
                    alt={product.name}
                    bg={product.bg}
                    imgClassName="transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                  {discount > 0 && (
                    <span className="absolute left-1.5 top-1.5 bg-pop px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-white">
                      {discount}% off
                    </span>
                  )}
                  {(product.stock ?? 1) <= 0 && (
                    <span className="absolute inset-x-0 bottom-0 bg-ink/75 py-1 text-center text-[10px] font-medium uppercase tracking-wider text-white">
                      Sold out
                    </span>
                  )}
                </div>
                {product.brand && (
                  <p className="mt-2 truncate text-[9.5px] font-medium uppercase tracking-[0.18em] text-subtle">{product.brand}</p>
                )}
                <p className={`line-clamp-2 text-[12.5px] leading-snug text-ink group-hover:underline ${product.brand ? "mt-0.5" : "mt-2"}`}>
                  {product.name}
                </p>
                <p className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-[13px] font-semibold text-ink">{formatPrice(sale)}</span>
                  {discount > 0 && <span className="text-[11px] text-subtle line-through">{formatPrice(original)}</span>}
                </p>
              </Link>
            </li>
          );
        })}
        {seeAllHref && (
          <li className="w-[110px] shrink-0 snap-start">
            <Link
              to={seeAllHref}
              onClick={onNavigate}
              className="flex aspect-3/4 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line-hover bg-snow px-3 text-center text-[12px] font-medium text-ink transition-colors hover:border-ink hover:bg-white"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white shadow-sm">
                <ArrowRight size={16} />
              </span>
              {total > products.length ? `See all ${total}` : "Open in shop"}
            </Link>
          </li>
        )}
      </ul>
      {/* fade at the edge hints that the row scrolls */}
      <span className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-linear-to-l from-white to-transparent" />
    </div>
  );
}

const STEPS = ["Ordered", "Packed", "Shipped", "Delivered"];

const STATUS_STYLE = {
  Ordered: "bg-info-50 text-info",
  Packed: "bg-info-50 text-info",
  Shipped: "bg-sun-50 text-sun-dark",
  Delivered: "bg-success-50 text-success",
  Cancelled: "bg-danger-50 text-danger",
  Returned: "bg-mist text-muted",
};

const shortDate = (value) =>
  value ? new Date(value).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }) : "";

export function OrderCard({ order, onNavigate }) {
  const stepIndex = STEPS.indexOf(order.status);
  const inProgress = stepIndex >= 0;
  const eta = expectedDelivery(order);
  const items = order.items ?? [];
  const itemCount = items.reduce((sum, item) => sum + (item.quantity ?? 1), 0);

  return (
    <article className="mt-3 animate-fade-up rounded-2xl border border-line bg-white p-3.5 shadow-[0_1px_2px_rgba(28,23,20,0.04)]">
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
            <Package size={14} className="text-brand" />
            {order.orderNumber ?? "Your order"}
          </p>
          <p className="mt-0.5 text-[11.5px] text-muted">
            {shortDate(order.createdAt)} · {itemCount} {itemCount === 1 ? "item" : "items"}
            {order.totalAmount != null && ` · ${formatPrice(order.totalAmount)}`}
          </p>
        </div>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${STATUS_STYLE[order.status] ?? "bg-mist text-muted"}`}>
          {order.status}
        </span>
      </header>

      {items.length > 0 && (
        <div className="mt-3 flex items-center gap-1.5">
          {items.slice(0, 4).map((item, i) => (
            <span key={i} className="h-12 w-9 overflow-hidden rounded-md bg-shimmer">
              <SmartImage src={item.image} alt={item.name} />
            </span>
          ))}
          {items.length > 4 && <span className="text-[11px] font-medium text-muted">+{items.length - 4}</span>}
        </div>
      )}

      {inProgress && (
        <div className="mt-4">
          <ol className="flex items-center" aria-label={`Order progress: ${order.status}`}>
            {STEPS.map((step, i) => {
              const done = i <= stepIndex;
              return (
                <li key={step} className={`flex items-center ${i < STEPS.length - 1 ? "flex-1" : ""}`}>
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                      done ? "border-brand bg-brand text-white" : "border-line-strong bg-white"
                    } ${i === stepIndex && step !== "Delivered" ? "ring-4 ring-brand-50" : ""}`}
                  >
                    {done && <Check size={11} strokeWidth={3} />}
                  </span>
                  {i < STEPS.length - 1 && (
                    <span className={`mx-1 h-0.5 flex-1 rounded-full ${i < stepIndex ? "bg-brand" : "bg-line-strong"}`} />
                  )}
                </li>
              );
            })}
          </ol>
          <div className="mt-1.5 flex justify-between text-[10px] font-medium text-subtle">
            {STEPS.map((step, i) => (
              <span key={step} className={i <= stepIndex ? "text-ink" : ""}>
                {step}
              </span>
            ))}
          </div>
        </div>
      )}

      <p className="mt-3 flex items-center gap-1.5 text-[12px] text-ink-soft">
        <Truck size={13} className="text-muted" />
        {order.status === "Delivered"
          ? `Delivered${order.deliveredAt ? ` on ${shortDate(order.deliveredAt)}` : ""}`
          : order.status === "Cancelled"
          ? "This order was cancelled"
          : order.status === "Returned"
          ? "Returned to the shop"
          : eta
          ? `Expected by ${shortDate(eta)}`
          : "We'll update you when it ships"}
      </p>

      <Link
        to={`/orders/${order._id}`}
        onClick={onNavigate}
        className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-ink py-2 text-[11px] font-medium uppercase tracking-[0.16em] text-ink transition-colors hover:bg-ink hover:text-white"
      >
        View order <ArrowRight size={13} />
      </Link>
    </article>
  );
}
