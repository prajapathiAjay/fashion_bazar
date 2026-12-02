// Turns a shopper's message into an intent plus search filters.
//
// This is a small, rule-based stand-in for what an LLM will do later. A real model
// returns the same kind of result through "tool calls", e.g.
//   searchProducts({ q: "shirt", maxPrice: 1000, size: "M" })
// so the rest of the assistant won't need to change when you swap this out.

const SIZES = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL"];

// Words that say nothing about the product itself
const STOP_WORDS = new Set([
  "a", "an", "the", "i", "im", "i'm", "me", "my", "we", "you", "your", "it", "is", "are", "am", "be",
  "want", "wanna", "need", "looking", "look", "find", "show", "get", "give", "buy", "see", "browse",
  "some", "any", "something", "anything", "please", "pls", "plz", "can", "could", "would", "will",
  "for", "to", "of", "in", "on", "at", "with", "and", "or", "but", "that", "this", "these", "those",
  "under", "below", "above", "over", "less", "more", "than", "within", "upto", "up", "max", "min",
  "between", "from", "around", "about", "rs", "inr", "rupees", "price", "budget", "range",
  "size", "colour", "color", "only", "also", "just", "like", "good", "nice", "best", "new", "latest",
  "cheap", "cheaper", "cheapest", "affordable", "options", "option", "items", "item", "products",
  "product", "stuff", "things", "outfit", "outfits", "wear", "clothes", "clothing", "look", "looks",
  "suggest", "recommend", "me", "something", "what", "which", "do", "have", "has", "got", "there",
  "sale", "deal", "deals", "discount", "discounts", "offer", "offers", "top", "rated", "popular",
  "hi", "hello", "hey", "ok", "okay", "yes", "now", "today", "one", "ones", "same", "other",
  "what", "how", "why", "when", "where", "who", "right", "currently", "available", "there", "here",
]);

// Occasions aren't product names, so they're mapped to things worth searching for
const OCCASIONS = {
  wedding: { label: "a wedding", hints: ["kurta", "sherwani", "saree", "lehenga", "ethnic", "suit"] },
  festive: { label: "festive days", hints: ["kurta", "ethnic", "saree", "lehenga"] },
  diwali: { label: "Diwali", hints: ["kurta", "ethnic", "saree"] },
  party: { label: "a party", hints: ["dress", "shirt", "blazer", "top"] },
  office: { label: "the office", hints: ["shirt", "blazer", "trouser", "formal"] },
  work: { label: "work", hints: ["shirt", "blazer", "trouser", "formal"] },
  formal: { label: "formal days", hints: ["blazer", "shirt", "trouser", "suit"] },
  casual: { label: "everyday wear", hints: ["t-shirt", "tee", "jeans", "shirt"] },
  date: { label: "a date night", hints: ["dress", "shirt", "top"] },
  summer: { label: "summer", hints: ["linen", "cotton", "shorts", "t-shirt"] },
  beach: { label: "the beach", hints: ["shorts", "linen", "dress"] },
  winter: { label: "winter", hints: ["jacket", "sweater", "hoodie", "coat"] },
  gym: { label: "the gym", hints: ["track", "active", "shorts", "t-shirt"] },
};

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const singular = (word) =>
  word.length > 3 && word.endsWith("s") && !word.endsWith("ss") ? word.slice(0, -1) : word;

const toNumber = (digits, thousands) => {
  const n = Number(String(digits).replace(/,/g, ""));
  if (!Number.isFinite(n)) return null;
  return thousands ? n * 1000 : n;
};

const PRICE = String.raw`(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)\s*(k)?`;

// Reads prices out of phrases like "under ₹1,500", "below 2k", "between 500 and 1000"
function readPrices(text) {
  let minPrice = null;
  let maxPrice = null;

  const between = text.match(new RegExp(String.raw`between\s*${PRICE}\s*(?:and|to|-)\s*${PRICE}`, "i"));
  if (between) {
    minPrice = toNumber(between[1], between[2]);
    maxPrice = toNumber(between[3], between[4]);
    return { minPrice, maxPrice };
  }
  const under = text.match(new RegExp(String.raw`(?:under|below|less than|within|upto|up to|max|maximum|<)\s*${PRICE}`, "i"));
  if (under) maxPrice = toNumber(under[1], under[2]);

  const over = text.match(new RegExp(String.raw`(?:above|over|more than|starting|min|minimum|>)\s*${PRICE}`, "i"));
  if (over) minPrice = toNumber(over[1], over[2]);

  // "a shirt for 999" / "₹800 kurta" -> treat a lone rupee amount as the budget
  if (minPrice == null && maxPrice == null) {
    const lone = text.match(/(?:₹|rs\.?|inr)\s*([\d,]+)\s*(k)?|([\d,]+)\s*(k)?\s*(?:rs|rupees|inr)\b/i);
    if (lone) maxPrice = toNumber(lone[1] ?? lone[3], lone[2] ?? lone[4]);
  }
  return { minPrice, maxPrice };
}

function readSize(text) {
  const named = text.match(/\bsize\s*[:-]?\s*(xxs|xs|s|m|l|xl|xxl|3xl)\b/i);
  if (named) return named[1].toUpperCase();
  // a bare "XL" is clearly a size; a bare "s" or "m" is too risky to guess
  const bare = text.match(/\b(xxs|xs|xl|xxl|3xl)\b/i);
  if (bare) return bare[1].toUpperCase();
  const small = text.match(/\b(small|medium|large)\b/i);
  if (small) return { small: "S", medium: "M", large: "L" }[small[1].toLowerCase()];
  return null;
}

