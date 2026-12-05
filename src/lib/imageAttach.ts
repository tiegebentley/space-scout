"use client";
// Shrinks a picked photo or screenshot before upload (max 1600 px, JPEG) so
// messages stay small and fast, even on phones.
export const MAX_ATTACH = 3;

export async function toDataUrl(file: File, max = 1600): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Only images can be attached");
  if (file.type === "image/gif" && file.size < 3 * 1024 * 1024) return readAsDataUrl(file); // keep animation
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file); }
  catch { throw new Error("That image type isn't supported. Try a screenshot or a JPG/PNG."); }
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.85);
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(file); });
}
