from __future__ import annotations

from pathlib import Path
from urllib.parse import urlparse

from PySide6.QtCore import QUrl, Signal
from PySide6.QtWebEngineCore import QWebEnginePage, QWebEngineProfile, QWebEngineDownloadRequest
from PySide6.QtWebEngineWidgets import QWebEngineView
from PySide6.QtWidgets import QFileDialog, QMessageBox, QWidget

GEM_HOME = "https://gem.gov.in/"


class GeMBrowser(QWebEngineView):
    title_changed = Signal(str)
    url_changed = Signal(str)
    download_started = Signal(str)

    def __init__(self, data_dir: Path, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        profile_dir = data_dir / "browser_profile"
        self.download_dir = data_dir / "downloads"
        profile_dir.mkdir(parents=True, exist_ok=True)
        self.download_dir.mkdir(parents=True, exist_ok=True)

        # Persistent local browser profile. Credentials are entered on GeM itself.
        self.profile = QWebEngineProfile("AutoGeMProfile", self)
        self.profile.setPersistentStoragePath(str(profile_dir))
        self.profile.setCachePath(str(profile_dir / "cache"))
        self.profile.setPersistentCookiesPolicy(
            QWebEngineProfile.PersistentCookiesPolicy.ForcePersistentCookies
        )
        self.setPage(QWebEnginePage(self.profile, self))
        self.titleChanged.connect(self.title_changed)
        self.urlChanged.connect(lambda url: self.url_changed.emit(url.toString()))
        self.profile.downloadRequested.connect(self._handle_download)
        self.setUrl(QUrl(GEM_HOME))

    @staticmethod
    def normalize_url(value: str) -> QUrl:
        value = value.strip()
        if not value:
            return QUrl(GEM_HOME)
        if "://" not in value:
            value = "https://" + value
        parsed = urlparse(value)
        if parsed.scheme not in {"http", "https"} or not parsed.netloc:
            raise ValueError("Enter a valid HTTP or HTTPS website address.")
        return QUrl(value)

    def navigate_to(self, value: str) -> None:
        try:
            self.setUrl(self.normalize_url(value))
        except ValueError as exc:
            QMessageBox.warning(self, "Invalid address", str(exc))

    def _handle_download(self, item: QWebEngineDownloadRequest) -> None:
        filename = item.downloadFileName() or "download"
        destination, _ = QFileDialog.getSaveFileName(
            self, "Save download", str(self.download_dir / filename)
        )
        if not destination:
            item.cancel()
            return
        item.setDownloadDirectory(str(Path(destination).parent))
        item.setDownloadFileName(Path(destination).name)
        item.accept()
        self.download_started.emit(destination)
