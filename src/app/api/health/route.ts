import { NextResponse } from "next/server";
import { getSupabaseEnvConfig } from "@/lib/supabase/config";

export async function GET() {
  const supabase = getSupabaseEnvConfig();

  return NextResponse.json(
    {
      status: "ok",
      product: "Quick Campus ERP",
      domain: "quickcampus.online",
      mode: supabase.isConfigured ? "supabase_live" : "local_demo",
      supabaseConfigured: supabase.isConfigured,
      timestamp: new Date().toISOString(),
    },
    { status: 200 },
  );
}
