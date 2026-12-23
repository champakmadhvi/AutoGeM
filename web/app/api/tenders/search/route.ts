import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 300;

const ALL_BIDS_URL = "https://bidplus.gem.gov.in/all-bids";
const RequestSchema = z.object({
  keywords: z.array(z.string().trim().min(2).max(80)).max(5).default([]),
  dateFrom: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}$/).optional(),
  dateTo: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}$/).optional(),
  bidType: z.enum(["all", "product", "service", "custom", "boq"]).default("all"),
  page: z.number().int().min(1).max(20).default(1)
});

const CATEGORY_QUERIES: Record<string, string> = {
  stationery: "stationery", office: "office supplies", packaging: "packaging material",
  computer: "computer accessories", housekeeping: "housekeeping supplies"
};

function profileQueries(value: string): string[] {
  const parts = value.split(/[,;\\n|]+/).map(item => item.trim()).filter(Boolean);
  return [...new Set(parts.map(part => CATEGORY_QUERIES[part.toLowerCase()] ?? part))];
}
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function workerRequest<T>(url: string, token: string, body?: unknown): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const response = await fetch(url, {
        method: body === undefined ? "GET" : "POST",
        headers: { Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        cache: "no-store",
        signal: AbortSignal.timeout(body === undefined ? 7000 : 245000)
      });
      const data = await response.json().catch(() => ({})) as Record<string, unknown>;
      if (!response.ok) {
        const message = typeof data.error === "string" ? data.error : `Scraper worker returned HTTP ${response.status}.`;
        throw Object.assign(new Error(message), { status: response.status, retryable: response.status >= 500 });
      }
      return data as T;
    } catch (error) {
      lastError = error;
      const retryable = !(error instanceof Error) || !("retryable" in error) || Boolean((error as Error & {retryable?:boolean}).retryable);
      if (attempt === 2 || !retryable) break;
      await delay(800 * attempt);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Could not reach the GeM scraper worker.");
}

export async function POST(request: NextRequest) {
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
    const workerUrl = process.env.GEM_SCRAPER_WORKER_URL?.replace(/\\/+$/, "");
    const workerToken = process.env.GEM_SCRAPER_WORKER_TOKEN;
    if (!workerUrl || !workerToken) {
      return NextResponse.json({
        error: "The GeM scraper worker is not configured. Set GEM_SCRAPER_WORKER_URL and GEM_SCRAPER_WORKER_TOKEN in the server environment.",
        code: "GEM_WORKER_NOT_CONFIGURED"
      }, { status: 503 });
    }
    let parsedUrl: URL;
    try { parsedUrl = new URL(workerUrl); } catch {
      return NextResponse.json({ error: "GEM_SCRAPER_WORKER_URL must be a valid HTTPS URL.", code: "GEM_WORKER_CONFIG_INVALID" }, { status: 500 });
    }
    if (parsedUrl.protocol !== "https:" && parsedUrl.hostname !== "localhost" && parsedUrl.hostname !== "127.0.0.1") {
      return NextResponse.json({ error: "The GeM scraper worker URL must use HTTPS.", code: "GEM_WORKER_CONFIG_INVALID" }, { status: 500 });
    }

    try {
      await workerRequest(`${workerUrl}/health`, workerToken);
    } catch (error) {
      console.error("[GeM worker health check]", error);
      return NextResponse.json({
        error: "AutoGeM could not reach the external GeM scraper worker. Check that the worker is running and its URL is correct.",
        code: "GEM_WORKER_UNAVAILABLE"
      }, { status: 503 });
    }

    const result = await workerRequest<Record<string, unknown>>(`${workerUrl}/search`, workerToken, {
      queries, dateFrom: input.dateFrom, dateTo: input.dateTo, bidType: input.bidType, page: input.page
    });
    return NextResponse.json({
      ...result,
      business: { name: profile?.legal_name ?? "", operatingState: profile?.operating_state ?? "" },
      disclaimer: "These are keyword-based discovery matches based on your saved business supply categories and optional keywords. They are not an eligibility assessment. Verify the live bid, corrigenda, specifications, delivery terms and qualification requirements on GeM before deciding to participate."
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues.map(issue => issue.message).join("; ") }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : "Tender search failed.";
    console.error("[GeM worker search]", error);
    return NextResponse.json({ error: message, code: "GEM_SOURCE_UNAVAILABLE" }, { status: 502 });
  }
}
