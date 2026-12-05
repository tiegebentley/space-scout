import "server-only";
// Feedback, reviews and lesson ratings, stored as one JSON file each in the
// private "feedback" storage bucket (no database migration needed). Published
// reviews are mirrored to the public "site-public" bucket as testimonials.json,
// which the marketing site reads.
// Reward flags live on the user's app_metadata.siq: feedback_at, review_at,
// review_reward_at, founding_code.
import { getSupabaseAdmin } from "@/lib/supabase/admin";

const BUCKET = "feedback";
const PUBLIC_BUCKET = "site-public";
const PUBLIC_PATH = "testimonials.json";

export type FeedbackKind = "lesson" | "form" | "review" | "support";
export interface ShareInfo { ok: boolean; displayName: string; relation: string; ageGroup?: string }
export interface FeedbackEntry {
  path?: string;
  kind: FeedbackKind;
  createdAt: string;
  userId: string;
  email: string | null;
  name: string | null;
  rating?: number;
  answers: Record<string, string>;
  share?: ShareInfo;
  published?: boolean;
  publishedAt?: string;
}
export interface Testimonial { name: string; relation: string; ageGroup?: string; rating: number; text: string; date: string }

const pathFor = (e: FeedbackEntry) => `${e.kind}/${e.createdAt.replace(/[:.]/g, "-")}-${e.userId}.json`;

export async function saveEntry(e: FeedbackEntry): Promise<string> {
  const path = pathFor(e);
  const { error } = await getSupabaseAdmin().storage.from(BUCKET)
    .upload(path, JSON.stringify({ ...e, path }), { contentType: "application/json", upsert: true });
  if (error) throw new Error(error.message);
  return path;
}

export async function listEntries(): Promise<FeedbackEntry[]> {
  const st = getSupabaseAdmin().storage.from(BUCKET);
  const out: FeedbackEntry[] = [];
  for (const folder of ["support", "review", "form", "lesson"] as const) {
    const { data } = await st.list(folder, { limit: 1000, sortBy: { column: "name", order: "desc" } });
    for (const f of data ?? []) {
      if (!f.name.endsWith(".json")) continue;
      const { data: blob } = await st.download(`${folder}/${f.name}`);
      if (!blob) continue;
      try { out.push({ ...(JSON.parse(await blob.text()) as FeedbackEntry), path: `${folder}/${f.name}` }); } catch { /* skip bad file */ }
    }
  }
  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

async function readEntry(path: string): Promise<FeedbackEntry | null> {
  const { data } = await getSupabaseAdmin().storage.from(BUCKET).download(path);
  return data ? (JSON.parse(await data.text()) as FeedbackEntry) : null;
}

/** Publish or unpublish a review (only reviews whose author allowed sharing). */
export async function setPublished(path: string, published: boolean): Promise<FeedbackEntry> {
  if (!/^review\/[\w-]+\.json$/.test(path)) throw new Error("Only reviews can be published");
  const e = await readEntry(path);
  if (!e) throw new Error("Not found");
  if (published && !e.share?.ok) throw new Error("This person didn't allow sharing");
  const next: FeedbackEntry = { ...e, path, published, publishedAt: published ? new Date().toISOString() : undefined };
  await getSupabaseAdmin().storage.from(BUCKET).upload(path, JSON.stringify(next), { contentType: "application/json", upsert: true });
  await rebuildTestimonials();
  return next;
}

export async function rebuildTestimonials(): Promise<number> {
  const items: Testimonial[] = (await listEntries())
    .filter((e) => e.kind === "review" && e.published && e.share?.ok)
    .map((e) => ({
      name: e.share!.displayName, relation: e.share!.relation, ...(e.share!.ageGroup ? { ageGroup: e.share!.ageGroup } : {}),
      rating: e.rating ?? 5, text: e.answers.review ?? "", date: (e.publishedAt ?? e.createdAt).slice(0, 10),
    }));
  const body = JSON.stringify({ updatedAt: new Date().toISOString(), disclosure: "Shared by founding members, who receive early-access pricing and a free month for leaving an honest review, whatever the rating.", items });
  const { error } = await getSupabaseAdmin().storage.from(PUBLIC_BUCKET)
    .upload(PUBLIC_PATH, body, { contentType: "application/json", upsert: true, cacheControl: "60" });
  if (error) throw new Error(error.message);
  return items.length;
}

// ---- reward flags on the user (app_metadata.siq) ----
export type SiqMeta = { feedback_at?: string; review_at?: string; review_reward_at?: string; founding_code?: string };
export async function getSiqMeta(uid: string): Promise<SiqMeta> {
  const { data } = await getSupabaseAdmin().auth.admin.getUserById(uid);
  return ((data.user?.app_metadata ?? {}).siq ?? {}) as SiqMeta;
}
export async function setSiqMeta(uid: string, patch: SiqMeta): Promise<void> {
  const admin = getSupabaseAdmin();
  const { data } = await admin.auth.admin.getUserById(uid);
  const md = data.user?.app_metadata ?? {};
  await admin.auth.admin.updateUserById(uid, { app_metadata: { ...md, siq: { ...(md.siq ?? {}), ...patch } } });
}
