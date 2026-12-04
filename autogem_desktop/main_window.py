from __future__ import annotations

import logging
import re
from pathlib import Path

from PySide6.QtWidgets import (
    QFrame, QHBoxLayout, QLabel, QLineEdit, QMainWindow, QMessageBox,
    QPushButton, QStatusBar, QTabWidget, QTextEdit, QVBoxLayout, QWidget,
)

from .browser import GeMBrowser, create_profile
from .scrape_worker import ScrapeWorker

CDP_ENDPOINT = "http://127.0.0.1:9222"


class MainWindow(QMainWindow):
    def __init__(self):
        super().__init__()
        self.setWindowTitle("AutoGeM — GeM Desktop Assistant")
        self.resize(1680, 980)
        self.setMinimumSize(1280, 760)
        self.data_dir = Path.home() / "AutoGeM"
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.worker: ScrapeWorker | None = None

        central = QWidget(self)
        root = QVBoxLayout(central)
        root.setContentsMargins(14, 12, 14, 12)
        root.setSpacing(10)
        header = QHBoxLayout()
        brand = QLabel("AutoGeM")
        brand.setObjectName("brand")
        subtitle = QLabel("Parallel GeM bid discovery")
        subtitle.setObjectName("muted")
        header.addWidget(brand)
        header.addWidget(subtitle)
        header.addStretch(1)
        root.addLayout(header)

        workspace = QHBoxLayout()
        workspace.setSpacing(12)
        root.addLayout(workspace, 1)

        self.search_panel = self._panel("Search configuration", 310)
        form = self.search_panel.layout()
        form.addWidget(self._label("Location-based search"))
        form.addWidget(self._muted("Enter the GeM state name and one or more cities."))
        self.state_input = QLineEdit()
        self.state_input.setPlaceholderText("State (e.g. MAHARASHTRA)")
        form.addWidget(self.state_input)
        self.city_input = QLineEdit()
        self.city_input.setPlaceholderText("Cities, comma-separated (e.g. MUMBAI, PUNE)")
        form.addWidget(self.city_input)

        separator = QFrame()
        separator.setFrameShape(QFrame.HLine)
        form.addWidget(separator)
        form.addWidget(self._label("Bid-title search"))
        form.addWidget(self._muted("Regex is matched against GeM's BOQ title dropdown options."))
        self.regex_input = QLineEdit()
        self.regex_input.setPlaceholderText(r"e.g. (stationery|printing|housekeeping)")
        form.addWidget(self.regex_input)

        form.addWidget(self._label("Optional bid end-date range"))
        self.from_date = QLineEdit()
        self.from_date.setPlaceholderText("From: YYYY-MM-DD (optional)")
        self.to_date = QLineEdit()
        self.to_date.setPlaceholderText("To: YYYY-MM-DD (optional)")
        form.addWidget(self.from_date)
        form.addWidget(self.to_date)

        self.start_button = QPushButton("Start both searches")
        self.start_button.setObjectName("primary")
        self.stop_button = QPushButton("Stop searches")
        self.stop_button.setEnabled(False)
        form.addSpacing(6)
        form.addWidget(self.start_button)
        form.addWidget(self.stop_button)
        form.addStretch(1)
        workspace.addWidget(self.search_panel)

        center = QWidget()
        center_layout = QVBoxLayout(center)
        center_layout.setContentsMargins(0, 0, 0, 0)
        center_layout.setSpacing(8)
        toolbar = QHBoxLayout()
        self.back_button = QPushButton("←")
        self.forward_button = QPushButton("→")
        self.reload_button = QPushButton("↻")
        self.home_button = QPushButton("GeM Home")
        self.address = QLineEdit()
        self.address.setPlaceholderText("Website address")
        self.go_button = QPushButton("Go")
        for button in (self.back_button, self.forward_button, self.reload_button, self.home_button):
            toolbar.addWidget(button)
        toolbar.addWidget(self.address, 1)
        toolbar.addWidget(self.go_button)
        center_layout.addLayout(toolbar)

        self.profile = create_profile(self.data_dir, self)
        self.tabs = QTabWidget()
        self.location_browser = GeMBrowser(self.data_dir, self.profile, self, "https://gem.gov.in/")
        self.title_browser = GeMBrowser(self.data_dir, self.profile, self, "https://gem.gov.in/")
        self.tabs.addTab(self.location_browser, "Location search tab")
        self.tabs.addTab(self.title_browser, "Title search tab")
        # Give each Chromium target a stable identity. CDP page ordering is not guaranteed.
        self.location_browser.loadFinished.connect(
            lambda _ok: self.location_browser.page().runJavaScript("window.name = 'autogem-location'")
        )
        self.title_browser.loadFinished.connect(
            lambda _ok: self.title_browser.page().runJavaScript("window.name = 'autogem-title'")
        )
        center_layout.addWidget(self.tabs, 1)
        self.login_status = QLabel("Sign in to GeM here. Complete login, OTP and CAPTCHA manually.")
        self.login_status.setObjectName("muted")
        center_layout.addWidget(self.login_status)
        workspace.addWidget(center, 1)

        right = self._panel("Activity & human verification", 300)
        right_layout = right.layout()
        self.captcha_message = QLabel("No CAPTCHA detected. If one appears, complete it in its browser tab.")
        self.captcha_message.setWordWrap(True)
        self.captcha_message.setObjectName("notice")
        right_layout.addWidget(self.captcha_message)
        self.continue_button = QPushButton("I've completed CAPTCHA — Continue")
        self.continue_button.setObjectName("primary")
        self.continue_button.setEnabled(False)
        right_layout.addWidget(self.continue_button)
        self.activity = QTextEdit()
        self.activity.setReadOnly(True)
        self.activity.setPlaceholderText("Search progress and results will appear here…")
        right_layout.addWidget(self.activity, 1)
        self.agent_status = QLabel("Idle · Both searches will run concurrently in separate tabs.")
        self.agent_status.setWordWrap(True)
        self.agent_status.setObjectName("muted")
        right_layout.addWidget(self.agent_status)
        workspace.addWidget(right)

        self.setCentralWidget(central)
        self.setStatusBar(QStatusBar(self))
        self.statusBar().showMessage(f"Ready · Local data: {self.data_dir}")

        self.back_button.clicked.connect(lambda: self.active_browser().back())
        self.forward_button.clicked.connect(lambda: self.active_browser().forward())
        self.reload_button.clicked.connect(lambda: self.active_browser().reload())
        self.home_button.clicked.connect(lambda: self.active_browser().navigate_to("https://gem.gov.in/"))
        self.go_button.clicked.connect(lambda: self.active_browser().navigate_to(self.address.text()))
        self.address.returnPressed.connect(self.go_button.click)
        self.tabs.currentChanged.connect(self._sync_address)
        self.location_browser.url_changed.connect(lambda url: self._sync_active_address(self.location_browser, url))
        self.title_browser.url_changed.connect(lambda url: self._sync_active_address(self.title_browser, url))
        self.location_browser.download_started.connect(self._download_notice)
        self.title_browser.download_started.connect(self._download_notice)
        self.start_button.clicked.connect(self.start_searches)
        self.stop_button.clicked.connect(self.stop_searches)
        self.continue_button.clicked.connect(self.continue_after_captcha)

        self.setStyleSheet("""
            QMainWindow { background: #f3f6f7; }
            QWidget { font-family: Segoe UI, sans-serif; font-size: 9pt; color: #263442; }
            QLabel#brand { color: #145a50; font-size: 22pt; font-weight: 700; }
            QLabel#muted { color: #71808d; font-size: 8pt; }
            QLabel#notice { background: #fff7e6; border: 1px solid #f1d69c; border-radius: 8px; padding: 10px; }
            QFrame { background: white; border: 1px solid #dce4e8; border-radius: 12px; }
            QLineEdit, QTextEdit { background: #fbfdfd; border: 1px solid #d4dfe2; border-radius: 8px; padding: 9px; }
            QPushButton { background: white; border: 1px solid #cbd5da; border-radius: 7px; padding: 8px 10px; }
            QPushButton:hover { background: #eaf2f0; }
            QPushButton#primary { background: #176b5b; color: white; border: none; font-weight: 600; }
            QPushButton#primary:hover { background: #125548; }
            QPushButton:disabled { color: #9aa5ad; background: #edf0f2; }
            QTabWidget::pane { border: 1px solid #dce4e8; border-radius: 8px; background: white; }
            QTabBar::tab { padding: 8px 14px; background: #e9efef; border-top-left-radius: 7px; border-top-right-radius: 7px; }
            QTabBar::tab:selected { background: white; color: #145a50; font-weight: 600; }
        """)

    @staticmethod
    def _label(value: str) -> QLabel:
        label = QLabel(value)
        label.setStyleSheet("font-weight: 700; color: #1e3b43; padding-top: 4px;")
        return label

    @staticmethod
    def _muted(value: str) -> QLabel:
        label = QLabel(value)
        label.setObjectName("muted")
        label.setWordWrap(True)
        return label

    def _panel(self, title: str, width: int) -> QFrame:
        panel = QFrame()
        panel.setFixedWidth(width)
        layout = QVBoxLayout(panel)
        layout.setContentsMargins(14, 14, 14, 14)
        layout.setSpacing(9)
        heading = QLabel(title)
        heading.setStyleSheet("font-size: 12pt; font-weight: 700; color: #1e3b43;")
        layout.addWidget(heading)
        return panel

    def active_browser(self) -> GeMBrowser:
        return self.tabs.currentWidget()

    def _sync_address(self, _index: int = 0):
        self.address.setText(self.active_browser().url().toString())

    def _sync_active_address(self, browser, url: str):
        if self.active_browser() is browser:
            self.address.setText(url)

    def _download_notice(self, path: str):
        self.statusBar().showMessage(f"Download started: {path}", 8000)

    def _append_activity(self, message: str):
        logging.getLogger(__name__).info("%s", message)
        self.activity.append(message)
        self.statusBar().showMessage(message, 8000)

    def start_searches(self):
        if self.worker and self.worker.isRunning():
            return
        state = self.state_input.text().strip()
        cities = [part.strip() for part in self.city_input.text().split(",") if part.strip()]
        pattern = self.regex_input.text().strip()
        if not state or not cities or not pattern:
            QMessageBox.warning(self, "Missing search input", "Enter a state, at least one city, and a title regex.")
            return
        try:
            re.compile(pattern, re.IGNORECASE)
        except re.error as exc:
            QMessageBox.warning(self, "Invalid regular expression", str(exc))
            return
        for value in (self.from_date.text().strip(), self.to_date.text().strip()):
            if value and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
                QMessageBox.warning(self, "Invalid date", "Dates must use YYYY-MM-DD format.")
                return

        logging.getLogger(__name__).info(
            "Starting parallel run: state=%r cities=%r title_regex=%r dates=%r..%r",
            state, cities, pattern, self.from_date.text().strip(), self.to_date.text().strip(),
        )
        self.location_browser.navigate_to("https://gem.gov.in/")
        self.title_browser.navigate_to("https://gem.gov.in/")
        self.worker = ScrapeWorker(
            CDP_ENDPOINT, self.data_dir / "results", state, cities, pattern,
            self.from_date.text().strip(), self.to_date.text().strip(),
        )
        self.worker.status.connect(self._append_activity)
        self.worker.captcha_required.connect(self._captcha_required)
        self.worker.finished_results.connect(self._searches_finished)
        self.worker.failed.connect(self._search_failed)
        self.worker.start()
        self.start_button.setEnabled(False)
        self.stop_button.setEnabled(True)
        self.continue_button.setEnabled(False)
        self.agent_status.setText("Running location and title searches in parallel…")
        self._append_activity("Starting both searches. Keep the two browser tabs open.")

    def _captcha_required(self, message: str):
        self.captcha_message.setText(message)
        self.continue_button.setEnabled(True)
        self.agent_status.setText("Waiting for human CAPTCHA/security verification.")
        self._append_activity(message)

    def continue_after_captcha(self):
        if self.worker and self.worker.isRunning():
            self.worker.continue_after_human()
            self.continue_button.setEnabled(False)
            self.captcha_message.setText("Continue requested. Checking whether verification has cleared…")
            self._append_activity("Human verification continuation requested.")

    def stop_searches(self):
        if self.worker and self.worker.isRunning():
            self.worker.stop()
            self.stop_button.setEnabled(False)
            self.agent_status.setText("Stopping searches…")
            self._append_activity("Stop requested. Current partial results are retained when a workflow has completed.")

    def _searches_finished(self, results: dict):
        self.start_button.setEnabled(True)
        self.stop_button.setEnabled(False)
        self.continue_button.setEnabled(False)
        location = results.get("location") or {}
        title = results.get("title") or {}
        self.agent_status.setText("Searches finished. Results saved locally.")
        self._append_activity(f"Location results: {location.get('unique_bids_count', 0)} unique bids.")
        self._append_activity(f"Title results: {title.get('unique_bids_count', 0)} unique bids.")
        for error in results.get("errors", []):
            self._append_activity(f"Partial workflow error: {error}")
        self._append_activity(f"Output folder: {self.data_dir / 'results'}")

    def _search_failed(self, message: str):
        logging.getLogger(__name__).error("Search worker failed: %s", message)
        self.start_button.setEnabled(True)
        self.stop_button.setEnabled(False)
        self.continue_button.setEnabled(False)
        self.agent_status.setText("Search stopped or failed. Check the activity log.")
        self._append_activity(message)

    def closeEvent(self, event):
        logging.getLogger(__name__).info("Application closing")
        if self.worker and self.worker.isRunning():
            self.worker.stop()
            self.worker.wait(3000)
        super().closeEvent(event)
