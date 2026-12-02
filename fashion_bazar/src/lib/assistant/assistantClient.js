// ---------------------------------------------------------------------------
// The assistant's "brain".
//
// The chat UI only knows one function: streamReply(). It sends the shopper's
// message and receives a stream of EVENTS through onEvent():
//
//   { type: "status", text: "Searching the shop…" }   a working step (text: null clears it)
//   { type: "text", delta: "Here are " }              a piece of the reply, shown as it arrives
//   { type: "products", items, seeAllHref }           product cards
//   { type: "orders", items }                         order tracking cards
//   { type: "action", label, to }                     a button that opens a page
//   { type: "suggestions", items: ["…", "…"] }        quick replies under the answer
//   { type: "memory", search }                        context kept for follow-ups ("cheaper")
//
// RIGHT NOW the reply is made here in the browser: understand.js reads the message
// with simple rules, then this file calls your real product / order / shipping APIs.
//
// LATER, when the backend has an LLM endpoint (e.g. POST /api/ai/chat that streams
// Server-Sent Events in the same shapes as above), replace the body of
// streamReply() with something like this. The UI won't need any change:
//
//   const res = await fetch(`${import.meta.env.VITE_API_URL}/ai/chat`, {
//     method: "POST",
//     headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
//     body: JSON.stringify({ messages: history }),
//     signal,
//   });
//   const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
//   let buffer = "";
//   for (;;) {
//     const { value, done } = await reader.read();
//     if (done) break;
//     buffer += value;
//     const lines = buffer.split("\n\n");
//     buffer = lines.pop();
//     for (const line of lines) {
//       if (line.startsWith("data: ")) onEvent(JSON.parse(line.slice(6)));
//     }
//   }
// ---------------------------------------------------------------------------

import { productapi } from "../api/productApi";
import { checkoutApi } from "../api/checkoutApi";
import { shippingApi } from "../api/shippingApi";
import { baseApi } from "../api/baseApi";
import "../api/categoryApi";
import { understand } from "./understand";
import { formatPrice } from "../../utils/formatPrice";
import { getPrices } from "../../utils/productPrice";

export const STARTER_PROMPTS = [
  { label: "Wedding guest outfits", prompt: "Outfits for a wedding", icon: "gem" },
  { label: "Summer looks under ₹1,500", prompt: "Summer looks under ₹1500", icon: "sun" },
  { label: "What's on sale?", prompt: "What's on sale right now?", icon: "percent" },
  { label: "Track my order", prompt: "Where is my order?", icon: "package" },
];

const DEFAULT_SUGGESTIONS = ["What's new?", "Shirts under ₹1000", "Track my order"];

// ----- small helpers -----

const abortError = () => new DOMException("The reply was stopped", "AbortError");

const wait = (ms, signal) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError());
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(abortError());
      },
      { once: true }
    );
  });

// Sends text a word or two at a time, like an LLM streaming its answer
async function typeOut(text, onEvent, signal) {
  const pieces = text.split(/(\s+)/);
  for (let i = 0; i < pieces.length; i += 4) {
    onEvent({ type: "text", delta: pieces.slice(i, i + 4).join("") });
    await wait(18 + Math.random() * 30, signal);
  }
}

// Runs an RTK Query endpoint outside React (same cache + login token as the rest of the site)
async function run(dispatch, endpoint, arg) {
  const request = dispatch(endpoint.initiate(arg));
  try {
    return await request.unwrap();
  } finally {
    request.unsubscribe();
  }
}

// categoryApi.js adds getCategory to the shared baseApi (imported above for that reason)
const categoryEndpoint = baseApi.endpoints.getCategory;

// Colours and categories that really exist, so "black" or "women" can be matched
let catalogPromise = null;
function loadCatalog(dispatch) {
  if (!catalogPromise) {
    catalogPromise = Promise.all([
      run(dispatch, productapi.endpoints.getProductFilters).catch(() => ({})),
      run(dispatch, categoryEndpoint).catch(() => []),
    ]).then(([filters, categories]) => ({
      colors: filters?.colors ?? [],
      categories: Array.isArray(categories) ? categories : categories?.items ?? [],
    }));
    // don't keep a failed load forever
    catalogPromise.then((c) => {
      if (!c.colors.length && !c.categories.length) catalogPromise = null;
    });
  }
  return catalogPromise;
}

