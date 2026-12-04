from __future__ import annotations

from pathlib import Path

from PySide6.QtCore import Qt
from PySide6.QtWidgets import (
    QFrame,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QMainWindow,
    QMessageBox,
    QPushButton,
    QScrollArea,
    QSizePolicy,
    QStatusBar,
    QTextEdit,
    QVBoxLayout,
    QWidget,
)

from .browser import GeMBrowser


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

        # Left panel: instructions for the future agent workflow.
        self.instructions_panel = self._make_panel("Agent instructions", 250)
        instructions_layout = self.instructions_panel.layout()
        instructions_hint = QLabel(
            "Describe what the agent should do, any priorities, and special "
            "conditions for the tender search."
        )
        instructions_hint.setObjectName("muted")
        instructions_hint.setWordWrap(True)
        self.instructions = QTextEdit()
        self.instructions.setObjectName("instructions")
        self.instructions.setPlaceholderText(
            "Example:\\nFind relevant GeM tenders for the selected locations "
            "and titles. Prefer active opportunities and note important "
            "eligibility requirements."
        )
        self.instructions.setMinimumHeight(220)
        instructions_layout.addWidget(instructions_hint)
        instructions_layout.addWidget(self.instructions, 1)
        workspace.addWidget(self.instructions_panel)

        # Center panel: embedded Chromium browser and its navigation controls.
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

        # Right panel: one or more city/state locations and tender title strings.
        self.criteria_panel = self._make_panel("Search criteria", 330)
        criteria_layout = self.criteria_panel.layout()

        criteria_intro = QLabel(
            "Add one or more locations and title keywords for the tender search."
        )
        criteria_intro.setObjectName("muted")
        criteria_intro.setWordWrap(True)
        criteria_layout.addWidget(criteria_intro)

        location_heading = QLabel("Locations")
        location_heading.setObjectName("sectionHeading")
        criteria_layout.addWidget(location_heading)
        location_note = QLabel("Enter a city and its state for each location.")
        location_note.setObjectName("muted")
        location_note.setWordWrap(True)
        criteria_layout.addWidget(location_note)

        self.location_rows = QVBoxLayout()
        self.location_rows.setSpacing(6)
        criteria_layout.addLayout(self.location_rows)
        self.add_location_button = QPushButton("+ Add location")
        self.add_location_button.setObjectName("secondaryButton")
        criteria_layout.addWidget(self.add_location_button)
        self._add_location_row()

        divider = QFrame()
        divider.setFrameShape(QFrame.HLine)
        divider.setObjectName("separator")
        criteria_layout.addWidget(divider)

        title_heading = QLabel("Bid title strings")
        title_heading.setObjectName("sectionHeading")
        criteria_layout.addWidget(title_heading)
        title_note = QLabel("Add each title or keyword separately.")
        title_note.setObjectName("muted")
        title_note.setWordWrap(True)
        criteria_layout.addWidget(title_note)

        self.title_rows = QVBoxLayout()
        self.title_rows.setSpacing(6)
        criteria_layout.addLayout(self.title_rows)
        self.add_title_button = QPushButton("+ Add title")
        self.add_title_button.setObjectName("secondaryButton")
        criteria_layout.addWidget(self.add_title_button)
        self._add_title_row()

        criteria_layout.addStretch(1)
        workspace.addWidget(self.criteria_panel)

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
        self.add_location_button.clicked.connect(self._add_location_row)
        self.add_title_button.clicked.connect(self._add_title_row)

        self.setStyleSheet("""
            QMainWindow { background: #f3f5f7; }
            QWidget { font-family: Segoe UI, sans-serif; font-size: 9pt; color: #263442; }
            QLabel#brand { color: #145a50; font-size: 21pt; font-weight: 700; }
            QLabel#subtitle { color: #65727e; padding-left: 8px; }
            QFrame#panel { background: #ffffff; border: 1px solid #dce2e7; border-radius: 9px; }
            QLabel#panelTitle { color: #1e3b43; font-size: 11pt; font-weight: 700; }
            QLabel#sectionHeading { color: #1e3b43; font-size: 10pt; font-weight: 700; padding-top: 5px; }
            QLabel#muted { color: #71808d; font-size: 8pt; }
            QLabel#statusText { color: #334155; }
            QLineEdit, QTextEdit {
                background: #ffffff; border: 1px solid #cbd3da;
                border-radius: 6px; padding: 7px; selection-background-color: #b8d9d1;
            }
            QTextEdit#instructions { line-height: 1.3; }
            QPushButton {
                background: #ffffff; border: 1px solid #cbd3da;
                border-radius: 6px; padding: 7px 10px;
            }
            QPushButton:hover { background: #eaf1f0; }
            QPushButton#secondaryButton {
                color: #176b5b; border: 1px dashed #8eaaa4;
                background: #f7fbfa; font-weight: 600;
            }
            QPushButton#removeButton {
                color: #9b3b3b; padding: 4px 8px; min-width: 25px;
            }
            QPushButton#doneButton {
                background: #176b5b; color: white; border: none;
                font-weight: 600; padding: 9px 13px;
            }
            QPushButton#doneButton:hover { background: #125548; }
            QFrame#separator { color: #e3e8ec; }
        """)

    def _make_panel(self, title: str, width: int) -> QFrame:
        panel = QFrame()
        panel.setObjectName("panel")
        panel.setFixedWidth(width)
        layout = QVBoxLayout(panel)
        layout.setContentsMargins(12, 12, 12, 12)
        layout.setSpacing(8)
        heading = QLabel(title)
        heading.setObjectName("panelTitle")
        layout.addWidget(heading)
        return panel

    def _add_location_row(self) -> None:
        row = QWidget()
        row_layout = QHBoxLayout(row)
        row_layout.setContentsMargins(0, 0, 0, 0)
        row_layout.setSpacing(5)

        city = QLineEdit()
        city.setPlaceholderText("City (e.g. Mumbai)")
        state = QLineEdit()
        state.setPlaceholderText("State (e.g. Maharashtra)")
        remove = QPushButton("×")
        remove.setObjectName("removeButton")
        remove.setToolTip("Remove this location")
        row_layout.addWidget(city, 1)
        row_layout.addWidget(state, 1)
        row_layout.addWidget(remove)
        self.location_rows.addWidget(row)
        remove.clicked.connect(lambda: self._remove_row(row, self.location_rows))

    def _add_title_row(self) -> None:
        row = QWidget()
        row_layout = QHBoxLayout(row)
        row_layout.setContentsMargins(0, 0, 0, 0)
        row_layout.setSpacing(5)

        title = QLineEdit()
        title.setPlaceholderText(
            "e.g. STATIONERY, HOUSEKEEPING, PRINTING"
        )
        remove = QPushButton("×")
        remove.setObjectName("removeButton")
        remove.setToolTip("Remove this title")
        row_layout.addWidget(title, 1)
        row_layout.addWidget(remove)
        self.title_rows.addWidget(row)
        remove.clicked.connect(lambda: self._remove_row(row, self.title_rows))

    @staticmethod
    def _remove_row(row: QWidget, layout: QVBoxLayout) -> None:
        layout.removeWidget(row)
        row.deleteLater()

    def _sync_address(self, url: str) -> None:
        self.address.setText(url)

    def _sync_title(self, title: str) -> None:
        self.setWindowTitle(f"{title or 'GeM'} — AutoGeM")

    def _login_done(self) -> None:
        QMessageBox.information(
            self,
            "Login step completed",
            "The login step has been marked complete. The embedded GeM browser "
            "remains under your control. Search criteria and agent instructions "
            "are currently UI inputs only; tender automation is not connected yet.",
        )
        self.login_status.setText(
            "Login step marked complete. Browser remains available."
        )
        self.done_button.setEnabled(False)
        self.done_button.setText("Login completed")
        self.statusBar().showMessage("Login step completed.", 8000)
