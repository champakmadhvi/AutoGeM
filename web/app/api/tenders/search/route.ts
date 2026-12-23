import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const BASE_URL = "https://bidplus.gem.gov.in";
const ALL_BIDS_URL = `${BASE_URL}/all-bids`;
const SEARCH_URL = `${BASE_URL}/all-bids-data`;
const USER_AGENT = "Mozilla/5.0 (compatible; AutoGeM/0.1; public tender discovery)";

const RequestSchema = z.object({
  keywords: z.array(z.string().trim().min(2).max(80)).max(5).default([]),
  dateFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  dateTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  bidType: z.enum(["all", "product", "service", "custom", "boq"]).default("all"),
  page: z.number().int().min(1).max(20).default(1)
});

const CATEGORY_QUERIES: Record<string, string> = {
  stationery: "stationery",
  office: "office supplies",
  packaging: "packaging material",
  computer: "computer accessories",
  housekeeping: "housekeeping supplies"
};

type GemDoc = Record<string, unknown>;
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
};

function first(value: unknown): string {
  if (Array.isArray(value)) return value.length ? String(value[0] ?? "") : "";
  return value == null ? "" : String(value);
}

function profileQueries(value: string): string[] {
  const parts = value.split(/[,;\n|]+/).map(item => item.trim()).filter(Boolean);
  return [...new Set(parts.map(part => CATEGORY_QUERIES[part.toLowerCase()] ?? part))];
}

function normalise(doc: GemDoc): Tender | null {
  const bidNumber = first(doc.b_bid_number);
  const bidId = first(doc.b_id);
  if (!bidNumber || !bidId) return null;
  const buyerStatus = Number(first(doc.b_buyer_status));
  const bidType = Number(first(doc.b_bid_type));
  const isService = Number(first(doc.b_type)) === 1;
  return {
    bidNumber,
    bidId,
    category: first(doc.b_category_name).trim(),
    title: first(doc.bbt_title).trim(),
    department: first(doc.ba_official_details_deptName).trim(),
    ministry: first(doc.ba_official_details_minName).trim(),
    type: bidType === 2 ? "Reverse auction" : bidType === 5 ? "Direct reverse auction" : isService ? "Service bid" : "Product bid",
    startDate: first(doc.final_start_date_sort),
    deadline: first(doc.final_end_date_sort),
    status: ({ 0: "Not evaluated", 1: "Technical evaluated", 2: "Financial evaluated", 3: "Awarded" } as Record<number, string>)[buyerStatus] ?? "Status unavailable",
    highValue: Boolean(doc.is_high_value && (Array.isArray(doc.is_high_value) ? doc.is_high_value[0] : doc.is_high_value)),
    url: `${BASE_URL}/showbidDocument/${encodeURIComponent(bidId)}`,
    matchedQueries: []
  };
}

function scoreTender(tender: Tender, queries: string[]): number {
  const haystack = [tender.category, tender.title, tender.department, tender.ministry].join(" ").toLowerCase();
  const hits = queries.filter(query => query.toLowerCase().split(/\s+/).some(term => term.length > 2 && haystack.includes(term)));
  return Math.min(99, hits.length * 22);
}

async function getCookies(response: Response, previous = ""): Promise<string> {
  const headers = response.headers as Headers & { getSetCookie?: () => string[] };
  const setCookies = headers.getSetCookie?.() ?? [response.headers.get("set-cookie") ?? ""];
  const pairs = setCookies.map(cookie => cookie.split(";")[0]).filter(Boolean);
  const merged = new Map(previous.split(";").map(part => part.trim()).filter(Boolean).map(part => {
    const index = part.indexOf("=");
    return [part.slice(0, index), part.slice(index + 1)] as const;
  }));
  for (const pair of pairs) {
    const index = pair.indexOf("=");
    if (index > 0) merged.set(pair.slice(0, index), pair.slice(index + 1));
  }
  return [...merged.entries()].map(([key, value]) => `${key}=${value}`).join("; ");
}

