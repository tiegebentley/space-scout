// Tiny, safe Markdown renderer for help articles and assistant replies.
// Builds React elements (never raw HTML), so model output can't inject markup.
// Supports: ## / ### headings, numbered and bulleted lists, | tables |,
// paragraphs, **bold**, *italic*, `code` and [links](url).
import Link from "next/link";
import { Fragment, type ReactNode } from "react";

const APP_HOST = "app.thesocceriqlab.com";

function safeHref(raw: string): string | null {
  const href = raw.trim();
  if (href.startsWith("/")) return href;
  if (/^mailto:[^\s"'<>]+$/i.test(href)) return href;
  try {
    const u = new URL(href);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch { return null; }
}

type Opts = { onNavigate?: () => void; newTab?: boolean };

function A({ href, children, opts }: { href: string; children: ReactNode; opts: Opts }) {
  const { onNavigate, newTab } = opts;
  const cls = "font-bold text-[#2E6FE0] underline underline-offset-2 hover:text-[#1F4FB0]";
  // Same-app links stay in the tab (and close the chat on mobile); others open a new tab.
  let path: string | null = null;
  if (href.startsWith("/")) path = href;
  else { try { const u = new URL(href); if (u.host === APP_HOST) path = u.pathname + u.search + u.hash; } catch { /* external */ } }
  if (path && newTab) return <a href={`https://${APP_HOST}${path}`} className={cls} target="_blank" rel="noopener noreferrer">{children}</a>;
  if (path) return <Link href={path} className={cls} onClick={onNavigate}>{children}</Link>;
  return <a href={href} className={cls} target={href.startsWith("mailto:") ? undefined : "_blank"} rel="noopener noreferrer">{children}</a>;
}

function inline(text: string, opts: Opts, keyBase = "i"): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|`([^`]+)`|\*([^*\s][^*]*)\*/g;
  let last = 0, m: RegExpExecArray | null, k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const key = `${keyBase}-${k++}`;
    if (m[1] != null) {
      const href = safeHref(m[2]);
      out.push(href ? <A key={key} href={href} opts={opts}>{inline(m[1], opts, key)}</A> : m[1]);
    } else if (m[3] != null) out.push(<strong key={key} className="font-extrabold text-[#16241c]">{inline(m[3], opts, key)}</strong>);
    else if (m[4] != null) out.push(<code key={key} className="rounded bg-[#eef3ee] px-1 py-0.5 text-[0.9em]">{m[4]}</code>);
    else if (m[5] != null) out.push(<em key={key}>{m[5]}</em>);
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ text, compact = false, onNavigate, newTab = false }: { text: string; compact?: boolean; onNavigate?: () => void; newTab?: boolean }) {
  const opts: Opts = { onNavigate, newTab };
  const lines = text.replace(/\r/g, "").split("\n");
  const blocks: ReactNode[] = [];
  const pCls = compact ? "mb-2 last:mb-0" : "mb-3";
  let i = 0, b = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const key = `b${b++}`;
    const h = /^(#{2,4})\s+(.*)$/.exec(line);
    if (h) {
      const lvl = h[1].length;
      blocks.push(lvl === 2
        ? <h2 key={key} className={compact ? "font-extrabold text-[14px] text-[#16241c] mt-3 mb-1" : "font-[Fredoka] font-semibold text-xl text-[#16241c] mt-6 mb-2"}>{inline(h[2], opts, key)}</h2>
        : <h3 key={key} className={compact ? "font-extrabold text-[13.5px] text-[#16241c] mt-2 mb-1" : "font-[Fredoka] font-semibold text-lg text-[#16241c] mt-4 mb-1.5"}>{inline(h[2], opts, key)}</h3>);
      i++; continue;
    }
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*\d+[.)]\s+/, "")); i++; }
      blocks.push(<ol key={key} className={`list-decimal pl-5 space-y-1.5 ${pCls}`}>{items.map((t, j) => <li key={j} className="pl-1">{inline(t, opts, `${key}-${j}`)}</li>)}</ol>);
      continue;
    }
    if (/^\s*[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*[-*•]\s+/, "")); i++; }
      blocks.push(<ul key={key} className={`list-disc pl-5 space-y-1.5 ${pCls}`}>{items.map((t, j) => <li key={j} className="pl-1">{inline(t, opts, `${key}-${j}`)}</li>)}</ul>);
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(line)) {
      const rows: string[][] = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) {
        const cells = lines[i].trim().slice(1, -1).split("|").map((c) => c.trim());
        if (!cells.every((c) => /^:?-{2,}:?$/.test(c))) rows.push(cells);
        i++;
      }
      const [head, ...body] = rows;
      blocks.push(
        <div key={key} className={`overflow-x-auto ${pCls}`}>
          <table className="w-full text-left border-collapse text-[0.95em]">
            {head && <thead><tr>{head.map((c, j) => <th key={j} className="border-b-2 border-[rgba(20,60,35,.15)] py-1.5 pr-3 font-extrabold">{inline(c, opts, `${key}-h${j}`)}</th>)}</tr></thead>}
            <tbody>{body.map((r, ri) => <tr key={ri}>{r.map((c, j) => <td key={j} className="border-b border-[rgba(20,60,35,.08)] py-1.5 pr-3 align-top">{inline(c, opts, `${key}-${ri}-${j}`)}</td>)}</tr>)}</tbody>
          </table>
        </div>);
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#{2,4})\s|^\s*\d+[.)]\s+|^\s*[-*•]\s+|^\s*\|.*\|\s*$/.test(lines[i])) { para.push(lines[i]); i++; }
    blocks.push(<p key={key} className={pCls}>{para.map((t, j) => <Fragment key={j}>{j > 0 && <br />}{inline(t, opts, `${key}-${j}`)}</Fragment>)}</p>);
  }
  return <>{blocks}</>;
}
