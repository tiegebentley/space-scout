// One-click newsletter unsubscribe (no sign-in). Two callers:
//   - mail apps (Gmail/Yahoo "Unsubscribe" button): RFC 8058 POST with body "List-Unsubscribe=One-Click"
//   - the /unsubscribe page's button: a form POST, redirected back to the page's done state
// Both carry ?e=<email>&t=<signed token> from the email.
import { NextResponse } from "next/server";
import { verifyUnsub } from "@/lib/unsubToken";
import { unsubscribe, newsletterConfigured } from "@/lib/newsletter";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const url = new URL(req.url);
  const email = url.searchParams.get("e"), token = url.searchParams.get("t");
  const body = await req.text().catch(() => "");
  const oneClick = body.includes("List-Unsubscribe=One-Click");
  if (!verifyUnsub(email, token)) return oneClick ? new NextResponse("Invalid link", { status: 400 }) : NextResponse.redirect(new URL("/unsubscribe?error=1", url), 303);
  try {
    if (newsletterConfigured()) await unsubscribe(email!.trim().toLowerCase());
  } catch {
    return oneClick ? new NextResponse("Try again later", { status: 502 }) : NextResponse.redirect(new URL("/unsubscribe?error=1", url), 303);
  }
  return oneClick ? new NextResponse("Unsubscribed", { status: 200 }) : NextResponse.redirect(new URL("/unsubscribe?done=1", url), 303);
}
