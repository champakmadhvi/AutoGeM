import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;
const MAX_BYTES = 15 * 1024 * 1024;
const TYPES: Record<string, string> = {
  "application/pdf": ".pdf", "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
  "application/msword": ".doc", "application/vnd.ms-excel": ".xls", "text/csv": ".csv"
};
async function auth() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  return { supabase, user: error ? null : user };
}
export async function GET() {
  const { supabase, user } = await auth();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const { data, error } = await supabase.from("business_documents")
    .select("id,original_name,content_type,byte_size,category,created_at")
    .eq("user_id", user.id).order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: "Could not load documents." }, { status: 500 });
  return NextResponse.json({ documents: (data || []).map(d => ({ id: d.id, filename: d.original_name, contentType: d.content_type, size: d.byte_size, category: d.category, uploadedAt: d.created_at })) });
}
export async function POST(request: NextRequest) {
  const { supabase, user } = await auth();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const form = await request.formData();
  const file = form.get("file");
  const category = String(form.get("category") || "Other").slice(0, 60);
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a document to upload." }, { status: 400 });
  if (!TYPES[file.type] || file.size < 1 || file.size > MAX_BYTES) return NextResponse.json({ error: "Unsupported file type or file exceeds the 15 MB limit." }, { status: 400 });
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-120) || "document";
  const path = user.id + "/" + crypto.randomUUID() + "-" + safeName;
  const { error: uploadError } = await supabase.storage.from("business-documents").upload(path, file, { contentType: file.type, upsert: false });
  if (uploadError) return NextResponse.json({ error: "Document upload failed. Check the storage migration." }, { status: 500 });
  const { data, error } = await supabase.from("business_documents").insert({
    user_id: user.id, storage_path: path, original_name: safeName, content_type: file.type, byte_size: file.size, category
  }).select("id,original_name,content_type,byte_size,category,created_at").single();
  if (error) {
    await supabase.storage.from("business-documents").remove([path]);
    return NextResponse.json({ error: "Could not save document metadata." }, { status: 500 });
  }
  return NextResponse.json({ document: { id: data.id, filename: data.original_name, size: data.byte_size, category: data.category } }, { status: 201 });
}
export async function DELETE(request: NextRequest) {
  const { supabase, user } = await auth();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Invalid document id." }, { status: 400 });
  const { data: doc, error } = await supabase.from("business_documents").select("id,storage_path").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (error || !doc) return NextResponse.json({ error: "Document not found." }, { status: 404 });
  const { error: storageError } = await supabase.storage.from("business-documents").remove([doc.storage_path]);
  if (storageError) return NextResponse.json({ error: "Could not remove stored file." }, { status: 500 });
  const { error: deleteError } = await supabase.from("business_documents").delete().eq("id", id).eq("user_id", user.id);
  if (deleteError) return NextResponse.json({ error: "Could not delete document record." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
