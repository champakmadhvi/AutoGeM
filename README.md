# AutoGeM — HTML/CSS/JavaScript desktop app

AutoGeM now uses an **Electron + HTML + CSS + JavaScript** desktop interface with a Node.js + Playwright scraping backend.

## Architecture

- Electron renders the local HTML/CSS/JS interface.
- Node.js runs Playwright and owns the browser session and scraping code.
- A visible Chromium window opens separately from the dashboard. It is not embedded in an iframe: GeM may prohibit framing and browser same-origin rules prevent a normal page from reading GeM content.
- Two GeM tabs share one persistent Chromium profile and run location and BOQ-title searches concurrently.
- Login, OTP and CAPTCHA/security checks are completed manually by the user.
- Scraper output and application logs are saved locally.

## Windows setup

Install Node.js 20 LTS or newer, then:

```powershell
npm install
npx playwright install chromium
npm start
```

## Use

1. Click **Open GeM browser**. A visible Chromium window opens with two GeM tabs.
2. Sign in manually in either tab; the tabs share cookies and the persistent profile.
3. In AutoGeM, enter a state, comma-separated cities, and a regular expression for BOQ title options.
4. Optionally enter bid end-date bounds as `YYYY-MM-DD`.
5. Click **Start both searches**. The location and title workflows run concurrently.
6. If a workflow detects CAPTCHA/security verification, complete it in Chromium and click that workflow's Continue button.
7. Open the results folder from the dashboard.

## Local data

Electron user data directory contains:
- `gem-browser-profile/` — persistent Chromium profile and login session (private; never share).
- `results/bid_by_location.json`
- `results/bid_by_location_items.txt`
- `results/bid_by_title.json`
- `results/bid_by_title_items.txt`
- `logs/autogem.log`

## Security and boundaries

- Passwords and OTPs are entered directly into the GeM browser. AutoGeM does not collect or transmit them.
- CAPTCHA and security checks are manual. There is no CAPTCHA bypass, stealth mode, or anti-bot evasion.
- Chromium profile data is private and must not be committed or uploaded.
- Review all tender details yourself. AutoGeM does not submit tenders, place bids, or make commitments.
- GeM can change its UI and selectors; verify the live page before relying on scraped output.

## Legacy Python implementation

The previous PySide6 implementation remains in `autogem_desktop/` for reference. The default app entry point is now Electron (`npm start`).
