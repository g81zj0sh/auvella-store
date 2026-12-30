import { Link } from "@tanstack/react-router";
import ourPic from "@/assets/editorial/why-auvella-bodysuit-from-behind-480.webp";
import ourPicLarge from "@/assets/editorial/why-auvella-bodysuit-from-behind-720.webp";
import theirPic from "@/assets/editorial/why-auvella-top-you-tuck-in-from-behind-480.webp";
import theirPicLarge from "@/assets/editorial/why-auvella-top-you-tuck-in-from-behind-720.webp";
import { FOCUS_COLLECTION } from "@/lib/focusStore";
import { useT } from "@/lib/preferences";

/*
 * v276 (owner, 28 and 29 Dec 2026): "Why Auvella?" on the Long Sleeve page.
 * This bodysuit against the usual shaping bodysuit, which goes under a top: that
 * top still has to be tucked in. (An ordinary top has its own section higher up,
 * where the slider shows: lib/topSlider.) The other product pages keep the
 * table with the ticks (ProductStory).
 *
 * - The shop sells the other kind too, so the right-hand column says what it is
 *   for and nothing against it, and the line under the table links to it.
 * - The pictures have a row of their own, so the names of the columns stay
 *   short for screen readers and both pictures stay level when a translated
 *   name takes two lines.
 * - The full stop is inside the link: Chrome's translation puts a space before
 *   one that follows a link.
 * - The sizes of the pictures and the letters: .hem-table in styles.css.
 *   The words in the shop's other languages: lib/translations.
 */

const ROWS: Array<{ when: string; ours: string; theirs: string }> = [
  { when: "Who sees it", ours: "Everyone. That’s the idea.", theirs: "Nobody. That’s the idea." },
  { when: "Sleeves", ours: "Long, to the wrist", theirs: "Usually none" },
  { when: "Goes with", ours: "Jeans, suit, skirt, joggers", theirs: "Whatever you wear over it" },
  { when: "Under a dress", ours: "Not this one", theirs: "That’s its job" },
  { when: "Left to tuck in", ours: "Nothing", theirs: "The top over it" },
];

const PIC =
  "block aspect-[1000/1540] w-[var(--pic)] max-w-none bg-zone object-cover object-[50%_40%] md:aspect-[1000/1480] md:object-[50%_45%]";
const PIC_SIZES = "(min-width: 980px) 340px, 36vw";
// From the bottom, so the small lines stay level when a translated name is one line and the other two.
const NAME =
  "text-balance pb-3 pt-[11px] text-center align-bottom font-serif text-[length:var(--name)] font-semibold leading-[1.1] md:pb-5 md:pt-[18px]";
// A column's name, in English on two lines at every width of a phone.
const NAME_WORDS = "mx-auto block max-w-[8em] md:max-w-none";
const UNDER =
  "mt-[5px] block font-sans text-[length:var(--under)] font-normal leading-tight opacity-[0.78] md:mt-[7px]";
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
          Not under your top.
          <br className="min-[940px]:[&:lang(en)]:hidden" /> It is your top.
        </h2>
        <p className="mx-auto mt-3.5 max-w-[560px] text-balance text-[16px] leading-[1.6] text-[#444444] md:mt-5 md:max-w-[640px] md:text-[18px]">
          Most shaping bodysuits go under your clothes, so with jeans you still have a top to tuck
          in. This one? Nothing to hide, nothing to tuck.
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
                  alt={t(
                    "Cream blouse hanging out over blue jeans, with a bodysuit hidden underneath",
                  )}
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
                <span className={NAME_WORDS}>This Auvella bodysuit</span>{" "}
                <span className={UNDER}>This is the top</span>
              </th>
              <th scope="col" className={`${NAME} pl-[var(--gap)] pr-0`}>
                <span className={NAME_WORDS}>Usual shaping bodysuit</span>{" "}
                <span className={UNDER}>It’s under the blouse</span>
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
          Pictures made by us, not customer photos.
        </p>
        <p className="mx-auto mt-[22px] max-w-[640px] text-balance font-serif text-[23px] leading-[1.25] text-[#0a0a0a] md:mt-[38px] md:max-w-[760px] md:text-[32px]">
          Need one for under a dress?{" "}
          <Link
            to="/collections/$handle"
            params={{ handle: FOCUS_COLLECTION }}
            className="underline decoration-1 underline-offset-4"
          >
            We have those too.
          </Link>{" "}
          And yes, the loo takes longer in most bodysuits.
        </p>
        <p className="mx-auto mt-3 max-w-[620px] text-balance text-[14.5px] leading-[1.6] text-[#444444] md:mt-4 md:max-w-[760px] md:text-[16.5px]">
          Not sure? You have 30 days to send it back. You pay the return postage, unless it’s faulty
          or wrong. Returns go to China. And a real person answers your emails within 24 hours.
        </p>
      </div>
    </section>
  );
}
