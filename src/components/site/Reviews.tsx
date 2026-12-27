import { Star, Loader2, ImagePlus, X, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { StarRow } from "@/components/site/RatingBadge";
import { submitJudgemeReview } from "@/lib/judgeme";
import { uploadReviewPhoto } from "@/lib/reviewPhoto.functions";

export interface Review {
  name: string;
  rating: number; // 1–5
  title?: string;
  body: string;
  /** Fit-confidence fields — shown when the reviews source provides them. */
  height?: string;
  size?: string;
  fit?: "Runs small" | "True to size" | "Runs large";
  verified?: boolean;
  date?: string;
  /** Customer photos attached to the review, as public URLs. */
  photos?: string[];
  /** Public reply from the store, if one was posted in Judge.me. */
  reply?: string;
  replier?: string;
  /** Judge.me flags reviews collected from another provider. */
  imported?: boolean;
}

/* v210: the same rose stars as the rating badge, filled to the exact average
   (4.7 shows four and most of the fifth) rather than rounded to whole stars. */
function Stars({ rating, size = 3 }: { rating: number; size?: number }) {
  return (
    <span className="inline-flex" role="img" aria-label={`${rating} out of 5 stars`}>
      <StarRow rating={rating} size={size * 4} />
    </span>
  );
}

/** Thin fit scale: Runs Small — True to Size — Runs Large, marker at `pos` (0–1). */
function FitScale({ pos, compact = false }: { pos: number; compact?: boolean }) {
  return (
    <div className={compact ? "max-w-[260px]" : "max-w-[340px]"}>
      <div className="relative h-px w-full bg-[#DDDDDD]">
        <span
          className="absolute top-1/2 h-[7px] w-[7px] -translate-y-1/2 rounded-full bg-[#0a0a0a]"
          style={{ left: `calc(${Math.min(Math.max(pos, 0), 1) * 100}% - 3px)` }}
        />
        <span className="absolute left-0 top-1/2 h-[5px] w-px -translate-y-1/2 bg-[#C4C4C4]" />
        <span className="absolute left-1/2 top-1/2 h-[5px] w-px -translate-y-1/2 bg-[#C4C4C4]" />
        <span className="absolute right-0 top-1/2 h-[5px] w-px -translate-y-1/2 bg-[#C4C4C4]" />
      </div>
      <div className="mt-1.5 flex justify-between text-[9px] uppercase tracking-[0.1em] text-[#888888]">
        <span>Runs Small</span>
        <span>True to Size</span>
        <span>Runs Large</span>
      </div>
    </div>
  );
}

const FIT_POS: Record<string, number> = {
  "Runs small": 0.15,
  "True to size": 0.5,
  "Runs large": 0.85,
};

/* ---------------- Write a review ---------------- */

function StarPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          onMouseEnter={() => setHover(n)}
          onMouseLeave={() => setHover(0)}
          onClick={() => onChange(n)}
          className="p-0.5"
        >
          <Star
            className={
              n <= shown
                ? "fill-star text-star"
                : "fill-star/15 text-star/15"
            }
            style={{ height: 20, width: 20 }}
          />
        </button>
      ))}
    </div>
  );
}

const inputCls =
  "w-full rounded-control border border-[#DDDDDD] bg-white px-3 py-2.5 text-[16px] md:text-[13px] text-[#0a0a0a] placeholder:text-[#AAAAAA] focus:border-[#0a0a0a] focus:outline-none";

