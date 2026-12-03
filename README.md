# AutoGeM — AI-assisted GeM tender desk

AutoGeM helps a small supplier understand GeM tenders, organize company documents, prepare bid files, and review prices. It is a **human-approved preparation assistant**, not an unattended bidding bot.

## Safety and operating boundary
- No CAPTCHA, OTP, login-control, or portal-security bypass.
- No automatic final bid submission, auction bid, declaration, or legally binding acceptance.
- Every package requires explicit human review and approval tied to a package version. Actual portal actions stay manual.
- EMD/EPBG tenders are excluded by default. OEM authorization/certificate-required tenders are excluded by default; a mere OEM mention is flagged for manual review.
- AI output is a draft. Verify tender/corrigenda, eligibility, taxes, prices, product equivalence and declarations.

## Features
- Streamlit dashboard for non-technical operators.
- Local SQLite company profile, document library, product price book, tender analysis, review versions and audit events.
- Gemini API integration; key is read from local `.env`.
- Import tender PDFs, DOCX, XLSX, CSV, TXT and Markdown downloaded manually from GeM.
- AI-assisted requirement extraction and bid/no-bid screening.
- Reuse company documents marked verified/current.
- Price book stores owner-confirmed base prices before GST and GST-inclusive prices separately, with the GST rate.
- Generate draft response DOCX, tender review PDF and commercial schedule XLSX.
- Second-pass AI review, deterministic completeness checks and explicit approval gate.

## Windows setup
1. Install Python 3.11 or 3.12 from https://www.python.org/downloads/ (enable Add Python to PATH).
2. In PowerShell:
   ```powershell
   git clone https://github.com/champakmadhvi/AutoGeM.git
   cd AutoGeM
   py -3.11 -m venv .venv
   .\.venv\Scripts\Activate.ps1
   python -m pip install --upgrade pip
   pip install -r requirements.txt
   Copy-Item .env.example .env
   notepad .env
   streamlit run app.py
   ```
3. Put your Gemini key in `GEMINI_API_KEY=` in `.env`. Never commit or share it.
4. Open http://localhost:8501.

## macOS / Linux setup
```bash
git clone https://github.com/champakmadhvi/AutoGeM.git
cd AutoGeM
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements.txt
cp .env.example .env
# Edit .env and set GEMINI_API_KEY
streamlit run app.py
```

## First-time workflow
1. Complete Company profile using verified registered and MSME details.
2. Upload company evidence. Mark “Verified/current” only after checking validity and contents.
3. Add products and approved selling prices in Product price book.
4. Search GeM in your browser and download bid notice, ATC, technical specs, BOQ and corrigenda. Upload in Tender desk.
5. Run AI analysis, confirm each product price, check mandatory/missing documents, generate drafts and inspect all files.
6. Review and approve the exact package version. Changes require a new review version. Submit on GeM yourself.

## Configuration
See `.env.example`. Gemini model and exclusion filters are configurable. “OME” phrase detection is conservative; clarify the exact GeM clause before relying on it.

## Local data and privacy
- Records and uploaded files stay in `data/`; generated files are in `generated/`.
- Back up these folders securely. They are git-ignored.
- Avoid sending Aadhaar, passwords, OTPs, bank credentials, private keys, or unnecessary personal data to AI services.
- Prompts contain extracted tender/company text. Review provider data-use terms before processing confidential information.

## Limitations
- No unattended live GeM scraper/download integration is included. Use GeM manually to download and then import tender files. A connector should be added only after permitted access and current portal/API requirements are verified.
- No GeM password storage, CAPTCHA/OTP handling, automatic submission or auction bidding.
- Scanned PDFs may need manual reading/OCR. AI and generated files require human verification.
- This is not legal, tax or tender-compliance advice.

## Tests
```bash
pytest -q
```
