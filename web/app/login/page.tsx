"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const [mode, setMode] = useState<"login" | "register" | "reset">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const supabase = createClient();
      if (mode === "reset") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + "/auth/callback?next=/reset-password" });
        if (error) throw error;
        setNotice("If an account exists for this email, a password-reset link has been sent.");
      } else if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.replace("/"); router.refresh();
      } else {
        const { data, error } = await supabase.auth.signUp({
          email, password,
          options: { data: { business_name: businessName }, emailRedirectTo: window.location.origin + "/auth/callback" }
        });
        if (error) throw error;
        if (!data.session) setNotice("Account created. Check your email to confirm your address, then sign in.");
        else { router.replace("/"); router.refresh(); }
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Authentication failed."); }
    finally { setBusy(false); }
  }

  return <main className="auth-page"><form className="auth-card" onSubmit={submit}>
    <Link href="/" className="auth-brand">AutoGeM</Link>
    <span className="eyebrow">PRIVATE SELLER WORKSPACE</span>
    <h1>{mode === "login" ? "Welcome back" : mode === "register" ? "Create your workspace" : "Reset your password"}</h1>
    <p>Sign in to manage your business profile and private tender documents.</p>
    {mode === "register" && <label className="auth-field">Business name (optional)<input value={businessName} onChange={e => setBusinessName(e.target.value)} maxLength={160}/></label>}
    <label className="auth-field">Email<input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)}/></label>
    {mode !== "reset" && <label className="auth-field">Password<input type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "register" ? 12 : 1} required value={password} onChange={e => setPassword(e.target.value)}/></label>}
    {mode === "register" && <small>Use at least 12 characters. Store your password in a password manager.</small>}
    {error && <div className="auth-error" role="alert">{error}</div>}
    {notice && <p role="status">{notice}</p>}
    <button className="primary-button full" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : mode === "register" ? "Create account" : "Send reset link"}</button>
    {mode === "login" && <button className="auth-switch" type="button" onClick={() => { setMode("reset"); setError(""); setNotice(""); }}>Forgot password?</button>}
    <button className="auth-switch" type="button" onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); setNotice(""); }}>{mode === "login" ? "New to AutoGeM? Create an account" : "Already registered? Sign in"}</button>
    <small>AutoGeM credentials are separate from your GeM portal credentials. Never enter your GeM password or OTP here.</small>
  </form></main>;
}
