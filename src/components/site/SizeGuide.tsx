import { useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Ruler } from "lucide-react";
import {
  SIZE_GUIDES,
  HOW_TO_MEASURE,
  type GuideType,
  type FitOverride,
} from "@/lib/sizeGuides";
import type { ProductChart } from "@/lib/productSizeCharts";
import { usePreferences, useSizeSystem } from "@/lib/preferences";
import {
  SIZE_REGIONS,
  detectRegionSupport,
  convertBraTokens,
  type SizeRegion,
} from "@/lib/sizeRegions";
import { defaultSizeLabel, sizeLabel } from "@/lib/sizeLabels";

/*
 * Size & Fit Guide modal — same shell and styling as before; the content
 * (fit notes, table, cup helper, how-to-measure) renders dynamically from
 * SIZE_GUIDES per product type. guideType "none" renders nothing.
 */
/** Strip internal supplier-verification annotations from display copy —
    the data file keeps them; customers never see the annotation itself. */
function displayText(v: string): string {
  return v.replace(/\s*\[CHECK[^\]]*\]/g, "").trim();
}

/** A [CHECK: …] marker means the printed value failed a sanity check against
    the supplier's own chart. Showing the stripped number would present an
    unverified measurement as fact — someone reading it would order the wrong
    size — so the cell is withheld until the supplier confirms. */
