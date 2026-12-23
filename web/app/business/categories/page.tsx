"use client";

import { useEffect, useState } from "react";
import { SUPPLY_CATEGORIES } from "@/lib/business/profile";
import { ArrowRight, BadgeCheck, Box, ClipboardList, PackageCheck } from "lucide-react";

export default function CategoriesPage() {
  const [selected, setSelected] = useState<string[]>([]);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [brands, setBrands] = useState("");
  const [inventory, setInventory] = useState("hybrid");
  const [oem, setOem] = useState("unknown");
  const [result, setResult] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/business-profile", { cache: "no-store" })
      .then(async response => {
        const data = await response.json();
        if (response.status === 401) { window.location.href = "/login"; return; }
        if (!response.ok) throw new Error(data.error || "Could not load saved categories.");
        if (active) {
          const saved = String(data.profile?.supply_categories || "").split(/[,;\\n|]+/).map((item: string) => item.trim()).filter(Boolean);
          setSelected(saved.filter((item: string) => SUPPLY_CATEGORIES.some(category => category.id === item)));
        }
      })
      .catch(error => { if (active) setResult(error instanceof Error ? error.message : "Could not load saved categories."); })
      .finally(() => { if (active) setLoadingProfile(false); });
    return () => { active = false; };
  }, []);

  function toggle(id: string) {
    setSelected(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  }

  async function save() {
    setResult("");
    try {
      const currentResponse = await fetch("/api/business-profile", { cache: "no-store" });
      if (currentResponse.status === 401) { window.location.href = "/login"; return; }
      const currentPayload = await currentResponse.json();
      if (!currentResponse.ok) throw new Error(currentPayload.error || "Could not load your profile.");
      const current = currentPayload.profile || {};
      const response = await fetch("/api/business-profile", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          legal_name: current.legal_name || "",
          organisation_type: current.organisation_type || "Private Limited Company",
          gstin: current.gstin || "", pan: current.pan || "",
          udyam_number: current.udyam_number || "",
          operating_state: current.operating_state || "Maharashtra",
          supply_categories: selected.join(", ")
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save categories.");
      setResult("Supply categories saved to your private business profile.");
    } catch (error) {
      setResult(error instanceof Error ? error.message : "Could not save categories.");
    }
  }

  return <main style={{ maxWidth: 920, margin: "40px auto", padding: 24, fontFamily: "Arial,sans-serif", color: "#1d3048" }}>
    <a href="/" style={{ color: "#2868d9", textDecoration: "none" }}>← AutoGeM workspace</a>
    <p style={{ color: "#8290a2", fontSize: 11, letterSpacing: 1.2, marginTop: 28 }}>BUSINESS CONFIGURATION · TRADER / RESELLER</p>
    <h1 style={{ fontSize: 30, marginBottom: 8 }}>Configure your supply categories</h1>
    <p style={{ color: "#718096", lineHeight: 1.6 }}>Choose the product families you actually supply. AutoGeM uses these saved categories to build your business-based tender searches. This does not certify your GeM eligibility.</p>
    {loadingProfile && <p role="status" style={{ color: "#718096", fontSize: 12 }}>Loading your saved supply categories…</p>}
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(245px,1fr))", gap: 12, marginTop: 25 }}>
      {SUPPLY_CATEGORIES.map(category => <button key={category.id} onClick={() => toggle(category.id)} style={{ textAlign: "left", border: selected.includes(category.id) ? "2px solid #4c83d4" : "1px solid #e3e9f0", borderRadius: 12, padding: 16, background: selected.includes(category.id) ? "#f3f7ff" : "#fff", cursor: "pointer" }}>
        <div style={{ display: "flex", justifyContent: "space-between" }}><PackageCheck color="#527db9"/><span>{selected.includes(category.id) ? "✓" : "+"}</span></div>
        <h3>{category.label}</h3>
        <p style={{ color: "#7a8798", fontSize: 12, lineHeight: 1.5 }}>{category.examples.join(" · ")}</p>
        <small style={{ color: "#6680a0" }}>{selected.includes(category.id) ? "Selected" : "Not selected"}</small>
      </button>)}
    </div>
    <section style={{ marginTop: 25, padding: 20, border: "1px solid #e5eaf0", borderRadius: 12 }}>
      <h2 style={{ fontSize: 17 }}>Reseller operating details</h2>
      <label style={{ display: "block", fontSize: 12, margin: "16px 0 6px" }}>Brands you supply (comma separated)</label>
      <input value={brands} onChange={e => setBrands(e.target.value)} placeholder="Add verified brands only" style={{ width: "100%", padding: 12, border: "1px solid #dfe6ef", borderRadius: 7 }}/>
      <label style={{ display: "block", fontSize: 12, margin: "16px 0 6px" }}>Inventory model</label>
      <select value={inventory} onChange={e => setInventory(e.target.value)} style={{ padding: 11, borderRadius: 7, border: "1px solid #dfe6ef" }}>
        <option value="own_stock">Own stock</option><option value="back_to_back">Purchase after confirmed order</option><option value="hybrid">Hybrid</option><option value="dropship">Supplier-fulfilled / drop ship</option>
      </select>
      <label style={{ display: "block", fontSize: 12, margin: "16px 0 6px" }}>OEM / brand authorisation</label>
      <select value={oem} onChange={e => setOem(e.target.value)} style={{ padding: 11, borderRadius: 7, border: "1px solid #dfe6ef" }}>
        <option value="unknown">Not confirmed</option><option value="yes">Yes, documented</option><option value="no">No</option>
      </select>
      <p style={{ color: "#8492a3", fontSize: 11 }}>Only select documented authorisations. Some categories and tenders impose specific OEM conditions; reseller status alone does not satisfy them.</p>
      <button disabled={selected.length === 0 || loadingProfile} onClick={save} style={{ marginTop: 12, padding: "11px 16px", background: "#2868d9", color: "white", border: 0, borderRadius: 7, cursor: "pointer" }}>Save supply categories <ArrowRight size={14} style={{ verticalAlign: "middle" }}/></button>
      {result && <p role="status" style={{ color: "#a05c20", fontSize: 12 }}>{result}</p>}
    </section>
  </main>;
}
