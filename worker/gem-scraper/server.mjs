import http from "node:http";
import { chromium } from "playwright";

const PORT = Number(process.env.PORT || 8080);
const TOKEN = process.env.GEM_SCRAPER_WORKER_TOKEN;
const BASE_URL = "https://bidplus.gem.gov.in";
const ALL_BIDS_URL = `${BASE_URL}/all-bids`;
const MAX_BODY = 64 * 1024;

function json(res, status, data) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(data));
}
function first(value) { return Array.isArray(value) ? String(value[0] ?? "") : value == null ? "" : String(value); }
function normalise(doc) {
  const bidNumber = first(doc.b_bid_number), bidId = first(doc.b_id);
  if (!bidNumber || !bidId) return null;
  const status = Number(first(doc.b_buyer_status)), bidType = Number(first(doc.b_bid_type));
  return {
    bidNumber, bidId, category: first(doc.b_category_name).trim(), title: first(doc.bbt_title).trim(),
    department: first(doc.ba_official_details_deptName).trim(), ministry: first(doc.ba_official_details_minName).trim(),
    type: bidType === 2 ? "Reverse auction" : bidType === 5 ? "Direct reverse auction" : Number(first(doc.b_type)) === 1 ? "Service bid" : "Product bid",
    startDate: first(doc.final_start_date_sort), deadline: first(doc.final_end_date_sort),
    status: ({0:"Not evaluated",1:"Technical evaluated",2:"Financial evaluated",3:"Awarded"})[status] ?? "Status unavailable",
    highValue: Boolean(doc.is_high_value && (Array.isArray(doc.is_high_value) ? doc.is_high_value[0] : doc.is_high_value)),
    url: `${BASE_URL}/showbidDocument/${encodeURIComponent(bidId)}`, matchedQueries: []
  };
}
function docsFrom(data) {
  const root = data && typeof data === "object" ? data : {};
  return [root?.response?.response?.docs, root?.response?.docs, root?.docs, root?.data?.docs].find(Array.isArray) ?? null;
}
function score(t, queries) {
  const hay = [t.category,t.title,t.department,t.ministry].join(" ").toLowerCase();
  const terms = [...new Set(queries.flatMap(q=>q.toLowerCase().split(/\s+/)).filter(x=>x.length>2))];
  return Math.min(99, terms.filter(x=>hay.includes(x)).length*22);
}
async function csrfToken(page) {
  return page.evaluate(() => {
    const input=document.querySelector('input[name="csrf_bd_gem_nk"]');
    if(input?.value) return input.value;
    const meta=document.querySelector('meta[name="csrf_bd_gem_nk"]');
    if(meta?.content) return meta.content;
    const html=document.documentElement.innerHTML;
    for(const re of [/csrf_bd_gem_nk\s*["']?\s*[:=]\s*["']([^"'\s]+)/i,/name=["']csrf_bd_gem_nk["'][^>]*value=["']([^"']+)/i,/value=["']([^"']+)["'][^>]*name=["']csrf_bd_gem_nk["']/i]) {
      const m=html.match(re); if(m?.[1]) return m[1];
    }
    return "";
  });
}
async function searchPage(page, query, input, csrf, pageNumber) {
  const payload={page:pageNumber,param:{searchBid:query,searchType:"fullText"},filter:{
    bidStatusType:"ongoing_bids",byType:input.bidType,highBidValue:"",
    byEndDate:{from:input.dateFrom??"",to:input.dateTo??""},sort:"Bid-End-Date-Latest"
  }};
  const result=await page.evaluate(async ({payload,csrf})=>{
    const body=new URLSearchParams({payload:JSON.stringify(payload),csrf_bd_gem_nk:csrf});
    const response=await fetch("/all-bids-data",{method:"POST",credentials:"same-origin",
      headers:{"Content-Type":"application/x-www-form-urlencoded; charset=UTF-8","X-Requested-With":"XMLHttpRequest","Accept":"application/json"},
      body:body.toString(),signal:AbortSignal.timeout(18000)});
    return {status:response.status,text:await response.text()};
  },{payload,csrf});
  if(result.status===404) return [];
  if(result.status<200||result.status>=300) throw new Error(`GeM search returned HTTP ${result.status} for "${query}".`);
  let parsed; try { parsed=JSON.parse(result.text); } catch { throw new Error("GeM returned a non-JSON response; its verification or search response may have changed."); }
  if(parsed?.code===404||parsed?.code==="404") return [];
  if(parsed?.code!=null&&parsed.code!==200&&parsed.code!=="200") throw new Error(`GeM rejected query "${query}" (code ${parsed.code}).`);
  const docs=docsFrom(parsed); if(!docs) throw new Error("GeM returned an unrecognized bid response structure.");
  return docs;
}
async function runSearch(input) {
  const browser=await chromium.launch({headless:true,args:["--no-sandbox","--disable-setuid-sandbox"]});
  try {
    const context=await browser.newContext({viewport:{width:1365,height:900},locale:"en-IN"});
    const page=await context.newPage();
    page.setDefaultTimeout(20000);
    let lastError;
    for(let attempt=1;attempt<=2;attempt++){
      try { await page.goto(ALL_BIDS_URL,{waitUntil:"domcontentloaded",timeout:25000}); lastError=null; break; }
      catch(error){ lastError=error; if(attempt<2) await new Promise(r=>setTimeout(r,1500)); }
    }
    if(lastError) throw new Error("GeM connection failed from the scraper worker after two attempts. Check worker outbound network access or GeM availability.");
    await page.waitForTimeout(800);
    const body=(await page.locator("body").innerText().catch(()=>"")).toLowerCase();
    if(/captcha|verify you are human|security verification|access denied/.test(body)) throw new Error("GeM requested security verification. Automated search stopped; CAPTCHA is not bypassed.");
    const csrf=await csrfToken(page);
    if(!csrf) throw new Error("GeM opened, but its public search token was not found. The portal markup may have changed.");
    const byBid=new Map(); const stopAt=Date.now()+210000; let truncated=false;
    for(const query of input.queries){
      for(let n=input.page??1;n<=20;n++){
        if(Date.now()>stopAt){truncated=true;break;}
        const docs=await searchPage(page,query,input,csrf,n);
        for(const doc of docs){const t=normalise(doc);if(!t)continue;const old=byBid.get(t.bidNumber);
          if(old) old.matchedQueries=[...new Set([...old.matchedQueries,query])];
          else {t.matchedQueries=[query];byBid.set(t.bidNumber,t);}
        }
        if(!docs.length)break; if(n===20)truncated=true;
      }
      if(Date.now()>stopAt)break;
    }
    const tenders=[...byBid.values()].map(t=>({...t,relevanceScore:score(t,t.matchedQueries)})).sort((a,b)=>b.relevanceScore-a.relevanceScore);
    return {source:"GeM BidPlus public bid listing (external Playwright worker)",sourceUrl:ALL_BIDS_URL,browser:"Playwright Chromium worker",
      searchedQueries:input.queries,resultCount:tenders.length,truncated,tenders};
  } finally { await browser.close().catch(()=>{}); }
}
const server=http.createServer(async(req,res)=>{
  if(req.method==="GET"&&req.url==="/health") return json(res,200,{ok:true,service:"autogem-gem-scraper"});
  if(req.method!=="POST"||req.url!=="/search") return json(res,404,{error:"Not found"});
  if(!TOKEN||req.headers.authorization!==`Bearer ${TOKEN}`) return json(res,401,{error:"Unauthorized"});
  try {
    let raw=""; for await(const chunk of req){raw+=chunk;if(raw.length>MAX_BODY){json(res,413,{error:"Request too large"});return;}}
    const input=JSON.parse(raw);
    if(!Array.isArray(input.queries)||!input.queries.length||input.queries.length>8) return json(res,400,{error:"queries must contain 1 to 8 search terms"});
    const result=await runSearch(input); return json(res,200,result);
  } catch(error) {
    const message=error instanceof Error?error.message:"Scraper worker failed";
    console.error("[AutoGeM scraper worker]",message); return json(res,502,{error:message,code:"GEM_SOURCE_UNAVAILABLE"});
  }
});
server.listen(PORT,"0.0.0.0",()=>console.log(`AutoGeM GeM scraper listening on ${PORT}`));
