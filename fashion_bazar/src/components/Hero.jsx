import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import SmartImage from "./SmartImage";
import { PHOTOS, unsplash } from "../assets/images";
import { useFreeShipping } from "../hooks/useFreeShipping";
import { useGetProductsQuery } from "../lib/api/productApi";
import { formatPrice } from "../utils/formatPrice";
import { getPrices } from "../utils/productPrice";

function Ticker() {
  // Free-shipping amount comes from the admin's Shipping page, so it never goes out of date
  const { freeLabel } = useFreeShipping();
  const tickerItems = [
    ...(freeLabel ? [`Free shipping over ${freeLabel}`] : []),
    "Cash on delivery available",
    "Secure checkout",
  ];
  // Four copies: the marquee shifts by exactly half (two copies), so the loop is seamless
  const items = [...tickerItems, ...tickerItems, ...tickerItems, ...tickerItems];
  return (
    <div className="relative overflow-hidden border-y border-ink bg-ink py-3">
      <div className="flex w-max animate-marquee items-center [animation-duration:40s] [backface-visibility:hidden] [will-change:transform] hover:[animation-play-state:paused]">
        {items.map((item, i) => (
          <span key={i} className="flex items-center whitespace-nowrap">
            <span className="px-8 text-xs font-medium uppercase tracking-[0.25em] text-white [-webkit-font-smoothing:subpixel-antialiased]">{item}</span>
            <span className="text-sun" aria-hidden="true">
              ✦
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

// The shop's real top-rated product, floating over the hero images (hidden until one exists)
function FeaturedProduct() {
  const { data } = useGetProductsQuery({ sort: "rating", limit: 1 });
  const product = data?.items?.[0];
  if (!product) return null;
  const { sale, original, discount } = getPrices(product);

  return (
    <Link
      to={`/products/${product._id}`}
      className="group absolute -bottom-6 left-4 hidden items-center gap-4 bg-white sm:flex md:hidden lg:flex p-3 pr-5 shadow-[0_24px_60px_-20px_rgba(28,23,20,0.35)] transition-transform hover:-translate-y-1 sm:left-8"
    >
      <span className="h-16 w-12 overflow-hidden">
        <SmartImage src={product.images?.[0]} alt="" bg="var(--color-shimmer)" />
      </span>
      <span>
        <span className="block text-[10px] font-medium uppercase tracking-[0.2em] text-subtle">
          Top rated
        </span>
        <span className="block max-w-[180px] truncate font-display text-[15px] text-ink">{product.name}</span>
        <span className="block text-sm text-ink">
          {formatPrice(sale)}
          {discount > 0 && <span className="ml-1 text-xs text-faint line-through">{formatPrice(original)}</span>}
        </span>
      </span>
      <ArrowRight size={16} className="ml-2 text-ink transition-transform group-hover:translate-x-1" />
    </Link>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden bg-mist">
      {/* Soft champagne wash behind the imagery */}
      <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[46%] bg-sun-50 md:block" />

      <div className="relative mx-auto max-w-7xl px-5 pb-16 pt-12 sm:px-6 md:pt-16 lg:px-8 lg:pb-24 lg:pt-20">
        <div className="grid grid-cols-1 items-center gap-14 md:grid-cols-12 md:gap-8 lg:gap-12">
          {/* ---------------- Copy ---------------- */}
          <div className="animate-fade-up md:col-span-6 lg:col-span-5">
            <p className="flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.3em] text-brand">
              <span className="h-px w-10 bg-brand" />
              Autumn / Winter 2026
            </p>

            <h1 className="mt-6 text-[46px] font-medium leading-[1.04] text-ink sm:text-6xl md:text-5xl lg:text-[64px] xl:text-[74px]">
              Every stall,
              <br />
              one <span className="text-gradient">beautiful</span>
              <br />
              address.
            </h1>

            <p className="mt-7 max-w-md text-[17px] md:text-base font-light leading-relaxed text-muted lg:text-lg">
              Discover considered fashion from independent ateliers and makers — curated,
              collected and delivered in a single checkout.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-x-8 gap-y-4">
              <Link
                to="/products"
                className="group inline-flex items-center gap-3 rounded-full bg-ink px-8 py-4 text-sm font-medium uppercase tracking-[0.15em] text-white transition-colors hover:bg-brand"
              >
                Shop the collection
                <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
              </Link>
              <Link
                to="/new-arrivals"
                className="group inline-flex items-center gap-2 border-b border-ink pb-1 text-sm font-medium uppercase tracking-[0.15em] text-ink transition-colors hover:border-brand hover:text-brand"
              >
                New arrivals
                <ArrowUpRight size={15} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Link>
            </div>

          </div>

          {/* ---------------- Editorial imagery ---------------- */}
          <div className="relative md:col-span-6 lg:col-span-7">
            <div className="grid grid-cols-12 gap-4 sm:gap-5">
              {/* Main look */}
              <Link
                to="/categories/womens"
                className="group relative col-span-8 aspect-[4/5] overflow-hidden md:aspect-[3/5] lg:aspect-[4/5] rounded-sm"
              >
                <SmartImage
                  src={unsplash(PHOTOS.womanCoat, 720, 900)}
                  alt="Woman in a pale blue tailored coat"
                  bg="var(--color-shimmer)"
                  fetchPriority="high"
                  imgClassName="transition-transform duration-[1200ms] ease-out group-hover:scale-105"
                />
                <span className="absolute inset-x-0 top-0 bg-gradient-to-b from-ink/55 to-transparent p-4 pb-20 sm:p-6 sm:pb-24">
                  <span className="block text-[10px] font-medium uppercase tracking-[0.3em] text-white/75">
                    Look 01 · Women
                  </span>
                  <span className="mt-1 flex items-start gap-2 font-display text-lg leading-snug text-white sm:items-center sm:text-2xl">
                    The tailored coat edit
                    <ArrowUpRight size={18} className="mt-1 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 sm:mt-0" />
                  </span>
                </span>
              </Link>

              {/* Side column */}
              <div className="col-span-4 flex flex-col gap-4 sm:gap-5">
                <Link to="/categories/mens" className="group relative aspect-[3/4] overflow-hidden rounded-sm">
                  <SmartImage
                    src={unsplash(PHOTOS.manSuit, 400, 540)}
                    alt="Man in a navy suit"
                    bg="var(--color-shimmer)"
                    imgClassName="transition-transform duration-[1200ms] ease-out group-hover:scale-105"
                  />
                  <span className="absolute bottom-3 left-3 bg-white px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.2em] text-ink">
                    Men
                  </span>
                </Link>
                <Link to="/products?q=gold" className="group relative flex-1 overflow-hidden rounded-sm">
                  <SmartImage
                    src={unsplash(PHOTOS.goldHoops, 400, 400)}
                    alt="Gold twisted hoop earrings"
                    bg="var(--color-shimmer)"
                    className="absolute inset-0"
                    imgClassName="transition-transform duration-[1200ms] ease-out group-hover:scale-105"
                  />
                  <span className="absolute bottom-3 left-3 bg-white px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.2em] text-ink">
                    Jewelry
                  </span>
                </Link>
              </div>
            </div>

            <FeaturedProduct />
          </div>
        </div>
      </div>

      <Ticker />
    </section>
  );
}

export default Hero;
