import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase";

export async function GET(request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  if (code) await supabaseServer().auth.exchangeCodeForSession(code);
  return NextResponse.redirect(`${origin}/`);
}