// catalog = { colors: [...], categories: [{ slug, categoryName }] } fetched from the API,
// so only colours and categories that really exist are matched
export function understand(message, previousSearch, catalog = {}) {
  const text = message.trim();
  // "what's" -> "what", and curly quotes -> straight, so words compare cleanly
  const lower = text.toLowerCase().replace(/[‘’]/g, "'").replace(/'s\b/g, "");
  const words = lower.match(/[a-z0-9-]+/g) ?? [];

  // ----- conversation intents -----
  if (/^(hi+|hello+|hey+|hiya|namaste|yo|good (morning|afternoon|evening))\b[\s!.]*$/i.test(text)) {
    return { intent: "greeting" };
  }
  if (/\b(thanks|thank you|thx|ty|great|awesome|perfect)\b/i.test(text) && words.length <= 5) {
    return { intent: "thanks" };
  }
  if (/\b(track|where('?s| is)? my|my orders?|order status|delivery status|parcel|package|when will .* (arrive|come|deliver))\b/i.test(text)) {
    return { intent: "orders" };
  }
  if (/\b(returns?|returning|refunds?|cancel\w*|exchanges?|replace\w*)\b/i.test(text)) {
    return { intent: "returns" };
  }
  if (/\b(shipping|delivery (charge|fee|cost|time)|free delivery|how long .*deliver|deliver.* how long|cod|cash on delivery)\b/i.test(text)) {
    return { intent: "shipping" };
  }
  if (/\b(size guide|size chart|which size|what size|my size|fit me|sizing)\b/i.test(text)) {
    return { intent: "sizing" };
  }

  // ----- product search -----
  const { minPrice, maxPrice } = readPrices(lower);
  const size = readSize(lower);

  const colors = (catalog.colors ?? []).filter((c) =>
    new RegExp(`\\b${escapeRegex(c.toLowerCase())}\\b`).test(lower)
  );

  const matchedCategory = (catalog.categories ?? []).find((cat) => {
    const names = [cat.slug, cat.categoryName].filter(Boolean).map((n) => n.toLowerCase());
    const variants = names.flatMap((n) => [n, singular(n), n.replace(/'s$/, ""), `${n}s`]);
    return words.some((w) => variants.includes(w) || variants.includes(singular(w)));
  });

  const occasionKey = Object.keys(OCCASIONS).find((key) => words.includes(key) || words.includes(`${key}s`));
  const onSale = /\b(sale|deals?|discount(ed|s)?|offers?)\b/i.test(lower);

  let sort = null;
  if (/\b(cheap|cheaper|cheapest|lowest|budget|affordable)\b/.test(lower)) sort = "price_asc";
  else if (/\b(new|newest|latest|fresh|just in)\b/.test(lower)) sort = "newest";
  else if (/\b(best|top rated|highest rated|popular|trending)\b/.test(lower)) sort = "rating";

  // what's left are the product words ("linen", "shirt")
  const used = new Set([
    ...colors.map((c) => c.toLowerCase()),
    ...(size ? [size.toLowerCase(), "small", "medium", "large"] : []),
    ...(occasionKey ? [occasionKey, `${occasionKey}s`] : []),
  ]);
  const categoryWords = matchedCategory
    ? [matchedCategory.slug, matchedCategory.categoryName].filter(Boolean).map((n) => n.toLowerCase())
    : [];
  const keywords = words
    .filter((w) => !STOP_WORDS.has(w) && !used.has(w) && !/^\d/.test(w) && w.length > 1 && w !== "k")
    .filter((w) => !categoryWords.some((n) => n === w || singular(n) === singular(w) || `${n}s` === w))
    .map(singular);

  const search = {
    keywords,
    minPrice,
    maxPrice,
    size,
    color: colors[0] ?? null,
    category: matchedCategory?.slug ?? null,
    categoryName: matchedCategory?.categoryName ?? null,
    occasion: occasionKey ? { key: occasionKey, ...OCCASIONS[occasionKey] } : null,
    onSale,
    sort,
  };

  // "cheaper", "in black", "size M only", "under 800": a change to the last search,
  // not a brand new one, so keep what the shopper asked for before
  const isRefinement =
    previousSearch &&
    keywords.length === 0 &&
    !occasionKey &&
    !matchedCategory &&
    // short follow-ups ("in white", "under 800") or ones that clearly build on the last answer
    (words.length <= 4 || /\b(cheaper|only|instead|those|these|them)\b/.test(lower)) &&
    (minPrice != null || maxPrice != null || size || colors.length || sort || onSale ||
      /\b(more|another|other|different|similar|again)\b/.test(lower));

  if (isRefinement) {
    const merged = { ...previousSearch };
    for (const key of ["minPrice", "maxPrice", "size", "color", "sort"]) {
      if (search[key] != null) merged[key] = search[key];
    }
    if (onSale) merged.onSale = true;
    if (/\bcheaper\b/.test(lower) && previousSearch.maxPrice && search.maxPrice == null) {
      merged.maxPrice = Math.max(100, Math.round((previousSearch.maxPrice * 0.75) / 50) * 50);
    }
    return { intent: "search", search: merged, refined: true };
  }

  const hasAnything =
    keywords.length || occasionKey || matchedCategory || colors.length || size ||
    minPrice != null || maxPrice != null || onSale || sort;
  if (!hasAnything) return { intent: "unknown" };

  return { intent: "search", search };
}

export { SIZES };
