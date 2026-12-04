from __future__ import annotations

from pathlib import Path

from PySide6.QtWidgets import (
    QHBoxLayout, QLabel, QLineEdit, QMainWindow, QMessageBox,
    QPushButton, QStatusBar, QVBoxLayout, QWidget,
)

from .browser import GeMBrowser


class MainWindow(QMainWindow):
    def __init__(self) -> None:
        super().__init__()
        self.setWindowTitle("AutoGeM — GeM Desktop Assistant")
        self.resize(1440, 900)
        self.setMinimumSize(1000, 650)

        self.data_dir = Path.home() / "AutoGeM"
        self.data_dir.mkdir(parents=True, exist_ok=True)

        central = QWidget(self)
        root = QVBoxLayout(central)
        root.setContentsMargins(12, 12, 12, 10)
        root.setSpacing(8)

        header = QHBoxLayout()
        brand = QLabel("AutoGeM")
        brand.setObjectName("brand")
        subtitle = QLabel("GeM browser workspace")
        subtitle.setObjectName("subtitle")
        header.addWidget(brand)
        header.addWidget(subtitle)
        header.addStretch(1)
        root.addLayout(header)

        toolbar = QHBoxLayout()
        self.back_button = QPushButton("←")
        self.forward_button = QPushButton("→")
        self.reload_button = QPushButton("↻")
        self.home_button = QPushButton("GeM Home")
        self.address = QLineEdit()
        self.address.setPlaceholderText("Enter website address")
        self.go_button = QPushButton("Go")
        for button in (self.back_button, self.forward_button, self.reload_button, self.home_button):
            button.setMinimumWidth(42)
            toolbar.addWidget(button)
        toolbar.addWidget(self.address, 1)
        toolbar.addWidget(self.go_button)
        root.addLayout(toolbar)

        self.browser = GeMBrowser(self.data_dir, self)
        root.addWidget(self.browser, 1)

        footer = QHBoxLayout()
        self.login_status = QLabel("Step 1: Log in to GeM using the browser above.")
        self.login_status.setObjectName("statusText")
        self.done_button = QPushButton("I've completed login — Done")
        self.done_button.setObjectName("doneButton")
        footer.addWidget(self.login_status, 1)
        footer.addWidget(self.done_button)
        root.addLayout(footer)

        self.setCentralWidget(central)
        self.setStatusBar(QStatusBar(self))
        self.statusBar().showMessage("Ready · Browser profile is stored locally.")

        self.back_button.clicked.connect(self.browser.back)
        self.forward_button.clicked.connect(self.browser.forward)
        self.reload_button.clicked.connect(self.browser.reload)
        self.home_button.clicked.connect(lambda: self.browser.navigate_to("https://gem.gov.in/"))
        self.go_button.clicked.connect(lambda: self.browser.navigate_to(self.address.text()))
        self.address.returnPressed.connect(self.go_button.click)
        self.browser.url_changed.connect(self._sync_address)
        self.browser.title_changed.connect(self._sync_title)
        self.browser.download_started.connect(
            lambda path: self.statusBar().showMessage(f"Download started: {path}", 8000)
        )
        self.done_button.clicked.connect(self._login_done)

        self.setStyleSheet("""
            QMainWindow { background: #f4f6f8; }
            QWidget { font-family: Segoe UI, sans-serif; font-size: 10pt; }
            QLabel#brand { color: #145a50; font-size: 22pt; font-weight: 700; }
            QLabel#subtitle { color: #65727e; padding-left: 8px; }
            QLineEdit { background: white; border: 1px solid #cbd3da; border-radius: 6px; padding: 8px; }
            QPushButton { background: white; border: 1px solid #cbd3da; border-radius: 6px; padding: 8px 12px; }
            QPushButton:hover { background: #eaf1f0; }
            QPushButton#doneButton { background: #176b5b; color: white; border: none; font-weight: 600; padding: 10px 16px; }
            QPushButton#doneButton:hover { background: #125548; }
            QLabel#statusText { color: #334155; }
        """)

    def _sync_address(self, url: str) -> None:
        self.address.setText(url)

    def _sync_title(self, title: str) -> None:
        self.setWindowTitle(f"{title or 'GeM'} — AutoGeM")

    def _login_done(self) -> None:
        QMessageBox.information(
            self,
            "Login step completed",
            "The login step has been marked complete. The embedded GeM browser "
            "remains under your control. The AI agent is not connected in this "
            "initial desktop build.",
        )
        self.login_status.setText("Login step marked complete. Browser remains available.")
        self.done_button.setEnabled(False)
        self.done_button.setText("Login completed")
        self.statusBar().showMessage("Login step completed.", 8000)
