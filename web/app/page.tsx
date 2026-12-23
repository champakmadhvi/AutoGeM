"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity, ArrowUpRight, Bell, Bot, Building2, CheckCircle2, ChevronRight,
  CircleHelp, FileCheck2, FileText, FolderOpen, Gauge, LayoutDashboard,
  ListChecks, Package, Search, ShieldCheck, Sparkles, UploadCloud, Wallet
} from "lucide-react";

type EventItem = { id: string; title: string; detail: string; time: string; state: "done" | "active" | "queued" | "warning" };
const initialEvents: EventItem[] = [
  { id: "1", title: "Workspace initialised", detail: "Your private seller workspace is ready to configure.", time: "Just now", state: "done" },
  { id: "2", title: "AI agents standing by", detail: "Document intelligence and tender analysis are not running until you provide inputs.", time: "Just now", state: "queued" }
];

const nav = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Business profile", icon: Building2 },
  { label: "Documents", icon: FolderOpen },
  { label: "Tender discovery", icon: Search },
  { label: "Bid workspace", icon: FileCheck2 },
  { label: "Catalogue", icon: Package },
  { label: "Orders & fulfillment", icon: ListChecks },
  { label: "Finance", icon: Wallet }
];

export default function Home() {
  const [section, setSection] = useState("Overview");
  const [business, setBusiness] = useState({ name: "", type: "Private Limited Company", gstin: "", pan: "", udyam: "", state: "Maharashtra", categories: "" });
  const [events, setEvents] = useState(initialEvents);
  const [busy, setBusy] = useState(false);
  const [aiResult, setAiResult] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [profileStatus, setProfileStatus] = useState("Loading saved profile…");
  const [userEmail, setUserEmail] = useState("");
  const [query, setQuery] = useState("");
  const completion = useMemo(() => Object.values(business).filter(Boolean).length / Object.keys(business).length * 100, [business]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/business-profile", { cache: "no-store" }).then(async r => ({ response: r, data: await r.json() })),
      fetch("/api/auth/me", { cache: "no-store" }).then(r => r.json())
    ]).then(([profileResult, authResult]) => {
      if (!active) return;
      if (authResult.user?.email) setUserEmail(authResult.user.email);
      if (profileResult.response.status === 401) { setProfileStatus("Sign in to save your business profile."); return; }
      if (!profileResult.response.ok) throw new Error(profileResult.data.error || "Could not load profile.");
      const p = profileResult.data.profile;
      if (p) setBusiness({
        name: p.legal_name || "", type: p.organisation_type || "Private Limited Company",
        gstin: p.gstin || "", pan: p.pan || "", udyam: p.udyam_number || "",
        state: p.operating_state || "Maharashtra", categories: p.supply_categories || ""
      });
      setProfileStatus(p ? "Saved profile loaded from Supabase." : "No saved profile yet.");
    }).catch(() => { if (active) setProfileStatus("Could not load saved profile."); });
    return () => { active = false; };
  }, []);

  async function saveProfile() {
    setBusy(true);
    try {
      const response = await fetch("/api/business-profile", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          legal_name: business.name, organisation_type: business.type, gstin: business.gstin,
          pan: business.pan, udyam_number: business.udyam, operating_state: business.state,
          supply_categories: business.categories
        })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Profile save failed.");
      setProfileStatus("Profile saved securely to Supabase.");
      setEvents(current => [{ id: crypto.randomUUID(), title: "Business profile saved", detail: "Your profile was saved to your private Supabase account.", time: "Now", state: "done" }, ...current]);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Profile save failed.";
      setProfileStatus(message);
      setEvents(current => [{ id: crypto.randomUUID(), title: "Profile save needs attention", detail: message, time: "Now", state: "warning" }, ...current]);
      if (message.toLowerCase().includes("sign in")) window.location.href = "/login";
    } finally { setBusy(false); }
  }

  async function signOut() {
    const response = await fetch("/api/auth/logout", { method: "POST" });
    if (response.ok) window.location.href = "/login";
  }

  async function runAnalysis() {
    if (!query.trim()) return;
    setBusy(true);
    setAiResult("");
    const id = crypto.randomUUID();
    setEvents(current => [{ id, title: "Tender analysis requested", detail: query, time: "Now", state: "active" }, ...current]);
    try {
      const response = await fetch("/api/ai/analyze", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task: query, business })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "AI request failed");
      setAiResult(payload.analysis);
      setEvents(current => current.map(item => item.id === id ? { ...item, title: "AI analysis completed", detail: "Provider: " + payload.provider + ". Output is advisory and requires human review.", state: "done" } : item));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      setEvents(current => current.map(item => item.id === id ? { ...item, title: "AI task failed", detail: message, state: "warning" } : item));
    } finally { setBusy(false); }
  }

  async function uploadSelection() {
    if (!files.length) return;
    setBusy(true);
    try {
      for (const file of files) {
        const form = new FormData();
        form.append("file", file);
        form.append("category", "Business evidence");
        const response = await fetch("/api/documents", { method: "POST", body: form });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Document upload failed.");
      }
      setEvents(current => [{ id: crypto.randomUUID(), title: "Documents uploaded securely", detail: files.map(file => file.name).join(", ") + ". Stored in your private Supabase document vault.", time: "Now", state: "done" }, ...current]);
      setFiles([]);
      setSection("Documents");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Upload failed.";
      setEvents(current => [{ id: crypto.randomUUID(), title: "Document upload needs attention", detail: message, time: "Now", state: "warning" }, ...current]);
      if (message.toLowerCase().includes("sign in")) window.location.href = "/login";
    } finally { setBusy(false); }
  }

  return <main className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="brandmark">G</div><div><b>AutoGeM</b><small>SELLER INTELLIGENCE</small></div></div>
      <div className="workspace-switch"><div className="workspace-avatar">B</div><div><b>Business workspace</b><small>India · Seller account</small></div><ChevronRight size={15}/></div>
      <div className="nav-label">WORKSPACE</div>
      {nav.map(item => item.label === "Tender discovery" || item.label === "Documents" ? <a key={item.label} href={item.label === "Documents" ? "/documents" : "/tenders"} className="nav-button"><item.icon size={17}/>{item.label}</a> : <button key={item.label} onClick={() => setSection(item.label)} className={"nav-button " + (section === item.label ? "selected" : "")}><item.icon size={17}/>{item.label}</button>)}
      <a className="journey-link" href="/business/categories"><span>↗</span> Configure supply categories</a>
      <div className="nav-label space-top">GE M SELLER JOURNEY</div>
      <div className="journey-link"><span>01</span> Registration & account</div>
      <div className="journey-link"><span>02</span> Catalogue management</div>
      <div className="journey-link"><span>03</span> Bid / RA participation</div>
      <div className="journey-link"><span>04</span> Order fulfillment</div>
      <div className="journey-link"><span>05</span> Forward auction</div>
      <div className="journey-link"><span>06</span> Dispute resolution</div>
      <div className="sidebar-bottom"><ShieldCheck size={17}/><div><b>Human approval enabled</b><small>AI prepares. You decide.</small></div></div>
    </aside>

    <section className="main-area">
      <header className="topbar"><div><div className="breadcrumb">Workspace <ChevronRight size={13}/> {section}</div><h1>{section === "Overview" ? "Good afternoon. Let’s grow your GeM business." : section}</h1><p>One place to manage your GeM seller journey with AI assistance.</p></div><div className="top-actions"><span className="account-link">{userEmail || "Account"}</span><button className="account-link" onClick={signOut}>Sign out</button><button className="icon-button" aria-label="Notifications"><Bell size={18}/></button><div className="avatar">B</div></div></header>

      <div className="secure-banner"><div className="secure-icon"><ShieldCheck size={19}/></div><div><b>Your GeM account stays under your control</b><p>Sign in directly on the official portal. AutoGeM never asks for your GeM password, OTP or CAPTCHA.</p></div><a href="https://gem.gov.in/" target="_blank" rel="noreferrer">Open GeM <ArrowUpRight size={14}/></a></div>

      {section === "Overview" && <>
        <div className="metric-grid">
          <Metric icon={<Building2/>} label="Business profile" value={Math.round(completion) + "%"} note="Complete your onboarding" />
          <Metric icon={<FileText/>} label="Verified documents" value={String(files.length)} note="Locally selected this session" />
          <Metric icon={<Search/>} label="Tender pipeline" value="—" note="Connect discovery to begin" />
          <Metric icon={<Activity/>} label="AI workflows" value={String(events.length)} note="Visible activity events" />
        </div>
        <div className="content-grid">
          <section className="card profile-card">
            <div className="card-heading"><div><span className="eyebrow">GETTING STARTED</span><h2>Set up your business</h2><p>Build a verified business profile once. AI can reuse confirmed facts when preparing bids.</p></div><span className="progress-ring">{Math.round(completion)}%</span></div>
            <div className="progress-track"><div style={{ width: completion + "%" }}/></div>
            <div className="form-grid">
              <Field label="Legal business name"><input value={business.name} onChange={e => setBusiness({ ...business, name: e.target.value })} placeholder="As per registration certificate"/></Field>
              <Field label="Organisation type"><select value={business.type} onChange={e => setBusiness({ ...business, type: e.target.value })}><option>Private Limited Company</option><option>Public Limited Company</option><option>LLP</option><option>Partnership</option><option>Proprietorship</option><option>Society / Trust</option><option>Government entity</option></select></Field>
              <Field label="GSTIN"><input value={business.gstin} onChange={e => setBusiness({ ...business, gstin: e.target.value.toUpperCase() })} placeholder="15-character GSTIN"/></Field>
              <Field label="PAN reference"><input value={business.pan} onChange={e => setBusiness({ ...business, pan: e.target.value.toUpperCase() })} placeholder="PAN (store securely)"/></Field>
              <Field label="Udyam / MSME number"><input value={business.udyam} onChange={e => setBusiness({ ...business, udyam: e.target.value })} placeholder="Optional, if applicable"/></Field>
              <Field label="Operating state"><select value={business.state} onChange={e => setBusiness({ ...business, state: e.target.value })}><option>Maharashtra</option><option>Gujarat</option><option>Karnataka</option><option>Delhi</option><option>Other</option></select></Field>
              <div className="span-two"><Field label="Products / services you supply"><input value={business.categories} onChange={e => setBusiness({ ...business, categories: e.target.value })} placeholder="e.g. office stationery, IT equipment, facility services"/></Field></div>
            </div>
            <div className="card-footer"><span><ShieldCheck size={14}/> {profileStatus}</span><button className="primary-button" disabled={busy} onClick={saveProfile}>{busy ? "Saving…" : "Save profile"} <ChevronRight size={15}/></button></div>
          </section>

          <section className="card ai-card">
            <div className="card-heading"><div><span className="eyebrow">AI COPILOT</span><h2><Sparkles size={19}/> Ask AutoGeM</h2><p>Analyse a tender, explain a clause or identify documents you may need.</p></div><span className="ai-badge"><span/> READY</span></div>
            <div className="prompt-examples"><button onClick={() => setQuery("Create a checklist of documents commonly requested for seller onboarding. Mark uncertain requirements for verification.")}>Seller onboarding checklist <ArrowUpRight size={13}/></button><button onClick={() => setQuery("Explain the eligibility criteria and documents I should compare for a tender. Ask me to upload the bid document first if needed.")}>Explain tender eligibility <ArrowUpRight size={13}/></button><button onClick={() => setQuery("Create a bid response preparation plan with technical, commercial and submission review gates.")}>Prepare a bid plan <ArrowUpRight size={13}/></button></div>
            <textarea value={query} onChange={e => setQuery(e.target.value)} placeholder="Tell AutoGeM what you want to work on…"/>
            <button className="primary-button full" disabled={busy || !query.trim()} onClick={runAnalysis}>{busy ? "Working…" : "Run AI analysis"} <Sparkles size={15}/></button>
            {aiResult && <div className="ai-result"><b>AI output · Review required</b><pre>{aiResult}</pre></div>}
            <div className="provider-note"><Bot size={15}/> Gemini + Groq · Server-side keys · Provider logged per request</div>
          </section>

          <section className="card document-card">
            <div className="card-heading"><div><span className="eyebrow">BUSINESS DOCUMENTS</span><h2>Document vault</h2><p>Prepare a private evidence library for your business.</p></div><FolderOpen size={21}/></div>
            <label className="dropzone"><UploadCloud size={22}/><b>Choose business documents</b><span>PDF, DOCX, XLSX, CSV or images · Max 15 MB per file</span><input type="file" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.png,.jpg,.jpeg" onChange={e => setFiles(Array.from(e.target.files || []))}/></label>
            {files.length > 0 && <div className="file-row"><FileText size={16}/><span>{files.length} file(s) selected</span><button onClick={uploadSelection} disabled={busy}>{busy ? "Uploading…" : "Upload securely"}</button></div>}
            <div className="document-types"><span>PAN / GST</span><span>Udyam</span><span>Certificates</span><span>Past orders</span><span>Turnover</span></div>
          </section>

          <section className="card journey-card">
            <div className="card-heading"><div><span className="eyebrow">SELLER JOURNEY</span><h2>Six workflow areas</h2><p>Organised around GeM’s official seller learning modules.</p></div><CircleHelp size={20}/></div>
            {["Registration & Account Management","Catalogue Management","Bid / RA Participation","Order Fulfillment","Forward Auction","Vivad Se Vishwas"].map((name, i) => <div className="journey-row" key={name}><span className="journey-number">{String(i + 1).padStart(2,"0")}</span><b>{name}</b><span className="soon-tag">{i < 3 ? "PLANNED" : "ROADMAP"}</span></div>)}
            <a className="resource-link" href="https://elearning.gem.gov.in/course/index.php?categoryid=2" target="_blank" rel="noreferrer">Open official GeM seller training <ArrowUpRight size={14}/></a>
          </section>
        </div>
      </>}

      {section !== "Overview" && <section className="card placeholder-card"><div className="placeholder-icon"><Gauge size={26}/></div><span className="eyebrow">WORKSPACE MODULE</span><h2>{section}</h2><p>This module is in the product roadmap. The overview already contains the business profile draft, document selection and AI analysis foundation. Connect authentication, database and private object storage before saving business data or files.</p><button className="secondary-button" onClick={() => setSection("Overview")}>Back to overview</button></section>}

      <section className="card activity-card">
        <div className="card-heading"><div><span className="eyebrow">TRANSPARENT EXECUTION</span><h2>What AutoGeM is doing</h2><p>Every AI task should be visible, inspectable and stoppable.</p></div><span className="live-label"><span/> LIVE ACTIVITY</span></div>
        <div className="activity-list">{events.map(item => <div className="activity-item" key={item.id}><div className={"activity-state " + item.state}>{item.state === "done" ? <CheckCircle2 size={16}/> : item.state === "warning" ? <CircleHelp size={16}/> : item.state === "active" ? <span className="spinner"/> : <Activity size={16}/>}</div><div className="activity-copy"><b>{item.title}</b><p>{item.detail}</p></div><time>{item.time}</time></div>)}</div>
      </section>

      <footer className="footer"><span>AutoGeM · AI-assisted seller operations</span><span>Human approval required for portal submissions and commitments.</span></footer>
    </section>
  </main>;
}

function Metric({ icon, label, value, note }: { icon: React.ReactNode; label: string; value: string; note: string }) {
  return <div className="metric-card"><div className="metric-top">{icon}<span>{label}</span></div><strong>{value}</strong><small>{note}</small></div>;
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}
