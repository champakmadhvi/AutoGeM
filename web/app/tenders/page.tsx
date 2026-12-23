"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowUpRight, CalendarDays, ExternalLink, Filter, Search, ShieldAlert, Sparkles, Building2, RefreshCw } from "lucide-react";
import Link from "next/link";

type BusinessProfile = {
  legal_name: string;
  operating_state: string;
  supply_categories: string;
};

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

function categoryLabels(value: string) {
  const labels: Record<string, string> = {
    stationery: "Stationery supplies",
    office: "Office supplies",
    packaging: "Packaging material",
    computer: "Computer materials",
    housekeeping: "Housekeeping supplies"
  };
  return value.split(/[,;\n|]+/).map(item => item.trim()).filter(Boolean)
    .map(item => labels[item.toLowerCase()] ?? item);
}

export default function TenderDiscoveryPage() {
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState("");
  const [keywords, setKeywords] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [bidType, setBidType] = useState("all");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);
  const [truncated, setTruncated] = useState(false);
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [sourceUrl, setSourceUrl] = useState("https://bidplus.gem.gov.in/all-bids");
  const [queryLabels, setQueryLabels] = useState<string[]>([]);
  const [disclaimer, setDisclaimer] = useState("");
  const [businessSummary, setBusinessSummary] = useState<{ name: string; operatingState: string } | null>(null);

  const keywordList = useMemo(() => keywords.split(",").map(value => value.trim()).filter(Boolean), [keywords]);
  const categories = useMemo(() => categoryLabels(profile?.supply_categories ?? ""), [profile]);

  async function loadProfile() {
    setProfileLoading(true);
    setProfileError("");
    try {
      const response = await fetch("/api/business-profile", { cache: "no-store" });
      const data = await response.json();
      if (response.status === 401) {
        window.location.href = "/login?next=/tenders";
        return;
      }
      if (!response.ok) throw new Error(data.error || "Could not load your business profile.");
      setProfile(data.profile ?? null);
    } catch (cause) {
      setProfileError(cause instanceof Error ? cause.message : "Could not load your business profile.");
    } finally {
      setProfileLoading(false);
    }
  }

  useEffect(() => { void loadProfile(); }, []);

  async function searchTenders() {
    setLoading(true);
    setError("");
    setSearched(false);
    try {
      const response = await fetch("/api/tenders/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keywords: keywordList,
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
          bidType
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not search GeM bids.");
      setTenders(data.tenders ?? []);
      setTruncated(Boolean(data.truncated));
      setSourceUrl(data.sourceUrl);
      setQueryLabels(data.searchedQueries ?? []);
      setDisclaimer(data.disclaimer ?? "");
      setBusinessSummary(data.business ?? null);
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
        <p>AutoGeM reads your saved supply categories and builds live GeM searches from what your business actually supplies.</p>
      </header>

      <section className="tender-search-panel">
        <div className="tender-panel-heading">
          <div><span className="eyebrow">01 · YOUR BUSINESS PROFILE</span><h2>Search using your business</h2></div>
          <span className="tender-source-pill">Live public search</span>
        </div>

        {profileLoading ? (
          <div className="tender-empty"><RefreshCw size={20}/> Loading your saved business profile…</div>
        ) : profileError ? (
          <div className="tender-error" role="alert">{profileError}</div>
        ) : (
          <div className="business-search-summary">
            <div className="business-search-identity"><Building2 size={19}/><div><b>{profile?.legal_name || "Business name not added"}</b><small>{profile?.operating_state || "Operating state not set"}</small></div></div>
            <div className="business-search-categories">
              <span className="field-caption">SUPPLY CATEGORIES FROM YOUR SAVED PROFILE</span>
              {categories.length ? <div className="query-chips">{categories.map(category => <span key={category}>{category}</span>)}</div> : <p className="profile-missing">No supply categories saved yet. Add the products or services you supply before searching.</p>}
            </div>
            <Link href="/business/categories" className="portal-link">Edit business categories <ArrowUpRight size={14}/></Link>
          </div>
        )}

        <div className="tender-filter-grid">
          <label className="tender-field tender-keywords"><span>Additional product / service keywords <small>(optional, comma separated)</small></span><input value={keywords} onChange={event => setKeywords(event.target.value)} placeholder="e.g. A4 paper, toner cartridge, garbage bags"/></label>
          <label className="tender-field"><span>Bid type</span><select value={bidType} onChange={event => setBidType(event.target.value)}><option value="all">All bid types</option><option value="product">Product bids</option><option value="service">Service bids</option><option value="custom">Custom bids</option><option value="boq">BOQ bids</option></select></label>
          <label className="tender-field"><span>Deadline from</span><input type="date" value={dateFrom} onChange={event => setDateFrom(event.target.value)}/></label>
          <label className="tender-field"><span>Deadline to</span><input type="date" value={dateTo} onChange={event => setDateTo(event.target.value)}/></label>
        </div>
        <button className="tender-search-button" disabled={loading || profileLoading || !categories.length || Boolean(profileError)} onClick={searchTenders}>
          <Search size={17}/>{loading ? "Connecting to GeM scraper · searching…" : "Find bids for my business"}
        </button>
        <p className="tender-note"><ShieldAlert size={14}/> AutoGeM sends the search to its secured external browser worker, which reads public GeM listings and closes Chromium when finished. It never signs in, submits bids or bypasses CAPTCHA.</p>{loading && <div className="tender-empty" role="status"><RefreshCw size={18} className="animate-spin"/> Checking the scraper worker, opening GeM BidPlus and collecting matching bid pages. This can take a little while.</div>}
      </section>

      {error && <div className="tender-error" role="alert">{error}</div>}

      {searched && (
        <section className="tender-results">
          <div className="tender-results-heading">
            <div><span className="eyebrow">02 · DISCOVERY RESULTS</span><h2>{tenders.length} matching bid{tenders.length === 1 ? "" : "s"} found</h2><p>Search based on {businessSummary?.name || "your saved business profile"}.</p></div>
            <a href={sourceUrl} target="_blank" rel="noreferrer" className="portal-link">Open GeM BidPlus <ExternalLink size={14}/></a>
          </div>
          <div className="query-chips">{queryLabels.map(query => <span key={query}>{query}</span>)}</div>{truncated && <div className="tender-error" role="status">GeM search reached its execution limit. These are partial results; run the search again to continue checking the latest listings.</div>}
          {tenders.length === 0 ? (
            <div className="tender-empty"><Filter size={25}/><b>No public bids matched your business profile.</b><p>Try adding more specific product or service keywords, or broaden the deadline filters. The GeM public listing may also be temporarily unavailable or changed.</p></div>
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
