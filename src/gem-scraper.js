const fs = require("node:fs");
const path = require("node:path");

class GemScraper {
  constructor({ outputDir, log, onCaptcha, shouldStop, waitForHuman }) {
    this.outputDir = outputDir;
    this.log = log;
    this.onCaptcha = onCaptcha;
    this.shouldStop = shouldStop;
    this.waitForHuman = waitForHuman;
    fs.mkdirSync(outputDir, { recursive: true });
  }

  checkStop() {
    if (this.shouldStop()) throw new Error("Stopped by user.");
  }

  async checkHuman(page, kind, label) {
    const body = await page.locator("body").innerText({ timeout: 2000 }).catch(() => "");
    const terms = ["captcha", "security code", "verify you are human", "i am not a robot", "recaptcha", "hcaptcha", "enter the text shown"];
    const selectorCount = await page.locator("img[src*='captcha' i], input[name*='captcha' i], input[id*='captcha' i], .g-recaptcha, iframe[src*='captcha' i], iframe[src*='recaptcha' i]").count().catch(() => 0);
    if (terms.some(term => body.toLowerCase().includes(term)) || selectorCount) {
      this.onCaptcha(kind, "Security verification detected in " + label + ". Complete it manually in Chromium, then continue this workflow.");
      await this.waitForHuman(kind);
      await page.waitForTimeout(1000);
    }
  }

