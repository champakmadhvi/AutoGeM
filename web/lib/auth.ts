import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { ObjectId } from "mongodb";
import { getDb } from "@/lib/mongodb";

const COOKIE_NAME = "autogem_session";
const secret = process.env.AUTH_SECRET;
if (!secret || secret.length < 32) throw new Error("AUTH_SECRET must be at least 32 characters.");
const key = new TextEncoder().encode(secret);

export type SessionUser = { id: string; email: string; businessName?: string };

export async function createSession(user: SessionUser) {
  const token = await new SignJWT({ email: user.email, businessName: user.businessName })
    .setProtectedHeader({ alg: "HS256" }).setSubject(user.id)
    .setIssuedAt().setExpirationTime("7d").sign(key);
  const jar = await cookies();
  jar.set(COOKIE_NAME, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 7
  });
}

export async function getSession(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key);
    if (!payload.sub || typeof payload.email !== "string") return null;
    return { id: payload.sub, email: payload.email, businessName: typeof payload.businessName === "string" ? payload.businessName : undefined };
  } catch { return null; }
}

export async function requireUser() {
  const session = await getSession();
  if (!session || !ObjectId.isValid(session.id)) throw new Error("UNAUTHENTICATED");
  const db = await getDb();
  const user = await db.collection("users").findOne({ _id: new ObjectId(session.id) }, { projection: { passwordHash: 0 } });
  if (!user) throw new Error("UNAUTHENTICATED");
  return { ...session, id: user._id.toString() };
}

export async function clearSession() {
  const jar = await cookies();
  jar.set(COOKIE_NAME, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
}
