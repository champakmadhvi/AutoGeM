from __future__ import annotations

import logging
import os
import sys
from logging.handlers import RotatingFileHandler
from pathlib import Path

# Configure Qt WebEngine DevTools before importing/initializing Qt WebEngine.
# Bind the CDP endpoint to loopback only; do not expose it to a network.
os.environ.setdefault("QTWEBENGINE_REMOTE_DEBUGGING", "127.0.0.1:9222")


def configure_logging() -> Path:
    log_dir = Path.home() / "AutoGeM" / "logs"
    log_dir.mkdir(parents=True, exist_ok=True)
    log_file = log_dir / "autogem.log"
    root = logging.getLogger()
    root.setLevel(logging.INFO)
    if not root.handlers:
        formatter = logging.Formatter(
            "%(asctime)s | %(levelname)s | %(threadName)s | %(name)s | %(message)s"
        )
        file_handler = RotatingFileHandler(
            log_file, maxBytes=5 * 1024 * 1024, backupCount=5, encoding="utf-8"
        )
        file_handler.setFormatter(formatter)
        root.addHandler(file_handler)
        console = logging.StreamHandler()
        console.setFormatter(formatter)
        root.addHandler(console)
    logging.getLogger(__name__).info("AutoGeM logging initialized: %s", log_file)
    return log_file


from PySide6.QtWidgets import QApplication
from autogem_desktop.main_window import MainWindow


def main() -> int:
    log_file = configure_logging()
    logging.getLogger(__name__).info("Starting AutoGeM")
    app = QApplication(sys.argv)
    app.setApplicationName("AutoGeM")
    app.setOrganizationName("AutoGeM")
    app.setStyle("Fusion")
    window = MainWindow()
    window.show()
    logging.getLogger(__name__).info("AutoGeM main window shown; log_file=%s", log_file)
    return app.exec()


if __name__ == "__main__":
    raise SystemExit(main())
