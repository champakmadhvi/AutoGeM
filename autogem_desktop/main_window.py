from __future__ import annotations

from pathlib import Path

from PySide6.QtCore import Qt, QStringListModel
from PySide6.QtWidgets import (
    QAbstractItemView,
    QCompleter,
    QFrame,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QListWidget,
    QListWidgetItem,
    QMainWindow,
    QMessageBox,
    QPushButton,
    QSizePolicy,
    QStatusBar,
    QTextEdit,
    QVBoxLayout,
    QWidget,
)

from .browser import GeMBrowser


SUGGESTED_SEARCHES = [
    "Mumbai, Maharashtra",
    "Pune, Maharashtra",
    "Nagpur, Maharashtra",
    "Nashik, Maharashtra",
    "Thane, Maharashtra",
    "STATIONERY",
    "STATIONARY",
    "HOUSEKEEPING",
    "PRINTING",
    "PACKING",
]


class MainWindow(QMainWindow):
    def __init__(self) -> None:
        super().__init__()
        self.setWindowTitle("AutoGeM — GeM Desktop Assistant")
        self.resize(1680, 960)
        self.setMinimumSize(1250, 720)

        self.data_dir = Path.home() / "AutoGeM"
        self.data_dir.mkdir(parents=True, exist_ok=True)

        central = QWidget(self)
        root = QVBoxLayout(central)
        root.setContentsMargins(12, 10, 12, 10)
        root.setSpacing(10)

        header = QHBoxLayout()
        brand = QLabel("AutoGeM")
        brand.setObjectName("brand")
        subtitle = QLabel("GeM desktop workspace")
        subtitle.setObjectName("subtitle")
        header.addWidget(brand)
        header.addWidget(subtitle)
        header.addStretch(1)
        root.addLayout(header)

        workspace = QHBoxLayout()
        workspace.setSpacing(10)
        root.addLayout(workspace, 1)

        # Left: unified search box with suggestions and a selected-terms list.
        self.search_panel = self._make_panel("Tender search", 300)
        search_layout = self.search_panel.layout()

        search_hint = QLabel(
            "Add locations or tender title keywords. Choose a suggestion "
            "or type your own value."
        )
        search_hint.setObjectName("muted")
        search_hint.setWordWrap(True)
        search_layout.addWidget(search_hint)

        self.search_input = QLineEdit()
        self.search_input.setObjectName("searchInput")
        self.search_input.setPlaceholderText("Search or add a location / title…")
        self.search_model = QStringListModel(SUGGESTED_SEARCHES, self)
        self.search_completer = QCompleter(self.search_model, self)
        self.search_completer.setCaseSensitivity(Qt.CaseInsensitive)
        self.search_completer.setFilterMode(Qt.MatchContains)
        self.search_completer.setCompletionMode(QCompleter.PopupCompletion)
        self.search_input.setCompleter(self.search_completer)
        search_layout.addWidget(self.search_input)

        self.add_search_button = QPushButton("＋ Add to search")
        self.add_search_button.setObjectName("primaryButton")
        search_layout.addWidget(self.add_search_button)

        selected_heading = QLabel("Selected search terms")
        selected_heading.setObjectName("sectionHeading")
        search_layout.addWidget(selected_heading)

        self.selected_terms = QListWidget()
        self.selected_terms.setObjectName("selectedTerms")
        self.selected_terms.setSelectionMode(QAbstractItemView.SingleSelection)
        self.selected_terms.setMinimumHeight(180)
        self.selected_terms.setAlternatingRowColors(True)
        search_layout.addWidget(self.selected_terms, 1)

        self.remove_search_button = QPushButton("Remove selected")
        self.remove_search_button.setObjectName("secondaryButton")
        search_layout.addWidget(self.remove_search_button)

        suggestion_label = QLabel(
            "Suggestions: Mumbai, Maharashtra · Pune, Maharashtra · "
            "STATIONERY · HOUSEKEEPING · PRINTING · PACKING"
        )
        suggestion_label.setObjectName("muted")
        suggestion_label.setWordWrap(True)
        search_layout.addWidget(suggestion_label)
        workspace.addWidget(self.search_panel)

        # Center: embedded Chromium browser.
        center = QWidget()
        center_layout = QVBoxLayout(center)
        center_layout.setContentsMargins(0, 0, 0, 0)
        center_layout.setSpacing(8)

        browser_toolbar = QHBoxLayout()
        self.back_button = QPushButton("←")
        self.forward_button = QPushButton("→")
        self.reload_button = QPushButton("↻")
        self.home_button = QPushButton("GeM Home")
        self.address = QLineEdit()
        self.address.setPlaceholderText("Enter website address")
        self.go_button = QPushButton("Go")
        for button in (
            self.back_button,
            self.forward_button,
            self.reload_button,
            self.home_button,
        ):
            button.setMinimumWidth(42)
            browser_toolbar.addWidget(button)
        browser_toolbar.addWidget(self.address, 1)
        browser_toolbar.addWidget(self.go_button)
        center_layout.addLayout(browser_toolbar)

        self.browser = GeMBrowser(self.data_dir, self)
        self.browser.setSizePolicy(QSizePolicy.Expanding, QSizePolicy.Expanding)
        center_layout.addWidget(self.browser, 1)

        browser_footer = QHBoxLayout()
        self.login_status = QLabel(
            "Log in to GeM in the browser. Complete CAPTCHA/OTP yourself."
        )
        self.login_status.setObjectName("statusText")
        self.done_button = QPushButton("I've completed login — Done")
        self.done_button.setObjectName("doneButton")
        browser_footer.addWidget(self.login_status, 1)
        browser_footer.addWidget(self.done_button)
        center_layout.addLayout(browser_footer)
        workspace.addWidget(center, 1)

        # Right: AI/agent instructions.
        self.ai_panel = self._make_panel("AI agent", 300)
        ai_layout = self.ai_panel.layout()
        ai_hint = QLabel(
            "Tell the AI agent how to evaluate matching tenders and what "
            "details to prioritize."
        )
        ai_hint.setObjectName("muted")
        ai_hint.setWordWrap(True)
        ai_layout.addWidget(ai_hint)

        self.instructions = QTextEdit()
        self.instructions.setObjectName("instructions")
        self.instructions.setPlaceholderText(
            "Example:\\nFind relevant active tenders for the selected "
            "locations and titles. Prioritize closing dates, eligibility, "
            "EMD, required documents, and important conditions."
        )
        ai_layout.addWidget(self.instructions, 1)

        self.agent_status = QLabel("Agent is idle · Search terms are not yet connected.")
        self.agent_status.setObjectName("muted")
        self.agent_status.setWordWrap(True)
        ai_layout.addWidget(self.agent_status)
        workspace.addWidget(self.ai_panel)

        self.setCentralWidget(central)
        self.setStatusBar(QStatusBar(self))
        self.statusBar().showMessage(
            "Ready · Browser profile and downloads are stored locally."
        )

        self.back_button.clicked.connect(self.browser.back)
        self.forward_button.clicked.connect(self.browser.forward)
        self.reload_button.clicked.connect(self.browser.reload)
        self.home_button.clicked.connect(
            lambda: self.browser.navigate_to("https://gem.gov.in/")
        )
        self.go_button.clicked.connect(
            lambda: self.browser.navigate_to(self.address.text())
        )
        self.address.returnPressed.connect(self.go_button.click)
        self.browser.url_changed.connect(self._sync_address)
        self.browser.title_changed.connect(self._sync_title)
        self.browser.download_started.connect(
            lambda path: self.statusBar().showMessage(
                f"Download started: {path}", 8000
            )
        )
        self.done_button.clicked.connect(self._login_done)

        self.add_search_button.clicked.connect(self._add_search_term)
        self.search_input.returnPressed.connect(self._add_search_term)
        self.search_completer.activated.connect(self._add_suggested_term)
        self.remove_search_button.clicked.connect(self._remove_selected_term)

        self.setStyleSheet("""
            QMainWindow { background: #f3f5f7; }
            QWidget { font-family: Segoe UI, sans-serif; font-size: 9pt; color: #263442; }
            QLabel#brand { color: #145a50; font-size: 21pt; font-weight: 700; }
            QLabel#subtitle { color: #65727e; padding-left: 8px; }
            QFrame#panel { background: #ffffff; border: 1px solid #dce2e7; border-radius: 10px; }
            QLabel#panelTitle { color: #1e3b43; font-size: 11pt; font-weight: 700; }
            QLabel#sectionHeading { color: #1e3b43; font-size: 9pt; font-weight: 700; padding-top: 5px; }
            QLabel#muted { color: #71808d; font-size: 8pt; }
            QLabel#statusText { color: #334155; }
            QLineEdit, QTextEdit, QListWidget {
                background: #ffffff; border: 1px solid #d2dae0;
                border-radius: 7px; padding: 8px; selection-background-color: #cce5df;
            }
            QLineEdit#searchInput { min-height: 24px; border: 1px solid #91b7ad; }
            QListWidget#selectedTerms { background: #fbfcfd; }
            QListWidget::item { padding: 7px; border-bottom: 1px solid #edf0f2; }
            QPushButton {
                background: #ffffff; border: 1px solid #cbd3da;
                border-radius: 7px; padding: 8px 10px;
            }
            QPushButton:hover { background: #eaf1f0; }
            QPushButton#primaryButton, QPushButton#doneButton {
                background: #176b5b; color: white; border: none; font-weight: 600;
            }
            QPushButton#primaryButton:hover, QPushButton#doneButton:hover { background: #125548; }
            QPushButton#secondaryButton { color: #176b5b; background: #f7fbfa; }
        """)

    def _make_panel(self, title: str, width: int) -> QFrame:
        panel = QFrame()
        panel.setObjectName("panel")
        panel.setFixedWidth(width)
        layout = QVBoxLayout(panel)
        layout.setContentsMargins(12, 12, 12, 12)
        layout.setSpacing(9)
        heading = QLabel(title)
        heading.setObjectName("panelTitle")
        layout.addWidget(heading)
        return panel

    def _add_search_term(self) -> None:
        self._append_search_term(self.search_input.text())

    def _add_suggested_term(self, value: str) -> None:
        self._append_search_term(value)

    def _append_search_term(self, value: str) -> None:
        term = value.strip().strip(",")
        if not term:
            return
        existing = {
            self.selected_terms.item(index).text().casefold()
            for index in range(self.selected_terms.count())
        }
        if term.casefold() not in existing:
            self.selected_terms.addItem(QListWidgetItem(term))
        self.search_input.clear()
        self.search_input.setFocus()

    def _remove_selected_term(self) -> None:
        row = self.selected_terms.currentRow()
        if row >= 0:
            self.selected_terms.takeItem(row)

    def _sync_address(self, url: str) -> None:
        self.address.setText(url)

    def _sync_title(self, title: str) -> None:
        self.setWindowTitle(f"{title or 'GeM'} — AutoGeM")

    def _login_done(self) -> None:
        QMessageBox.information(
            self,
            "Login step completed",
            "The login step has been marked complete. The embedded GeM browser "
            "remains under your control. Search terms and AI instructions are "
            "currently UI inputs only; tender automation is not connected yet.",
        )
        self.login_status.setText(
            "Login step marked complete. Browser remains available."
        )
        self.done_button.setEnabled(False)
        self.done_button.setText("Login completed")
        self.statusBar().showMessage("Login step completed.", 8000)