const plural = (word) => (/(s|sh|ch|x)$/.test(word) ? word : `${word}s`);

// "black linen shirts in size M under ₹1,000"
function describe(search) {
  const parts = [];
  if (search.color) parts.push(search.color.toLowerCase());
  if (search.keywords?.length) {
    const words = [...search.keywords];
    words[words.length - 1] = plural(words[words.length - 1]);
    parts.push(words.join(" "));
  } else if (search.categoryName) {
    parts.push(`${search.categoryName.toLowerCase()} picks`);
  } else if (search.occasion) {
    parts.push(`pieces for ${search.occasion.label}`);
  } else if (search.onSale) {
    parts.push("deals");
  } else {
    parts.push("picks");
  }
  if (search.keywords?.length && search.categoryName) parts.push(`in ${search.categoryName}`);
  if (search.size) parts.push(`in size ${search.size}`);
  if (search.minPrice != null && search.maxPrice != null) {
    parts.push(`between ${formatPrice(search.minPrice)} and ${formatPrice(search.maxPrice)}`);
  } else if (search.maxPrice != null) {
    parts.push(`under ${formatPrice(search.maxPrice)}`);
  } else if (search.minPrice != null) {
    parts.push(`above ${formatPrice(search.minPrice)}`);
  }
  return parts.join(" ");
}

const OCCASION_TIPS = {
  wedding: "For day weddings, lighter shades and breathable fabrics feel best. Save deeper colours for evening functions.",
  festive: "Rich colours and a bit of embroidery always work for festive days.",
  diwali: "Go for rich colours. Gold, maroon and deep green photograph beautifully under diyas.",
  party: "One statement piece plus simple basics is the easiest party look.",
  office: "Stick to solid colours and a sharp fit. A good shirt does most of the work.",
  work: "Stick to solid colours and a sharp fit. A good shirt does most of the work.",
  formal: "Well-fitted and well-pressed beats expensive. Check the size before you buy.",
  summer: "Linen and cotton breathe best in the heat. Light colours keep you cooler.",
  beach: "Think light fabrics and easy fits that dry quickly.",
  winter: "Layer up: a light inner and a warm outer layer you can take off indoors.",
  date: "Wear something you feel confident in. Fit matters more than trend.",
};

// ----- product search with fallbacks, so the shopper rarely sees "nothing found" -----

async function searchProducts(dispatch, search) {
  const base = {
    size: search.size ?? undefined,
    color: search.color ?? undefined,
    category: search.category ?? undefined,
    minPrice: search.minPrice ?? undefined,
    maxPrice: search.maxPrice ?? undefined,
    onSale: search.onSale || undefined,
    sort: search.sort ?? undefined,
    limit: 8,
  };

  const attempts = [];
  if (search.keywords.length) {
    attempts.push(search.keywords.join(" "));
    if (search.keywords.length > 1) {
      attempts.push(...[...search.keywords].sort((a, b) => b.length - a.length));
    }
  }
  if (search.occasion && !search.keywords.length) attempts.push(...search.occasion.hints);
  if (!attempts.length) attempts.push(undefined);

  for (const q of attempts) {
    const result = await run(dispatch, productapi.endpoints.getProducts, { ...base, q });
    if (result?.items?.length) {
      return { items: result.items, total: result.total ?? result.items.length, q, relaxed: false };
    }
  }

  // nothing matched the words, so try the same filters without them
  if (search.keywords.length || search.occasion) {
    const result = await run(dispatch, productapi.endpoints.getProducts, base);
    if (result?.items?.length) {
      return { items: result.items, total: result.total ?? result.items.length, q: undefined, relaxed: true };
    }
  }
  return { items: [], total: 0, q: undefined, relaxed: false };
}

function shopLink(search, q) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (search.size) params.set("size", search.size);
  if (search.maxPrice != null) params.set("maxPrice", String(search.maxPrice));
  if (search.sort) params.set("sort", search.sort);
  const path = search.category ? `/categories/${search.category}` : search.onSale ? "/deals" : "/products";
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

function followUps(search, catalog) {
  const ideas = [];
  if (search.maxPrice != null) ideas.push("Show cheaper ones");
  else ideas.push("Under ₹1000");
  if (!search.size) ideas.push("Only size M");
  if (!search.color && catalog.colors?.length) {
    const colour = catalog.colors.find((c) => /black|white|blue|navy/i.test(c)) ?? catalog.colors[0];
    ideas.push(`In ${colour.toLowerCase()}`);
  }
  if (search.sort !== "newest") ideas.push("Newest first");
  return ideas.slice(0, 3);
}

