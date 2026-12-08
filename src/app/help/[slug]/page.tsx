// One help article. Static (pre-rendered) and public.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BackButton } from "@/components/ui/BackButton";
import { Markdown } from "@/components/help/Markdown";
import { AskAssistantButton } from "@/components/help/HelpChat";
import { HELP_ARTICLES, HELP_CATEGORIES, SUPPORT_EMAIL, articleBySlug, videoPoster, videoSrc } from "@/data/help/articles";

export function generateStaticParams() {
  return HELP_ARTICLES.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const a = articleBySlug((await params).slug);
  return a ? { title: `${a.title} — Soccer IQ Lab Help`, description: a.summary } : { title: "Help — Soccer IQ Lab" };
}

export default async function HelpArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const a = articleBySlug((await params).slug);
  if (!a) notFound();
  const cat = HELP_CATEGORIES.find((c) => c.id === a.category);
  const related = HELP_ARTICLES.filter((x) => x.category === a.category && x.slug !== a.slug);
  return (
    <main className="flex-1 flex flex-col items-center p-4">
      <div className="w-full max-w-2xl">
        <BackButton href="/help" label="Help Center" />
        {cat && <p className="mt-3 text-[11px] font-extrabold tracking-wide uppercase text-[#2B8A4E]">{cat.icon} {cat.title}</p>}
        <h1 className="font-[Fredoka] font-bold text-3xl text-[#16241c] mt-1">{a.title}</h1>
        <p className="text-sm font-bold text-[#5d6f63] mb-4">{a.summary}</p>
        {a.video && (
          <div className="mb-4 flex justify-center">
            <video src={videoSrc(a.video)} poster={videoPoster(a.video)} controls playsInline preload="metadata"
              className="w-full max-w-[320px] aspect-[9/16] rounded-2xl bg-[#16241c] shadow-sm" aria-label={`Video: ${a.title}`} />
          </div>
        )}
        <article className="rounded-2xl bg-white border-2 border-[rgba(20,60,35,.1)] shadow-sm p-5 text-[15px] leading-relaxed font-semibold text-[#33433a]">
          <Markdown text={a.body} />
        </article>

        <div className="mt-5 rounded-2xl bg-[#eafaef] border border-[#2B8A4E44] p-4">
          <p className="font-[Fredoka] font-semibold text-[17px] text-[#16241c]">Didn&apos;t answer your question?</p>
          <p className="text-[13px] font-semibold text-[#33433a] mb-3">Ask the help assistant for exact steps, or email <a href={`mailto:${SUPPORT_EMAIL}`} className="font-extrabold text-[#2E6FE0] underline">{SUPPORT_EMAIL}</a>.</p>
          <AskAssistantButton />
        </div>

        {related.length > 0 && (
          <section className="mt-6">
            <h2 className="font-[Fredoka] font-semibold text-lg text-[#16241c] mb-2">More in {cat?.title}</h2>
            <div className="flex flex-col gap-2">
              {related.map((r) => (
                <Link key={r.slug} href={`/help/${r.slug}`} className="block rounded-xl bg-white border border-[rgba(20,60,35,.1)] px-4 py-2.5 hover:border-[#2E6FE0]">
                  <span className="text-[14px] font-extrabold text-[#16241c]">{r.title}</span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
