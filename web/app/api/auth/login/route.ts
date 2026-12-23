import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/mongodb";
import { createSession } from "@/lib/auth";

export const runtime = "nodejs";
const Schema = z.object({ email: z.string().email().max(254).transform(v => v.toLowerCase()), password: z.string().min(1).max(128) });

export async function POST(request: NextRequest) {
  try {
    const input = Schema.parse(await request.json());
    const user = await (await getDb()).collection("users").findOne({ email: input.email });
    if (!user || typeof user.passwordHash !== "string" || !(await bcrypt.compare(input.password, user.passwordHash))) {
      return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
    }
    await createSession({ id: user._id.toString(), email: user.email, businessName: user.businessName });
    return NextResponse.json({ user: { id: user._id.toString(), email: user.email, businessName: user.businessName ?? "" } });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
    return NextResponse.json({ error: "Login is temporarily unavailable." }, { status: 500 });
  }
}
