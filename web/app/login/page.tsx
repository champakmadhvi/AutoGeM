"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch(`/api/auth/${mode}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password, businessName: businessName || undefined }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Authentication failed.");
      router.push("/"); router.refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Authentication failed."); }
    finally { setBusy(false); }
  }
  return <main className="auth-page"><form className="auth-card" onSubmit={submit}>
    <Link href="/" className="auth-brand">AutoGeM</Link>
    <span className="eyebrow">PRIVATE SELLER WORKSPACE</span>
    <h1>{mode === "login" ? "Welcome back" : "Create your workspace"}</h1>
    <p>Sign in to manage your business profile and private tender documents.</p>
    {mode === "register" && <label className="auth-field">Business name (optional)<input value={businessName} onChange={e => setBusinessName(e.target.value)} maxLength={160}/></label>}
    <label className="auth-field">Email<input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)}/></label>
    <label className="auth-field">Password<input type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "register" ? 12 : 1} required value={password} onChange={e => setPassword(e.target.value)}/></label>
    {mode === "register" && <small>Use at least 12 characters. Store your password in a password manager.</small>}
    {error && <div className="auth-error" role="alert">{error}</div>}
    <button className="primary-button full" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}</button>
    <button className="auth-switch" type="button" onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}>{mode === "login" ? "New to AutoGeM? Create an account" : "Already registered? Sign in"}</button>
    <small>AutoGeM credentials are separate from your GeM portal credentials. Never enter your GeM password or OTP here.</small>
  </form></main>;
}
