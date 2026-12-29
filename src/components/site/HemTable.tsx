import ourPic from "@/assets/editorial/why-auvella-bodysuit-from-behind-480.webp";
import ourPicLarge from "@/assets/editorial/why-auvella-bodysuit-from-behind-720.webp";
import theirPic from "@/assets/editorial/why-auvella-top-you-tuck-in-from-behind-480.webp";
import theirPicLarge from "@/assets/editorial/why-auvella-top-you-tuck-in-from-behind-720.webp";
import { useT } from "@/lib/preferences";

/*
 * v276 (owner, 28 Dec 2026): "Why Auvella?" on the Long Sleeve page. This
 * bodysuit against a top you tuck in, in moments of her day; the other product
 * pages keep the table with the ticks (ProductStory).
 *
 * - The right-hand column only asks, and the honest lines under the table stay
 *   with it: not every ordinary top comes out.
 * - The pictures have a row of their own, so the names of the columns stay
 *   short for screen readers and both pictures stay level when a translated
 *   name takes two lines.
 * - The sizes of the pictures and the letters: .hem-table in styles.css.
 *   The words in the shop's other languages: lib/translations.
 */

const ROWS: Array<{ when: string; ours: string; theirs: string }> = [
  { when: "Reaching up", ours: "No hem to pull down", theirs: "One hand on your hem?" },
  { when: "Fitted skirt", ours: "Nothing bunched up underneath", theirs: "Bunched up underneath?" },
  { when: "Blazer off", ours: "Just take it off", theirs: "Still in at the back?" },
  {
    when: "Not just jeans",
    ours: "Suit, skirt, joggers, night out",
    theirs: "The same, plus the tucking",
  },
  { when: "Tucks by lunch", ours: "Zero", theirs: "Lost count?" },
];

const PIC =
  "block aspect-[1000/1540] w-[var(--pic)] max-w-none bg-zone object-cover object-[50%_40%] md:aspect-[1000/1480] md:object-[50%_45%]";
const PIC_SIZES = "(min-width: 980px) 340px, 36vw";
const NAME =
  "text-balance pb-3 pt-[11px] text-center align-top font-serif text-[length:var(--name)] font-semibold leading-[1.1] md:pb-5 md:pt-[18px]";
const CELL = "h-16 text-balance border-t py-2.5 md:h-[74px] md:py-3";
const WORDS = "text-[length:var(--words)] leading-[1.32]";
// The drawing's #e4e1dc on white, but see-through: it also shows on the page's grey.
const LINE = "border-[rgb(120_105_80/0.2)]";

export function HemTable({ className }: { className: string }) {
  const t = useT();
  return (
    <section className={className} aria-labelledby="why-auvella">
      <div className="hem-table mx-auto max-w-[980px] px-4 py-14 text-center md:px-5 md:py-20">
        <p className="text-[12px] uppercase tracking-[0.2em] text-[#555555] md:text-[13px]">
          Why Auvella?
        </p>
        <h2
          id="why-auvella"
          className="mt-3 text-balance font-serif text-[length:var(--headline)] font-normal leading-[1.05] text-[#0a0a0a] md:mt-3.5"
        >
          It’s not you.
          <br className="min-[480px]:[&:lang(en)]:hidden" /> It’s the hem.
        </h2>
        <p className="mx-auto mt-3.5 max-w-[560px] text-balance text-[16px] leading-[1.6] text-[#444444] md:mt-5 md:max-w-[640px] md:text-[18px]">
          Ordinary tops end in a hem that can work its way out. Ours is one piece and carries on
          under your waistband. Nothing to tuck in.
        </p>

        <table className="mt-[26px] w-full table-fixed border-separate border-spacing-0 text-[#0a0a0a] md:mt-[46px]">
          <colgroup>
            <col />
            <col className="w-[var(--pic)]" />
            <col className="w-[calc(var(--pic)+var(--gap))]" />
          </colgroup>
          <thead>
            <tr>
              <td />
              <td className="rounded-t-[16px] bg-[#0a0a0a] p-0 md:rounded-t-[22px]">
                <img
                  src={ourPic}
                  srcSet={`${ourPic} 480w, ${ourPicLarge} 720w`}
                  sizes={PIC_SIZES}
                  alt={t(
                    "Black long sleeve bodysuit from behind, flat at the waistband of blue jeans",
                  )}
                  width={1000}
                  height={1560}
                  loading="lazy"
                  decoding="async"
                  className={`${PIC} rounded-t-[16px] md:rounded-t-[22px]`}
                />
              </td>
              <td className="p-0 pl-[var(--gap)]">
                <img
                  src={theirPic}
                  srcSet={`${theirPic} 480w, ${theirPicLarge} 720w`}
                  sizes={PIC_SIZES}
                  alt={t("Cream blouse from behind, its back hem hanging out over blue jeans")}
                  width={1000}
                  height={1560}
                  loading="lazy"
                  decoding="async"
                  className={`${PIC} rounded-[16px] md:rounded-[22px]`}
                />
              </td>
            </tr>
            <tr>
              <td />
              <th scope="col" className={`${NAME} bg-[#0a0a0a] px-0.5 text-white md:px-2.5`}>
                Auvella bodysuit
              </th>
              <th scope="col" className={`${NAME} pl-[var(--gap)] pr-0`}>
                A top you tuck in
              </th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r, i) => {
              const last = i === ROWS.length - 1;
              return (
                <tr key={r.when}>
                  <th
                    scope="row"
                    className={`${CELL} ${LINE} pr-2 text-left max-[359px]:pr-1 text-[length:var(--moment)] font-medium leading-[1.32] md:pl-1 ${last ? "border-b" : ""}`}
                  >
                    {r.when}
                  </th>
                  <td
                    className={`${CELL} border-[#343434] bg-[#0a0a0a] px-1 font-medium text-white md:px-3.5 ${last ? "rounded-b-[16px] font-serif text-[25px] leading-none [font-variation-settings:'wght'_500] md:rounded-b-[22px] md:text-[34px]" : WORDS}`}
                  >
                    {r.ours}
                  </td>
                  <td
                    className={`${CELL} ${WORDS} ${LINE} pl-[15px] pr-[7px] text-[#555555] md:pl-[30px] md:pr-4 ${last ? "border-b" : ""}`}
                  >
                    {r.theirs}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <p className="mt-3 text-balance text-[12px] leading-normal text-[#6b6b6b] md:mt-4 md:text-[13px]">
          Pictures made by us to show the difference. Not customer photos.
        </p>
        <p className="mx-auto mt-[22px] max-w-[640px] text-balance font-serif text-[23px] leading-[1.25] text-[#0a0a0a] md:mt-[38px] md:max-w-[760px] md:text-[32px]">
          If your tops stay tucked in all day, you don’t need this one. And yes, the loo takes a
          moment longer.
        </p>
        <p className="mx-auto mt-3 max-w-[620px] text-balance text-[14.5px] leading-[1.6] text-[#444444] md:mt-4 md:max-w-[760px] md:text-[16.5px]">
          Not sure? You have 30 days to send it back. You pay the return postage, unless it’s faulty
          or wrong. And a real person answers your emails within 24 hours.
        </p>
      </div>
    </section>
  );
}
