"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, FileText, Trash2, UploadCloud } from "lucide-react";

type DocumentItem = { id: string; filename: string; contentType: string; size: number; category: string; uploadedAt: string };
export default function DocumentsPage() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [category, setCategory] = useState("Business registration");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  async function load() {
    const response = await fetch("/api/documents", { cache: "no-store" });
    if (response.status === 401) { window.location.href = "/login"; return; }
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load documents.");
    setDocuments(data.documents || []);
  }
  useEffect(() => { load().catch(e => setError(e.message)); }, []);
  async function upload() {
    if (!file) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const form = new FormData(); form.append("file", file); form.append("category", category);
      const response = await fetch("/api/documents", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Upload failed.");
      setFile(null); setMessage("Document uploaded to your private vault."); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Upload failed."); }
    finally { setBusy(false); }
  }
  async function remove(id: string) {
    if (!confirm("Permanently delete this document?")) return;
    const response = await fetch("/api/documents?id=" + encodeURIComponent(id), { method: "DELETE" });
    const data = await response.json();
    if (!response.ok) { setError(data.error || "Delete failed."); return; }
    setDocuments(current => current.filter(doc => doc.id !== id));
  }
  function size(bytes: number) { return bytes < 1024 * 1024 ? Math.ceil(bytes / 1024) + " KB" : (bytes / 1024 / 1024).toFixed(1) + " MB"; }
  return <main className="docs-page">
    <header className="docs-header"><Link href="/" className="back-link"><ArrowLeft size={15}/> Workspace</Link><span className="eyebrow">PRIVATE BUSINESS EVIDENCE</span><h1>Document vault</h1><p>Upload and manage the documents used to verify your business profile and prepare tender responses.</p></header>
    <section className="docs-upload">
      <div><UploadCloud size={23}/><h2>Add a document</h2><p>PDF, DOC/DOCX, XLS/XLSX, CSV, JPG, PNG or WebP. Maximum 15 MB per file.</p></div>
      <label className="auth-field">Document category<select value={category} onChange={e => setCategory(e.target.value)}><option>Business registration</option><option>PAN / GST</option><option>Udyam / MSME</option><option>Financial / turnover</option><option>Certificates</option><option>Past orders / experience</option><option>Other</option></select></label>
      <label className="docs-file"><FileText size={18}/><span>{file ? file.name : "Choose a file"}</span><input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.png,.jpg,.jpeg,.webp" onChange={e => setFile(e.target.files?.[0] || null)}/></label>
      <button className="primary-button" disabled={!file || busy} onClick={upload}>{busy ? "Uploading…" : "Upload document"}</button>
      {error && <p className="auth-error">{error}</p>}{message && <p className="docs-success">{message}</p>}
    </section>
    <section className="docs-list"><div className="docs-list-head"><div><span className="eyebrow">YOUR FILES</span><h2>Stored documents ({documents.length})</h2></div><button className="secondary-button" onClick={() => load().catch(e => setError(e.message))}>Refresh</button></div>
      {documents.length === 0 ? <p className="docs-empty">No documents uploaded yet. Add your first business document above.</p> : documents.map(doc => <article className="docs-item" key={doc.id}><FileText size={20}/><div><b>{doc.filename}</b><small>{doc.category} · {size(doc.size)} · {new Date(doc.uploadedAt).toLocaleDateString("en-IN")}</small></div><a href={"/api/documents/" + doc.id} aria-label={"Download " + doc.filename}><Download size={17}/></a><button onClick={() => remove(doc.id)} aria-label={"Delete " + doc.filename}><Trash2 size={17}/></button></article>)}
    </section>
    <p className="docs-security">Files are stored in a private Supabase Storage bucket. Every metadata and object operation is scoped to your authenticated account by Row Level Security. GeM portal passwords, OTPs and CAPTCHA responses must never be uploaded here.</p>
  </main>;
}
