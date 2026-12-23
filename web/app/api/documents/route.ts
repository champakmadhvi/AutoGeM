import { NextRequest, NextResponse } from "next/server";
import { GridFSBucket, ObjectId } from "mongodb";
import { Readable } from "node:stream";
import { getDb } from "@/lib/mongodb";
import { requireUser } from "@/lib/auth";

export const runtime = "nodejs";
export const maxDuration = 60;
const MAX_BYTES = 15 * 1024 * 1024;
const TYPES: Record<string, string> = {
  "application/pdf": ".pdf",
  "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
  "application/msword": ".doc", "application/vnd.ms-excel": ".xls",
  "text/csv": ".csv"
};

export async function GET() {
  try {
    const user = await requireUser();
    const db = await getDb();
    const docs = await db.collection("documents").find({ ownerId: new ObjectId(user.id) }, { projection: { filename: 1, contentType: 1, length: 1, category: 1, uploadedAt: 1 } }).sort({ uploadedAt: -1 }).toArray();
    return NextResponse.json({ documents: docs.map(d => ({ id: d._id.toString(), filename: d.filename, contentType: d.contentType, size: d.length, category: d.category, uploadedAt: d.uploadedAt })) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error && error.message === "UNAUTHENTICATED" ? "Please sign in." : "Could not load documents." }, { status: error instanceof Error && error.message === "UNAUTHENTICATED" ? 401 : 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const form = await request.formData();
    const file = form.get("file");
    const category = String(form.get("category") || "Other").slice(0, 60);
    if (!(file instanceof File)) return NextResponse.json({ error: "Choose a document to upload." }, { status: 400 });
    if (!TYPES[file.type] || file.size < 1 || file.size > MAX_BYTES) return NextResponse.json({ error: "Unsupported file type or file exceeds the 15 MB limit." }, { status: 400 });
    const db = await getDb();
    const bucket = new GridFSBucket(db, { bucketName: "privateDocuments" });
    const id = new ObjectId();
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-120) || "document";
    const metadata = { ownerId: new ObjectId(user.id), category, contentType: file.type, originalName: safeName, uploadedAt: new Date() };
    await new Promise<void>((resolve, reject) => {
      const stream = bucket.openUploadStreamWithId(id, safeName, { contentType: file.type, metadata });
      Readable.fromWeb(file.stream() as never).pipe(stream).on("finish", resolve).on("error", reject);
    });
    await db.collection("documents").insertOne({ _id: id, ownerId: new ObjectId(user.id), filename: safeName, contentType: file.type, length: file.size, category, uploadedAt: new Date() });
    return NextResponse.json({ document: { id: id.toString(), filename: safeName, size: file.size, category } }, { status: 201 });
  } catch (error) {
    const unauth = error instanceof Error && error.message === "UNAUTHENTICATED";
    return NextResponse.json({ error: unauth ? "Please sign in." : "Upload failed. Check storage configuration and try again." }, { status: unauth ? 401 : 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await requireUser();
    const id = request.nextUrl.searchParams.get("id");
    if (!id || !ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid document id." }, { status: 400 });
    const db = await getDb();
    const doc = await db.collection("documents").findOne({ _id: new ObjectId(id), ownerId: new ObjectId(user.id) });
    if (!doc) return NextResponse.json({ error: "Document not found." }, { status: 404 });
    await new GridFSBucket(db, { bucketName: "privateDocuments" }).delete(new ObjectId(id));
    await db.collection("documents").deleteOne({ _id: new ObjectId(id), ownerId: new ObjectId(user.id) });
    return NextResponse.json({ ok: true });
  } catch (error) {
    const unauth = error instanceof Error && error.message === "UNAUTHENTICATED";
    return NextResponse.json({ error: unauth ? "Please sign in." : "Delete failed." }, { status: unauth ? 401 : 500 });
  }
}
