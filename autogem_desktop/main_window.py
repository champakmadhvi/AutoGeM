from __future__ import annotations

from pathlib import Path

from PySide6.QtCore import Qt, QStringListModel
from PySide6.QtWidgets import (
    QCompleter,
    QFrame,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QListView,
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


LOCATION_SUGGESTIONS = [
    "Mumbai, Maharashtra",
    "Pune, Maharashtra",
    "Nagpur, Maharashtra",
    "Nashik, Maharashtra",
    "Thane, Maharashtra",
]
TITLE_SUGGESTIONS = [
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
        root.setContentsMargins(14, 12, 14, 12)
        root.setSpacing(12)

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
        workspace.setSpacing(12)
        root.addLayout(workspace, 1)

        # Left panel: independent location and tender-title tag inputs.
        self.search_panel = self._make_panel("Search filters", 320)
        search_layout = self.search_panel.layout()

        intro = QLabel("Build your search using separate location and title tags.")
        intro.setObjectName("muted")
        intro.setWordWrap(True)
        search_layout.addWidget(intro)

        location_heading = QLabel("Locations")
        location_heading.setObjectName("sectionHeading")
        search_layout.addWidget(location_heading)
        location_help = QLabel("City, State · Press Enter to add")
        location_help.setObjectName("muted")
        search_layout.addWidget(location_help)

        self.location_input = QLineEdit()
        self.location_input.setObjectName("tagInput")
        self.location_input.setPlaceholderText("e.g. Mumbai, Maharashtra")
        self.location_model = QStringListModel(LOCATION_SUGGESTIONS, self)
        self.location_completer = self._make_completer(self.location_model)
        self.location_input.setCompleter(self.location_completer)
        search_layout.addWidget(self.location_input)

        self.location_chips = self._make_chip_list()
        search_layout.addWidget(self.location_chips)

        separator = QFrame()
        separator.setFrameShape(QFrame.HLine)
        separator.setObjectName("separator")
        search_layout.addWidget(separator)

        title_heading = QLabel("Bid title keywords")
        title_heading.setObjectName("sectionHeading")
        search_layout.addWidget(title_heading)
        title_help = QLabel("Type a title or keyword · Press Enter to add")
        title_help.setObjectName("muted")
        search_layout.addWidget(title_help)

        self.title_input = QLineEdit()
        self.title_input.setObjectName("tagInput")
        self.title_input.setPlaceholderText("e.g. STATIONERY")
        self.title_model = QStringListModel(TITLE_SUGGESTIONS, self)
        self.title_completer = self._make_completer(self.title_model)
        self.title_input.setCompleter(self.title_completer)
        search_layout.addWidget(self.title_input)

        self.title_chips = self._make_chip_list()
        search_layout.addWidget(self.title_chips)

        search_layout.addStretch(1)
        workspace.addWidget(self.search_panel)

        # Center: embedded Chromium browser.
        center = QWidget()
        center_layout = QVBoxLayout(center)
        center_layout.setContentsMargins(0, 0, 0, 0)
        center_layout.setSpacing(9)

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

        # Right panel: agent instructions.
        self.ai_panel = self._make_panel("AI agent", 300)
        ai_layout = self.ai_panel.layout()
        ai_hint = QLabel(
            "Tell the agent how to evaluate matching tenders and which details "
            "matter most to you."
        )
        ai_hint.setObjectName("muted")
        ai_hint.setWordWrap(True)
        ai_layout.addWidget(ai_hint)

        self.instructions = QTextEdit()
        self.instructions.setObjectName("instructions")
        self.instructions.setPlaceholderText(
            "Example:\\nFind active tenders matching the selected locations "
            "and titles. Prioritize closing dates, eligibility, EMD, required "
            "documents, and important conditions."
        )
        ai_layout.addWidget(self.instructions, 1)

        self.agent_status = QLabel(
            "Agent is idle · Search filters are not connected yet."
        )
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

        self.location_input.returnPressed.connect(
            lambda: self._add_tag(self.location_input, self.location_chips)
        )
        self.title_input.returnPressed.connect(
            lambda: self._add_tag(self.title_input, self.title_chips, uppercase=True)
        )
        self.location_completer.activated.connect(
            lambda value: self._add_tag(
                self.location_input, self.location_chips, value=value
            )
        )
        self.title_completer.activated.connect(
            lambda value: self._add_tag(
                self.title_input, self.title_chips, value=value, uppercase=True
            )
        )

        self.setStyleSheet("""
            QMainWindow { background: #f3f6f7; }
            QWidget { font-family: Segoe UI, sans-serif; font-size: 9pt; color: #263442; }
            QLabel#brand { color: #145a50; font-size: 22pt; font-weight: 700; }
            QLabel#subtitle { color: #71808d; padding-left: 8px; }
            QFrame#panel { background: #ffffff; border: 1px solid #dce4e8; border-radius: 12px; }
            QLabel#panelTitle { color: #1e3b43; font-size: 12pt; font-weight: 700; }
            QLabel#sectionHeading { color: #1e3b43; font-size: 10pt; font-weight: 700; padding-top: 5px; }
            QLabel#muted { color: #71808d; font-size: 8pt; }
            QLabel#statusText { color: #334155; }
            QLineEdit, QTextEdit {
                background: #fbfdfd; border: 1px solid #d4dfe2;
                border-radius: 8px; padding: 9px; selection-background-color: #cce5df;
            }
            QLineEdit#tagInput { min-height: 25px; border: 1px solid #9bbdb5; background: #ffffff; }
            QLineEdit#tagInput:focus { border: 1px solid #176b5b; }
            QPushButton {
                background: #ffffff; border: 1px solid #cbd5da;
                border-radius: 7px; padding: 8px 11px;
            }
            QPushButton:hover { background: #eaf2f0; }
            QPushButton#doneButton {
                background: #176b5b; color: white; border: none; font-weight: 600;
            }
            QPushButton#doneButton:hover { background: #125548; }
            QFrame#separator { color: #e4eaed; }
            QListWidget#chipList {
                background: #f8fbfa; border: 1px solid #e3ebea;
                border-radius: 9px; padding: 6px;
            }
            QListWidget#chipList::item { border: none; padding: 2px; }
            QPushButton#chip {
                background: #e5f2ee; color: #145a50; border: 1px solid #c5e0d7;
                border-radius: 13px; padding: 5px 9px; font-size: 8pt; font-weight: 600;
            }
            QPushButton#chip:hover { background: #d5ebe3; }
            QPushButton#chipRemove {
                background: transparent; color: #55756c; border: none;
                padding: 0px 2px; font-weight: 700;
            }
        """)

    def _make_panel(self, title: str, width: int) -> QFrame:
        panel = QFrame()
        panel.setObjectName("panel")
        panel.setFixedWidth(width)
        layout = QVBoxLayout(panel)
        layout.setContentsMargins(14, 14, 14, 14)
        layout.setSpacing(10)
        heading = QLabel(title)
        heading.setObjectName("panelTitle")
        layout.addWidget(heading)
        return panel

    @staticmethod
    def _make_completer(model: QStringListModel) -> QCompleter:
        completer = QCompleter(model)
        completer.setCaseSensitivity(Qt.CaseInsensitive)
        completer.setFilterMode(Qt.MatchContains)
        completer.setCompletionMode(QCompleter.PopupCompletion)
        return completer

    @staticmethod
    def _make_chip_list() -> QListWidget:
        chips = QListWidget()
        chips.setObjectName("chipList")
        chips.setFlow(QListView.Flow.LeftToRight)
        chips.setWrapping(True)
        chips.setResizeMode(QListView.ResizeMode.Adjust)
        chips.setMovement(QListView.Movement.Static)
        chips.setHorizontalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
        chips.setVerticalScrollBarPolicy(Qt.ScrollBarAsNeeded)
        chips.setMinimumHeight(72)
        chips.setMaximumHeight(190)
        return chips

    def _add_tag(
        self,
        line_edit: QLineEdit,
        chip_list: QListWidget,
        value: str | None = None,
        uppercase: bool = False,
    ) -> None:
        raw = value if value is not None else line_edit.text()
        tag = raw.strip().strip(",")
        if uppercase:
            tag = tag.upper()
        if not tag:
            return

        for index in range(chip_list.count()):
            if chip_list.item(index).data(Qt.UserRole).casefold() == tag.casefold():
                line_edit.clear()
                line_edit.setFocus()
                return

        item = QListWidgetItem()
        item.setData(Qt.UserRole, tag)
        chip_list.addItem(item)

        chip_widget = QWidget()
        chip_layout = QHBoxLayout(chip_widget)
        chip_layout.setContentsMargins(7, 2, 5, 2)
        chip_layout.setSpacing(3)

        tag_label = QLabel(tag)
        tag_label.setObjectName("chipLabel")
        remove_button = QPushButton("×")
        remove_button.setObjectName("chipRemove")
        remove_button.setFixedSize(17, 20)
        chip_layout.addWidget(tag_label)
        chip_layout.addWidget(remove_button)

        item.setSizeHint(chip_widget.sizeHint())
        chip_list.setItemWidget(item, chip_widget)
        remove_button.clicked.connect(
            lambda checked=False, current=item, listing=chip_list:
                listing.takeItem(listing.row(current))
        )

        line_edit.clear()
        line_edit.setFocus()

    def _sync_address(self, url: str) -> None:
        self.address.setText(url)

    def _sync_title(self, title: str) -> None:
        self.setWindowTitle(f"{title or 'GeM'} — AutoGeM")

    def _login_done(self) -> None:
        QMessageBox.information(
            self,
            "Login step completed",
            "The login step has been marked complete. The embedded GeM browser "
            "remains under your control. Search filters and AI instructions are "
            "currently UI inputs only; tender automation is not connected yet.",
        )
        self.login_status.setText(
            "Login step marked complete. Browser remains available."
        )
        self.done_button.setEnabled(False)
        self.done_button.setText("Login completed")
        self.statusBar().showMessage("Login step completed.", 8000)
