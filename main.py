from __future__ import annotations

import sys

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
