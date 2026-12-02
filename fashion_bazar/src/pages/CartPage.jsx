import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import SmartImage from "../components/SmartImage";
import ProductCard from "../components/ProductCard";
import { useGetProductsQuery } from "../lib/api/productApi";
import { useGetCategoryQuery } from "../lib/api/categoryApi";
import {
  Minus,
  Plus,
  Trash2,
  ArrowRight,
  ArrowLeft,
  ShoppingBag,
  Heart,
  Truck,
  ShieldCheck,
  Banknote,
  Lock,
  Sparkles,
  PartyPopper,
  X,
} from "lucide-react";
import { formatPrice } from "../utils/formatPrice";
import { getPrices } from "../utils/productPrice";
import { useGetShippingQuery } from "../lib/api/shippingApi";
import { DEFAULT_SHIPPING, calcShipping } from "../utils/shipping";
import {useIsWishlist} from "../hooks/isWishList"
import {
  useGetCartItemsQuery,
  useDeleteCartItemMutation,
  useUpdateCartItemMutation,
} from "../lib/api/cartApi";
import { useSelector } from "react-redux";
import { useAddToWishlistMutation ,useDeleteFromWishListMutation} from "../lib/api/wishlistApi";
import { ErrorState, LoadingState } from "../components/QueryState";


// colours for the category chips on the empty bag (the categories themselves come from the API)
const CHIP_TONES = [
  "bg-pop-50 text-pop-dark hover:bg-pop hover:text-white",
  "bg-sun-50 text-ink hover:bg-sun",
  "bg-mint-50 text-ink hover:bg-mint hover:text-white",
  "bg-sky-50 text-ink hover:bg-sky hover:text-white",
];

const money = formatPrice;

/* ---------------------------------------------------------------- */

function PaymentChips({ className = "" }) {
  const chips = [
    { label: "VISA", tone: "text-info italic tracking-tight" },
    { label: "Mastercard", tone: "text-coral" },
    { label: "UPI", tone: "text-mint" },
    { label: "COD", tone: "text-ink-soft" },
  ];
  return (
    <ul className={`flex flex-wrap items-center gap-1.5 ${className}`} aria-label="Accepted payment methods">
      {chips.map((c) => (
        <li
          key={c.label}
          className={`rounded-md border border-line bg-white px-2 py-1 text-[10px] font-extrabold uppercase ${c.tone}`}
        >
          {c.label}
        </li>
      ))}
    </ul>
  );
}