function isUnverified(v: string): boolean {
  return /\[CHECK/.test(v);
}

export function SizeGuide({
  open,
  onOpenChange,
  guideType,
  fitOverride,
  productChart,
  handle,
  stacked = false,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  guideType: GuideType;
  fitOverride?: FitOverride;
  /** Real supplier chart for this product — takes priority over the
      category guide when present. */
  productChart?: ProductChart | null;
  /** Product handle, for its per-product UK sizes (sizeLabels.ts). */
  handle?: string;
  /** Opened from inside another popup (the bundle pair quick view, z-80):
      draw above it rather than underneath at the default z-50. */
  stacked?: boolean;
}) {
  /* Hooks first: this component is rendered with guideType "none" while the
     product is still loading, and gained a chart once the data arrived. With
     the guard above these reads, that swing changed the hook count between two
     renders of the same instance and crashed the page. */
  // ---------- Regional size labelling (labels only; measurements never change) ----------
  /* v250: opens on the shopper's size system - her own pick here, else the one
     for her Ship to country (US, EU, AUS-NZ or UK). A tap is her pick. */
  const { region } = useSizeSystem();
  const setRegion = usePreferences((st) => st.setSizeRegion);
  /* The "Size Guide" button that opened this gets focus back on close. Radix
     only does that for its own Dialog.Trigger, which none of the openers use,
     so focus used to drop to the page body. */
  const opener = useRef<HTMLElement | null>(null);

  if (!productChart && guideType === "none") return null;
  const category =
    guideType !== "none" ? SIZE_GUIDES[guideType] : undefined;
  const guide = productChart
    ? {
        label:
          (SIZE_GUIDES as Record<string, { label: string }>)[productChart.guideType]?.label ??
          "Size & Fit Guide",
        columns: productChart.columns,
        rows: productChart.rows,
        fitNote: productChart.fitNote,
        cupHelper: undefined as string | undefined,
      }
    : category!;
  // Category override notes only apply to category guides — a product's own
  // fitNote already carries its specific warnings.
  const overrideNote =
    !productChart && fitOverride ? category?.overrides?.[fitOverride] : undefined;

  /* A chart can opt out of the standard letter-to-UK table when that table
     would mislabel its cut (e.g. a small-cut dress): S/M/L then show with
     measurements only, and the region toggle has nothing to convert. */
  /* Labels: the product chart's stated sizes, else the default UK chart (sizeLabels.ts). */
  const isBraGuide = (productChart?.guideType ?? guideType) === "bra";
  const noRegion = productChart?.regionLabels === false;
  const detected = detectRegionSupport(guide.columns, guide.rows);
  /* A bra chart converts only band/cup sizes (its S/M/L never gain a dress
     size), so one without them gives the region toggle nothing to change. */
  const support = noRegion || (isBraGuide && !detected.hasBraTokens)
    ? { ...detected, letters: [] as typeof detected.letters, supported: detected.hasBraTokens }
    : detected;

  /** Cell display: strip internal notes, then translate the SIZE column in
      place — letter sizes gain their regional number ("S (8–10)"), bra
      band/cup tokens convert per region. Measurement cells never change. */
  const renderCell = (cell: string, colIdx: number) => {
    if (isUnverified(cell) && colIdx !== 0) {
      return (
        <span className="text-[#888888]" title="Being confirmed with our supplier">
          &mdash;<sup className="ml-0.5 text-[9px]">*</sup>
        </span>
      );
    }
    const txt = displayText(cell);
    const isSizeCol = colIdx === 0;
    /* Bra charts skip the dress-size suffix: "S (8–10)" beside a list of bra
       fits implies dress size decides bra size, which it doesn't. */
    if (isSizeCol && support.letters.length > 0 && !isBraGuide) {
      const regional = handle
        ? sizeLabel(handle, txt, region, productChart?.guideType ?? guideType)
        : defaultSizeLabel(txt, region);
      if (regional) {
        return (
          <>
            {txt}
            <span className="ml-1.5 text-cocoa">({regional})</span>
          </>
        );
      }
    }
    /* v221: "… Cup" columns too - a band x cup table (the tummy-control bra's)
       holds a bra size in every cell. */
    const isConvertible = isSizeCol || /bra|cup/i.test(guide.columns[colIdx] ?? "");
    return support.hasBraTokens && isConvertible
      ? convertBraTokens(txt, region)
      : txt;
  };

  // Only show how-to-measure rows relevant to this chart's columns.
  // "Underbust" must be matched before the broader "Bust" check.
  const colText = guide.columns.join(" ").toLowerCase();
  const steps = productChart?.howToMeasure === false ? [] : HOW_TO_MEASURE.filter(([label]) => {
    const l = label.toLowerCase();
    if (l === "bust") return /(^|[^r])bust/.test(colText); // bust but not only "underbust"
    return colText.includes(l);
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={`max-w-2xl overflow-hidden rounded-none border-border bg-cream p-0 sm:rounded-card ${stacked ? "z-[90]" : ""}`}
        overlayClassName={stacked ? "z-[90]" : undefined}
        onOpenAutoFocus={() => {
          // Still the opener here: Radix moves focus in after this event.
          opener.current = document.activeElement as HTMLElement | null;
        }}
        onCloseAutoFocus={(e) => {
          const el = opener.current;
          if (!el || !el.isConnected) return;
          e.preventDefault();
          el.focus({ preventScroll: true });
        }}
      >
        <div className="max-h-[85vh] overflow-y-auto">
          <DialogHeader className="border-b border-border px-6 py-5 md:px-8">
            <DialogTitle className="flex items-center gap-2 font-serif text-2xl text-ink">
              <Ruler className="h-5 w-5 text-cocoa" strokeWidth={1.5} /> {guide.label}
            </DialogTitle>
          </DialogHeader>

          <div className="px-6 py-6 md:px-8">
            {/* Region toggle — converts size labels only */}
            {support.supported && (
              <div role="group" aria-label="Size system" data-size-regions="" className="mb-5 flex flex-wrap gap-1.5">
                {SIZE_REGIONS.map((r) => (
                  <button
                    key={r.value}
                    type="button"
                    aria-pressed={region === r.value}
                    onClick={() => setRegion(r.value as SizeRegion)}
                    className={`h-8 rounded-control border px-3 text-[11px] uppercase tracking-[0.1em] transition-colors ${
                      region === r.value
                        ? "border-ink bg-ink text-cream"
                        : "border-ink/20 text-cocoa hover:border-ink"
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            )}

            {/* Fit note — the single most reassuring line */}
            <div className="mb-4 rounded-card border border-ink/15 bg-beige/50 p-4">
              <p className="text-sm leading-relaxed text-cocoa">{displayText(guide.fitNote)}</p>
            </div>

            {/* Product-specific override note */}
            {overrideNote && (
              <div className="mb-6 rounded-card border border-ink/40 bg-beige/50 p-4">
                <p className="text-sm font-medium leading-relaxed text-ink">{overrideNote}</p>
              </div>
            )}

            {/* Chart — columns render dynamically per guide */}
            <div className="overflow-x-auto">
              <table data-clarity-unmask="true" className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-ink/20 text-left text-[11px] uppercase tracking-[0.16em] text-cocoa">
                    {guide.columns.map((c) => (
                      <th key={c} className="py-2.5 pr-4 font-medium">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {guide.rows.map((row) => (
                    <tr key={row[0]} className="border-b border-ink/10 text-ink">
                      {row.map((cell, i) => (
                        <td
                          key={i}
                          className={`py-2.5 pr-4 ${i === 0 ? "font-medium" : "text-cocoa"}`}
                        >
                          {renderCell(cell, i)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {guide.rows.some((r) => r.some((c, i) => i !== 0 && isUnverified(c))) && (
              <p className="mt-3 text-[12px] leading-relaxed text-[#888888]">
                <sup>*</sup> This measurement is printed unclearly on our supplier's chart
                and we're confirming it. We'd rather leave it blank than show you a number
                we can't stand behind &mdash;{" "}
                <a href="/pages/contact" className="underline underline-offset-2">
                  contact us
                </a>{" "}
                and we'll help you size.
              </p>
            )}

            {/* Bra-only cup helper */}
            {guide.cupHelper && (
              <details className="mt-5 rounded-card border border-ink/15 bg-beige/50 p-4">
                <summary className="cursor-pointer text-sm font-medium text-ink">
                  Find your cup
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-cocoa">{guide.cupHelper}</p>
              </details>
            )}

            {/* How to measure — filtered to this chart's measurements */}
            {steps.length > 0 && (
              <>
                <h3 className="mt-8 font-serif text-lg text-ink">How to measure</h3>
                <ul className="mt-3 space-y-3">
                  {steps.map(([label, how]) => (
                    <li key={label} className="flex gap-3 text-sm">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ink" />
                      <span className="text-cocoa">
                        <span className="font-medium text-ink">{label}.</span> {how}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-5 text-xs leading-relaxed text-clay">
                  Use a soft tape, keep it snug but not tight, and measure over bare skin or
                  light clothing.
                </p>
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
