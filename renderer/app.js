const $ = id => document.getElementById(id);
let eventCount = 0;
let browserReady = false;
const logView = $("logs");

function addLog(entry) {
  if (logView.querySelector(".empty-logs")) logView.innerHTML = "";
  const line = document.createElement("div");
  line.className = "log-line " + (entry.level || "INFO");
  line.textContent = entry.message;
  logView.appendChild(line);
  logView.scrollTop = logView.scrollHeight;
  eventCount++;
  $("logCount").textContent = eventCount + " events";
}

function setState(id, state, text) {
  const el = $(id);
  el.className = "state-tag " + state;
  el.textContent = text;
}

$("openBrowser").addEventListener("click", async () => {
  const result = await window.autoGeM.openBrowser();
  if (result.ok) {
    browserReady = true;
    $("browserDot").style.background = "#45b68f";
    addLog({ message: "Persistent GeM Chromium session ready: " + result.profile });
  } else addLog({ level: "ERROR", message: result.error });
});

$("searchForm").addEventListener("submit", async event => {
  event.preventDefault();
  const input = {
    state: $("state").value.trim(),
    cities: $("cities").value.split(",").map(city => city.trim()).filter(Boolean),
    titleRegex: $("titleRegex").value.trim(),
    fromDate: $("fromDate").value.trim(),
    toDate: $("toDate").value.trim()
  };
  for (const value of [input.fromDate, input.toDate]) {
    if (value && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      addLog({ level: "ERROR", message: "Dates must use YYYY-MM-DD." });
      return;
    }
  }
  $("startSearch").disabled = true;
  $("stopSearch").disabled = false;
  setState("runState", "running", "RUNNING");
  setState("locationState", "running", "RUNNING");
  setState("titleState", "running", "RUNNING");
  const result = await window.autoGeM.startSearch(input);
  if (!result.ok) {
    addLog({ level: "ERROR", message: result.error });
    $("startSearch").disabled = false;
    $("stopSearch").disabled = true;
    setState("runState", "error", "ERROR");
  } else addLog({ message: "Both workflows started. Results directory: " + result.outputDir });
});

$("stopSearch").addEventListener("click", async () => {
  await window.autoGeM.stopSearch();
  addLog({ level: "WARN", message: "Stop requested." });
  $("stopSearch").disabled = true;
});

$("continueLocation").addEventListener("click", async () => {
  await window.autoGeM.continueCaptcha("location");
  $("continueLocation").disabled = true;
});
$("continueTitle").addEventListener("click", async () => {
  await window.autoGeM.continueCaptcha("title");
  $("continueTitle").disabled = true;
});
$("openResults").addEventListener("click", () => window.autoGeM.openResults());
$("clearLogs").addEventListener("click", () => {
  logView.innerHTML = '<div class="empty-logs">Log view cleared. The full log remains saved on disk.</div>';
  eventCount = 0;
  $("logCount").textContent = "0 events";
});

window.autoGeM.onLog(addLog);
window.autoGeM.onCaptcha(({ kind, detail }) => {
  addLog({ level: "WARN", message: detail });
  $("captchaText").textContent = detail;
  if (kind === "location") $("continueLocation").disabled = false;
  if (kind === "title") $("continueTitle").disabled = false;
  setState(kind === "location" ? "locationState" : "titleState", "paused", "PAUSED");
});
window.autoGeM.onFinished(({ summary, outputDir }) => {
  $("startSearch").disabled = false;
  $("stopSearch").disabled = true;
  $("locationCount").textContent = summary.location?.unique_bids_count ?? "—";
  $("titleCount").textContent = summary.title?.unique_bids_count ?? "—";
  for (const [kind, item] of Object.entries(summary)) {
    if (item.error) setState(kind + "State", "error", "FAILED");
    else setState(kind + "State", "done", "DONE");
  }
  const hasError = Object.values(summary).some(item => item.error);
  setState("runState", hasError ? "error" : "done", hasError ? "PARTIAL" : "COMPLETED");
  addLog({ message: "Run finished. Output: " + outputDir });
  $("captchaText").textContent = "Run finished. Human verification, if requested, was handled manually.";
});
addLog({ message: "AutoGeM interface loaded. Open the GeM browser to sign in manually." });
