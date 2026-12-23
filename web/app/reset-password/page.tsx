"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError(""); setBusy(true);
    if (password.length < 12) { setError("Use at least 12 characters."); setBusy(false); return; }
    if (password !== confirm) { setError("Passwords do not match."); setBusy(false); return; }
    try {
      const { error } = await createClient().auth.updateUser({ password });
      if (error) throw error;
      setDone(true);
      await createClient().auth.signOut();
      setTimeout(() => router.replace("/login"), 1200);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update password."); }
    finally { setBusy(false); }
  }
  return <main className="auth-page"><form className="auth-card" onSubmit={submit}>
    <Link href="/" className="auth-brand">AutoGeM</Link>
    <span className="eyebrow">ACCOUNT SECURITY</span><h1>Choose a new password</h1>
    <p>Use a unique password of at least 12 characters.</p>
    <label className="auth-field">New password<input type="password" autoComplete="new-password" minLength={12} required value={password} onChange={e => setPassword(e.target.value)}/></label>
    <label className="auth-field">Confirm password<input type="password" autoComplete="new-password" minLength={12} required value={confirm} onChange={e => setConfirm(e.target.value)}/></label>
    {error && <div className="auth-error" role="alert">{error}</div>}
    {done && <p role="status">Password updated. Redirecting to sign in…</p>}
    <button className="primary-button full" disabled={busy || done}>{busy ? "Updating…" : "Update password"}</button>
  </form></main>;
}
