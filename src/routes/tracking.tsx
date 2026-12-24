import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { lookupOrder, type LookupResult, type TrackedOrder } from "@/lib/orderTracking.functions";
import { COUNTRIES, DEFAULT_DAYS, transitLabel, PROCESSING_LABEL, useShippingCountry } from "@/lib/shipping";
import { orderDelivery } from "@/lib/deliveryEstimate";
import { useUkDay } from "@/lib/ukDay";

/* ------------------------------------------------------------------ */
/* Copy — every line here is meant to be true.                         */
/* ------------------------------------------------------------------ */

/* Delivery copy comes from the same country table as the rest of the site, so
   this page can never quote a different number from the product pages. */
// Shown to shoppers: shipping days only (UK). The lateness check below still
// measures order-to-door, since it counts from the order date.
const UK_SHIPPING = `${transitLabel(COUNTRIES.find((c) => c.code === "GB")!).replace(" – ", " to ")} business days`;
const DELIVERY_WINDOW = `${DEFAULT_DAYS.replace(" – ", " to ")} business days`;

function windowFor(countryCode: string | null): { label: string; maxDays: number } {
  const c = (countryCode && COUNTRIES.find((x) => x.code === countryCode)) || COUNTRIES.find((x) => x.code === "GB")!;
  const [, max] = c.days.split(" – ").map(Number);
  return { label: `${c.days.replace(" – ", " to ")} business days`, maxDays: Number.isFinite(max) ? max : 12 };
}
const SUPPORT_EMAIL = "support@auvellawear.com";

const STAGES: { n: 1 | 2 | 3 | 4 | 5; title: string; detail: string }[] = [
  { n: 1, title: "Order confirmed", detail: "Payment taken and your order logged." },
  { n: 2, title: "Being prepared", detail: "Picked and packed for dispatch." },
  { n: 3, title: "Shipment booked", detail: "Tracking number issued, waiting on the courier to collect." },
  { n: 4, title: "In transit", detail: "Scanned by the courier and moving towards you." },
  { n: 5, title: "Delivered", detail: "At your door." },
];

/* ------------------------------------------------------------------ */

export const Route = createFileRoute("/tracking")({
  head: () => ({
    meta: [
      { title: "Track your order — Auvella" },
      {
        name: "description",
        content: `Check where your Auvella order is. UK shipping takes ${UK_SHIPPING} once dispatched.`,
      },
      { property: "og:title", content: "Track your order — Auvella" },
    ],
  }),
  /* The shipping-confirmation email links here with ?order=1042&email=…
     so the form arrives filled in (27 Sept 2026). */
  // The router parses ?order=1001 as a NUMBER, so accept both and coerce.
  validateSearch: (search: Record<string, unknown>): { order?: string; email?: string } => {
    const o = search.order;
    const e = search.email;
    const order = typeof o === "string" || typeof o === "number" ? String(o).slice(0, 20) : "";
    const email = typeof e === "string" ? e.slice(0, 120) : "";
    return { ...(order ? { order } : {}), ...(email ? { email } : {}) };
  },
  component: TrackingPage,
});

