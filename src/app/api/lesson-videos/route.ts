// Lesson videos (public Supabase storage bucket "lesson-videos").
//   GET  → the video library: [{ path, url, poster?, size, updatedAt }]
//   POST → { filename, contentType } → a one-time signed upload URL. The browser
//          uploads straight to Supabase storage (so the file never passes
//          through our serverless function and its ~4.5 MB body limit).
// Only people who can open the lesson author (coaches, admins) may use this.
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { can, type Role } from "@/lib/auth/roles";

const BUCKET = "lesson-videos";
const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];
const bad = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });

async function authorOnly() {
  const sb = await getSupabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { error: bad("Not signed in", 401) };
  const admin = getSupabaseAdmin();
  const { data: prof } = await admin.from("profiles").select("role").eq("id", user.id).single();
  if (!can((prof?.role as Role) ?? null, "author:open")) return { error: bad("Only coaches and admins can manage lesson videos", 403) };
  return { admin, user };
}

const publicUrl = (path: string) => `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${path}`;

export async function GET() {
  const auth = await authorOnly();
  if ("error" in auth) return auth.error;
  const out: { path: string; url: string; poster?: string; size: number; updatedAt: string | null }[] = [];
  for (const folder of ["builtin", "uploads"]) {
    const { data, error } = await auth.admin.storage.from(BUCKET).list(folder, { limit: 200, sortBy: { column: "updated_at", order: "desc" } });
    if (error) continue;
    const names = new Set((data ?? []).map((f) => f.name));
    for (const f of data ?? []) {
      if (!/\.(mp4|mov|webm)$/i.test(f.name)) continue;
      const path = `${folder}/${f.name}`;
      const jpg = f.name.replace(/\.[^.]+$/, ".jpg");
      out.push({
        path, url: publicUrl(path),
        ...(names.has(jpg) ? { poster: `${folder}/${jpg}` } : {}),
        size: (f.metadata as { size?: number } | null)?.size ?? 0,
        updatedAt: f.updated_at ?? null,
      });
    }
  }
  return NextResponse.json({ videos: out });
}

export async function POST(req: Request) {
  const auth = await authorOnly();
  if ("error" in auth) return auth.error;
  const body = (await req.json().catch(() => ({}))) as { filename?: string; contentType?: string };
  const type = body.contentType ?? "";
  if (!VIDEO_TYPES.includes(type)) return bad("Upload an MP4, MOV or WebM video");
  const base = (body.filename ?? "video").replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "video";
  const ext = type === "video/quicktime" ? "mov" : type === "video/webm" ? "webm" : "mp4";
  const path = `uploads/${base}-${Date.now().toString(36)}.${ext}`;
  const { data, error } = await auth.admin.storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) return bad(error?.message ?? "Couldn't start the upload", 500);
  return NextResponse.json({ path, token: data.token, signedUrl: data.signedUrl, url: publicUrl(path) });
}
