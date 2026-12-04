from __future__ import annotations

import os
import sys

# Configure Qt WebEngine DevTools before importing/initializing Qt WebEngine.
# Bind the CDP endpoint to loopback only; do not expose it to a network.
os.environ.setdefault("QTWEBENGINE_REMOTE_DEBUGGING", "127.0.0.1:9222")

from PySide6.QtWidgets import QApplication
from autogem_desktop.main_window import MainWindow


def main() -> int:
    app = QApplication(sys.argv)
    app.setApplicationName("AutoGeM")
    app.setOrganizationName("AutoGeM")
    app.setStyle("Fusion")
    window = MainWindow()
    window.show()
    return app.exec()


if __name__ == "__main__":
    raise SystemExit(main())