function WriteReviewForm({ productGid, onDone }: { productGid: string; onDone: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [rating, setRating] = useState(0);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "error">("idle");
  const [error, setError] = useState("");
  /* Photos are uploaded as they're picked, so submitting is just a URL list. */
  const [photos, setPhotos] = useState<{ url: string; preview: string }[]>([]);
  const [uploading, setUploading] = useState(false);

  const MAX_PHOTOS = 3;

  const addPhoto = async (file: File) => {
    if (photos.length >= MAX_PHOTOS || uploading) return;
    setUploading(true);
    setError("");
    try {
      const dataUrl: string = await new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result));
        r.onerror = () => rej(new Error("read failed"));
        r.readAsDataURL(file);
      });
      const out = await uploadReviewPhoto({ data: { mimetype: file.type, data: dataUrl } });
      if (out.ok) setPhotos((p) => [...p, { url: out.url, preview: dataUrl }]);
      else setError(out.reason);
    } catch {
      setError("That photo couldn't be uploaded — you can still post your review without it.");
    } finally {
      setUploading(false);
    }
  };

  const valid =
    name.trim().length > 0 &&
    /.+@.+\..+/.test(email.trim()) &&
    rating >= 1 &&
    body.trim().length > 0;

  const submit = async () => {
    if (!valid || state === "sending") return;
    setState("sending");
    setError("");
    try {
      await submitJudgemeReview({
        productGid,
        name: name.trim(),
        email: email.trim(),
        rating,
        title: title.trim() || undefined,
        body: body.trim(),
        pictureUrls: photos.map((p) => p.url),
      });
      onDone();
    } catch (e) {
      setState("error");
      setError(e instanceof Error ? e.message : "Something went wrong — please try again.");
    }
  };

  const photoField = (
    <div>
      <p className="mb-1.5 text-[11px] uppercase tracking-[0.1em] text-[#555555]">
        Photos <span className="normal-case tracking-normal text-[#8a8a8a]">— optional, up to {MAX_PHOTOS}</span>
      </p>
      <div className="flex flex-wrap items-center gap-3">
        {photos.map((p, i) => (
          <div key={p.url} className="relative h-20 w-20 overflow-hidden rounded-control border border-[#ebebeb]">
            <img src={p.preview} alt="" className="h-full w-full object-cover" />
            <button
              type="button"
              aria-label="Remove photo"
              onClick={() => setPhotos((xs) => xs.filter((_, j) => j !== i))}
              className="absolute right-0 top-0 bg-white/90 p-1 text-[#0a0a0a]"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ))}
        {photos.length < MAX_PHOTOS && (
          <label
            className={`flex h-20 w-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-control border border-dashed border-[#d4d4d4] text-[#8a8a8a] transition-colors hover:border-[#0a0a0a] hover:text-[#0a0a0a] ${
              uploading ? "pointer-events-none opacity-60" : ""
            }`}
          >
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
            <span className="text-[10px] uppercase tracking-[0.1em]">{uploading ? "Adding" : "Add"}</span>
            <input
              data-clarity-typed="hidden"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void addPhoto(f);
              }}
            />
          </label>
        )}
      </div>
      <p className="mt-2 text-[12px] text-[#8a8a8a]">
        JPG, PNG or WEBP, up to 6MB each. Photos appear once we've approved your review.
      </p>
    </div>
  );

  return (
    <div data-clarity-mask="true" className="mt-6 max-w-[560px] space-y-4">
      <div>
        <p className="mb-1.5 text-[11px] uppercase tracking-[0.1em] text-[#555555]">Rating</p>
        <StarPicker value={rating} onChange={setRating} />
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <input
          data-clarity-typed="hidden"
          className={inputCls}
          placeholder="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
        />
        <input
          data-clarity-typed="hidden"
          className={inputCls}
          placeholder="Email (not published)"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
        />
      </div>
      <input
        data-clarity-typed="hidden"
        className={inputCls}
        placeholder="Review title (optional)"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <textarea
        data-clarity-typed="hidden"
        className={`${inputCls} min-h-[110px] resize-y`}
        placeholder="Your review"
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
      {photoField}
      {error && <p className="text-[12px] text-[#B3261E]">{error}</p>}
      <button
        type="button"
        onClick={submit}
        disabled={!valid || state === "sending"}
        className="inline-flex h-11 items-center justify-center gap-2 rounded-control bg-[#0a0a0a] px-8 text-[11px] font-medium uppercase tracking-[0.16em] text-white transition-opacity disabled:opacity-40"
      >
        {state === "sending" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        Submit review
      </button>
    </div>
  );
}

/*
 * Reviews — SKIMS structure: rating summary and fit distribution up top,
 * then meta-column review rows separated by hairline dividers.
 * Data comes from Judge.me (see src/lib/judgeme.ts) — no placeholder content.
 */
