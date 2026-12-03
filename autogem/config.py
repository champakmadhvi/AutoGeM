import os
from dataclasses import dataclass
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

DEFAULT_CATEGORIES = [
    "Stationery", "Office supplies", "Computer / IT supplies",
    "Housekeeping / cleaning materials", "Corrugated boxes",
    "Thermosheets EPS", "Packaging materials",
]

@dataclass(frozen=True)
class Settings:
    gemini_api_key: str = os.getenv("GEMINI_API_KEY", "")
    gemini_model: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
    db_path: str = os.getenv("AUTOGEM_DB_PATH", "data/autogem.db")
    exclude_emd: bool = os.getenv("EXCLUDE_EMD", "true").lower() == "true"
    exclude_epbg: bool = os.getenv("EXCLUDE_EPBG", "true").lower() == "true"
    exclude_oem: bool = os.getenv("EXCLUDE_OEM", "true").lower() == "true"
    exclude_terms: tuple[str, ...] = tuple(x.strip().lower() for x in os.getenv("EXCLUDE_TERMS", "").split(",") if x.strip())
    currency: str = os.getenv("CURRENCY", "INR")

    @property
    def database_path(self) -> Path:
        path = Path(self.db_path)
        path.parent.mkdir(parents=True, exist_ok=True)
        return path

settings = Settings()
