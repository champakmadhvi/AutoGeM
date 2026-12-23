import { NextRequest, NextResponse } from "next/server";
import { GridFSBucket, ObjectId } from "mongodb";
import { getDb } from "@/lib/mongodb";
import { requireUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    if (!ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid document id." }, { status: 400 });
    const db = await getDb();
    const fileId = new ObjectId(id);
    const doc = await db.collection("documents").findOne({ _id: fileId, ownerId: new ObjectId(user.id) });
    if (!doc) return NextResponse.json({ error: "Document not found." }, { status: 404 });
    const chunks: Buffer[] = [];
    await new Promise<void>((resolve, reject) => {
      new GridFSBucket(db, { bucketName: "privateDocuments" }).openDownloadStream(fileId)
        .on("data", chunk => chunks.push(Buffer.from(chunk)))
        .on("end", resolve).on("error", reject);
    });
    const filename = String(doc.filename || "document").replace(/["\\r\\n]/g, "_");
    return new NextResponse(Buffer.concat(chunks), { headers: {
      "Content-Type": String(doc.contentType || "application/octet-stream"),
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"
    }});
  } catch (error) {
    const unauth = error instanceof Error && error.message === "UNAUTHENTICATED";
    return NextResponse.json({ error: unauth ? "Please sign in." : "Download failed." }, { status: unauth ? 401 : 500 });
  }
}