export function Reviews({
  reviews = [],
  average = 0,
  count = 0,
  loading = false,
  productGid,
}: {
  reviews?: Review[];
  average?: number;
  count?: number;
  loading?: boolean;
  productGid?: string;
}) {
  // On-site photo viewer (photos used to open on Judge.me's image host).
  const [viewer, setViewer] = useState<{ photos: string[]; index: number; name: string } | null>(null);
  // Rating filter: 0 = all.
  const [starFilter, setStarFilter] = useState(0);
  const filtered = useMemo(
    () => (starFilter === 0 ? reviews : reviews.filter((r) => Math.round(r.rating) === starFilter)),
    [reviews, starFilter],
  );
  // Ten at a time; a new filter starts from the top.
  const [visible, setVisible] = useState(10);
  useEffect(() => setVisible(10), [starFilter]);
  const [writing, setWriting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const fitAvg = useMemo(() => {
    const vals = reviews.filter((r) => r.fit).map((r) => FIT_POS[r.fit!] ?? 0.5);
    if (!vals.length) return null;
    return vals.reduce((a, b) => a + b, 0) / vals.length;
  }, [reviews]);

  const hasReviews = count > 0 && reviews.length > 0;

  return (
    <section id="reviews" className="scroll-mt-24 bg-white">
      <div className="container-px py-16 md:py-24">
        <div className="mx-auto w-full max-w-[980px]">
          {/* Summary */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-[14px] font-medium uppercase tracking-[0.16em] text-[#0a0a0a]">
                Reviews
              </h2>
              {hasReviews ? (
                <div className="mt-5 flex items-center gap-3">
                  <span className="text-[30px] font-light leading-none text-[#0a0a0a]">
                    {average.toFixed(1)}
                  </span>
                  <div>
                    <Stars rating={average} size={5} />
                    <p className="mt-1 text-[11px] text-[#888888]">
                      Based on {count} {count === 1 ? "review" : "reviews"}
                    </p>
                  </div>
                </div>
              ) : loading ? (
                <p className="mt-5 flex items-center gap-2 text-[12px] text-[#888888]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading reviews…
                </p>
              ) : (
                <p className="mt-5 text-[13px] leading-relaxed text-[#555555]">
                  No reviews yet — be the first to share how it fits.
                </p>
              )}
            </div>
            {productGid && !writing && !submitted && (
              <button
                type="button"
                onClick={() => setWriting(true)}
                className="inline-flex h-11 items-center justify-center rounded-control border border-[#0a0a0a] px-7 text-[11px] font-medium uppercase tracking-[0.16em] text-[#0a0a0a] transition-colors hover:bg-[#0a0a0a] hover:text-white"
              >
                Write a review
              </button>
            )}
          </div>

          {submitted && (
            <p className="mt-6 max-w-[560px] text-[13px] leading-relaxed text-[#555555]">
              Thank you — your review has been submitted and will appear once it's approved.
            </p>
          )}
          {writing && !submitted && productGid && (
            <WriteReviewForm
              productGid={productGid}
              onDone={() => {
                setWriting(false);
                setSubmitted(true);
              }}
            />
          )}

          {fitAvg != null && (
            <div className="mt-6">
              <FitScale pos={fitAvg} />
            </div>
          )}

          {/* Rating filter */}
          {hasReviews && (
            <div className="mt-10 flex flex-wrap items-center gap-2 md:mt-12" role="group" aria-label="Filter reviews by rating">
              {[0, 5, 4, 3, 2, 1].map((n) => {
                const count = n === 0 ? reviews.length : reviews.filter((r) => Math.round(r.rating) === n).length;
                const active = starFilter === n;
                const empty = n !== 0 && count === 0;
                if (empty) return null; // only ratings that have reviews
                return (
                  <button
                    key={n}
                    type="button"
                    disabled={empty}
                    onClick={() => setStarFilter(n)}
                    aria-pressed={active}
                    className={`flex h-9 items-center gap-1.5 rounded-control border px-3.5 text-[12px] transition-colors ${
                      active
                        ? "border-[#0a0a0a] bg-[#0a0a0a] text-white"
                        : empty
                          ? "cursor-not-allowed border-[#EBEBEB] text-[#c4c4c4]"
                          : "border-[#DDDDDD] text-[#0a0a0a] hover:border-[#0a0a0a]"
                    }`}
                  >
                    {n === 0 ? (
                      "All"
                    ) : (
                      <>
                        {n}
                        <Star className="h-3 w-3 text-star" fill="currentColor" strokeWidth={0} />
                      </>
                    )}
                    <span className={active ? "text-white/70" : "text-[#999999]"}>({count})</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Review rows */}
          {hasReviews && (
            <div className="mt-6 border-t border-[#EBEBEB]">
              {filtered.length === 0 && (
                <p className="py-10 text-[13px] text-[#777777]">No reviews with that rating yet.</p>
              )}
              {filtered.slice(0, visible).map((r, i) => (
                /* v273 (owner): a very long name, word or web address breaks. In one
                   piece it made the whole page wider than a phone. */
                <article
                  key={i}
                  className="grid gap-4 border-b border-[#EBEBEB] py-8 [overflow-wrap:anywhere] md:grid-cols-[220px_1fr] md:gap-10 md:py-10"
                >
                  {/* Reviewer meta */}
                  <div className="text-[11px] leading-relaxed text-[#888888]">
                    <p data-clarity-mask="true" className="text-[13px] text-[#0a0a0a]">{r.name}</p>
                    {/*
                      "Verified Buyer" is a factual claim — Judge.me marks a
                      review verified when it can tie it to a real order
                      (review-request emails do this; the on-site form can't).
                      The badge follows that flag and is never forced on.
                    */}
                    {r.verified && (
                      <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-[#555555]">
                        Verified Buyer
                        <span className="grid h-[15px] w-[15px] place-items-center rounded-full bg-[#2e2e2e]">
                          <svg viewBox="0 0 10 10" className="h-[7px] w-[7px]" aria-hidden="true">
                            <path d="M1.5 5.5 4 8l4.5-6" fill="none" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                      </p>
                    )}
                    <dl className="mt-3 space-y-1">
                      {r.height && (
                        <div className="flex gap-2">
                          <dt>Height:</dt>
                          <dd className="text-[#0a0a0a]">{r.height}</dd>
                        </div>
                      )}
                      {r.size && (
                        <div className="flex gap-2">
                          <dt>Size Purchased:</dt>
                          <dd data-clarity-unmask="true" className="text-[#0a0a0a]">{r.size}</dd>
                        </div>
                      )}
                    </dl>
                  </div>

                  {/* Review content */}
                  <div>
                    <div className="flex items-center justify-between">
                      <Stars rating={r.rating} size={3.5} />
                      {r.date && <span className="text-[11px] text-[#888888]">{r.date}</span>}
                    </div>
                    {r.title && (
                      <h3 className="mt-2.5 text-[12px] font-medium uppercase tracking-[0.08em] text-[#0a0a0a]">
                        {r.title}
                      </h3>
                    )}
                    <p className="mt-2 max-w-[620px] text-[13px] leading-[1.8] text-[#555555]">
                      {r.body}
                    </p>
                    {r.photos && r.photos.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {r.photos.map((src, pi) => (
                          <button
                            type="button"
                            key={src}
                            onClick={() => setViewer({ photos: r.photos!, index: pi, name: r.name })}
                            aria-label={`View photo ${pi + 1} from ${r.name}`}
                            className="block h-24 w-24 cursor-zoom-in overflow-hidden rounded-control border border-[#ebebeb]"
                          >
                            <img
                              src={src}
                              alt=""
                              loading="lazy"
                              className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                    {r.fit && (
                      <div className="mt-4">
                        <FitScale pos={FIT_POS[r.fit] ?? 0.5} compact />
                      </div>
                    )}
                    {/* Public reply from the store. Shown on verified-buyer
                        reviews: a reply offering help only makes sense to
                        Auvella's own customers. */}
                    {r.reply && r.verified && (
                      <div data-clarity-mask="true" className="mt-5 max-w-[620px] rounded-r-card border-l-2 border-[#0a0a0a] bg-[#f7f6f4] px-5 py-4">
                        <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#0a0a0a]">
                          Reply from {r.replier && !/owner|store/i.test(r.replier) ? r.replier : "Auvella"}
                        </p>
                        <p className="mt-2 text-[13px] leading-[1.75] text-[#555555]">{r.reply}</p>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
          {hasReviews && filtered.length > visible && (
            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={() => setVisible((v) => v + 10)}
                className="h-11 rounded-control border border-[#0a0a0a] px-8 text-[11px] font-medium uppercase tracking-[0.18em] text-[#0a0a0a] transition-colors hover:bg-[#0a0a0a] hover:text-white"
              >
                Show more reviews ({filtered.length - visible})
              </button>
            </div>
          )}
        </div>
      </div>
      {viewer && <PhotoViewer {...viewer} onClose={() => setViewer(null)} />}
    </section>
  );
}

/** Full-screen photo viewer: arrows / swipe-free buttons, Esc to close. */
function PhotoViewer({ photos, index, name, onClose }: { photos: string[]; index: number; name: string; onClose: () => void }) {
  const [i, setI] = useState(index);
  const many = photos.length > 1;
  const go = (d: number) => setI((x) => (x + d + photos.length) % photos.length);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && many) go(1);
      if (e.key === "ArrowLeft" && many) go(-1);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [many]);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Photo from ${name}`}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/85 p-4"
      onClick={onClose}
    >
      <img
        // With a tap on a picture Clarity notes its alt text: this one has the name in it.
        data-clarity-mask="true"
        src={photos[i]}
        alt={`Review photo ${i + 1} from ${name}`}
        className="max-h-[88vh] max-w-[92vw] object-contain"
        onClick={(e) => e.stopPropagation()}
      />
      <button type="button" onClick={onClose} aria-label="Close" className="absolute right-4 top-4 grid h-10 w-10 place-items-center text-white/90 hover:text-white">
        <X className="h-6 w-6" strokeWidth={1.5} />
      </button>
      {many && (
        <>
          <button type="button" aria-label="Previous photo" onClick={(e) => { e.stopPropagation(); go(-1); }} className="absolute left-3 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center text-white/90 hover:text-white">
            <ChevronLeft className="h-7 w-7" strokeWidth={1.5} />
          </button>
          <button type="button" aria-label="Next photo" onClick={(e) => { e.stopPropagation(); go(1); }} className="absolute right-3 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center text-white/90 hover:text-white">
            <ChevronRight className="h-7 w-7" strokeWidth={1.5} />
          </button>
          <p className="absolute bottom-5 left-1/2 -translate-x-1/2 text-[12px] tracking-[0.14em] text-white/80">{i + 1} / {photos.length}</p>
        </>
      )}
    </div>
  );
}
