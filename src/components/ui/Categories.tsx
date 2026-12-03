"use client";
// Shared "filter chips + category tiles" pattern used by the menu screens
// (Learn, Small-Sided Games, Drills):
//   • chips on top: All · <category> · <category> …
//   • All shows a big tile per category; tapping a tile = picking its chip
//   • a chip shows that category's items in place
// The selection lives in the URL (?cat=…) so back buttons can return to it.
import Link from "next/link";
import { clsx } from "clsx";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/** Current ?cat= value if it's one of `ids`, else "all"; plus a setter. */
export function useCategoryParam(ids: string[]): [string, (id: string) => void] {
  const q = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const raw = q.get("cat");
  const cat = raw && ids.includes(raw) ? raw : "all";
  const pick = (id: string) => router.replace(id === "all" ? path : `${path}?cat=${id}`, { scroll: false });
  return [cat, pick];
}

export function CategoryChips({ items, value, onPick, label }: {
  items: [string, string][]; value: string; onPick: (id: string) => void; label: string;
}) {
  return (
    <div className="flex gap-2 overflow-x-auto -mx-1 px-1 pb-1 mb-5" role="tablist" aria-label={label}>
      {([["all", "All"], ...items] as [string, string][]).map(([id, text]) => (
        <button key={id} role="tab" aria-selected={value === id} onClick={() => onPick(id)}
          className={clsx("shrink-0 rounded-full px-4 py-2 text-sm font-extrabold border-2 transition-colors cursor-pointer",
            value === id ? "bg-[#1F6E3D] border-[#1F6E3D] text-white" : "bg-white border-[rgba(20,60,35,.15)] text-[#33433a] hover:border-[#2B8A4E]")}>
          {text}
        </button>
      ))}
    </div>
  );
}

export function CategoryTile({ href, icon, title, sub, progress }: {
  href: string; icon: string; title: string; sub: string;
  progress?: { done: number; total: number; noun: string };
}) {
  const pct = progress && progress.total ? Math.round((progress.done / progress.total) * 100) : 0;
  return (
    <Link href={href} scroll={false} className="block">
      <div className="h-full min-h-[176px] flex flex-col gap-1.5 rounded-2xl bg-white border-2 border-[rgba(20,60,35,.1)] shadow-sm p-4 hover:border-[#2E6FE0] hover:-translate-y-0.5 transition-all cursor-pointer">
        <span className="text-4xl leading-none">{icon}</span>
        <h2 className="font-[Fredoka] font-bold text-xl text-[#16241c] mt-1 leading-tight">{title}</h2>
        <p className="text-[12px] font-semibold text-[#5d6f63] leading-snug">{sub}</p>
        <div className="mt-auto pt-2">
          <div className="w-full bg-[#e8f0e6] rounded-full h-1.5 overflow-hidden">
            {progress && <div className="h-full bg-[#2B8A4E] rounded-full" style={{ width: `${pct}%` }} />}
          </div>
          <p className="text-[10px] font-bold text-[#5d6f63] mt-1 min-h-[15px]">
            {progress ? `${progress.done}/${progress.total} ${progress.noun}` : ""}
          </p>
        </div>
      </div>
    </Link>
  );
}

export function CategoryBlurb({ children }: { children: React.ReactNode }) {
  return <p className="text-[13px] font-semibold text-[#5d6f63] mb-3">{children}</p>;
}
