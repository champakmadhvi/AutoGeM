# AutoGeM — Desktop application

AutoGeM is being rebuilt from a clean starting point as a native desktop application. This first milestone contains the desktop shell and an embedded Chromium browser powered by Qt WebEngine.

## Current scope

- Native desktop window built with PySide6.
- Embedded Chromium browser opens the official GeM website.
- Back, forward, reload, address bar and navigation controls.
- User completes GeM login and CAPTCHA/OTP manually inside the website.
- Persistent local browser profile.
- Download prompts let the user choose where to save files.
- **I've completed login — Done** button marks the login step complete.

**This is the desktop/browser foundation only.** The AI agent, live tender discovery, tender analysis and bid preparation are not implemented yet. The Done button does not start an AI agent in this initial milestone.

AutoGeM does not collect GeM passwords or OTPs, bypass CAPTCHA/security controls, or automatically submit bids or place auction bids.

## Requirements

- Windows 10 or Windows 11 (64-bit)
- Python 3.11 or 3.12
- Internet connection

Qt WebEngine bundles its own Chromium engine. It does not embed the separately installed Google Chrome executable.

## Setup on Windows

Open PowerShell in the project folder:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
python main.py
```

## Local data

The browser profile and downloads are stored under:

```text
%USERPROFILE%\AutoGeM\
  browser_profile\
  downloads\
```

The browser profile contains website session data. Keep it private and do not upload it to GitHub or share it.

## Run

```powershell
python main.py
```
