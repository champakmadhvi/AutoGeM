import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
export const runtime = "nodejs";
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const { id } = await context.params;
  const { data: doc, error } = await supabase.from("business_documents").select("storage_path,original_name,content_type")
    .eq("id", id).eq("user_id", user.id).maybeSingle();
  if (error || !doc) return NextResponse.json({ error: "Document not found." }, { status: 404 });
  const { data, error: downloadError } = await supabase.storage.from("business-documents").download(doc.storage_path);
  if (downloadError || !data) return NextResponse.json({ error: "Download failed." }, { status: 500 });
  const safeName = doc.original_name.replace(/["\\r\\n]/g, "_");
  return new NextResponse(data, { headers: {
    "Content-Type": doc.content_type, "Content-Disposition": `attachment; filename="${safeName}"`,
    "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"
  }});
}