function TrackingPage() {
  const { country: shipTo } = useShippingCountry();
  const prefill = Route.useSearch();
  const orderParam = prefill.order != null ? String(prefill.order) : "";
  const emailParam = prefill.email != null ? String(prefill.email) : "";
  const [orderNumber, setOrderNumber] = useState(orderParam ? `#${orderParam.replace(/^#/, "")}` : "");
  const [email, setEmail] = useState(emailParam);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<LookupResult | null>(null);

  async function runLookup() {
    if (busy) return;
    setBusy(true);
    setResult(null);
    try {
      const r = await lookupOrder({ data: { orderNumber, email } });
      setResult(r);
    } catch {
      setResult({ ok: false, reason: "error" });
    } finally {
      setBusy(false);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    await runLookup();
  }

  /* Arriving from the shipping email (?order=…&email=…): take the values into
     the form, then wipe them from the address bar BEFORE anything can record
     the page. This is a layout effect on a child route, so it runs before the
     root's effects - including the one that starts the Meta pixel, whose
     PageView would otherwise send the customer's email to Meta in the URL. */
  const fromEmail = !!(orderParam && emailParam);
  const useIsoLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;
  useIsoLayout(() => {
    if (orderParam || emailParam) {
      window.history.replaceState(window.history.state, "", "/tracking");
    }
  }, []);

  // ...and look the order up straight away, so the email's button lands on
  // the parcel's status rather than a form.
  const autoRan = useRef(false);
  useEffect(() => {
    if (!fromEmail || autoRan.current) return;
    autoRan.current = true;
    void runLookup();
  }, []);

  return (
    <div className="min-h-screen bg-white">
      <Header />

      <main data-clarity-mask="true" className="mx-auto max-w-[680px] px-5 pb-24 pt-14 md:pt-20">
        <header className="text-center">
          <p className="text-[10px] uppercase tracking-[0.28em] text-[#8a8a8a]">Order tracking</p>
          <h1 className="mt-4 font-serif text-[34px] font-light leading-[1.1] text-[#0a0a0a] md:text-[42px]">
            Where's my order?
          </h1>
          <p className="mx-auto mt-4 max-w-[46ch] text-[15px] leading-[1.7] text-[#555555]">
            Enter your order number, then any one of the email address, phone number or postcode you used at checkout.
          </p>
        </header>

        {/* ---------- Lookup form ---------- */}
        <form onSubmit={onSubmit} className="mx-auto mt-10 max-w-[440px]" noValidate>
          <label className="block">
            <span className="text-[11px] uppercase tracking-[0.18em] text-[#0a0a0a]">Order number</span>
            <input
              data-clarity-typed="hidden"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="#1042"
              inputMode="numeric"
              autoComplete="off"
              required
              className="mt-2 h-12 w-full rounded-control border border-[#ebebeb] bg-white px-4 text-[15px] text-[#0a0a0a] outline-none placeholder:text-[#b5b5b5] focus:border-[#0a0a0a]"
            />
          </label>
          <label className="mt-5 block">
            <span className="text-[11px] uppercase tracking-[0.18em] text-[#0a0a0a]">
              Email, phone or postcode
            </span>
            <input
              data-clarity-typed="hidden"
              type="text"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com, 07700 900000 or your postcode"
              autoComplete="email"
              required
              className="mt-2 h-12 w-full rounded-control border border-[#ebebeb] bg-white px-4 text-[15px] text-[#0a0a0a] outline-none placeholder:text-[#b5b5b5] focus:border-[#0a0a0a]"
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="mt-7 flex h-12 w-full items-center justify-center rounded-control bg-[#0a0a0a] text-[11px] font-medium uppercase tracking-[0.22em] text-white transition-colors hover:bg-[#555555] disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Track my order"}
          </button>
        </form>

        {/* ---------- Result ---------- */}
        {result && (
          <section className="mt-12" aria-live="polite">
            {result.ok ? <OrderResult order={result.order} /> : <LookupFailure reason={result.reason} orderNumber={orderNumber} />}
          </section>
        )}

        {/* ---------- Delivery window, said plainly ---------- */}
        <aside className="mt-14 rounded-card border border-[#0a0a0a] px-6 py-7 md:px-8">
          <p className="text-[10px] uppercase tracking-[0.28em] text-[#8a8a8a]">The honest version</p>
          <p className="mt-3 text-[15px] leading-[1.75] text-[#0a0a0a]">
            Orders are dispatched within {PROCESSING_LABEL} business days, then shipping to {shipTo.the ? "the " : ""}{shipTo.name} takes a
            steady <strong className="font-medium">{transitLabel(shipTo).replace(" – ", " to ")} business days</strong>. Tracking appears on this page as soon as the
            courier issues it &mdash; usually a day or two after dispatch.
          </p>
        </aside>
      </main>

      <Footer />
    </div>
  );
}

