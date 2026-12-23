const { spawn } = require("node:child_process");
const path = require("node:path");
const fs = require("node:fs");

const root = path.dirname(process.execPath);
const node = path.join(root, "runtime", "node.exe");
const app = path.join(root, "app", "server.mjs");
const browsers = path.join(root, "browsers");

if (!fs.existsSync(node) || !fs.existsSync(app)) {
  console.error("AutoGeM worker files are missing. Extract the complete Windows distribution ZIP before running this executable.");
  process.exit(1);
}
const child = spawn(node, [app], {
  cwd: path.join(root, "app"),
  stdio: "inherit",
  windowsHide: false,
  env: {
    ...process.env,
    PLAYWRIGHT_BROWSERS_PATH: browsers,
    PORT: process.env.PORT || "8080"
  }
});
child.on("error", error => {
  console.error("Could not start the AutoGeM worker:", error.message);
  process.exit(1);
});
child.on("exit", (code, signal) => {
  if (signal) console.error("Worker stopped by signal:", signal);
  process.exit(code ?? 1);
});
process.on("SIGINT", () => child.kill("SIGINT"));
process.on("SIGTERM", () => child.kill("SIGTERM"));
