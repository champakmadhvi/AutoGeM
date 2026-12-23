import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/mongodb";
import { createSession } from "@/lib/auth";

export const runtime = "nodejs";
const Schema = z.object({
  email: z.string().email().max(254).transform(v => v.toLowerCase()),
  password: z.string().min(12).max(128),
  businessName: z.string().trim().min(2).max(160).optional()
});

export async function POST(request: NextRequest) {
  try {
    const input = Schema.parse(await request.json());
    const db = await getDb();
    const users = db.collection("users");
    await users.createIndex({ email: 1 }, { unique: true });
    const passwordHash = await bcrypt.hash(input.password, 12);
    const result = await users.insertOne({
      email: input.email, passwordHash, businessName: input.businessName ?? "",
      createdAt: new Date(), updatedAt: new Date()
    });
    await createSession({ id: result.insertedId.toString(), email: input.email, businessName: input.businessName });
    return NextResponse.json({ user: { id: result.insertedId.toString(), email: input.email, businessName: input.businessName ?? "" } }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
    if (error && typeof error === "object" && "code" in error && error.code === 11000) return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    return NextResponse.json({ error: "Could not create account. Check server configuration." }, { status: 500 });
  }
}
