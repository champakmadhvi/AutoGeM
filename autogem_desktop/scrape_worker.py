from __future__ import annotations

import asyncio
import logging
import threading
from pathlib import Path

from playwright.async_api import async_playwright
from PySide6.QtCore import QThread, Signal

from .scraper import GeMScraper


class ScrapeWorker(QThread):
    status = Signal(str)
    captcha_required = Signal(str)
    finished_results = Signal(dict)
    failed = Signal(str)

    def __init__(self, endpoint: str, output_dir: Path, state: str, cities: list[str],
                 title_regex: str, from_date: str = "", to_date: str = ""):
        super().__init__()
        self.endpoint = endpoint
        self.output_dir = output_dir
        self.state = state
        self.cities = cities
        self.title_regex = title_regex
        self.from_date = from_date
        self.to_date = to_date
        self.resume_events = {"location": threading.Event(), "title": threading.Event()}
        self.stop_event = threading.Event()

    def continue_after_human(self):
        for event in self.resume_events.values():
            event.set()

    def stop(self):
        self.stop_event.set()
        self.continue_after_human()

    def run(self):
        try:
            asyncio.run(self._run_tasks())
        except Exception as exc:
            logging.getLogger(__name__).exception("Scraper worker failed")
            self.failed.emit(f"Scraper connection failed: {type(exc).__name__}: {exc}")

    async def _run_tasks(self):
        async with async_playwright() as playwright:
            browser = await playwright.chromium.connect_over_cdp(self.endpoint, timeout=15000)
            if not browser.contexts:
                raise RuntimeError("No Qt WebEngine browser context was exposed over CDP.")
            context = browser.contexts[0]
            logging.getLogger(__name__).info(
                "CDP connected; context_count=%d page_count=%d page_urls=%s",
                len(browser.contexts), len(context.pages), [page.url for page in context.pages],
            )
            # Qt WebEngine target order can change; identify tabs using window.name markers.
            location_page = title_page = None
            deadline = asyncio.get_running_loop().time() + 20
            while asyncio.get_running_loop().time() < deadline:
                for page in context.pages:
                    try:
                        marker = await page.evaluate("window.name")
                    except Exception:
                        continue
                    if marker == "autogem-location":
                        location_page = page
                    elif marker == "autogem-title":
                        title_page = page
                if location_page and title_page:
                    break
                await asyncio.sleep(0.25)
            if not location_page or not title_page:
                details = []
                for page in context.pages:
                    try:
                        marker = await page.evaluate("window.name")
                    except Exception:
                        marker = "<unavailable>"
                    details.append({"url": page.url, "window_name": marker})
                raise RuntimeError(
                    "Could not identify both AutoGeM tabs over CDP. "
                    f"Expected window.name markers autogem-location/autogem-title; observed {details}"
                )
            logging.getLogger(__name__).info(
                "Mapped CDP tabs: location=%s title=%s", location_page.url, title_page.url
            )
            location_scraper = GeMScraper(
                self.output_dir, self.status.emit,
                lambda msg: self.captcha_required.emit("Location tab: " + msg),
                self.resume_events["location"], self.stop_event,
            )
            title_scraper = GeMScraper(
                self.output_dir, self.status.emit,
                lambda msg: self.captcha_required.emit("Title tab: " + msg),
                self.resume_events["title"], self.stop_event,
            )
            self.status.emit("Connected to embedded Chromium. Starting both searches concurrently…")
            logging.getLogger(__name__).info("Launching location and title workflows with asyncio.gather")
            results = await asyncio.gather(
                location_scraper.by_location(location_page, self.state, self.cities, self.from_date, self.to_date),
                title_scraper.by_title_regex(title_page, self.title_regex, self.from_date, self.to_date),
                return_exceptions=True,
            )
            errors = [str(item) for item in results if isinstance(item, BaseException)]
            for workflow_name, outcome in zip(("location", "title"), results):
                if isinstance(outcome, BaseException):
                    logging.getLogger(__name__).error(
                        "%s workflow failed", workflow_name,
                        exc_info=(type(outcome), outcome, outcome.__traceback__),
                    )
            payload = {
                "location": results[0] if not isinstance(results[0], BaseException) else None,
                "title": results[1] if not isinstance(results[1], BaseException) else None,
                "errors": errors,
            }
            if all(isinstance(item, BaseException) for item in results):
                raise RuntimeError("Both searches failed: " + " | ".join(errors))
            logging.getLogger(__name__).info(
                "Both workflows settled: location_count=%s title_count=%s errors=%s",
                (payload.get("location") or {}).get("unique_bids_count"),
                (payload.get("title") or {}).get("unique_bids_count"), errors,
            )
            self.finished_results.emit(payload)
            # browser.close() disconnects Playwright; it does not close the pre-existing Qt pages.
            await browser.close()
