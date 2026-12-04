import { NextResponse, type NextRequest } from "next/server";
import { isAdmin, serverAuth } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const supabase = await serverAuth();
  if (!code) return NextResponse.redirect(`${origin}/login?error=failed`);

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(`${origin}/login?error=failed`);
  if (!(await isAdmin(data.user.email))) {
    await supabase.auth.signOut();
    return NextResponse.redirect(`${origin}/login?error=no-access`);
  }
  return NextResponse.redirect(`${origin}/`);
}