async function replySearch(search, refined, { dispatch, signal, onEvent }) {
  onEvent({ type: "status", text: refined ? "Updating your results…" : "Searching the shop…" });
  const catalog = await loadCatalog(dispatch);
  const { items, total, q, relaxed } = await searchProducts(dispatch, search);
  await wait(250, signal);
  onEvent({ type: "status", text: null });
  onEvent({ type: "memory", search });

  if (!items.length) {
    await typeOut(
      `I couldn't find any ${describe(search)} right now. Try a different word, a higher budget, or browse everything in the shop.`,
      onEvent,
      signal
    );
    onEvent({ type: "action", label: "Browse the shop", to: "/products" });
    onEvent({ type: "suggestions", items: ["What's new?", "What's on sale?", "Shirts under ₹1000"] });
    return;
  }

  const prices = items.map((p) => getPrices(p).sale).filter((n) => n > 0);
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  const range = prices.length > 1 && low !== high ? ` Prices run from **${formatPrice(low)}** to **${formatPrice(high)}**.` : "";

  let intro;
  if (relaxed) {
    intro = `I couldn't find an exact match for "${search.keywords.join(" ") || search.occasion?.label}", but these are close`;
    const filters = describe({ ...search, keywords: [], occasion: null });
    intro += filters !== "picks" ? ` (${filters}):` : ":";
  } else if (search.occasion && !search.keywords.length) {
    intro = `Here are some ideas for **${search.occasion.label}**:`;
  } else {
    const count = total > items.length ? `${total} ` : `${items.length} `;
    intro = `I found ${count}**${describe(search)}**. Here are the best ones:`;
  }

  await typeOut(intro + range, onEvent, signal);
  onEvent({ type: "products", items, seeAllHref: shopLink(search, q), total });

  const tip = search.occasion ? OCCASION_TIPS[search.occasion.key] : null;
  if (tip) await typeOut(`\n\n💡 ${tip}`, onEvent, signal);

  onEvent({ type: "suggestions", items: followUps(search, catalog) });
}

// ----- orders -----

const ACTIVE = ["Ordered", "Packed", "Shipped"];

export function expectedDelivery(order) {
  const days = order?.deliveryDays?.max;
  if (!order?.createdAt || !days) return null;
  const date = new Date(order.createdAt);
  date.setDate(date.getDate() + days);
  return date;
}

const formatDay = (date) =>
  date.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

async function replyOrders({ dispatch, isLoggedIn, signal, onEvent }) {
  if (!isLoggedIn) {
    await typeOut("Log in and I can check your orders for you right here.", onEvent, signal);
    onEvent({ type: "action", label: "Log in", to: "/login" });
    onEvent({ type: "suggestions", items: ["Shipping charges", "Return policy"] });
    return;
  }

  onEvent({ type: "status", text: "Checking your orders…" });
  const data = await run(dispatch, checkoutApi.endpoints.getMyOrders);
  const orders = Array.isArray(data) ? data : data?.items ?? [];
  await wait(200, signal);
  onEvent({ type: "status", text: null });

  if (!orders.length) {
    await typeOut("You haven't placed any orders yet. Want me to help you find something?", onEvent, signal);
    onEvent({ type: "suggestions", items: ["What's new?", "What's on sale?"] });
    return;
  }

  const active = orders.filter((o) => ACTIVE.includes(o.status));
  const shown = (active.length ? active : orders).slice(0, 2);
  const first = shown[0];
  const eta = expectedDelivery(first);

  let text;
  if (active.length > 1) {
    text = `You have **${active.length} orders** on the way. Here are the latest:`;
  } else if (active.length === 1) {
    text = `Your order **${first.orderNumber ?? ""}** is **${first.status.toLowerCase()}**`;
    text += eta ? ` and should arrive by **${formatDay(eta)}**.` : ".";
  } else {
    text = `Nothing is on the way right now. Here's your most recent order, which is **${first.status.toLowerCase()}**:`;
  }

  await typeOut(text, onEvent, signal);
  onEvent({ type: "orders", items: shown });
  onEvent({ type: "suggestions", items: ["How do returns work?", "What's new?"] });
}

// ----- help answers -----

