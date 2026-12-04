from __future__ import annotations

"""Standalone GeM browser diagnostic; runs outside the AutoGeM Qt application."""

import argparse
import asyncio
import json
import logging
from datetime import datetime
from pathlib import Path

from playwright.async_api import async_playwright


def make_logger(log_dir: Path) -> logging.Logger:
    log_dir.mkdir(parents=True, exist_ok=True)
    logger = logging.getLogger("autogem.external_browser")
    logger.setLevel(logging.INFO)
    logger.handlers.clear()
    formatter = logging.Formatter("%(asctime)s | %(levelname)s | %(message)s")
    for handler in (
        logging.FileHandler(log_dir / "external_browser_diagnostic.log", encoding="utf-8"),
        logging.StreamHandler(),
    ):
        handler.setFormatter(formatter)
        logger.addHandler(handler)
    return logger


async def inspect_page(page, logger: logging.Logger) -> dict:
    controls = await page.evaluate("""() => ({
      title: document.title,
      url: location.href,
      selects: [...document.querySelectorAll('select')].map(s => ({
        id: s.id, name: s.name, value: s.value,
        options: [...s.options].map(o => ({text: o.text.trim(), value: o.value})).slice(0, 150)
      })),
      inputs: [...document.querySelectorAll('input')].map(i => ({
        id: i.id, name: i.name, type: i.type, placeholder: i.placeholder
      })),
      buttons: [...document.querySelectorAll('button, input[type=button], input[type=submit]')]
        .map(b => ({text: (b.innerText || b.value || '').trim(), id: b.id, name: b.name})),
      captchaIndicators: [...document.querySelectorAll(
        'iframe[src*=captcha], iframe[src*=recaptcha], .g-recaptcha, input[name*=captcha], img[src*=captcha]'
      )].length
    })""")
    logger.info("PAGE INSPECTION: %s", json.dumps(controls, ensure_ascii=False))
    return controls


async def run(headless: bool, timeout_ms: int, log_dir: Path) -> int:
    logger = make_logger(log_dir)
    logger.info("Starting standalone Chromium diagnostic (headless=%s)", headless)
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=headless)
        context = await browser.new_context()
        page = await context.new_page()
        page.on("console", lambda msg: logger.info("CONSOLE %s: %s", msg.type, msg.text))
        page.on("pageerror", lambda exc: logger.error("PAGE ERROR: %s", exc))
        page.on("requestfailed", lambda req: logger.error(
            "REQUEST FAILED: %s | %s", req.url, req.failure
        ))
        page.on("response", lambda response: logger.info(
            "HTTP %s %s", response.status, response.url
        ) if response.status >= 400 else None)
        url = "https://bidplus.gem.gov.in/advance-search"
        try:
            response = await page.goto(url, wait_until="domcontentloaded", timeout=timeout_ms)
            logger.info("Navigation complete: status=%s url=%s", response.status if response else None, page.url)
            await page.wait_for_timeout(4000)
            data = await inspect_page(page, logger)
            stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            screenshot = log_dir / f"gem_external_{stamp}.png"
            await page.screenshot(path=str(screenshot), full_page=True)
            (log_dir / f"gem_external_{stamp}.json").write_text(
                json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8"
            )
            logger.info("Saved screenshot: %s", screenshot)
        except Exception:
            logger.exception("External browser navigation/inspection failed")
            try:
                stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
                await page.screenshot(path=str(log_dir / f"gem_external_error_{stamp}.png"), full_page=True)
            except Exception:
                pass
        finally:
            if not headless:
                logger.info("Browser is open for manual inspection. Press Enter in this terminal to close it.")
                await asyncio.to_thread(input)
            await browser.close()
            logger.info("Standalone browser closed")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Inspect GeM in a standalone Chromium browser.")
    parser.add_argument("--headless", action="store_true", help="Run without a visible browser window.")
    parser.add_argument("--timeout-ms", type=int, default=45000)
    parser.add_argument(
        "--log-dir", type=Path, default=Path.home() / "AutoGeM" / "logs"
    )
    args = parser.parse_args()
    return asyncio.run(run(args.headless, args.timeout_ms, args.log_dir))


if __name__ == "__main__":
    raise SystemExit(main())
