# AutoGeM — GeM desktop tender search

AutoGeM is a native Windows desktop application built with PySide6 and Qt WebEngine. It embeds two GeM browser tabs that share one persistent local browser profile. Playwright attaches to the existing Qt WebEngine Chromium process through the local Chrome DevTools Protocol (CDP) endpoint; it does not launch a second browser or create a separate login session.

## Features

- Two embedded browser tabs using the same persistent GeM profile.
- Location search accepts a GeM state and comma-separated cities.
- Bid-title search accepts a Python regular expression matched against GeM BOQ dropdown options (case-insensitive).
- Both searches run concurrently, one in each tab.
- Bid number, item details, quantity, start/end dates and document URL extraction.
- Pagination and duplicate de-duplication.
- CAPTCHA/security checks pause the relevant workflow. Complete the check manually in its browser tab, then press **I've completed CAPTCHA — Continue**.
- JSON and item TXT outputs saved under `%USERPROFILE%\AutoGeM\results\`.

## Setup (Windows 10/11)

Use Python 3.11 or 3.12:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
python main.py
```

Qt WebEngine supplies the embedded Chromium engine. Playwright connects to that existing engine over CDP; it does not need to install or launch a separate Chromium browser.

## Usage

1. Launch AutoGeM and complete GeM sign-in manually in either tab. Both tabs share the same local profile.
2. Enter the state name and city names (comma-separated), e.g. `MAHARASHTRA` and `MUMBAI, PUNE`.
3. Enter a title regex, e.g. `(stationery|printing|housekeeping)`.
4. Select **Start both searches**. Location and title workflows run at the same time in separate tabs.
5. If CAPTCHA or a security challenge appears, complete it manually in the corresponding embedded tab and press **I've completed CAPTCHA — Continue**.

## CDP security and limitations

- CDP is bound to `127.0.0.1:9222` only. Do not change this to `0.0.0.0` or expose the debugging port to a network.
- The browser profile is stored locally in `%USERPROFILE%\AutoGeM\browser_profile\`. It contains session data; never upload or share it.
- CDP compatibility between Qt WebEngine and Playwright must be verified on the target Windows machine. If the endpoint is unavailable or Qt does not expose both tabs, AutoGeM reports a connection error rather than silently opening a separate browser.
- GeM may change its page selectors or require additional human verification. Such cases may need scraper updates.
- CAPTCHA, OTP and other security checks are manual. AutoGeM does not attempt to bypass them.
- Review tender information yourself. This tool does not submit bids, place auction bids, or make commitments on your behalf.

## Logs and external browser diagnostic

The desktop app writes timestamped activity and exception details to
`%USERPROFILE%\\AutoGeM\\logs\\autogem.log` (rotating log files are kept beside it).

To inspect the current GeM page in a **separate standalone Chromium browser**, independent
of the Qt desktop app, install Playwright's browser once and run:

```powershell
python -m playwright install chromium
python tools/gem_browser_diagnostic.py
```

The diagnostic opens GeM visibly, records navigation/console/network errors, screenshots
the page, and reports the form controls and dropdown options it can see. It does not sign in,
solve CAPTCHA, or bypass security checks. Diagnostic output is written to
`%USERPROFILE%\\AutoGeM\\logs\\external_browser_diagnostic.log`.

## Output

```text
%USERPROFILE%\AutoGeM\
  browser_profile\
  cache\
  downloads\
  results\
    bid_by_location.json
    bid_by_location_items.txt
    bid_by_title.json
    bid_by_title_items.txt
```
