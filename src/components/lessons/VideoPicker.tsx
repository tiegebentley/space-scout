"use client";
// Lesson editor: choose a video for a Video step — upload one from this device
// (phone camera roll works) or pick one already in the library. Uploads go
// straight from the browser to Supabase storage via a one-time signed URL that
// /api/lesson-videos hands out to coaches/admins.
import { useEffect, useRef, useState } from "react";
import { getSupabaseBrowser } from "@/lib/supabase/client";

type LibVideo = { path: string; url: string; poster?: string; size: number; updatedAt: string | null };

const MAX_BYTES = 50 * 1024 * 1024; // bucket limit

function label(path: string) {
  return path.replace(/^(builtin|uploads)\//, "").replace(/-[a-z0-9]{6,9}(?=\.\w+$)/, "").replace(/\.\w+$/, "").replace(/-/g, " ");
}

export function VideoPicker({ value, onPick, toast }: {
  value: string;
  onPick: (src: string, poster?: string) => void;
  toast: (m: string) => void;
}) {
  const [lib, setLib] = useState<LibVideo[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const fetchLib = (): Promise<LibVideo[]> =>
    fetch("/api/lesson-videos").then(async (r) => {
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Couldn't load videos");
      return j.videos as LibVideo[];
    });
  const load = () => fetchLib().then(setLib, (e: Error) => { setLib([]); toast(e.message); });
  useEffect(() => {
    let live = true;
    fetchLib().then((v) => { if (live) setLib(v); }, () => { if (live) setLib([]); });
    return () => { live = false; };
  }, []);

  const upload = async (f: File) => {
    if (f.size > MAX_BYTES) { toast("That video is over 50 MB — trim or compress it first"); return; }
    const type = f.type || (f.name.toLowerCase().endsWith(".mov") ? "video/quicktime" : "video/mp4");
    setBusy("Starting upload…");
    try {
      const r = await fetch("/api/lesson-videos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ filename: f.name, contentType: type }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Upload failed");
      setBusy(`Uploading ${(f.size / 1048576).toFixed(1)} MB…`);
      const { error } = await getSupabaseBrowser().storage.from("lesson-videos").uploadToSignedUrl(j.path, j.token, f, { contentType: type });
      if (error) throw new Error(error.message);
      onPick(j.path);
      toast("Video uploaded");
      void load();
    } catch (e) { toast((e as Error).message); }
    finally { setBusy(null); if (fileRef.current) fileRef.current.value = ""; }
  };

  const btn = "rounded-lg px-3 h-9 text-xs font-extrabold cursor-pointer";
  return (
    <div className="space-y-2">
      <input ref={fileRef} type="file" accept="video/mp4,video/quicktime,video/webm" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); }} />
      <button type="button" disabled={!!busy} onClick={() => fileRef.current?.click()}
        className={`${btn} w-full bg-[#C2410C] text-white disabled:opacity-60`}>
        {busy ?? "⬆ Upload a video"}
      </button>
      <p className="text-[11px] font-semibold text-[#5d6f63]">MP4 or MOV, up to 50 MB. Vertical (9:16) looks best.</p>
      <p className="text-[11px] font-extrabold text-[#16241c] mt-2">Or pick from your library</p>
      {lib === null ? <p className="text-[11px] text-[#5d6f63]">Loading…</p>
        : lib.length === 0 ? <p className="text-[11px] text-[#5d6f63]">No videos yet.</p>
        : (
          <div className="max-h-56 overflow-y-auto space-y-1">
            {lib.map((v) => (
              <button key={v.path} type="button" onClick={() => onPick(v.path, v.poster)}
                className={`w-full text-left rounded-lg px-2 py-1.5 text-xs font-bold border-2 cursor-pointer ${value === v.path ? "border-[#C2410C] bg-[#FFF3EC]" : "border-[rgba(20,60,35,.1)] bg-white"}`}>
                <span className="capitalize">{label(v.path)}</span>
                <span className="text-[10px] text-[#5d6f63] ml-1">{(v.size / 1048576).toFixed(1)} MB</span>
              </button>
            ))}
          </div>
        )}
    </div>
  );
}