/* ------------------------------------------------------------------ */

function OrderResult({ order }: { order: TrackedOrder }) {
  /* v236: the delivery dates for this order - the same rule as the product
     page and the bag ("arrives Thu 19 – Thu 26 Nov"), counted from the day it
     was placed - instead of "Day 3 of a 4 to 9 business days window". Late
     means today is past the last of those days. */
  const today = useUkDay();
  const est = orderDelivery(order.countryCode, order.createdAt, today);
  const win = windowFor(order.countryCode);
  const overWindow = est ? est.late : order.businessDaysSinceOrder > win.maxDays;
  const placed = new Date(order.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  return (
    <div>
      <div className="flex items-baseline justify-between border-b border-[#ebebeb] pb-4">
        <p className="font-serif text-[22px] font-light text-[#0a0a0a]">Order {order.name}</p>
        <p className="text-[12px] text-[#8a8a8a]">Placed {placed}</p>
      </div>

      {order.cancelled ? (
        <p className="mt-6 text-[15px] leading-[1.7] text-[#555555]">
          This order was cancelled. If that's not what you expected, email{" "}
          <SupportLink orderName={order.name} /> and we'll sort it.
        </p>
      ) : (
        <>
          <StageTracker current={order.stage} />

          {/* Tracking details, only when real */}
          {(order.trackingNumber || order.trackingUrl) && (
            <div className="mt-8 rounded-card border border-[#ebebeb] px-5 py-4 text-[14px] leading-[1.7] text-[#555555]">
              {order.courier && <p>Courier: <span className="text-[#0a0a0a]">{order.courier}</span></p>}
              {order.trackingNumber && <p>Tracking number: <span className="text-[#0a0a0a]">{order.trackingNumber}</span></p>}
              {order.trackingUrl && (
                <OrderLink to={order.trackingUrl} newTab className="mt-2 border-b border-[#0a0a0a] text-[#0a0a0a]">
                  Open courier tracking
                </OrderLink>
              )}
            </div>
          )}

          {/* What's true right now — the copy differs by stage because
              "we'll add tracking soon" is wrong once tracking exists, and
              "on its way" is wrong before the courier has collected it. */}
          {order.stage < 5 && (
            <div className="mt-8 rounded-card bg-[#f4f4f2] px-5 py-5 text-[14px] leading-[1.7] text-[#555555]">
              {overWindow ? (
                <>
                  <p className="text-[#0a0a0a]">
                    {est
                      ? `We expected this by ${est.lastDay}, so it's running late.`
                      : `It's been ${order.businessDaysSinceOrder} business days, which is past our usual window.`}
                  </p>
                  <p className="mt-2">
                    That's on us to chase, not you. Email us and we'll find out where it is:{" "}
                    <SupportLink orderName={order.name} />
                  </p>
                </>
              ) : order.stage === 3 ? (
                <>
                  <p className="text-[#0a0a0a]">Your tracking number is live.</p>
                  {est && <p className="mt-2">Estimated delivery: {est.label}.</p>}
                  <p className="mt-2">
                    The courier hasn't scanned the parcel yet, so tracking will look empty for a few days. That's
                    normal and doesn't mean anything is wrong — it starts updating once the parcel is collected.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-[#0a0a0a]">
                    {order.stage === 4 ? "On its way to you." : "Your order is moving on schedule."}
                  </p>
                  {(est || order.stage < 3) && (
                    <p className="mt-2">
                      {est && `Estimated delivery: ${est.label}.`}
                      {est && order.stage < 3 && " "}
                      {order.stage < 3 && "We'll add tracking here as soon as it's booked."}
                    </p>
                  )}
                </>
              )}
            </div>
          )}

          {order.orderStatusUrl && (
            <p className="mt-6 text-[13px] text-[#8a8a8a]">
              You can also view the full order on{" "}
              <OrderLink to={order.orderStatusUrl} className="border-b border-[#8a8a8a] leading-[1.3] text-[#555555]">your order page</OrderLink>.
            </p>
          )}
        </>
      )}
    </div>
  );
}

function StageTracker({ current }: { current: 1 | 2 | 3 | 4 | 5 }) {
  const now = STAGES.find((s) => s.n === current);
  return (
    <div className="mt-8">
      <ol className="grid grid-cols-5 gap-2" aria-label="Order progress">
        {STAGES.map((s) => {
          const done = s.n < current;
          const active = s.n === current;
          return (
            <li key={s.n} className="min-w-0">
              <div className={`h-[3px] w-full ${done || active ? "bg-[#0a0a0a]" : "bg-[#ebebeb]"}`} />
              {/* Labels under every bar on desktop; mobile names the current stage below instead. */}
              <p
                className={`mt-3 hidden text-[11px] uppercase tracking-[0.12em] md:block ${
                  done || active ? "text-[#0a0a0a]" : "text-[#b5b5b5]"
                }`}
              >
                {s.title}
              </p>
              <p
                className={`mt-1 hidden text-[12px] leading-[1.5] md:block ${
                  active ? "text-[#555555]" : "text-[#b5b5b5]"
                }`}
              >
                {s.detail}
              </p>
            </li>
          );
        })}
      </ol>
      {now && (
        <div className="mt-4 md:hidden">
          <p className="text-[11px] uppercase tracking-[0.12em] text-[#0a0a0a]">{now.title}</p>
          <p className="mt-1 text-[13px] leading-[1.6] text-[#555555]">{now.detail}</p>
        </div>
      )}
    </div>
  );
}

function LookupFailure({ reason, orderNumber }: { reason: Exclude<LookupResult, { ok: true }>["reason"]; orderNumber: string }) {
  const name = orderNumber.trim() ? `#${orderNumber.replace(/[^0-9]/g, "")}` : "";
  const copy: Record<typeof reason, string> = {
    invalid: "Check the order number (it's the one starting with #) and your email, phone or postcode, then try again.",
    "not-found": "We couldn't find a matching order. Check the order number, and try a different detail — the email, phone number or postcode from your order all work.",
    "not-configured":
      "Order lookup isn't switched on yet. Email us with your order number and we'll tell you exactly where it is.",
    error: "Something went wrong on our side, not yours. Try again in a minute, or email us with your order number.",
  };
  return (
    <div className="rounded-card border border-[#ebebeb] px-5 py-5 text-[14px] leading-[1.7] text-[#555555]">
      <p>{copy[reason]}</p>
      {reason !== "invalid" && (
        <p className="mt-2">
          <SupportLink orderName={name || undefined} />
        </p>
      )}
    </div>
  );
}

function SupportLink({ orderName }: { orderName?: string }) {
  const subject = orderName ? `Order ${orderName}` : "My order";
  return (
    // The link has the shop's address only, to hold and copy; a tap writes about the order.
    <a
      href={`mailto:${SUPPORT_EMAIL}`}
      onClick={(e) => {
        e.preventDefault();
        openUnseen(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}`);
      }}
      className="border-b border-[#0a0a0a] text-[#0a0a0a]"
    >
      {SUPPORT_EMAIL}
    </a>
  );
}

/* v270: Microsoft Clarity notes the address of every link that's tapped, hidden
   or not. The addresses here are about one customer's order (Shopify's order
   page opens with its key alone), so the page shows no link for it to note: a
   tap opens one that is never on the page. */
function openUnseen(to: string, newTab = false) {
  const link = document.createElement("a");
  link.href = to;
  if (newTab) {
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }
  link.click();
}

function OrderLink({ to, newTab, className, children }: { to: string; newTab?: boolean; className: string; children: ReactNode }) {
  return (
    <button type="button" role="link" onClick={() => openUnseen(to, newTab)} className={`cursor-pointer ${className}`}>
      {children}
    </button>
  );
}
