import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import chromiumBinary from "@sparticuz/chromium";
import { chromium as playwrightChromium } from "playwright-core";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 300;

const BASE_URL = "https://bidplus.gem.gov.in";
const ALL_BIDS_URL = `${BASE_URL}/all-bids`;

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
  const terms = [...new Set(queries.flatMap(query => query.toLowerCase().split(/\s+/)).filter(term => term.length > 2))];
  const hits = terms.filter(term => haystack.includes(term));
  return Math.min(99, hits.length * 22);
}

function extractDocs(data: unknown): GemDoc[] | null {
  if (!data || typeof data !== "object") return [];
  const root = data as Record<string, any>;
  const candidates = [
    root?.response?.response?.docs,
    root?.response?.docs,
    root?.docs,
    root?.data?.docs
  ];
  return candidates.find(Array.isArray) ?? null;
}

async function readCsrfToken(page: import("playwright-core").Page): Promise<string> {
  return page.evaluate(() => {
    const input = document.querySelector<HTMLInputElement>('input[name="csrf_bd_gem_nk"]');
    if (input?.value) return input.value;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="csrf_bd_gem_nk"]');
    if (meta?.content) return meta.content;
    const html = document.documentElement.innerHTML;
    const patterns = [
      /csrf_bd_gem_nk\s*["']?\s*[:=]\s*["']([^"'\s]+)/i,
      /name=["']csrf_bd_gem_nk["'][^>]*value=["']([^"']+)/i,
      /value=["']([^"']+)["'][^>]*name=["']csrf_bd_gem_nk["']/i
    ];
    for (const pattern of patterns) {
      const match = html.match(pattern);
      if (match?.[1]) return match[1];
    }
    return "";
  });
}

async function searchInBrowser(page: import("playwright-core").Page, query: string, input: z.infer<typeof RequestSchema>, csrf: string, pageNumber: number) {
  const payload = {
    page: pageNumber,
    param: { searchBid: query, searchType: "fullText" },
    filter: {
      bidStatusType: "ongoing_bids",
      byType: input.bidType,
      highBidValue: "",
      byEndDate: { from: input.dateFrom ?? "", to: input.dateTo ?? "" },
      sort: "Bid-End-Date-Latest"
    }
  };

  const result = await page.evaluate(async ({ payload, csrf }) => {
    const body = new URLSearchParams({
      payload: JSON.stringify(payload),
      csrf_bd_gem_nk: csrf
    });
    const response = await fetch("/all-bids-data", {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
        "X-Requested-With": "XMLHttpRequest",
        "Accept": "application/json"
      },
      body: body.toString(),
      signal: AbortSignal.timeout(18000)
    });
    return { status: response.status, text: await response.text() };
  }, { payload, csrf });

  if (result.status === 404) return [];
  if (result.status < 200 || result.status >= 300) {
    throw new Error(`GeM browser search returned HTTP ${result.status} for "${query}".`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(result.text);
  } catch {
    throw new Error(`GeM did not return JSON for "${query}". The portal may be showing a verification page or may have changed its search response.`);
  }

  const root = parsed as Record<string, any>;
  if (root?.code === 404 || root?.code === "404") return [];
  if (root?.code != null && root.code !== 200 && root.code !== "200") {
    throw new Error(`GeM rejected the search for "${query}" (response code ${String(root.code)}).`);
  }
  const docs = extractDocs(parsed);
  if (!docs) {
    throw new Error(`GeM returned an unrecognized JSON structure for "${query}". The portal response format may have changed.`);
  }
  return docs;
}

async function launchBrowser() {
  const executablePath = await chromiumBinary.executablePath();
  return playwrightChromium.launch({
    args: chromiumBinary.args,
    executablePath,
    headless: true,
    timeout: 45000
  });
}

export async function POST(request: NextRequest) {
  let browser: Awaited<ReturnType<typeof launchBrowser>> | null = null;
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Please sign in to search using your business profile." }, { status: 401 });
    }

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
    browser = await launchBrowser();
    const context = await browser.newContext({
      userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome Safari/537.36",
      viewport: { width: 1365, height: 900 },
      locale: "en-IN"
    });
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    await page.goto(ALL_BIDS_URL, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForTimeout(1200);

    const pageText = (await page.locator("body").innerText().catch(() => "")).toLowerCase();
    if (/(captcha|verify you are human|security verification|access denied)/i.test(pageText)) {
      return NextResponse.json({
        error: "GeM is requesting a security verification, so this automated search cannot continue. Open the official GeM portal in your browser and try again later."
      }, { status: 503 });
    }

    const csrf = await readCsrfToken(page);
    if (!csrf) {
      const title = await page.title().catch(() => "GeM BidPlus");
      throw new Error(`Chromium opened GeM ("${title}"), but the public search token was not present in the page. GeM may have changed its portal markup.`);
    }

    const byBid = new Map<string, Tender>();
    const deadline = Date.now() + 240000;
    let truncated = false;
    const maxPagesPerQuery = 20;

    // Browser-managed cookies, same-origin fetch and the portal's live CSRF token
    // replace the fragile server-side cookie/token emulation.
    for (const query of queries) {
      for (let pageNumber = input.page; pageNumber <= maxPagesPerQuery; pageNumber++) {
        if (Date.now() > deadline) {
          truncated = true;
          break;
        }
        const docs = await searchInBrowser(page, query, input, csrf, pageNumber);
        for (const doc of docs) {
          const tender = normalise(doc);
          if (!tender) continue;
          const existing = byBid.get(tender.bidNumber);
          if (existing) existing.matchedQueries = [...new Set([...existing.matchedQueries, query])];
          else {
            tender.matchedQueries = [query];
            byBid.set(tender.bidNumber, tender);
          }
        }
        if (docs.length === 0) break;
        if (pageNumber === maxPagesPerQuery) truncated = true;
      }
      if (truncated && Date.now() > deadline) break;
    }

    const tenders = [...byBid.values()]
      .map(tender => ({ ...tender, relevanceScore: scoreTender(tender, tender.matchedQueries) }))
      .sort((a, b) => b.relevanceScore - a.relevanceScore);

    return NextResponse.json({
      source: "GeM BidPlus public bid listing (Chromium session)",
      sourceUrl: ALL_BIDS_URL,
      browser: "headless Chromium",
      business: { name: profile?.legal_name ?? "", operatingState: profile?.operating_state ?? "" },
      searchedQueries: queries,
      resultCount: tenders.length,
      truncated,
      tenders,
      disclaimer: "These are keyword-based discovery matches based on your saved business supply categories and optional keywords. They are not an eligibility assessment. Verify the live bid, corrigenda, specifications, delivery terms and qualification requirements on GeM before deciding to participate."
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues.map(issue => issue.message).join("; ") }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : "Tender search failed.";
    console.error("[GeM Chromium search]", error);
    return NextResponse.json({ error: message }, { status: 502 });
  } finally {
    if (browser) await browser.close().catch(error => console.error("[GeM Chromium close]", error));
  }
}
