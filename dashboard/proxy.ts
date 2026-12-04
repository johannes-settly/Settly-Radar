import { NextResponse, type NextRequest } from "next/server";
import { authClient, isAdmin } from "@/lib/admins";

const PUBLIC = ["/login", "/auth/", "/api/cron/"];

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { pathname } = request.nextUrl;
  if (PUBLIC.some((p) => pathname.startsWith(p))) return response;
  if (!process.env.SUPABASE_PUBLISHABLE_KEY) return toLogin(request, "config");

  const supabase = authClient({
    getAll: () => request.cookies.getAll(),
    setAll: (list) => {
      for (const { name, value } of list) request.cookies.set(name, value);
      response = NextResponse.next({ request });
      for (const { name, value, options } of list) response.cookies.set(name, value, options);
    },
  });

  const { data } = await supabase.auth.getClaims();
  const email = data?.claims.email as string | undefined;
  if (await isAdmin(email)) return response;

  const redirect = toLogin(request, email ? "no-access" : null);
  for (const c of response.cookies.getAll()) redirect.cookies.set(c);
  return redirect;
}

function toLogin(request: NextRequest, error: string | null) {
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = error ? `?error=${error}` : "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
