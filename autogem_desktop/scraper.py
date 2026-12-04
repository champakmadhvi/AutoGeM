from __future__ import annotations

import asyncio
import json
import re
from datetime import datetime
from pathlib import Path
from typing import Callable

from playwright.async_api import Page, Locator


class GeMScraper:
    """GeM bid extractor operating only on pages supplied by the embedded browser."""

    BASE_URL = "https://bidplus.gem.gov.in"
    SEARCH_URL = f"{BASE_URL}/advance-search"

    def __init__(self, output_dir: Path, status: Callable[[str], None],
                 captcha: Callable[[str], None], resume_event, stop_event):
        self.output_dir = output_dir
        self.output_dir.mkdir(parents=True, exist_ok=True)
        self.status = status
        self.captcha = captcha
        self.resume_event = resume_event
        self.stop_event = stop_event

    def _check_stop(self):
        if self.stop_event.is_set():
            raise asyncio.CancelledError("Stopped by user")

    async def _is_captcha(self, page: Page) -> bool:
        try:
            body = (await page.locator("body").inner_text(timeout=1500)).lower()
            terms = ("captcha", "security code", "verify you are human",
                     "i am not a robot", "recaptcha", "hcaptcha", "enter the text shown")
            if any(term in body for term in terms):
                return True
            selectors = ("img[src*='captcha' i], input[name*='captcha' i], "
                         "input[id*='captcha' i], .g-recaptcha, iframe[src*='captcha' i], "
                         "iframe[src*='recaptcha' i]")
            return await page.locator(selectors).count() > 0
        except Exception:
            return False

    async def _wait_human_if_needed(self, page: Page, label: str):
        while await self._is_captcha(page):
            self._check_stop()
            self.resume_event.clear()
            self.captcha(f"CAPTCHA/security check detected in {label}. Complete it in the browser, then press Continue.")
            while not self.resume_event.is_set():
                self._check_stop()
                await asyncio.sleep(0.25)
            self.resume_event.clear()
            await asyncio.sleep(1.0)

    async def _wait_for(self, page: Page, selector: str, label: str, timeout_seconds: int = 150):
        deadline = asyncio.get_running_loop().time() + timeout_seconds
        while asyncio.get_running_loop().time() < deadline:
            self._check_stop()
            await self._wait_human_if_needed(page, label)
            try:
                await page.wait_for_selector(selector, timeout=1000)
                return
            except Exception:
                await asyncio.sleep(0.5)
        raise TimeoutError(f"Timed out waiting for {selector} in {label}.")

    async def _navigate(self, page: Page, label: str):
        self.status(f"{label}: opening GeM advanced search")
        await page.goto(self.SEARCH_URL, wait_until="domcontentloaded", timeout=60000)
        await self._wait_for(page, "#location-tab, #boq-tab", label)

    async def _wait_for_city_option(self, page: Page, city: str, label: str):
        deadline = asyncio.get_running_loop().time() + 150
        while asyncio.get_running_loop().time() < deadline:
            self._check_stop()
            await self._wait_human_if_needed(page, label)
            found = await page.evaluate(
                "city => { const s=document.querySelector('#city_name_con'); return !!s && [...s.options].some(o => o.text.trim().toLowerCase()===city.toLowerCase() || o.value.trim().toLowerCase()===city.toLowerCase()); }",
                city)
            if found:
                return
            await asyncio.sleep(0.5)
        raise TimeoutError(f"City '{city}' did not appear in the GeM city dropdown.")

    async def _set_dates(self, page: Page, from_date: str, to_date: str, selectors: tuple[str, str]):
        for selector, value in zip(selectors, (from_date, to_date)):
            if value:
                await page.locator(selector).evaluate(
                    "(el, val) => { el.removeAttribute('readonly'); el.value=val; el.dispatchEvent(new Event('change',{bubbles:true})); }",
                    value,
                )

    async def _extract_card(self, card: Locator) -> dict:
        link = card.locator("a.bid_no_hover")
        bid_no = (await link.inner_text()).strip()
        href = await link.get_attribute("href") or ""
        rows = card.locator(".card-body .col-md-4 .row")
        try:
            item_link = rows.nth(0).locator("a")
            items = (await item_link.get_attribute("data-content")) or (await item_link.inner_text())
        except Exception:
            items = (await rows.nth(0).inner_text()).replace("Items:", "").strip()
        try:
            quantity = (await rows.nth(1).inner_text()).replace("Quantity:", "").strip()
        except Exception:
            quantity = ""

        async def text_or_empty(selector):
            try:
                return (await card.locator(selector).inner_text()).strip()
            except Exception:
                return ""

        return {
            "bid_no": bid_no, "items": items.strip(), "quantity": quantity,
            "start_date": await text_or_empty("span.start_date"),
            "end_date": await text_or_empty("span.end_date"),
            "document_link": f"{self.BASE_URL}{href}" if href.startswith("/") else href,
        }

    async def _scrape_results(self, page: Page, label: str) -> tuple[int, list[dict]]:
        await self._wait_for(page, "#bidCard .totalRecord span, #bidCard .alert, #bidCard .card", label)
        total = 0
        try:
            total_text = await page.locator("#bidCard .totalRecord span").first.inner_text()
            match = re.search(r"of\s+(\d+)\s+records", total_text, re.I)
            total = int(match.group(1)) if match else 0
        except Exception:
            pass
        records: list[dict] = []
        seen: set[str] = set()
        page_number = 1
        while True:
            self._check_stop()
            await self._wait_for(page, "#bidCard .card, #bidCard .alert", f"{label} page {page_number}")
            cards = await page.locator("#bidCard .card").all()
            for card in cards:
                record = await self._extract_card(card)
                if record["bid_no"] not in seen:
                    seen.add(record["bid_no"])
                    records.append(record)
            self.status(f"{label}: page {page_number} · {len(records)} unique bids")
            disabled = page.locator("span.current.next", has_text="Next")
            next_link = page.locator("a.page-link.next", has_text="Next")
            if await disabled.count() or not await next_link.count() or not cards:
                break
            first_before = (await cards[0].locator("a.bid_no_hover").inner_text()).strip()
            await next_link.first.click()
            deadline = asyncio.get_running_loop().time() + 60
            changed = False
            while asyncio.get_running_loop().time() < deadline:
                self._check_stop()
                await self._wait_human_if_needed(page, f"{label} pagination")
                try:
                    current = (await page.locator("#bidCard .card a.bid_no_hover").first.inner_text(timeout=1000)).strip()
                    if current and current != first_before:
                        changed = True
                        break
                except Exception:
                    pass
                await asyncio.sleep(0.5)
            if not changed:
                raise TimeoutError(f"{label}: next results page did not load.")
            page_number += 1
        return total, records

    def _save(self, stem: str, payload: dict):
        path = self.output_dir / f"{stem}.json"
        path.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
        items = []
        for record in payload.get("records", []):
            items.extend(x.strip() for x in record.get("items", "").split(",") if x.strip())
        (self.output_dir / f"{stem}_items.txt").write_text("\n".join(items), encoding="utf-8")
        return str(path)

    async def by_location(self, page: Page, state: str, cities: list[str], from_date: str, to_date: str):
        label = "Location search"
        await self._navigate(page, label)
        await page.locator("#location-tab").click()
        await self._wait_for(page, "#state_name_con", label)
        all_records, total_expected = [], 0
        for city in cities:
            self._check_stop()
            self.status(f"Location: selecting {state} / {city}")
            state_value = await page.evaluate(
                "state => { const s=document.querySelector('#state_name_con'); const o=[...s.options].find(o => o.text.trim().toLowerCase()===state.toLowerCase() || o.value.trim().toLowerCase()===state.toLowerCase()); return o ? o.value : null; }",
                state)
            if state_value is None:
                raise ValueError(f"State '{state}' was not found in GeM's state dropdown.")
            await page.select_option("#state_name_con", value=state_value)
            await self._wait_for_city_option(page, city, f"Location {city} city dropdown")
            city_value = await page.evaluate(
                "city => { const s=document.querySelector('#city_name_con'); const o=[...s.options].find(o => o.text.trim().toLowerCase()===city.toLowerCase() || o.value.trim().toLowerCase()===city.toLowerCase()); return o ? o.value : city; }", city)
            await page.select_option("#city_name_con", value=city_value)
            await self._set_dates(page, from_date, to_date, ("#bidEndFromCon", "#bidEndToCon"))
            await page.locator("#searchByBid[onclick=\"searchBid('con')\"]").click()
            await self._wait_for(page, "#bidCard .card, #bidCard .alert", f"Location {city}")
            total, records = await self._scrape_results(page, f"Location {city}")
            total_expected += total
            all_records.extend(records)
            self._save("bid_by_location", self._payload(
                total_expected, all_records, {"state": state, "cities": cities}, "location"))
        payload = self._payload(total_expected, all_records, {"state": state, "cities": cities}, "location")
        self._save("bid_by_location", payload)
        return payload

    async def by_title_regex(self, page: Page, pattern: str, from_date: str, to_date: str):
        label = "Title search"
        regex = re.compile(pattern, re.IGNORECASE)
        await self._navigate(page, label)
        await page.locator("#boq-tab").click()
        await self._wait_for(page, "#boqtitle_con, #tab3 select", label)
        options = await page.evaluate(
            "() => { const s=document.querySelector('#boqtitle_con') || document.querySelector('#tab3 select'); return s ? [...s.options].map(o=>({value:o.value,text:o.text.trim()})).filter(o=>o.value) : []; }")
        matches = [option for option in options if regex.search(option["text"])]
        if not matches:
            payload = self._payload(0, [], {"regex": pattern, "matched_options": []}, "title")
            self._save("bid_by_title", payload)
            return payload
        all_records, total_expected = [], 0
        for option in matches:
            self._check_stop()
            self.status(f"Title: searching {option['text']}")
            await page.locator("#boqtitle_con, #tab3 select").first.select_option(value=option["value"])
            await self._set_dates(page, from_date, to_date,
                                  ("#tab3 input[name='from_date']", "#tab3 input[name='to_date']"))
            await page.locator("#searchByBid[onclick=\"searchBid('boq')\"]").click()
            await self._wait_for(page, "#bidCard .card, #bidCard .alert", f"Title {option['text']}")
            total, records = await self._scrape_results(page, f"Title {option['text']}")
            total_expected += total
            all_records.extend(records)
            self._save("bid_by_title", self._payload(
                total_expected, all_records,
                {"regex": pattern, "matched_options": [o["text"] for o in matches]}, "title"))
        payload = self._payload(total_expected, all_records,
                                {"regex": pattern, "matched_options": [o["text"] for o in matches]}, "title")
        self._save("bid_by_title", payload)
        return payload

    @staticmethod
    def _payload(expected: int, records: list[dict], filters: dict, kind: str):
        unique = {r["bid_no"]: r for r in records}
        return {
            "status": "COMPLETED", "search_type": kind,
            "generated_at": datetime.now().astimezone().isoformat(),
            "expected_records_sum": expected, "unique_bids_count": len(unique),
            "difference": expected - len(unique), "filters": filters,
            "records": list(unique.values()),
        }