  async waitFor(page, selector, kind, label, timeoutMs = 150000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      this.checkStop();
      await this.checkHuman(page, kind, label);
      if (await page.locator(selector).count().catch(() => 0)) return;
      await page.waitForTimeout(500);
    }
    throw new Error("Timed out waiting for " + selector + " (" + label + "). Check the log and page manually.");
  }

  async navigate(page, kind, label) {
    this.log(label + ": navigating to GeM advanced search.");
    await page.goto("https://bidplus.gem.gov.in/advance-search", { waitUntil: "domcontentloaded", timeout: 60000 });
    await this.waitFor(page, "#location-tab, #boq-tab", kind, label);
  }

  async waitForCity(page, city) {
    const deadline = Date.now() + 150000;
    while (Date.now() < deadline) {
      this.checkStop();
      await this.checkHuman(page, "location", "city dropdown");
      const found = await page.evaluate(cityName => {
        const select = document.querySelector("#city_name_con");
        return !!select && [...select.options].some(option =>
          option.text.trim().toLowerCase() === cityName.toLowerCase() ||
          option.value.trim().toLowerCase() === cityName.toLowerCase());
      }, city);
      if (found) return;
      await page.waitForTimeout(500);
    }
    throw new Error("City '" + city + "' did not appear in GeM city dropdown.");
  }

  async setDates(page, fromDate, toDate, selectors) {
    for (const [selector, value] of [[selectors[0], fromDate], [selectors[1], toDate]]) {
      if (!value) continue;
      await page.locator(selector).evaluate((element, date) => {
        element.removeAttribute("readonly");
        element.value = date;
        element.dispatchEvent(new Event("input", { bubbles: true }));
        element.dispatchEvent(new Event("change", { bubbles: true }));
      }, value);
    }
  }

  async extractCard(card) {
    const bidLink = card.locator("a.bid_no_hover");
    const bidNo = (await bidLink.innerText()).trim();
    const href = await bidLink.getAttribute("href") || "";
    const rows = card.locator(".card-body .col-md-4 .row");
    let items = "";
    let quantity = "";
    try {
      const itemLink = rows.nth(0).locator("a");
      items = await itemLink.getAttribute("data-content") || await itemLink.innerText();
    } catch { items = await rows.nth(0).innerText().catch(() => ""); }
    try { quantity = (await rows.nth(1).innerText()).replace("Quantity:", "").trim(); } catch {}
    const text = async selector => (await card.locator(selector).innerText().catch(() => "")).trim();
    return {
      bid_no: bidNo,
      items: items.trim().replace(/^Items:\s*/i, ""),
      quantity,
      start_date: await text("span.start_date"),
      end_date: await text("span.end_date"),
      document_link: href.startsWith("/") ? "https://bidplus.gem.gov.in" + href : href
    };
  }

  async scrapeResults(page, kind, label) {
    await this.waitFor(page, "#bidCard .totalRecord span, #bidCard .alert, #bidCard .card", kind, label);
    let expected = 0;
    const totalText = await page.locator("#bidCard .totalRecord span").first().innerText().catch(() => "");
    const match = totalText.match(/of\s+(\d+)\s+records/i);
    if (match) expected = Number(match[1]);
    const records = new Map();
    let pageNumber = 1;
    while (true) {
      this.checkStop();
      await this.waitFor(page, "#bidCard .card, #bidCard .alert", kind, label + " page " + pageNumber);
      const cards = page.locator("#bidCard .card");
      const count = await cards.count();
      for (let index = 0; index < count; index++) {
        const record = await this.extractCard(cards.nth(index));
        if (record.bid_no) records.set(record.bid_no, record);
      }
      this.log(label + ": page " + pageNumber + ", " + records.size + " unique bids.");
      const nextDisabled = page.locator("span.current.next", { hasText: "Next" });
      const next = page.locator("a.page-link.next", { hasText: "Next" });
      if (await nextDisabled.count() || !(await next.count()) || count === 0) break;
      const firstBefore = (await cards.first().locator("a.bid_no_hover").innerText()).trim();
      await next.first().click();
      const deadline = Date.now() + 60000;
      let changed = false;
      while (Date.now() < deadline) {
        this.checkStop();
        await this.checkHuman(page, kind, label + " pagination");
        const firstAfter = (await page.locator("#bidCard .card a.bid_no_hover").first().innerText().catch(() => "")).trim();
        if (firstAfter && firstAfter !== firstBefore) { changed = true; break; }
        await page.waitForTimeout(500);
      }
      if (!changed) throw new Error(label + ": next page did not load before timeout.");
      pageNumber++;
    }
    return { expected, records: [...records.values()] };
  }

  payload(kind, expected, records, filters) {
    const unique = [...new Map(records.map(record => [record.bid_no, record])).values()];
    return {
      status: "COMPLETED",
      search_type: kind,
      generated_at: new Date().toISOString(),
      expected_records_sum: expected,
      unique_bids_count: unique.length,
      difference: expected - unique.length,
      filters,
      records: unique
    };
  }

  save(kind, payload) {
    const file = path.join(this.outputDir, kind === "location" ? "bid_by_location.json" : "bid_by_title.json");
    fs.writeFileSync(file, JSON.stringify(payload, null, 2), "utf8");
    const items = payload.records.flatMap(record => String(record.items || "").split(",").map(value => value.trim()).filter(Boolean));
    fs.writeFileSync(file.replace(".json", "_items.txt"), items.join("\n"), "utf8");
    this.log(kind + " snapshot saved: " + file);
  }

  async byLocation(page, input) {
    const kind = "location";
    const label = "Location search";
    await this.navigate(page, kind, label);
    await page.locator("#location-tab").click();
    await this.waitFor(page, "#state_name_con", kind, label);
    let allRecords = [];
    let expected = 0;
    for (const city of input.cities) {
      this.checkStop();
      this.log("Location: selecting " + input.state + " / " + city);
      const stateValue = await page.evaluate(stateName => {
        const select = document.querySelector("#state_name_con");
        const option = [...select.options].find(item => item.text.trim().toLowerCase() === stateName.toLowerCase() || item.value.trim().toLowerCase() === stateName.toLowerCase());
        return option ? option.value : null;
      }, input.state);
      if (stateValue === null) throw new Error("State not found in GeM dropdown: " + input.state);
      await page.selectOption("#state_name_con", stateValue);
      await this.waitForCity(page, city);
      const cityValue = await page.evaluate(cityName => {
        const select = document.querySelector("#city_name_con");
        const option = [...select.options].find(item => item.text.trim().toLowerCase() === cityName.toLowerCase() || item.value.trim().toLowerCase() === cityName.toLowerCase());
        return option ? option.value : cityName;
      }, city);
      await page.selectOption("#city_name_con", cityValue);
      await this.setDates(page, input.fromDate, input.toDate, ["#bidEndFromCon", "#bidEndToCon"]);
      await page.locator("#searchByBid[onclick=\"searchBid('con')\"]").click();
      const result = await this.scrapeResults(page, kind, "Location " + city);
      expected += result.expected;
      allRecords.push(...result.records);
      this.save(kind, this.payload(kind, expected, allRecords, { state: input.state, cities: input.cities, fromDate: input.fromDate, toDate: input.toDate }));
    }
    const payload = this.payload(kind, expected, allRecords, { state: input.state, cities: input.cities, fromDate: input.fromDate, toDate: input.toDate });
    this.save(kind, payload);
    return payload;
  }

  async byTitle(page, input) {
    const kind = "title";
    const label = "Title search";
    const regex = new RegExp(input.titleRegex, "i");
    await this.navigate(page, kind, label);
    await page.locator("#boq-tab").click();
    await this.waitFor(page, "#boqtitle_con, #tab3 select", kind, label);
    const options = await page.evaluate(() => {
      const select = document.querySelector("#boqtitle_con") || document.querySelector("#tab3 select");
      return select ? [...select.options].map(option => ({ value: option.value, text: option.text.trim() })).filter(option => option.value) : [];
    });
    const matches = options.filter(option => regex.test(option.text));
    this.log("Title regex matched " + matches.length + " BOQ options.");
    if (!matches.length) {
      const empty = this.payload(kind, 0, [], { regex: input.titleRegex, matched_options: [] });
      this.save(kind, empty);
      return empty;
    }
    let allRecords = [];
    let expected = 0;
    for (const option of matches) {
      this.checkStop();
      this.log("Title: searching BOQ option " + option.text);
      await page.locator("#boqtitle_con, #tab3 select").first().selectOption(option.value);
      await this.setDates(page, input.fromDate, input.toDate, ["#tab3 input[name='from_date']", "#tab3 input[name='to_date']"]);
      await page.locator("#searchByBid[onclick=\"searchBid('boq')\"]").click();
      const result = await this.scrapeResults(page, kind, "Title " + option.text);
      expected += result.expected;
      allRecords.push(...result.records);
      this.save(kind, this.payload(kind, expected, allRecords, { regex: input.titleRegex, matched_options: matches.map(item => item.text) }));
    }
    const payload = this.payload(kind, expected, allRecords, { regex: input.titleRegex, matched_options: matches.map(item => item.text) });
    this.save(kind, payload);
    return payload;
  }
}

module.exports = { GemScraper };
