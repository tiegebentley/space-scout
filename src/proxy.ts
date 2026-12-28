// Refreshes the Supabase session cookie on every request and guards routes that
// require a signed-in user. Role-level gating (player vs coach vs master) is done
// in the UI + enforced by RLS; here we only require *authentication* for the app
// shell and bounce unauthenticated users to /login.
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { freeLessonId, type ReleaseInfo } from "@/lib/freeLesson";

// Routes that don't require a session. /privacy and /terms must stay public so
// app-store crawlers (and users not signed in) can reach the legal pages.
// The Android APK must also stay public — it's downloaded straight from the
// login screen by people who don't have an account yet.
// /api/cron is called by Vercel Cron (no user session) and checks CRON_SECRET itself.
// /api/billing/webhook is called by Stripe (no session) and verifies its signature.
// /unsubscribe and /api/unsubscribe are newsletter one-click links (signed token, no session).
const PUBLIC_PREFIXES = ["/login", "/auth", "/privacy", "/terms", "/help", "/api/help", "/api/support/contact", "/api/support/thread", "/api/cron", "/api/billing/webhook", "/unsubscribe", "/api/unsubscribe"];

// Features that need an active trial or subscription. Everything else (home,
// Team & Training — so a player can join a coach-paid team — the subscribe page,
// admin, legal pages, APIs) stays reachable after the trial ends.
const PAID_PREFIXES = ["/learn", "/play", "/games", "/drills", "/progress"];

// Public downloadable files that must never be auth-gated (otherwise the
// request gets redirected to /login and the user downloads the HTML login
// page renamed as the file instead of the real binary).
const PUBLIC_FILES = ["/soccer-iq-lab.apk", "/manifest.webmanifest", "/help-widget.js"];

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // IMPORTANT: getUser() (not getSession) so the token is validated server-side.
  const { data: { user } } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isPublic =
    PUBLIC_FILES.includes(path) ||
    PUBLIC_PREFIXES.some((p) => path === p || path.startsWith(p + "/"));

  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }

  // Free trial / subscription gate. The rule lives in the database
  // (siq_my_access); if that check fails for any reason we let the user through
  // rather than lock out paying customers.
  if (user && PAID_PREFIXES.some((p) => path === p || path.startsWith(p + "/"))) {
    const { data, error } = await supabase.rpc("siq_my_access");
    let freeOk = false;
    if (!error && (data as { status?: string } | null)?.status === "expired" && path.startsWith("/learn/")) {
      // The free lesson of the week stays open after the trial ends.
      const { data: row } = await supabase.from("custom_lessons").select("data").eq("id", "settings:courses").maybeSingle();
      freeOk = path.split("/")[2] === freeLessonId((row?.data ?? null) as ReleaseInfo | null);
    }
    if (!error && !freeOk && (data as { status?: string } | null)?.status === "expired") {
      const url = request.nextUrl.clone();
      url.pathname = "/subscribe";
      url.search = "";
      url.searchParams.set("expired", "1");
      return NextResponse.redirect(url);
    }
  }

  // Already signed in but sitting on /login → send home.
  if (user && path === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  // Run on everything except Next internals + static assets. Downloadable
  // binaries (.apk/.aab) are excluded so they're served directly without the
  // auth check, which would otherwise redirect them to /login.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|apk|aab)$).*)",
  ],
};