async function replyShipping({ dispatch, signal, onEvent }) {
  onEvent({ type: "status", text: "Checking delivery options…" });
  let methods;
  try {
    const data = await run(dispatch, shippingApi.endpoints.getShipping);
    methods = Array.isArray(data)
      ? data
      : Object.entries(data ?? {}).map(([code, m]) => ({ code, name: code[0].toUpperCase() + code.slice(1), ...m }));
  } catch {
    methods = [];
  }
  methods = methods.filter((m) => m && m.enabled !== false);
  onEvent({ type: "status", text: null });

  if (!methods.length) {
    await typeOut("Delivery charges are shown at checkout, before you pay. Cash on delivery is available too.", onEvent, signal);
  } else {
    const lines = methods.map((m) => {
      const price = Number(m.price) > 0 ? formatPrice(m.price) : "Free";
      const free = m.freeAbove != null && Number(m.price) > 0 ? `, free above ${formatPrice(m.freeAbove)}` : "";
      const days = m.minDays != null && m.maxDays != null ? ` · ${m.minDays}–${m.maxDays} days` : "";
      return `• **${m.name ?? m.code}**: ${price}${free}${days}`;
    });
    await typeOut(`Here's how delivery works:\n\n${lines.join("\n")}\n\nYou can pay online or choose cash on delivery.`, onEvent, signal);
  }
  onEvent({ type: "suggestions", items: ["Track my order", "Return policy"] });
}

async function replyReturns({ isLoggedIn, signal, onEvent }) {
  await typeOut(
    "Here's how it works:\n\n" +
      "• **Cancel** any time before your order ships, from Account → Orders.\n" +
      "• **Return** a delivered order within **30 days**. We'll arrange a pickup.\n" +
      "• **Refunds**: online payments go back to your original payment method once we receive the item. Cash-on-delivery refunds go to the UPI ID or bank account you give us.",
    onEvent,
    signal
  );
  onEvent(isLoggedIn ? { type: "action", label: "Go to my orders", to: "/account" } : { type: "action", label: "Read the FAQ", to: "/help/faq" });
  onEvent({ type: "suggestions", items: ["Track my order", "Shipping charges"] });
}

async function replySizing({ signal, onEvent }) {
  await typeOut(
    "Each product page lists the sizes that are in stock (XXS to 3XL). If you're between two sizes, go one size up for relaxed fits like kurtas and shirts. For fitted pieces, pick your usual size.\n\n" +
      "Tell me your size and I'll only show things that come in it. For example: \"shirts in size M\".",
    onEvent,
    signal
  );
  onEvent({ type: "suggestions", items: ["Shirts in size M", "Dresses in size S", "Size XL kurtas"] });
}

// ----- the one function the UI calls -----

export async function streamReply({ text, history = [], dispatch, isLoggedIn, signal, onEvent }) {
  // the last search, so "cheaper" or "in black" can change it
  const previousSearch = [...history].reverse().find((m) => m.role === "assistant" && m.search)?.search ?? null;

  await wait(350, signal); // feels like thinking, and lets the typing dots show
  const catalog = await loadCatalog(dispatch);
  const { intent, search, refined } = understand(text, previousSearch, catalog);
  const ctx = { dispatch, isLoggedIn, signal, onEvent };

  switch (intent) {
    case "greeting":
      await typeOut(
        "Hi! 👋 I'm your Fashion Bazar style assistant. Tell me what you're looking for, like an occasion, a budget, a colour or a size, and I'll pull options from the shop.",
        onEvent,
        signal
      );
      onEvent({ type: "suggestions", items: DEFAULT_SUGGESTIONS });
      return;
    case "thanks":
      await typeOut("Happy to help! Anything else you're looking for?", onEvent, signal);
      onEvent({ type: "suggestions", items: DEFAULT_SUGGESTIONS });
      return;
    case "orders":
      return replyOrders(ctx);
    case "shipping":
      return replyShipping(ctx);
    case "returns":
      return replyReturns(ctx);
    case "sizing":
      return replySizing(ctx);
    case "search":
      return replySearch(search, refined, ctx);
    default:
      await typeOut(
        "I'm still learning 🙂 Right now I can **find products** (try an occasion, colour, size or budget), **track your orders**, and answer questions about **shipping and returns**.",
        onEvent,
        signal
      );
      onEvent({ type: "suggestions", items: DEFAULT_SUGGESTIONS });
  }
}
