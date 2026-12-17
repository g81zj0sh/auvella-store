import { COUNTRIES } from "@/lib/shipping";

/*
 * v256 (SEO brief 5.1 and 5.2, 13 Dec 2026): the return policy as schema.org
 * MerchantReturnPolicy, for Google. Taken from the Returns page
 * (lib/policyPages, "returns"): 30 days from delivery; the customer pays the
 * return postage unless the item is faulty, damaged or not what was ordered.
 * One object for the homepage's store-wide policy (OnlineStore) and every
 * product page's offer, so the two can't drift - change it with that page.
 *
 * applicableCountry: the Ship-to countries (lib/shipping), whose codes are
 * already ISO 3166-1 alpha-2 (GB, not UK), as Google needs.
 */
const APPLICABLE_COUNTRIES = COUNTRIES.map((c) => c.code);

export const RETURN_POLICY_LD = {
  "@type": "MerchantReturnPolicy",
  applicableCountry: APPLICABLE_COUNTRIES,
  returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
  merchantReturnDays: 30,
  returnMethod: "https://schema.org/ReturnByMail",
  returnFees: "https://schema.org/ReturnFeesCustomerResponsibility",
  merchantReturnLink: "https://auvellawear.com/pages/returns",
};

/** Final-sale products (lib/returnsPolicy isFinalSale: underwear and the
    sleep mask, unlisted today but still open by direct link): no returns.
    A product's own policy overrides the store-wide one. The bra and the tape
    are hygiene items, not final sale, so they keep the 30 days above. */
export const FINAL_SALE_POLICY_LD = {
  "@type": "MerchantReturnPolicy",
  applicableCountry: APPLICABLE_COUNTRIES,
  returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted",
};