// freeAt = standard delivery's "free on orders of" amount from the admin's Shipping page
function FreeShippingBar({ subtotal, freeAt }) {
  const remaining = Math.max(0, freeAt - subtotal);
  const unlocked = remaining === 0;
  const pct = freeAt > 0 ? Math.min(100, Math.round((subtotal / freeAt) * 100)) : 100;

  return (
    <div
      className={`relative overflow-hidden rounded-3xl border p-4 sm:p-5 ${
        unlocked ? "border-mint/30 bg-mint-50" : "border-brand/15 bg-brand-50"
      }`}
    >
      <div className="flex items-center gap-3">
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
            unlocked ? "bg-mint text-white" : "bg-white text-brand"
          }`}
        >
          {unlocked ? <PartyPopper size={18} /> : <Truck size={18} />}
        </span>
        <p className="text-sm text-ink" aria-live="polite">
          {unlocked ? (
            <>
              <span className="font-bold">Yay! You&apos;ve unlocked free shipping.</span>{" "}
              <span className="text-muted">Your bag ships on us.</span>
            </>
          ) : (
            <>
              You&apos;re <span className="font-bold text-brand">{money(remaining)}</span> away from{" "}
              <span className="font-bold">free shipping</span>
            </>
          )}
        </p>
      </div>
      <div
        className="mt-3.5 h-2 w-full overflow-hidden rounded-full bg-white"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label="Progress towards free shipping"
      >
        <div
          className="h-full rounded-full bg-brand-gradient transition-[width] duration-700 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

// Real availability of a bag line (checkout refuses lines that can't be bought)
function StockChip({ product, quantity }) {
  const stock = product?.stock ?? 0;
  const problem =
    !product || product.isActive === false
      ? "No longer available — please remove"
      : stock <= 0
      ? "Out of stock — please remove"
      : quantity > stock
      ? `Only ${stock} left — lower the quantity`
      : null;
  if (problem) {
    return (
      <span className="rounded-full bg-danger-50 px-2.5 py-1 text-[11px] font-semibold text-danger">{problem}</span>
    );
  }
  return (
    <span className="hidden rounded-full bg-success-50 px-2.5 py-1 text-[11px] font-semibold text-success sm:inline">
      {stock <= 5 ? `Only ${stock} left` : "In stock"}
    </span>
  );
}

function QtyStepper({ item }) {
  const [updateCartItem] = useUpdateCartItemMutation();

  const changeQty = (delta) => {
    const next = item.quantity + delta;
    if (next < 1) return;
    updateCartItem({ id: item._id, quantity: next });
  };

  return (
    <div className="inline-flex items-center rounded-full border border-line-strong bg-white">
      <button
        type="button"
        onClick={() => changeQty(-1)}
        disabled={item.quantity <= 1}
        className="flex h-9 w-9 items-center justify-center rounded-full text-ink transition-colors hover:bg-mist disabled:cursor-not-allowed disabled:text-faint disabled:hover:bg-transparent"
        aria-label={`Decrease quantity of ${item.productID?.name}`}
      >
        <Minus size={14} />
      </button>
      <span className="w-7 text-center text-sm font-semibold tabular-nums text-ink" aria-live="polite">
        {item.quantity}
      </span>
      <button
        type="button"
        onClick={() => changeQty(1)}
        disabled={item.quantity >= (item.productID?.stock ?? 0)}
        className="flex h-9 w-9 items-center justify-center rounded-full text-ink transition-colors hover:bg-mist disabled:cursor-not-allowed disabled:text-faint disabled:hover:bg-transparent"
        aria-label={`Increase quantity of ${item.productID?.name}`}
      >
        <Plus size={14} />
      </button>
    </div>
  );
}

function CartItem({ item }) {
  const [addToWishlist] = useAddToWishlistMutation();
  const [deleteCartItem] = useDeleteCartItemMutation();
  const [deleteFromWishlist] = useDeleteFromWishListMutation();
  const { isWishlisted, wishlistItemId } = useIsWishlist(item.productID?._id);
 
  const product = item?.productID;

  const handleWishlist = () => {
    if(isWishlisted){
      deleteFromWishlist(wishlistItemId);
    }else{
      addToWishlist(product?._id);
    }
  };

  return (
    <li className="group relative flex gap-4 rounded-3xl border border-line bg-white p-3.5 transition-all hover:border-line-hover hover:shadow-[0_14px_36px_rgba(26,16,51,0.06)] sm:gap-5 sm:p-4">
      <Link
        to={`/products/${product?._id}`}
        className="h-32 w-24 shrink-0 overflow-hidden rounded-2xl sm:h-40 sm:w-32"
      >
        <SmartImage
          src={product?.images?.[0]}
          alt={product?.name}
          bg={item.bg}
          imgClassName="transition-transform duration-500 group-hover:scale-105"
        />
      </Link>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            {item.seller && (
              <p className="text-[11px] font-semibold uppercase tracking-wider text-subtle">
                {item.seller}
              </p>
            )}
            <Link
              to={`/products/${product?._id}`}
              className="mt-0.5 line-clamp-2 text-[15px] font-semibold leading-snug text-ink hover:text-brand sm:text-base"
            >
              {product?.name}
            </Link>
          </div>
          <button
            type="button"
            onClick={() => deleteCartItem(item._id)}
            aria-label={`Remove ${product?.name} from bag`}
            className="-mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-subtle transition-colors hover:bg-danger-50 hover:text-danger"
          >
            <Trash2 size={16} />
          </button>
        </div>

        <div className="mt-2 flex flex-wrap gap-1.5">
          {item.size && (
            <span className="rounded-full bg-mist px-2.5 py-1 text-[11px] font-medium text-ink-soft">
              Size: <span className="font-semibold text-ink">{item.size}</span>
            </span>
          )}
          <StockChip product={product} quantity={item.quantity} />
        </div>

        <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-3">
          <QtyStepper item={item} />
          <div className="text-right">
            <p className="text-base font-bold tabular-nums text-ink sm:text-lg">
              {money(getPrices(product).sale * item.quantity)}
            </p>
            {getPrices(product).sale > 0 && item.quantity > 1 && (
              <p className="text-[11px] text-subtle">{money(getPrices(product).sale)} each</p>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line pt-2.5 text-xs font-semibold">
          <button
            type="button"
            onClick={handleWishlist}
            aria-pressed={isWishlisted}
            className={`inline-flex items-center gap-1.5 rounded-full py-1 transition-colors ${
              isWishlisted ? "text-red-500 hover:text-red-600" : "text-muted hover:text-pop"
            }`}
          >
            <Heart size={13} className={isWishlisted ? "fill-red-500" : ""} />
            {isWishlisted ? "Remove from wishlist" : "Move to wishlist"}
          </button>
        </div>
      </div>
    </li>
  );
}

function SummaryRow({ label, value, tone = "text-ink" }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className={`font-medium tabular-nums ${tone}`}>{value}</dd>
    </div>
  );
}

// Real products from the shop, leaving out the ones already in the bag
function YouMightAlsoLike({ excludeIds = [] }) {
  const { data } = useGetProductsQuery({ limit: 8 });
  const picks = (data?.items ?? []).filter((p) => !excludeIds.includes(p._id)).slice(0, 4);
  if (picks.length === 0) return null;

  return (
    <section aria-labelledby="also-like" className="mt-14 lg:mt-20">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 rounded-full bg-sun-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-ink">
            <Sparkles size={12} className="text-sun-dark" /> Picked for you
          </p>
          <h2 id="also-like" className="mt-2 text-2xl font-bold text-ink sm:text-[28px]">
            You might also like
          </h2>
        </div>
        <Link
          to="/products"
          className="hidden shrink-0 items-center gap-1 text-sm font-semibold text-brand hover:text-brand-dark sm:inline-flex"
        >
          View all <ArrowRight size={15} />
        </Link>
      </div>
      <div className="-mx-5 mt-6 flex snap-x gap-4 overflow-x-auto px-5 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0 sm:pb-0 lg:gap-6">
        {picks.map((p) => (
          <div key={p._id} className="w-44 shrink-0 snap-start sm:w-auto">
            <ProductCard product={p} />
          </div>
        ))}
      </div>
    </section>
  );
}

function EmptyBag() {
  const { data: categories = [] } = useGetCategoryQuery();
  return (
    <div className="mx-auto max-w-7xl px-5 pb-16 pt-12 sm:px-6 lg:px-8 lg:pt-16">
      <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-50 via-white to-sun-50 px-6 py-14 text-center sm:py-20">
        <div className="pointer-events-none absolute -left-20 -top-20 h-72 w-72 animate-blob rounded-full bg-brand/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-16 h-72 w-72 animate-blob rounded-full bg-pop/15 blur-3xl [animation-delay:-5s]" />

        <div className="relative mx-auto h-36 w-36 animate-fade-up">
          <span className="absolute inset-0 rounded-full bg-white shadow-xl shadow-brand/20" />
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-20 w-20 animate-float items-center justify-center rounded-3xl bg-brand-gradient text-white shadow-lg">
              <ShoppingBag size={34} strokeWidth={1.8} />
            </span>
          </span>
          <span className="absolute -right-1 top-3 flex h-9 w-9 animate-wiggle items-center justify-center rounded-full bg-sun text-ink shadow-md">
            <Heart size={15} className="fill-ink" />
          </span>
          <span className="absolute -left-2 bottom-5 h-4 w-4 rounded-full bg-mint" />
          <span className="absolute bottom-0 right-6 h-2.5 w-2.5 rounded-full bg-coral" />
          <span className="absolute left-4 top-1 h-2 w-2 rounded-full bg-sky" />
        </div>

        <h1 className="relative mt-8 text-3xl font-extrabold text-ink sm:text-4xl">
          Your bag is <span className="text-gradient">feeling light</span>
        </h1>
        <p className="relative mx-auto mt-3 max-w-md text-[15px] text-muted">
          Nothing here yet — browse the bazar and find something worth carrying home.
        </p>
        <div className="relative mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/products"
            className="group inline-flex items-center gap-2 rounded-full bg-brand-gradient px-7 py-3.5 text-sm font-semibold text-white shadow-[0_12px_30px_-8px_var(--color-pop)] transition-all hover:-translate-y-0.5"
          >
            Start shopping
            <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
          </Link>
          <Link
            to="/account"
            className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-white px-6 py-3.5 text-sm font-semibold text-ink transition-colors hover:border-line-hover hover:bg-mist"
          >
            <Heart size={15} /> View wishlist
          </Link>
        </div>
        <nav aria-label="Shop by category" className="relative mt-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-subtle">Or jump into</p>
          <ul className="mt-3 flex flex-wrap justify-center gap-2">
            {categories.slice(0, 4).map((c, i) => (
              <li key={c.slug}>
                <Link
                  to={`/categories/${c.slug}`}
                  className={`inline-block rounded-full px-4 py-2 text-sm font-semibold transition-colors ${CHIP_TONES[i % CHIP_TONES.length]}`}
                >
                  {c.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <YouMightAlsoLike />
    </div>
  );
}

/* ---------------------------------------------------------------- */

function CartPage() {
  // promo code is currently disabled (PromoForm commented out), kept for the discount row
  const [appliedPromo, setAppliedPromo] = useState(null);

  const token = useSelector((state) => state.auth.token);
  // the bag lives on the server, so it needs a login (skip the request when logged out)
  const {
    data: cartItems = [],
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useGetCartItemsQuery(undefined, { skip: !token });
  // delivery options set by the admin (defaults only while loading); the bag shows the default (first) one
  const { data: shippingData } = useGetShippingQuery();
  const defaultShipping = (shippingData?.length ? shippingData : DEFAULT_SHIPPING)[0];

  const removePromo = () => setAppliedPromo(null);

  // all hooks are above; early returns are safe from here on
  if (!token) return <Navigate to="/login" replace state={{ from: "/cart" }} />;
  if (isLoading) return <LoadingState label="Loading your bag…" />;
  if (isError) {
    return (
      <ErrorState
        title="We couldn't load your bag"
        message="Your items are safe. Check your connection and try again."
        onRetry={refetch}
        retrying={isFetching}
      />
    );
  }
  if (cartItems.length === 0) return <EmptyBag />;

  const subtotal = cartItems.reduce(
    (sum, item) => sum + getPrices(item.productID).sale * item.quantity,
    0
  );
  const unitCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const shipping = subtotal === 0 ? 0 : calcShipping(defaultShipping, subtotal);
  const discount = appliedPromo ? Math.round(subtotal * (appliedPromo.percent / 100)) : 0;
  const total = subtotal + shipping - discount;
  const savings = discount + (shipping === 0 ? defaultShipping.price : 0);
  // only show the "away from free shipping" bar if the default delivery can become free
  const freeShippingAt =
    defaultShipping.freeAbove != null && defaultShipping.price > 0 ? defaultShipping.freeAbove : null;

  return (
    <div className="mx-auto max-w-7xl px-5 pb-12 pt-8 sm:px-6 lg:px-8 lg:pb-16 lg:pt-10">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-extrabold text-ink sm:text-4xl">
            Your bag
            <span className="rounded-full bg-pop-50 px-3 py-1 font-sans text-sm font-bold text-pop-dark">
              {unitCount} {unitCount === 1 ? "item" : "items"}
            </span>
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            From {cartItems.length} independent {cartItems.length === 1 ? "seller" : "sellers"} · items aren&apos;t reserved until checkout
          </p>
        </div>
        <Link
          to="/products"
          className="group inline-flex items-center gap-1.5 rounded-full border border-line-strong px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-line-hover hover:bg-mist"
        >
          <ArrowLeft size={15} className="transition-transform group-hover:-translate-x-0.5" />
          Continue shopping
        </Link>
      </header>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-10">
        {/* Items */}
        <section aria-label="Items in your bag" className="flex min-w-0 flex-col gap-4">
          {freeShippingAt !== null && <FreeShippingBar subtotal={subtotal} freeAt={freeShippingAt} />}
          <ul className="flex flex-col gap-3 sm:gap-4">
            {cartItems.map((item) => (
              <CartItem key={item._id} item={item} />
            ))}
          </ul>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              { icon: Banknote, title: "Cash on delivery", desc: "Pay when it arrives", tone: "bg-pop-50 text-pop" },
              { icon: ShieldCheck, title: "Buyer protection", desc: "On every order", tone: "bg-mint-50 text-mint" },
              { icon: Truck, title: "Tracked delivery", desc: "From each seller", tone: "bg-sky-50 text-sky" },
            ].map(({ icon: Icon, title, desc, tone }) => (
              <div key={title} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3.5">
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                  <Icon size={18} />
                </span>
                <span>
                  <span className="block text-sm font-bold text-ink">{title}</span>
                  <span className="block text-xs text-subtle">{desc}</span>
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Summary */}
        <aside aria-labelledby="summary-title" className="lg:sticky lg:top-32">
          <div className="rounded-3xl border border-line bg-white p-5 shadow-[0_20px_50px_-30px_rgba(26,16,51,0.25)] sm:p-6">
            <h2 id="summary-title" className="text-xl font-bold text-ink">
              Order summary
            </h2>

            <dl className="mt-5 flex flex-col gap-3 border-t border-dashed border-line-strong pt-5 text-sm">
              <SummaryRow label={`Subtotal (${unitCount} items)`} value={money(subtotal)} />
              <SummaryRow
                label="Shipping"
                value={shipping === 0 ? "Free" : money(shipping)}
                tone={shipping === 0 ? "text-success font-semibold" : "text-ink"}
              />
              {discount > 0 && (
                <div className="flex items-center justify-between gap-4">
                  <dt className="flex items-center gap-2 text-success">
                    Discount
                    <span className="inline-flex items-center gap-1 rounded-full bg-success-50 px-2 py-0.5 text-[11px] font-bold">
                      {appliedPromo.code}
                      <button
                        type="button"
                        onClick={removePromo}
                        aria-label={`Remove promo code ${appliedPromo.code}`}
                        className="rounded-full hover:text-ink"
                      >
                        <X size={11} />
                      </button>
                    </span>
                  </dt>
                  <dd className="font-semibold tabular-nums text-success">-{money(discount)}</dd>
                </div>
              )}
            </dl>

            <div className="mt-5 flex items-end justify-between border-t border-line-strong pt-4">
              <div>
                <p className="text-sm font-bold text-ink">Total</p>
                <p className="text-[11px] text-subtle">Taxes included</p>
              </div>
              <p className="text-2xl font-extrabold tabular-nums text-ink">{money(total)}</p>
            </div>

            {savings > 0 && (
              <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-success-50 px-3 py-2 text-xs font-semibold text-success">
                <Sparkles size={13} /> You&apos;re saving {money(savings)} on this order
              </p>
            )}

            <Link
              to="/checkout"
              className="group mt-5 flex items-center justify-center gap-2 rounded-full bg-brand-gradient py-4 text-[15px] font-semibold text-white shadow-[0_12px_30px_-8px_var(--color-pop)] transition-all hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-8px_var(--color-pop)] active:translate-y-0"
            >
              <Lock size={15} />
              Secure checkout
              <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
            </Link>

            <div className="mt-5 flex flex-col items-center gap-2.5">
              <PaymentChips className="justify-center" />
              <p className="flex items-center gap-1.5 text-[11px] text-subtle">
                <ShieldCheck size={12} className="text-mint" />
                Secure online payments via Razorpay
              </p>
            </div>
          </div>

          <p className="mt-4 rounded-2xl bg-sun-50 px-4 py-3 text-xs text-ink-soft">
            <span className="font-bold text-ink">Need help?</span>{" "}
            <Link to="/contact" className="font-semibold text-brand hover:underline">
              Contact our support team
            </Link>
            .
          </p>
        </aside>
      </div>

      <YouMightAlsoLike excludeIds={cartItems.map((item) => item.productID?._id)} />

      {/* Mobile sticky checkout bar */}
      <div data-mobile-cta className="fixed inset-x-0 bottom-16 z-30 border-t border-line bg-white/95 px-4 py-3 shadow-[0_-10px_30px_-15px_rgba(26,16,51,0.25)] backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-subtle">
              Total · {unitCount} items
            </p>
            <p className="flex items-baseline gap-2">
              <span className="text-lg font-extrabold tabular-nums text-ink">{money(total)}</span>
              {savings > 0 && (
                <span className="truncate text-[11px] font-semibold text-success">
                  saving {money(savings)}
                </span>
              )}
            </p>
          </div>
          <Link
            to="/checkout"
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-brand-gradient px-6 py-3 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_var(--color-pop)] active:scale-[0.98]"
          >
            Checkout
            <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </div>
  );
}

export default CartPage;
