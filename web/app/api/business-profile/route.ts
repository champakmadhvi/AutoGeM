import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const ProfileSchema = z.object({
  legal_name: z.string().trim().max(160).default(""),
  organisation_type: z.string().trim().max(80).default("Private Limited Company"),
  gstin: z.string().trim().toUpperCase().max(15).default(""),
  pan: z.string().trim().toUpperCase().max(10).default(""),
  udyam_number: z.string().trim().max(40).default(""),
  operating_state: z.string().trim().max(80).default("Maharashtra"),
  supply_categories: z.string().trim().max(2000).default("")
});

async function authenticatedClient() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { error: NextResponse.json({ error: "Please sign in." }, { status: 401 }) };
  return { supabase, user };
}

export async function GET() {
  try {
    const auth = await authenticatedClient();
    if ("error" in auth) return auth.error;
    const { data, error } = await auth.supabase
      .from("business_profiles")
      .select("legal_name,organisation_type,gstin,pan,udyam_number,operating_state,supply_categories,updated_at")
      .eq("user_id", auth.user.id)
      .maybeSingle();
    if (error) throw error;
    return NextResponse.json({ profile: data });
  } catch {
    return NextResponse.json({ error: "Could not load the business profile." }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = await authenticatedClient();
    if ("error" in auth) return auth.error;
    const input = ProfileSchema.parse(await request.json());
    const { data, error } = await auth.supabase
      .from("business_profiles")
      .upsert({ ...input, user_id: auth.user.id }, { onConflict: "user_id" })
      .select("legal_name,organisation_type,gstin,pan,udyam_number,operating_state,supply_categories,updated_at")
      .single();
    if (error) throw error;
    return NextResponse.json({ profile: data });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message ?? "Invalid profile data." }, { status: 400 });
    }
    return NextResponse.json({ error: "Could not save the business profile." }, { status: 500 });
  }
}
