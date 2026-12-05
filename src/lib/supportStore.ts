import "server-only";
// Support conversations ("tickets"), one JSON file each in the private
// "feedback" bucket under tickets/. Marcus manages them at /admin/support;
// signed-in customers see and answer theirs on the Account page.
import { randomBytes } from "crypto";
import { Resend } from "resend";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { SUPPORT_EMAIL, APP } from "@/data/help/articles";
import { SUPPORT_HOURS_LABEL } from "@/lib/supportHours";

const BUCKET = "feedback";
export type TicketStatus = "open" | "answered" | "closed";
export interface TicketMsg { from: "customer" | "support"; text: string; at: string; images?: string[]; imageUrls?: string[] }
export interface Ticket {
  id: string; createdAt: string; updatedAt: string; status: TicketStatus;
  userId: string | null; email: string; name: string | null; page: string;
  subject: string; messages: TicketMsg[];
  token?: string; // lets the sender see the conversation without signing in
}

const st = () => getSupabaseAdmin().storage.from(BUCKET);
const pathOf = (id: string) => `tickets/${id}.json`;
const validId = (id: string) => /^[0-9a-z-]{10,60}$/.test(id);

async function write(t: Ticket) {
  const { error } = await st().upload(pathOf(t.id), JSON.stringify(t), { contentType: "application/json", upsert: true });
  if (error) throw new Error(error.message);
}

export async function getTicket(id: string): Promise<Ticket | null> {
  if (!validId(id)) return null;
  const { data } = await st().download(pathOf(id));
  return data ? (JSON.parse(await data.text()) as Ticket) : null;
}

