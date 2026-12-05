"use client";
// One support conversation: the messages (with any images) plus a reply box
// that can attach up to 3 images. Shared by the admin support inbox, the
// Account page and the help chat.
import { useRef, useState } from "react";
import { clsx } from "clsx";
import { toDataUrl, MAX_ATTACH } from "@/lib/imageAttach";

export interface TicketMsg { from: "customer" | "support"; text: string; at: string; imageUrls?: string[] }
export interface Ticket {
  id: string; createdAt: string; updatedAt: string; status: "open" | "answered" | "closed";
  userId: string | null; email: string; name: string | null; page: string; subject: string; messages: TicketMsg[];
}

export const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });

export const STATUS_STYLE: Record<Ticket["status"], [string, string]> = {
  open: ["Waiting for reply", "bg-[#fff6e0] text-[#9a6b00]"],
  answered: ["Answered", "bg-[#eafaef] text-[#1F6E3D]"],
  closed: ["Closed", "bg-[#eef1ef] text-[#5d6f63]"],
};

/** Picker + previews for attaching images. */
export function ImagePicker({ images, setImages, onError }: { images: string[]; setImages: (x: string[]) => void; onError: (e: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  async function pick(files: FileList | null) {
    if (!files?.length) return;
    const room = MAX_ATTACH - images.length;
    if (room <= 0) return onError(`You can attach up to ${MAX_ATTACH} images`);
    try {
      const added = await Promise.all([...files].slice(0, room).map((f) => toDataUrl(f)));
      setImages([...images, ...added]);
      if (files.length > room) onError(`Only the first ${MAX_ATTACH} images were added`);
    } catch (e) { onError((e as Error).message); }
    if (input.current) input.current.value = "";
  }
  return (
    <>
      <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={(e) => pick(e.target.files)} />
      <button type="button" onClick={() => input.current?.click()} disabled={images.length >= MAX_ATTACH}
        className="rounded-xl bg-white border-2 border-[rgba(20,60,35,.15)] text-[#1F6E3D] text-sm font-extrabold px-3 py-2.5 cursor-pointer disabled:opacity-40" aria-label="Attach an image">
        📷 Image
      </button>
      {images.length > 0 && (
        <div className="w-full flex flex-wrap gap-2 order-first">
          {images.map((src, i) => (
            <div key={i} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`Attachment ${i + 1}`} className="w-16 h-16 object-cover rounded-lg border border-[rgba(20,60,35,.15)]" />
              <button type="button" onClick={() => setImages(images.filter((_, j) => j !== i))} aria-label="Remove image"
                className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#16241c] text-white text-[12px] leading-none grid place-items-center cursor-pointer">×</button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export function MsgImages({ urls, light }: { urls?: string[]; light?: boolean }) {
  if (!urls?.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5 mt-1.5">
      {urls.map((u, i) => (
        <a key={i} href={u} target="_blank" rel="noopener noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={u} alt={`Image ${i + 1}`} className={clsx("max-w-[200px] max-h-[200px] rounded-lg object-cover border", light ? "border-white/30" : "border-[rgba(20,60,35,.15)]")} />
        </a>
      ))}
    </div>
  );
}

export function Thread({ ticket, viewer, onReply, placeholder }: {
  ticket: Ticket; viewer: "support" | "customer";
  onReply: (text: string, images: string[]) => Promise<string | null>; placeholder?: string;
}) {
  const [text, setText] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const theirName = viewer === "support" ? ticket.name || ticket.email : "Marcus";

  async function send() {
    setBusy(true); setErr("");
    const e = await onReply(text.trim(), images);
    setBusy(false);
    if (e) setErr(e); else { setText(""); setImages([]); }
  }

  return (
    <div className="flex flex-col gap-2">
      {ticket.messages.map((m, i) => {
        const mine = m.from === viewer;
        return (
          <div key={i} className={clsx("flex", mine ? "justify-end" : "justify-start")}>
            <div className={clsx("max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[14px] font-semibold leading-relaxed whitespace-pre-wrap",
              mine ? "bg-[#1F6E3D] text-white rounded-br-md" : "bg-[#f3f7f1] text-[#16241c] rounded-bl-md")}>
              <div className={clsx("text-[11px] font-extrabold mb-0.5", mine ? "text-white/75" : "text-[#5d6f63]")}>
                {mine ? "You" : theirName} · {when(m.at)}
              </div>
              {m.text}
              <MsgImages urls={m.imageUrls} light={mine} />
            </div>
          </div>
        );
      })}
      <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder ?? "Write a reply…"}
        className="w-full rounded-xl border-2 border-[rgba(20,60,35,.12)] px-3 py-2 text-[14px] font-semibold mt-1" />
      {err && <p className="text-[12.5px] font-bold text-[#C0392B]">{err}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button disabled={busy || (!text.trim() && !images.length)} onClick={send} className="rounded-xl bg-[#2E6FE0] text-white text-sm font-extrabold px-4 py-2.5 cursor-pointer disabled:opacity-40">
          {busy ? "Sending…" : viewer === "support" ? "Send reply" : "Send"}
        </button>
        <ImagePicker images={images} setImages={setImages} onError={setErr} />
      </div>
    </div>
  );
}
