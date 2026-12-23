"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, ArrowUpRight, CalendarDays, ExternalLink, Filter, Search, ShieldAlert, Sparkles } from "lucide-react";
import Link from "next/link";

const categories = [
  { id: "stationery", label: "Stationery", examples: "Paper, notebooks, pens, files, toner" },
  { id: "office", label: "Office supplies", examples: "Furniture, office equipment, printer consumables" },
  { id: "packaging", label: "Packaging", examples: "Cartons, corrugated boxes, tape, bubble wrap" },
  { id: "computer", label: "Computer materials", examples: "Desktops, laptops, peripherals, cables" },
  { id: "housekeeping", label: "Housekeeping", examples: "Cleaning supplies, mops, tissue, garbage bags" }
] as const;

type Tender = {
  bidNumber: string;
  bidId: string;
  category: string;
  title: string;
  department: string;
  ministry: string;
  type: string;
  startDate: string;
  deadline: string;
  status: string;
  highValue: boolean;
  url: string;
  matchedQueries: string[];
  relevanceScore: number;
};

function formatDate(value: string) {
  if (!value) return "Not provided";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata"
  }).format(date);
}

export default function TenderDiscoveryPage() {
  const [selected, setSelected] = useState<string[]>(["stationery", "office", "packaging", "computer", "housekeeping"]);
  const [keywords, setKeywords] = useState("printer cartridge, corrugated box, cleaning material");
  const [state, setState] = useState("Maharashtra");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [bidType, setBidType] = useState("all");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [sourceUrl, setSourceUrl] = useState("https://bidplus.gem.gov.in/all-bids");
  const [queryLabels, setQueryLabels] = useState<string[]>([]);
  const [disclaimer, setDisclaimer] = useState("");

  const keywordList = useMemo(() => keywords.split(",").map(value => value.trim()).filter(Boolean), [keywords]);

  function toggleCategory(id: string) {
    setSelected(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  }

  async function searchTenders() {
    setLoading(true);
    setError("");
    setSearched(false);
    try {
      const response = await fetch("/api/tenders/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categories: selected,
          keywords: keywordList,
          state,
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
          bidType
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not search GeM bids.");
      setTenders(data.tenders ?? []);
      setSourceUrl(data.sourceUrl);
      setQueryLabels(data.searchedQueries ?? []);
      setDisclaimer(data.disclaimer ?? "");
      setSearched(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Tender search failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="tender-page">
      <header className="tender-top">
        <Link href="/" className="back-link"><ArrowLeft size={15}/> Workspace</Link>
        <div className="tender-kicker"><Sparkles size={14}/> BUSINESS-BASED DISCOVERY</div>
        <h1>Find bids that fit your business.</h1>
        <p>Search public GeM BidPlus listings using the products you supply, your delivery region and bid deadlines.</p>
      </header>

      <section className="tender-search-panel">
        <div className="tender-panel-heading">
          <div><span className="eyebrow">01 · YOUR SUPPLY CATEGORIES</span><h2>What can your business supply?</h2></div>
          <span className="tender-source-pill">Live public search</span>
        </div>
        <div className="tender-category-grid">
          {categories.map(category => (
            <button key={category.id} type="button" onClick={() => toggleCategory(category.id)} className={selected.includes(category.id) ? "tender-category selected" : "tender-category"}>
              <span className="category-check">{selected.includes(category.id) ? "✓" : "+"}</span>
              <b>{category.label}</b>
              <small>{category.examples}</small>
            </button>
          ))}
        </div>

        <div className="tender-filter-grid">
          <label className="tender-field tender-keywords"><span>Extra keywords <small>(comma separated)</small></span><input value={keywords} onChange={event => setKeywords(event.target.value)} placeholder="e.g. A4 paper, toner cartridge, garbage bags"/></label>
          <label className="tender-field"><span>Consignee / delivery state</span><select value={state} onChange={event => setState(event.target.value)}>{["Maharashtra", "Gujarat", "Karnataka", "Delhi", "Tamil Nadu", "Telangana", "Uttar Pradesh", "Rajasthan", "Other"].map(value => <option key={value}>{value}</option>)}</select></label>
          <label className="tender-field"><span>Bid type</span><select value={bidType} onChange={event => setBidType(event.target.value)}><option value="all">All bid types</option><option value="product">Product bids</option><option value="service">Service bids</option><option value="custom">Custom bids</option><option value="boq">BOQ bids</option></select></label>
          <label className="tender-field"><span>Deadline from</span><input type="date" value={dateFrom} onChange={event => setDateFrom(event.target.value)}/></label>
          <label className="tender-field"><span>Deadline to</span><input type="date" value={dateTo} onChange={event => setDateTo(event.target.value)}/></label>
        </div>
        <button className="tender-search-button" disabled={loading || selected.length === 0} onClick={searchTenders}>
          <Search size={17}/>{loading ? "Searching GeM public bids…" : "Search matching bids"}
        </button>
        <p className="tender-note"><ShieldAlert size={14}/> AutoGeM uses public listings only. It never signs in, submits bids or bypasses CAPTCHA.</p>
      </section>

      {error && <div className="tender-error" role="alert">{error}</div>}

      {searched && (
        <section className="tender-results">
          <div className="tender-results-heading">
            <div><span className="eyebrow">02 · DISCOVERY RESULTS</span><h2>{tenders.length} matching bid{tenders.length === 1 ? "" : "s"} found</h2><p>Ranked by keyword overlap with your selected supply categories.</p></div>
            <a href={sourceUrl} target="_blank" rel="noreferrer" className="portal-link">Open GeM BidPlus <ExternalLink size={14}/></a>
          </div>
          <div className="query-chips">{queryLabels.map(query => <span key={query}>{query}</span>)}</div>
          {tenders.length === 0 ? (
            <div className="tender-empty"><Filter size={25}/><b>No public bids matched these terms.</b><p>Try fewer filters or broader product keywords. The GeM public listing may also be temporarily unavailable or changed.</p></div>
          ) : (
            <div className="tender-list">
              {tenders.map(tender => (
                <article className="tender-card" key={tender.bidNumber}>
                  <div className="tender-card-main">
                    <div className="tender-card-title"><span>{tender.bidNumber}</span>{tender.highValue && <em>High value</em>}</div>
                    <h3>{tender.title || tender.category || "GeM bid listing"}</h3>
                    <p className="tender-category-name">{tender.category || "Category not supplied"}</p>
                    <div className="tender-meta"><span>{tender.department || "Department not listed"}</span>{tender.ministry && <span>{tender.ministry}</span>}</div>
                    <div className="tender-tags">{tender.matchedQueries.map(query => <span key={query}>Matched: {query}</span>)}</div>
                  </div>
                  <aside className="tender-card-side">
                    <div className="relevance-score"><b>{tender.relevanceScore}</b><small>keyword score</small></div>
                    <div className="deadline"><CalendarDays size={14}/><span><small>Bid deadline</small><b>{formatDate(tender.deadline)}</b></span></div>
                    <div className="tender-type">{tender.type} · {tender.status}</div>
                    <a href={tender.url} target="_blank" rel="noreferrer" className="view-bid-link">View official bid <ArrowUpRight size={14}/></a>
                  </aside>
                </article>
              ))}
            </div>
          )}
          <p className="tender-disclaimer">{disclaimer}</p>
        </section>
      )}

      <footer className="tender-footer">Bid data is sourced from GeM BidPlus public listings. Verify the live bid document and every corrigendum on the official portal before preparing or submitting an offer.</footer>
    </main>
  );
}
