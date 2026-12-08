"use client";
// Help Center home: search, categories with their articles, and the assistant.
// Public (no sign-in needed) so the website, emails and the chat can link here.
import { useMemo, useState } from "react";
import Link from "next/link";
import { TalkToPerson } from "@/components/help/TalkToPerson";
import { BackButton } from "@/components/ui/BackButton";
import { HELP_ARTICLES, HELP_CATEGORIES, SUPPORT_EMAIL, TUTORIAL_VIDEOS, videoPoster } from "@/data/help/articles";
import { openHelpChat } from "@/components/help/HelpChat";

export default function HelpHome() {
  const [q, setQ] = useState("");
  const results = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
    if (!words.length) return null;
    return HELP_ARTICLES
      .map((a) => {
        const hay = `${a.title} ${a.summary} ${a.keywords ?? ""}`.toLowerCase();
        const body = a.body.toLowerCase();
        const score = words.reduce((s, w) => s + (hay.includes(w) ? 3 : 0) + (body.includes(w) ? 1 : 0), 0);
        return { a, score };
      })
      .filter((r) => r.score > 0)
      .sort((x, y) => y.score - x.score)
      .slice(0, 8)
      .map((r) => r.a);
  }, [q]);

  return (
    <main className="flex-1 flex flex-col items-center p-4">
      <div className="w-full max-w-2xl">
        <BackButton href="/" label="Home" />
        <h1 className="font-[Fredoka] font-bold text-3xl text-[#16241c] mt-3">Help Center</h1>
        <p className="text-sm font-bold text-[#5d6f63] mb-4">Step-by-step answers for players, parents and coaches.</p>

        <input value={q} onChange={(e) => setQ(e.target.value)} type="search" placeholder="Search help, e.g. cancel, join team, offside"
          className="w-full rounded-xl border-2 border-[rgba(20,60,35,.12)] bg-white px-4 py-3 text-[15px] font-bold mb-3" aria-label="Search help articles" />

        <button onClick={() => openHelpChat(q.trim() || undefined)}
          className="w-full mb-6 flex items-center gap-3 rounded-2xl bg-[#1F6E3D] text-white px-4 py-3 text-left cursor-pointer hover:bg-[#1a5e34]">
          <span className="text-2xl" aria-hidden>💬</span>
          <span className="flex-1">
            <span className="block font-[Fredoka] font-semibold text-[17px]">Ask the help assistant</span>
            <span className="block text-[12.5px] font-semibold opacity-90">Get exact steps and links for your question, any time.</span>
          </span>
          <span aria-hidden className="font-extrabold">→</span>
        </button>

        {results ? (
          <section>
            <h2 className="font-[Fredoka] font-semibold text-lg text-[#16241c] mb-2">{results.length ? `Results for “${q.trim()}”` : `No articles match “${q.trim()}”`}</h2>
            {results.length === 0 && <p className="text-sm font-semibold text-[#5d6f63] mb-3">Try other words, or ask the help assistant above.</p>}
            <ArticleList items={results} />
          </section>
        ) : (
          <div className="flex flex-col gap-5">
            <section>
              <h2 className="font-[Fredoka] font-semibold text-xl text-[#16241c]"><span aria-hidden>🎬</span> Video tutorials</h2>
              <p className="text-[12.5px] font-semibold text-[#5d6f63] mb-2">Short videos that show you around the app.</p>
              <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1 snap-x">
                {TUTORIAL_VIDEOS.map((v) => (
                  <Link key={v.name} href={`/help/${v.slug}`} className="snap-start shrink-0 w-[118px] group">
                    <span className="relative block aspect-[9/16] rounded-xl overflow-hidden bg-[#16241c] border border-[rgba(20,60,35,.12)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={videoPoster(v.name)} alt="" loading="lazy" className="w-full h-full object-cover opacity-90 group-hover:opacity-100" />
                      <span className="absolute inset-0 grid place-items-center"><span className="w-10 h-10 rounded-full bg-black/55 text-white grid place-items-center text-lg">▶</span></span>
                      <span className="absolute bottom-1 right-1 rounded bg-black/65 text-white text-[10px] font-bold px-1">{v.length}</span>
                    </span>
                    <span className="block mt-1 text-[12.5px] font-extrabold leading-tight text-[#16241c]">{v.title}</span>
                  </Link>
                ))}
              </div>
            </section>
            {HELP_CATEGORIES.map((c) => (
              <section key={c.id}>
                <h2 className="font-[Fredoka] font-semibold text-xl text-[#16241c]"><span aria-hidden>{c.icon}</span> {c.title}</h2>
                <p className="text-[12.5px] font-semibold text-[#5d6f63] mb-2">{c.blurb}</p>
                <ArticleList items={HELP_ARTICLES.filter((a) => a.category === c.id)} />
              </section>
            ))}
          </div>
        )}

        <div className="mt-8 rounded-2xl bg-white border-2 border-[rgba(20,60,35,.1)] p-4">
          <p className="font-[Fredoka] font-semibold text-lg text-[#16241c]">Still need help?</p>
          <p className="text-[13.5px] font-semibold text-[#33433a] mb-3">Talk to a person. For now, that person is Marcus, our founder. Send a message below and his reply comes to your inbox, usually within a few hours during support hours (weekend messages are answered on Monday). You can also email <a href={`mailto:${SUPPORT_EMAIL}`} className="font-extrabold text-[#2E6FE0] underline">{SUPPORT_EMAIL}</a>.</p>
          <TalkToPerson page="/help" />
        </div>
      </div>
    </main>
  );
}

function ArticleList({ items }: { items: typeof HELP_ARTICLES }) {
  return (
    <div className="flex flex-col gap-2">
      {items.map((a) => (
        <Link key={a.slug} href={`/help/${a.slug}`} className="block rounded-xl bg-white border border-[rgba(20,60,35,.1)] shadow-sm px-4 py-3 hover:border-[#2E6FE0]">
          <p className="text-[14.5px] font-extrabold text-[#16241c]">{a.title}</p>
          <p className="text-[12.5px] font-semibold text-[#5d6f63]">{a.summary}</p>
        </Link>
      ))}
    </div>
  );
}
