import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { storeWhen } from "@/lib/edgeCache";
import { legalNoticeQuery } from "@/lib/legalNotice";

/*
 * v273 (owner, 27 Dec 2026): the legal notice, read live from Shopify
 * (lib/legalNotice), linked from the bottom line of every page, the contact page
 * and the terms. Its words are never in this code. Kept out of search engines,
 * and out of Clarity's recordings: it names a person.
 */
export const Route = createFileRoute("/pages/legal-notice")({
  // Shopify slow or down: the page goes out without it, and the browser asks again.
  loader: async ({ context }) => ({
    notice: await context.queryClient.ensureQueryData(legalNoticeQuery).catch(() => null),
  }),
  // Kept for everyone (lib/edgeCache) only when the notice is there.
  headers: ({ loaderData }) => storeWhen(!!loaderData?.notice),
  head: () => ({
    meta: [{ title: "Legal notice — Auvella" }, { name: "robots", content: "noindex" }],
  }),
  component: LegalNoticePage,
});

function LegalNoticePage() {
  const { notice: loaded } = Route.useLoaderData();
  const { data: notice, isError } = useQuery({
    ...legalNoticeQuery,
    initialData: loaded ?? undefined,
  });
  return (
    <div className="min-h-screen bg-white">
      <Header />
      <main className="container-px mx-auto max-w-2xl pb-24 pt-32 md:pt-40">
        <h1 className="font-serif text-3xl font-light text-[#0a0a0a] md:text-4xl">
          {notice?.title ?? "Legal notice"}
        </h1>
        <div className="mt-2 h-px w-12 bg-[#0a0a0a]/20" />
        {notice ? (
          <div
            data-legal-notice=""
            data-clarity-mask="true"
            className="article-body mt-8"
            dangerouslySetInnerHTML={{ __html: notice.html }}
          />
        ) : (
          <p className="mt-8 text-[14px] leading-relaxed text-[#444444]">
            {isError ? (
              <>
                Our legal notice couldn't be loaded just now. Please try again in a minute, or email{" "}
                <a href="mailto:support@auvellawear.com" className="underline underline-offset-2">
                  support@auvellawear.com
                </a>
                .
              </>
            ) : (
              "Loading…"
            )}
          </p>
        )}
      </main>
      <Footer />
    </div>
  );
}