export async function listTickets(filter?: (t: Ticket) => boolean): Promise<Ticket[]> {
  const { data } = await st().list("tickets", { limit: 1000, sortBy: { column: "name", order: "desc" } });
  const out: Ticket[] = [];
  await Promise.all((data ?? []).filter((f) => f.name.endsWith(".json")).map(async (f) => {
    const { data: blob } = await st().download(`tickets/${f.name}`);
    if (!blob) return;
    try { const t = JSON.parse(await blob.text()) as Ticket; if (!filter || filter(t)) out.push(t); } catch { /* skip */ }
  }));
  return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function createTicket(p: { userId: string | null; email: string; name: string | null; page: string; text: string; images?: string[] }): Promise<Ticket> {
  const now = new Date().toISOString();
  const id = `${now.slice(0, 10).replace(/-/g, "")}-${randomBytes(5).toString("hex")}`;
  const images = await saveImages(id, p.images);
  const t: Ticket = {
    id, createdAt: now, updatedAt: now, status: "open", userId: p.userId, email: p.email, name: p.name, page: p.page,
    subject: (p.text || "Image").replace(/\s+/g, " ").slice(0, 70),
    messages: [{ from: "customer", text: p.text, at: now, ...(images.length ? { images } : {}) }],
    token: randomBytes(16).toString("hex"),
  };
  await write(t);
  return t;
}

export async function addMessage(id: string, from: TicketMsg["from"], text: string, dataUrls?: string[]): Promise<Ticket> {
  const t = await getTicket(id);
  if (!t) throw new Error("Not found");
  const now = new Date().toISOString();
  const images = await saveImages(id, dataUrls);
  t.messages.push({ from, text, at: now, ...(images.length ? { images } : {}) });
  t.updatedAt = now;
  t.status = from === "support" ? "answered" : "open";
  await write(t);
  return t;
}

export async function setStatus(id: string, status: TicketStatus): Promise<Ticket> {
  const t = await getTicket(id);
  if (!t) throw new Error("Not found");
  t.status = status; t.updatedAt = new Date().toISOString();
  await write(t);
  return t;
}

// ---- images ----
const IMG_BUCKET = "support-attachments";
const MAX_IMAGES = 3, MAX_BYTES = 4 * 1024 * 1024;
const TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" };

/** Throws a friendly error for bad input. Accepts data: URLs from the browser. */
export function checkImages(dataUrls: unknown): string[] {
  if (dataUrls == null) return [];
  if (!Array.isArray(dataUrls)) throw new Error("Bad images");
  if (dataUrls.length > MAX_IMAGES) throw new Error(`You can attach up to ${MAX_IMAGES} images`);
  for (const d of dataUrls) {
    const m = /^data:(image\/[a-z]+);base64,/.exec(String(d));
    if (!m || !TYPES[m[1]]) throw new Error("Images must be PNG, JPG, WebP or GIF");
    if ((String(d).length - m[0].length) * 0.75 > MAX_BYTES) throw new Error("Each image must be under 4 MB");
  }
  return dataUrls as string[];
}

async function saveImages(ticketId: string, dataUrls?: string[]): Promise<string[]> {
  const out: string[] = [];
  for (const [i, d] of checkImages(dataUrls).entries()) {
    const m = /^data:(image\/[a-z]+);base64,/.exec(d)!;
    const path = `${ticketId}/${Date.now()}-${i}.${TYPES[m[1]]}`;
    const { error } = await getSupabaseAdmin().storage.from(IMG_BUCKET)
      .upload(path, Buffer.from(d.slice(m[0].length), "base64"), { contentType: m[1] });
    if (error) throw new Error("Couldn't save the image: " + error.message);
    out.push(path);
  }
  return out;
}

/** Adds short-lived links for each message's images. */
export async function withImageUrls<T extends { messages: TicketMsg[] }>(t: T, seconds = 3600): Promise<T> {
  const paths = t.messages.flatMap((m) => m.images ?? []);
  if (!paths.length) return t;
  const { data } = await getSupabaseAdmin().storage.from(IMG_BUCKET).createSignedUrls(paths, seconds);
  const url = new Map((data ?? []).map((d) => [d.path, d.signedUrl]));
  return { ...t, messages: t.messages.map((m) => (m.images?.length ? { ...m, imageUrls: m.images.map((p) => url.get(p) ?? "").filter(Boolean) } : m)) };
}

// ---- email ----
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
function mailer() {
  const key = process.env.RESEND_API_KEY;
  return key ? new Resend(key) : null;
}
const fromSystem = () => `Soccer IQ Lab Support <${process.env.RESEND_FROM_EMAIL || "noreply@thesocceriqlab.com"}>`;

/** Tell Marcus about a new message on a ticket. */
export async function notifySupport(t0: Ticket, live: boolean, isNew: boolean): Promise<boolean> {
  const m = mailer(); if (!m) return false;
  const t = await withImageUrls(t0, 7 * 86400);
  const last = t.messages[t.messages.length - 1];
  const imgs = (last.imageUrls ?? []).map((u) => `<p><a href="${u}"><img src="${u}" alt="Attached image" style="max-width:100%;border-radius:8px;border:1px solid #e5ece3"></a></p>`).join("");
  const imgText = last.imageUrls?.length ? `\n\n${last.imageUrls.length} image(s) attached:\n${last.imageUrls.join("\n")}` : "";
  const who = t.name || t.email;
  const link = `${APP}/admin/support?t=${t.id}`;
  const { error } = await m.emails.send({
    from: fromSystem(), to: process.env.SUPPORT_TO_EMAIL || SUPPORT_EMAIL, replyTo: t.email,
    subject: `[Support${live ? " · LIVE" : ""}] ${isNew ? "" : "Re: "}${who}: ${t.subject}`,
    text: `${isNew ? "New message" : "New reply"} from ${who} <${t.email}>${t.userId ? " (signed in)" : ""}\nPage: ${t.page || "—"}\n\n${last.text}${imgText}\n\nAnswer in the app: ${link}\n(or reply to this email to answer by email)`,
    html: `<div style="font-family:system-ui,Arial,sans-serif;max-width:600px"><p style="color:#5d6f63">${isNew ? "New message" : "New reply"} from <b>${esc(who)}</b> &lt;${esc(t.email)}&gt;${t.userId ? " (signed in)" : ""}<br>Page: ${esc(t.page || "—")}</p><div style="white-space:pre-wrap;padding:12px 16px;background:#f3f7f1;border-radius:8px">${esc(last.text || "(image)")}</div>${imgs}<p><a href="${link}" style="display:inline-block;background:#2E6FE0;color:#fff;font-weight:bold;padding:10px 18px;border-radius:10px;text-decoration:none">Answer in the support inbox</a></p><p style="color:#5d6f63;font-size:13px">Or reply to this email to answer by email.</p></div>`,
  });
  if (error) console.error("[support] notify", error.message);
  return !error;
}

/** Email the customer: a confirmation of their new message, or Marcus's reply. */
export async function emailCustomer(t0: Ticket, kind: "received" | "reply", extra?: string): Promise<boolean> {
  const m = mailer(); if (!m) return false;
  const t = await withImageUrls(t0, 7 * 86400);
  const first = t.name ? t.name.split(/\s+/)[0] : "";
  const last = t.messages[t.messages.length - 1];
  const lastImgs = kind === "reply" ? last.imageUrls ?? [] : [];
  const where = t.userId ? `You can also see and answer this conversation in the app: ${APP}/account#support` : "";
  const body = kind === "received"
    ? [`Hi${first ? " " + first : ""},`, `Thanks for getting in touch. ${extra ?? ""}`, `My support hours are ${SUPPORT_HOURS_LABEL}, Monday to Friday. If you think of anything else, just reply to this email.`, where, `Your message:\n${t.messages[0].text}`, "Marcus\nFounder, Soccer IQ Lab"]
    : [`Hi${first ? " " + first : ""},`, last.text, lastImgs.length ? `Marcus sent ${lastImgs.length} image${lastImgs.length > 1 ? "s" : ""}:\n${lastImgs.join("\n")}` : "", where, "Marcus\nFounder, Soccer IQ Lab"];
  const text = body.filter(Boolean).join("\n\n");
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;font-size:15px;line-height:1.6;color:#16241c">${body.filter(Boolean)
    .filter((p) => !p.startsWith("Marcus sent ")).map((p) => `<p style="margin:0 0 14px;white-space:pre-wrap">${esc(p).replace(/(https:\/\/\S+)/g, '<a href="$1" style="color:#2E6FE0">$1</a>')}</p>`).join("")}${lastImgs.map((u) => `<p><a href="${u}"><img src="${u}" alt="Image from Marcus" style="max-width:100%;border-radius:8px;border:1px solid #e5ece3"></a></p>`).join("")}</div>`;
  const { error } = await m.emails.send({
    from: `Marcus at Soccer IQ Lab <${SUPPORT_EMAIL}>`, to: t.email, replyTo: SUPPORT_EMAIL,
    subject: kind === "received" ? "We got your message" : `Re: ${t.subject}`, text, html,
  });
  if (error) console.error("[support] customer email", error.message);
  return !error;
}

/** What a customer may see of their own conversation. */
export function publicView(t: Ticket) {
  return { id: t.id, createdAt: t.createdAt, updatedAt: t.updatedAt, status: t.status, subject: t.subject, messages: t.messages,
    email: t.email, name: t.name, page: "", userId: null };
}