async function createSession(): Promise<{ csrf: string; cookie: string }> {
  const response = await fetch(ALL_BIDS_URL, {
    headers: { "User-Agent": USER_AGENT, Accept: "text/html" },
    cache: "no-store",
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error(`GeM portal session request failed (${response.status}).`);
  const html = await response.text();
  const token = html.match(/csrf_bd_gem_nk[^'"]*['"]([a-f0-9]{32})['"]/i)?.[1]
    ?? html.match(/csrf_bd_gem_nk\s*[:=]\s*['"]([a-f0-9]{32})['"]/i)?.[1];
  if (!token) throw new Error("Could not read the public GeM search token. The portal may have changed.");
  return { csrf: token, cookie: await getCookies(response) };
}

async function searchPortal(query: string, input: z.infer<typeof RequestSchema>, session: { csrf: string; cookie: string }) {
  const payload = {
    page: input.page,
    param: { searchBid: query, searchType: "fullText" },
    filter: {
      bidStatusType: "ongoing_bids",
      byType: input.bidType,
      highBidValue: "",
      byEndDate: { from: input.dateFrom ?? "", to: input.dateTo ?? "" },
      sort: "Bid-End-Date-Latest"
    }
  };
  const body = new URLSearchParams({ payload: JSON.stringify(payload), csrf_bd_gem_nk: session.csrf });
  const response = await fetch(SEARCH_URL, {
    method: "POST",
    headers: {
      "User-Agent": USER_AGENT,
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
      Referer: ALL_BIDS_URL,
      Origin: BASE_URL,
      "X-Requested-With": "XMLHttpRequest",
      Cookie: session.cookie
    },
    body,
    cache: "no-store",
    signal: AbortSignal.timeout(20000)
  });
  const cookie = await getCookies(response, session.cookie);
  if (response.status === 404) return { docs: [] as GemDoc[], cookie };
  if (!response.ok) throw new Error(`GeM search returned HTTP ${response.status}.`);
  const data = await response.json() as { code?: number | string; response?: { response?: { docs?: GemDoc[] } } };
  if (data.code === 404 || data.code === "404") return { docs: [] as GemDoc[], cookie };
  if (data.code !== 200) throw new Error("GeM returned an unexpected search response.");
  return { docs: data.response?.response?.docs ?? [], cookie };
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Please sign in to search using your business profile." }, { status: 401 });

    const input = RequestSchema.parse(await request.json());
    const { data: profile, error: profileError } = await supabase
      .from("business_profiles")
      .select("legal_name, operating_state, supply_categories")
      .eq("user_id", user.id)
      .maybeSingle();
    if (profileError) throw profileError;

    const businessQueries = profileQueries(profile?.supply_categories ?? "");
    if (!businessQueries.length) {
      return NextResponse.json({
        error: "Add the products or services your business supplies to your Business Profile before searching for matching bids.",
        code: "BUSINESS_PROFILE_INCOMPLETE"
      }, { status: 422 });
    }

    const queries = [...new Set([...businessQueries, ...input.keywords])].slice(0, 8);
    const session = await createSession();
    const byBid = new Map<string, Tender>();
    const cookie = session.cookie;

    // Run small batches concurrently to keep multi-category searches within the route time limit.
    for (let index = 0; index < queries.length; index += 4) {
      const batch = queries.slice(index, index + 4);
      const results = await Promise.all(batch.map(query =>
        searchPortal(query, input, { csrf: session.csrf, cookie })
      ));
      for (let offset = 0; offset < results.length; offset += 1) {
        const query = batch[offset];
        for (const doc of results[offset].docs) {
          const tender = normalise(doc);
          if (!tender) continue;
          const existing = byBid.get(tender.bidNumber);
          if (existing) existing.matchedQueries = [...new Set([...existing.matchedQueries, query])];
          else {
            tender.matchedQueries = [query];
            byBid.set(tender.bidNumber, tender);
          }
        }
      }
    }

    const tenders = [...byBid.values()]
      .map(tender => ({ ...tender, relevanceScore: scoreTender(tender, tender.matchedQueries) }))
      .sort((a, b) => b.relevanceScore - a.relevanceScore);

    return NextResponse.json({
      source: "GeM BidPlus public bid listing",
      sourceUrl: ALL_BIDS_URL,
      business: { name: profile?.legal_name ?? "", operatingState: profile?.operating_state ?? "" },
      searchedQueries: queries,
      resultCount: tenders.length,
      tenders,
      disclaimer: "These are keyword-based discovery matches based on your saved business supply categories and optional keywords. They are not an eligibility assessment. Verify the live bid, corrigenda, specifications, delivery terms and qualification requirements on GeM before deciding to participate."
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues.map(issue => issue.message).join("; ") }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : "Tender search failed.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
