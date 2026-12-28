// Public page behind the "Unsubscribe" link in newsletter emails. One button, no sign-in.
import { verifyUnsub } from "@/lib/unsubToken";

export const dynamic = "force-dynamic";
export const metadata = { title: "Unsubscribe · Soccer IQ Lab" };

const box = "mx-auto mt-16 max-w-md rounded-2xl bg-white p-8 text-center shadow-sm";

export default async function Unsubscribe({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const p = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || "";
  const e = one(p.e), t = one(p.t);
  if (p.done) return (
    <main className="min-h-screen bg-[#E6F5EA] px-4"><div className={box}>
      <h1 className="text-2xl font-bold text-[#1F6E3D]">You&apos;re unsubscribed</h1>
      <p className="mt-3 text-[#33433a]">You won&apos;t get the Soccer IQ Lab newsletter anymore. Changed your mind? Turn it back on any time from your account page in the app.</p>
    </div></main>);
  if (p.error || !verifyUnsub(e, t)) return (
    <main className="min-h-screen bg-[#E6F5EA] px-4"><div className={box}>
      <h1 className="text-2xl font-bold text-[#1F6E3D]">This link didn&apos;t work</h1>
      <p className="mt-3 text-[#33433a]">Reply to any of our emails with &quot;Unsubscribe&quot; and we&apos;ll take you off the list.</p>
    </div></main>);
  return (
    <main className="min-h-screen bg-[#E6F5EA] px-4"><div className={box}>
      <h1 className="text-2xl font-bold text-[#1F6E3D]">Unsubscribe from the newsletter?</h1>
      <p className="mt-3 text-[#33433a]">We&apos;ll stop sending the Soccer IQ Lab newsletter to <b>{e}</b>.</p>
      <form method="post" action={`/api/unsubscribe?e=${encodeURIComponent(e)}&t=${encodeURIComponent(t)}`}>
        <button type="submit" className="mt-6 w-full rounded-xl bg-[#1F6E3D] px-5 py-3 font-bold text-white">Unsubscribe</button>
      </form>
    </div></main>);
}
