const { app, BrowserWindow, ipcMain, shell } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { chromium } = require("playwright");
const { GemScraper } = require("../src/gem-scraper");

let mainWindow;
let context;
let pages = {};
let activeRun = false;
let stopRequested = false;
let resume = { location: null, title: null };
let logStream;
let scraper;

function log(message, level = "INFO") {
  const line = `[${new Date().toISOString()}] [${level}] ${message}`;
  if (logStream) logStream.write(line + "\n");
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("log", { message: line, level });
  console.log(line);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1480, height: 940, minWidth: 1120, minHeight: 720,
    backgroundColor: "#f3f6f8",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  mainWindow.loadFile(path.join(__dirname, "../renderer/index.html"));
  mainWindow.on("closed", () => { mainWindow = null; });
}

async function ensureBrowser() {
  if (context) return;
  const dataRoot = path.join(app.getPath("userData"), "gem-browser-profile");
  fs.mkdirSync(dataRoot, { recursive: true });
  const logsDir = path.join(app.getPath("userData"), "logs");
  fs.mkdirSync(logsDir, { recursive: true });
  logStream = fs.createWriteStream(path.join(logsDir, "autogem.log"), { flags: "a" });
  log("Launching visible persistent Chromium profile.");
  context = await chromium.launchPersistentContext(dataRoot, {
    headless: false,
    acceptDownloads: true,
    viewport: { width: 1440, height: 900 },
    args: ["--disable-infobars"]
  });
  pages.location = await context.newPage();
  pages.title = await context.newPage();
  pages.location.on("console", msg => log("[location console] " + msg.text(), "BROWSER"));
  pages.title.on("console", msg => log("[title console] " + msg.text(), "BROWSER"));
  pages.location.on("pageerror", err => log("[location page error] " + err.message, "ERROR"));
  pages.title.on("pageerror", err => log("[title page error] " + err.message, "ERROR"));
  pages.location.on("requestfailed", req => log("[location request failed] " + req.url() + " :: " + (req.failure()?.errorText || ""), "WARN"));
  pages.title.on("requestfailed", req => log("[title request failed] " + req.url() + " :: " + (req.failure()?.errorText || ""), "WARN"));
  await Promise.allSettled([
    pages.location.goto("https://gem.gov.in/", { waitUntil: "domcontentloaded", timeout: 60000 }),
    pages.title.goto("https://gem.gov.in/", { waitUntil: "domcontentloaded", timeout: 60000 })
  ]);
  log("Two GeM tabs opened. Sign in manually in the Chromium window; both tabs share cookies.");
  return { profile: dataRoot };
}

ipcMain.handle("browser:open", async () => {
  try {
    const info = await ensureBrowser();
    return { ok: true, profile: info.profile };
  } catch (error) {
    log("Browser launch failed: " + error.stack, "ERROR");
    return { ok: false, error: error.message };
  }
});

ipcMain.handle("search:start", async (_event, input) => {
  if (activeRun) return { ok: false, error: "A search is already running." };
  if (!context) await ensureBrowser();
  if (!input.state || !input.cities?.length || !input.titleRegex) {
    return { ok: false, error: "State, at least one city, and title regular expression are required." };
  }
  try { new RegExp(input.titleRegex, "i"); }
  catch (error) { return { ok: false, error: "Invalid title regex: " + error.message }; }

  activeRun = true;
  stopRequested = false;
  resume = { location: null, title: null };
  const outputDir = path.join(app.getPath("userData"), "results");
  fs.mkdirSync(outputDir, { recursive: true });
  scraper = new GemScraper({
    outputDir,
    log,
    onCaptcha: (kind, detail) => {
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("captcha", { kind, detail });
    },
    shouldStop: () => stopRequested,
    waitForHuman: async kind => {
      log(kind + " workflow paused for manual security verification.", "WARN");
      await new Promise(resolve => { resume[kind] = resolve; });
      resume[kind] = null;
      if (stopRequested) throw new Error("Stopped by user.");
    }
  });

  Promise.allSettled([
    scraper.byLocation(pages.location, input),
    scraper.byTitle(pages.title, input)
  ]).then(results => {
    const summary = {};
    ["location", "title"].forEach((key, index) => {
      const item = results[index];
      if (item.status === "fulfilled") summary[key] = item.value;
      else {
        summary[key] = { error: item.reason?.message || String(item.reason), unique_bids_count: 0 };
        log(key + " workflow failed: " + (item.reason?.stack || item.reason), "ERROR");
      }
    });
    log("Both workflows have settled. " + JSON.stringify({
      location: summary.location.unique_bids_count || 0,
      title: summary.title.unique_bids_count || 0
    }));
    activeRun = false;
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("search:finished", { summary, outputDir });
  }).catch(error => {
    activeRun = false;
    log("Search orchestration error: " + error.stack, "ERROR");
  });
  log("Started location and title searches concurrently.");
  return { ok: true, outputDir };
});

ipcMain.handle("captcha:continue", async (_event, kind) => {
  const keys = kind === "all" ? ["location", "title"] : [kind];
  for (const key of keys) {
    if (resume[key]) { const resolve = resume[key]; resume[key] = null; resolve(); log("Human verification continuation: " + key); }
  }
  return { ok: true };
});

ipcMain.handle("search:stop", async () => {
  stopRequested = true;
  for (const key of ["location", "title"]) {
    if (resume[key]) { const resolve = resume[key]; resume[key] = null; resolve(); }
  }
  log("Stop requested; in-flight workflows will exit at the next safe checkpoint.", "WARN");
  return { ok: true };
});

ipcMain.handle("results:open", async () => {
  const dir = path.join(app.getPath("userData"), "results");
  fs.mkdirSync(dir, { recursive: true });
  await shell.openPath(dir);
  return { ok: true };
});

app.whenReady().then(() => {
  const logsDir = path.join(app.getPath("userData"), "logs");
  fs.mkdirSync(logsDir, { recursive: true });
  logStream = fs.createWriteStream(path.join(logsDir, "autogem.log"), { flags: "a" });
  createWindow();
});
app.on("before-quit", async () => {
  stopRequested = true;
  for (const key of ["location", "title"]) if (resume[key]) resume[key]();
  if (context) await context.close().catch(() => {});
  if (logStream) logStream.end();
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
