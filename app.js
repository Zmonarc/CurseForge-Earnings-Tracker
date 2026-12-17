/* CurseForge Earnings Tracker */

const KEY = "cf-earnings-tracker-v3";
// European Central Bank daily reference rates, served by Frankfurter (no key needed)
// Rate sources, tried in order: ECB reference rates (Frankfurter, new address), then a backup
const RATE_SOURCES = [
  { name: "ECB via Frankfurter", url: "https://api.frankfurter.dev/v1/latest?base=USD" },
  { name: "Open exchange API", url: "https://open.er-api.com/v6/latest/USD" }
];
const RATE_REFRESH_MS = 10 * 60 * 1000;
const CURRENCIES = ["USD", "PHP", "EUR", "GBP", "JPY", "IDR", "MYR", "SGD", "THB", "VND", "AUD", "CAD", "CHF", "CNY", "HKD", "INR", "KRW", "NZD", "SEK", "NOK"];
const ZERO_DIGITS = ["JPY", "IDR", "KRW", "VND"];
const FALLBACK_RATES = { USD: 1, PHP: 58, EUR: 0.92, GBP: 0.79, JPY: 155, IDR: 16000, MYR: 4.4, SGD: 1.34, THB: 34, VND: 25400, AUD: 1.5, CAD: 1.37, CHF: 0.8, CNY: 7.2, HKD: 7.8, INR: 84, KRW: 1400, NZD: 1.7, SEK: 10.5, NOK: 10.7 };
const THRESH = { maintainShare: 0.15, improveShare: 0.06, declinePct: 0.2 };
// Text reader for screenshots (loaded from jsDelivr, English language data)
const OCR_LANG_PATH = "https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng/4.0.0_best_int";

const GENERATED_DEFAULTS = {
  "2026-12-07": 6.4232, "2026-12-08": 6.4386, "2026-12-09": 6.6578, "2026-12-10": 6.5899,
  "2026-12-11": 6.5273, "2026-12-12": 6.5276, "2026-12-13": 6.4138, "2026-12-14": 6.2472, "2026-12-15": 6.3256
};

let PALETTE = [];

/* ---------- Theme (user colors, saved in this browser) ---------- */
const THEME_KEY = "cf-theme-v1";
const THEME_DEFAULTS = { accent: "#8b5cf6", chart: "#6366f1", positive: "#34d399", negative: "#f43f5e" };
let theme = loadTheme();

function loadTheme() {
  try {
    const t = { ...THEME_DEFAULTS, ...JSON.parse(localStorage.getItem(THEME_KEY) || "{}") };
    t.projects = t.projects || {};
    return t;
  }
  catch (e) { return { ...THEME_DEFAULTS, projects: {} }; }
}
function saveTheme() {
  try { localStorage.setItem(THEME_KEY, JSON.stringify(theme)); } catch (e) {}
}
function hexToHsl(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: s * 100, l: l * 100 };
}
function hslToHex(h, s, l) {
  s /= 100; l /= 100;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => {
    const k = (n + h / 30) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  const hex = (x) => Math.round(x * 255).toString(16).padStart(2, "0");
  return "#" + hex(f(0)) + hex(f(8)) + hex(f(4));
}
// Shades of the chart color, so the charts stay calm and match your pick
function buildPalette(base) {
  const { h, s } = hexToHsl(base);
  const sat = Math.max(40, Math.min(s, 80));
  const out = [];
  for (let i = 0; i < 12; i++) {
    out.push(hslToHex((h + ((i % 3) - 1) * 18 + 360) % 360, sat, 36 + ((i * 9) % 32)));
  }
  return out;
}
function applyTheme() {
  const root = document.documentElement.style;
  root.setProperty("--accent", theme.accent);
  root.setProperty("--accent-2", theme.chart);
  root.setProperty("--green", theme.positive);
  root.setProperty("--rose", theme.negative);
  PALETTE = buildPalette(theme.chart);
}
function syncColorInputs() {
  $("#c-accent").value = theme.accent;
  $("#c-chart").value = theme.chart;
  $("#c-positive").value = theme.positive;
  $("#c-negative").value = theme.negative;
}

const SEED = [
  ["2026-12-12", "Sneak and Grow [Achievement Friendly]", 1.4826],
  ["2026-12-12", "AUTOMATIC TOTEM [ Achievement Friendly ]", 1.1062],
  ["2026-12-12", "Simple Loot Booster", 1.0417],
  ["2026-12-12", "Longer Days [Achievement Friendly]", 0.7253],
  ["2026-12-12", "Hugot Pack", 0.6052],
  ["2026-12-12", "VillageFolk [Achievement Friendly]", 0.5129],
  ["2026-12-12", "Crop Indicator", 0.3947],
  ["2026-12-12", "YouTuber Messages [Achievement Friendly]", 0.3318],
  ["2026-12-12", "Simple XP Booster [Achievement Friendly]", 0.3272],
  ["2026-12-13", "Sneak and Grow [Achievement Friendly]", 1.3893],
  ["2026-12-13", "AUTOMATIC TOTEM [ Achievement Friendly ]", 1.0984],
  ["2026-12-13", "Simple Loot Booster", 1.0381],
  ["2026-12-13", "Longer Days [Achievement Friendly]", 0.7197],
  ["2026-12-13", "Hugot Pack", 0.6035],
  ["2026-12-13", "VillageFolk [Achievement Friendly]", 0.5085],
  ["2026-12-13", "Crop Indicator", 0.3938],
  ["2026-12-13", "YouTuber Messages [Achievement Friendly]", 0.3345],
  ["2026-12-13", "Simple XP Booster [Achievement Friendly]", 0.328]
];

/* ---------- State ---------- */
let state = load();
let fx = { rates: { ...FALLBACK_RATES }, status: "Loading rates…" };
const charts = {};

function defaultState() {
  return {
    entries: SEED.map(([date, project, points]) => ({ id: uid(), date, project, points })),
    redemptions: [],
    chartType: "bar",
    range: "all",
    view: "projects",
    generated: { ...GENERATED_DEFAULTS },
    projectFilter: "all",
    balance: { points: 84, usd: 4.2, asOf: "2026-12-13" },
    currency: "USD"
  };
}
// Two redemptions are the same if they share an order number, or if date and points match
// and (the item matches or one of them was typed by hand without an order number)
function sameRedemption(a, b) {
  if (a.order && b.order) return a.order === b.order;
  return a.date === b.date && a.points === b.points && (a.item === b.item || !a.order || !b.order);
}
// Keeps the first copy of each order number
function dedupeRedemptions(list) {
  const seen = new Set();
  return list.filter((r) => {
    if (!r.order) return true;
    if (seen.has(r.order)) return false;
    seen.add(r.order);
    return true;
  });
}
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "null");
    if (s && Array.isArray(s.entries) && s.balance) {
        s.balance.asOf = s.balance.asOf || "2026-12-13";
        s.redemptions = dedupeRedemptions(Array.isArray(s.redemptions) ? s.redemptions : []);
        s.chartType = s.chartType || "bar";
        s.range = s.range || "all";
        s.view = s.view || "projects";
        s.generated = s.generated || { ...GENERATED_DEFAULTS };
        s.projectFilter = s.projectFilter || "all";
        return s;
      }
  } catch (e) {}
  return defaultState();
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
}

/* ---------- Helpers ---------- */
// "Sneak and Grow [Achievement Friendly]" -> "Sneak and Grow"
function shortName(name) {
  return name.replace(/\s*\[[^\]]*\]\s*/g, " ").replace(/\s+/g, " ").trim();
}
const $ = (sel) => document.querySelector(sel);
function uid() { return Math.random().toString(36).slice(2, 10); }
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dayNum = (iso) => Math.floor(Date.parse(iso + "T00:00:00Z") / 86400000);
const fmtPts = (n) => n.toFixed(4);
const pctText = (n) => (n * 100).toFixed(1) + "%";
function todayISO() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function usdPerPoint() {
  const { points, usd } = state.balance;
  return points > 0 ? usd / points : 0.05;
}
function currentPoints() {
  const { points, asOf } = state.balance;
  const earned = allDates().filter((d) => d > asOf).reduce((s, d) => s + earnedOn(d), 0);
  const spent = state.redemptions
    .filter((r) => r.date > asOf)
    .reduce((s, r) => s + r.points, 0);
  return points + earned - spent;
}
function toDisplay(usd) { return usd * (fx.rates[state.currency] || 1); }
function fmtMoney(usd) {
  const c = state.currency;
  const v = toDisplay(usd);
  const digits = ZERO_DIGITS.includes(c) ? 0 : 2;
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: c, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
  } catch (e) { return c + " " + v.toFixed(digits); }
}

// The second currency (default Philippine peso)
function cur2() { return state.currency2 || "PHP"; }
function rateFor(code) { return fx.rates[code] || FALLBACK_RATES[code] || 1; }

// Second-currency amount for a USD value, e.g. ₱275.40
function fmtPeso(usd) {
  const c = cur2();
  const digits = ZERO_DIGITS.includes(c) ? 0 : 2;
  const locale = c === "PHP" ? "en-PH" : undefined;
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency: c, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(usd * rateFor(c));
  } catch (e) { return c + " " + (usd * rateFor(c)).toFixed(digits); }
}

/* ---------- Import parsing ---------- */
const SKIP_WORDS = ["project", "download points", "summary", "transaction", "points", "value", "status", "date"];

function cleanText(line) {
  return line.replace(/\[(.+?)\]\(https?:\/\/[^)\s]+\)/g, "$1").replace(/^["']|["']$/g, "").replace(/\u00a0/g, " ").trim();
}

const DATE_PATTERN = /(\d{4})-(\d{2})-(\d{2})|(\d{1,2})\/(\d{1,2})\/(\d{4})/;

// "2026-12-13" or "12/13/2026" -> "2026-12-13"
function dateFromText(text) {
  const m = text.match(DATE_PATTERN);
  if (!m) return null;
  if (m[1]) return `${m[1]}-${m[2]}-${m[3]}`;
  return `${m[6]}-${m[4].padStart(2, "0")}-${m[5].padStart(2, "0")}`;
}

// Reads "Points generated" lists: a date line followed by its total (or the total on the same line)
function parseGeneratedTotals(text) {
  const totals = {};
  let pendingDate = null;
  for (const raw of text.split(/\r\n|\r|\n/)) {
    const line = cleanText(raw);
    const prev = pendingDate;
    pendingDate = null;
    if (!line) continue;
    const d = dateFromText(line);
    if (d) {
      const tail = line.match(/(-?\d+\.\d+)\s*$/);
      if (tail) totals[d] = parseFloat(tail[1]);
      else pendingDate = d;
      continue;
    }
    if (prev && /^\d+(\.\d+)?$/.test(line)) totals[prev] = parseFloat(line);
  }
  return totals;
}

const REDEEM_STATUS = ["fulfilled", "placed", "pending", "cancelled", "canceled", "failed", "refunded"];

// Reads redemption rows: reward name, value, status, date, "-195", order number
function parseRedemptions(text) {
  const lines = text.split(/\r\n|\r|\n/).map(cleanText).filter(Boolean);
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const date = dateFromText(lines[i]);
    if (!date || !/^-\d+(\.\d+)?$/.test(lines[i + 1] || "")) continue;
    const points = Math.abs(parseFloat(lines[i + 1]));
    const orderLine = lines[i + 2] || "";
    const order = /^\d{4,}$/.test(orderLine) ? orderLine : null;
    let name = null, value = null, status = null;
    for (let j = i - 1; j >= Math.max(0, i - 6); j--) {
      const l = lines[j];
      const word = l.toLowerCase().replace(/[^a-z]/g, "");
      if (!status && REDEEM_STATUS.includes(word)) { status = word; continue; }
      if (!value && /^\$[\d.,]+$/.test(l)) value = l;
      else if (!name && /^[A-Za-z][A-Za-z &'.-]*$/.test(l) && !REDEEM_STATUS.includes(l.toLowerCase()) && !isSkipLine(l)) name = l;
      if (name && value) break;
    }
    // Only successful redemptions count; "Placed", "Pending", "Cancelled" etc. are skipped
    if (status && status !== "fulfilled") continue;
    const item = name ? (value ? `${name} ${value}` : name) : "Redemption";
    out.push({ date, points, item, order });
  }
  return out;
}

function isSkipLine(name) {
  const s = name.toLowerCase();
  return SKIP_WORDS.includes(s) || s.startsWith("points generated");
}

// Reads any mix of: date header lines, "Name<tab>points", "Name, points", "date, name, points", or name/number on separate lines
function parseTransactions(text, defaultDate) {
  const rows = [];
  let date = defaultDate;
  let pending = null;
  for (const raw of text.split(/\r\n|\r|\n/)) {
    const line = cleanText(raw);
    if (!line) continue;

    // Full row with its own date: 2026-12-13, Hugot Pack, 0.6035
    const csv = line.match(/^(\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4})\s*[\t,|]\s*(.+?)\s*[\t,|]\s*(-?\d+(?:\.\d+)?)$/);
    if (csv) {
      const name = csv[2].trim();
      if (name && !isSkipLine(name)) rows.push({ date: dateFromText(csv[1]), name, points: parseFloat(csv[3]) });
      pending = null;
      continue;
    }

    // Day header, e.g. "Points generated 12/12/2026, 1:28:55 PM 6.5276": sets the date for the rows below it
    const headerDate = dateFromText(line);
    if (headerDate) {
      date = headerDate;
      pending = null;
      continue;
    }

    if (/^-?\d+(\.\d+)?$/.test(line)) {
      if (pending) rows.push({ date, name: pending, points: parseFloat(line) });
      pending = null;
      continue;
    }

    const m = line.match(/^(.*?)\s*[\t,|]\s*(-?\d+(?:\.\d+)?)$/) || line.match(/^(.*\D)\s+(-?\d+(?:\.\d+)?)$/);
    if (m) {
      const name = m[1].trim();
      if (name && !isSkipLine(name)) rows.push({ date, name, points: parseFloat(m[2]) });
      pending = null;
      continue;
    }

    pending = isSkipLine(line) ? null : line;
  }
  return rows.filter((r) => r.date);
}

// Adds a row, or replaces the points if the same project already has a row for that date
function upsertEntry(date, project, points) {
  const name = project.trim();
  const key = name.toLowerCase();
  const existing = state.entries.find((e) => e.date === date && e.project.trim().toLowerCase() === key);
  if (existing) {
    existing.points = points;
    return "updated";
  }
  state.entries.push({ id: uid(), date, project: name, points });
  return "added";
}

/* ---------- Per-project color ---------- */
let lastAnalysis = null;
let lastMainAnalysis = null;

function pickProjectColor(name) {
  const picker = $("#proj-picker");
  picker.dataset.name = name;
  picker.value = colorFor(name);
  picker.click();
}

// Clicking a legend item opens the color picker for that project
function onLegendPick(key, item) {
  const a = key === "daily" ? lastMainAnalysis : lastAnalysis;
  if (!a) return;
  let p = null;
  if (key === "share") p = a.projects[item.index];
  if (key === "daily" && state.chartType === "pie") p = a.projects[item.index];
  if (key === "daily" && state.chartType === "scatter") p = a.projects[item.datasetIndex];
  if (p) pickProjectColor(p.name);
}

/* ---------- Analysis ---------- */
function recommend(share, change) {
  const pct = pctText(share);
  if (share >= THRESH.maintainShare) {
    return {
      tag: "Maintain", cls: "maintain",
      reason: `Top earner: ${pct} of your points.`,
      next: "Keep updates regular, reply to comments, and add a changelog entry for each release."
    };
  }
  if (change !== null && change <= -THRESH.declinePct) {
    return {
      tag: "Improve", cls: "improve",
      reason: `Down ${Math.abs(change * 100).toFixed(0)}% since the day before.`,
      next: "Check for reported bugs or outdated info, fix them, update the description, and post a changelog."
    };
  }
  if (share < THRESH.improveShare) {
    return {
      tag: "Improve", cls: "improve",
      reason: `Only ${pct} of your points.`,
      next: "Make the page easier to choose: a clearer title, a fresh thumbnail or screenshot, and a short feature list."
    };
  }
  return {
    tag: "Focus", cls: "focus",
    reason: `Steady at ${pct} of your points.`,
    next: "Promote it on your social channels or add one small feature to lift its share toward 15%."
  };
}

function analyze(entries = state.entries, window = null) {
  const totalPts = entries.reduce((s, e) => s + e.points, 0);
  const dayMap = {};
  const projMap = {};
  for (const e of entries) {
    dayMap[e.date] = (dayMap[e.date] || 0) + e.points;
    if (!projMap[e.project]) projMap[e.project] = { name: e.project, total: 0, byDay: {} };
    const p = projMap[e.project];
    p.total += e.points;
    p.byDay[e.date] = (p.byDay[e.date] || 0) + e.points;
  }

  const days = Object.keys(dayMap).sort();
  const latestDate = days.length ? days[days.length - 1] : null;
  const prevDate = days.length > 1 ? days[days.length - 2] : null;
  const latestTotal = latestDate ? dayMap[latestDate] : 0;
  const prevTotal = prevDate ? dayMap[prevDate] : 0;

  const projects = Object.values(projMap).map((p) => {
    const share = totalPts ? p.total / totalPts : 0;
    const avg = p.total / Object.keys(p.byDay).length;
    const today = latestDate ? p.byDay[latestDate] || 0 : 0;
    const yesterday = prevDate ? p.byDay[prevDate] || 0 : 0;
    const change = yesterday > 0 ? (today - yesterday) / yesterday : null;
    return { name: p.name, total: p.total, byDay: p.byDay, share, avg, today, yesterday, change, ...recommend(share, change) };
  }).sort((a, b) => b.total - a.total);

  return {
    totalPts, projects, latestDate, prevDate, latestTotal, prevTotal,
    latestChange: prevTotal > 0 ? (latestTotal - prevTotal) / prevTotal : null,
    days: days.map((d) => [d, dayMap[d]]),
    dayMap,
    entries,
    window: window || (days.length ? { start: days[0], end: days[days.length - 1] } : null)
  };
}

function focusSummary(a) {
  if (!a.projects.length) return "Add transactions to see what to maintain, improve, and focus on.";
  const list = (arr) => arr.slice(0, 3).map((p) => esc(shortName(p.name))).join(", ") + (arr.length > 3 ? ` +${arr.length - 3} more` : "");
  const maintain = a.projects.filter((p) => p.tag === "Maintain");
  const improve = a.projects.filter((p) => p.tag === "Improve").sort((x, y) => x.share - y.share);
  const focus = a.projects.filter((p) => p.tag === "Focus");
  const lines = [];
  if (maintain.length) lines.push(`<strong>Maintain</strong> ${list(maintain)}: keep updates and changelogs regular.`);
  if (improve.length) lines.push(`<strong>Improve</strong> ${list(improve)}. Start with ${esc(shortName(improve[0].name))}: ${improve[0].reason} ${improve[0].next}`);
  if (focus.length) lines.push(`<strong>Focus</strong> ${list(focus)}: promote these to grow their share.`);
  return lines.join("<br>");
}

function dayChangeText(change, a) {
  if (change === null) return "";
  return `${change >= 0 ? "▲ +" : "▼ "}${Math.abs(change * 100).toFixed(1)}% vs ${a.prevDate}`;
}

/* ---------- Rendering ---------- */
function card(label, value, sub) {
  return `<div class="stat"><span class="label">${label}</span><strong>${value}</strong><small>${sub}</small></div>`;
}

function renderStats(a) {
  const upp = usdPerPoint();
  const cur = currentPoints();
  const { asOf } = state.balance;
  const dates = allDates();
  const latestD = dates.length ? dates[dates.length - 1] : null;
  const prevD = dates.length > 1 ? dates[dates.length - 2] : null;
  const latestVal = latestD ? netOn(latestD) : 0;
  const prevVal = prevD ? netOn(prevD) : 0;
  const latestChange = prevVal > 0 ? (latestVal - prevVal) / prevVal : null;
  const earnedAll = dates.reduce((s, d) => s + earnedOn(d), 0);
  const redeemed = state.redemptions.reduce((s, r) => s + r.points, 0);
  const netAll = earnedAll - redeemed;
  const changeSub = latestChange === null
    ? (latestD || "—")
    : `${latestChange >= 0 ? "▲ +" : "▼ "}${Math.abs(latestChange * 100).toFixed(1)}% vs ${prevD}`;
  $("#stats").innerHTML = [
    card("Total points", fmtPts(netAll), `${fmtPts(earnedAll)} earned − ${fmtPts(redeemed)} redeemed`),
    card("Total value", fmtMoney(netAll * upp), `${fmtPeso(netAll * upp)} · after redemptions`),
    card(`Latest day · ${latestD || "—"}`, fmtPts(latestVal), `${fmtMoney(latestVal * upp)} · ${changeSub}`),
    card("Days tracked", dates.length, dates.length ? `${dates[0]} to ${dates[dates.length - 1]}` : "No data"),
    card("Redeemed", fmtPts(redeemed), `${state.redemptions.length} redemption(s)`)
  ].join("");
}


function changeHtml(p) {
  if (p.change === null) {
    return p.today > 0 && p.yesterday === 0 ? `<span class="trend-up">New</span>` : `<span class="trend-flat">—</span>`;
  }
  const up = p.change >= 0;
  return `<span class="${up ? "trend-up" : "trend-down"}">${up ? "▲ +" : "▼ "}${Math.abs(p.change * 100).toFixed(1)}%</span>`;
}

function renderFocus(a) {
  $("#focus").innerHTML = focusSummary(a);
}

function renderProjects(a) {
  const upp = usdPerPoint();
  const head = `<thead><tr>
    <th>Project</th><th class="num">Points</th><th class="num">Value</th><th>Share</th>
    <th class="num">Avg / day</th><th class="num">Latest day</th><th>Day change</th><th>Action</th><th>Why &amp; what to do</th>
  </tr></thead>`;
  const rows = a.projects.map((p) => `
    <tr>
      <td class="name"><button class="proj-btn" data-pick="${esc(p.name)}" type="button" title="Click to change this project's color"><span class="dot" style="background:${colorFor(p.name)}"></span>${esc(p.name)}</button></td>
      <td class="num">${fmtPts(p.total)}</td>
      <td class="num">${fmtMoney(p.total * upp)}</td>
      <td>${pctText(p.share)}<div class="bar"><span style="width:${(p.share * 100).toFixed(1)}%"></span></div></td>
      <td class="num">${fmtPts(p.avg)}</td>
      <td class="num">${fmtPts(p.today)}</td>
      <td>${changeHtml(p)}</td>
      <td><span class="badge ${p.cls}">${p.tag}</span></td>
      <td class="note"><strong>${esc(p.reason)}</strong><br>${esc(p.next)}</td>
    </tr>`).join("");
  $("#projects").innerHTML = head + `<tbody>${rows || `<tr><td class="empty" colspan="9">No data yet. Add points above.</td></tr>`}</tbody>`;
}

function renderEntries() {
  const upp = usdPerPoint();
  const query = ($("#entry-search").value || "").trim().toLowerCase();
  const sorted = [...state.entries]
    .filter((e) => !query || e.project.toLowerCase().includes(query))
    .sort((a, b) => b.date.localeCompare(a.date) || a.project.localeCompare(b.project));
  const head = `<thead><tr><th>Date</th><th>Project</th><th class="num">Points</th><th class="num">Value</th><th></th></tr></thead>`;
  const rows = sorted.map((e) => `
    <tr>
      <td>${e.date}</td>
      <td class="name">${esc(e.project)}</td>
      <td class="num">${fmtPts(e.points)}</td>
      <td class="num">${fmtMoney(e.points * upp)}</td>
      <td><button class="btn small danger" data-del="${e.id}" type="button">Delete</button></td>
    </tr>`).join("");
  $("#entries").innerHTML = head + `<tbody>${rows || `<tr><td class="empty" colspan="5">${query ? "No matches." : "No transactions yet."}</td></tr>`}</tbody>`;
}

function renderRedemptions() {
  const upp = usdPerPoint();
  const sorted = [...state.redemptions].sort((a, b) => b.date.localeCompare(a.date));
  const head = `<thead><tr><th>Date</th><th>Reward</th><th class="num">Points</th><th class="num">Value</th><th></th></tr></thead>`;
  const rows = sorted.map((r) => `
    <tr>
      <td>${r.date}</td>
      <td class="name">${esc(r.item)}</td>
      <td class="num">${fmtPts(r.points)}</td>
      <td class="num">${fmtMoney(r.points * upp)}</td>
      <td><button class="btn small danger" data-redeem-del="${r.id}" type="button">Delete</button></td>
    </tr>`).join("");
  $("#redemptions").innerHTML = head + `<tbody>${rows || `<tr><td class="empty" colspan="5">No redemptions yet.</td></tr>`}</tbody>`;
}

function renderProjectFilter() {
  const sel = $("#project-filter");
  const names = [...new Set(state.entries.map((e) => e.project))].sort();
  sel.innerHTML = `<option value="all">All projects</option>` + names.map((n) => `<option value="${esc(n)}">${esc(shortName(n))}</option>`).join("");
  if (!names.includes(state.projectFilter)) state.projectFilter = "all";
  sel.value = state.projectFilter;
  sel.disabled = state.view === "generated";
}

function renderGenerated() {
  const tracked = analyze(state.entries).dayMap;
  const redeemedOn = {};
  state.redemptions.forEach((r) => { redeemedOn[r.date] = (redeemedOn[r.date] || 0) + r.points; });
  const dates = [...new Set([...Object.keys(state.generated), ...Object.keys(tracked), ...Object.keys(redeemedOn)])].sort().reverse();
  const head = `<thead><tr><th>Date</th><th class="num">CurseForge points</th><th class="num">Redeemed</th><th class="num">From projects</th><th class="num">Difference</th><th></th></tr></thead>`;
  const rows = dates.map((d) => {
    const gen = state.generated[d];
    const trk = tracked[d] || 0;
    const red = redeemedOn[d] || 0;
    const diff = gen === undefined ? null : gen - trk;
    const diffHtml = diff === null
      ? `<span class="trend-flat">—</span>`
      : `<span class="${Math.abs(diff) < 0.00005 ? "trend-flat" : diff > 0 ? "trend-up" : "trend-down"}">${diff >= 0 ? "+" : ""}${diff.toFixed(4)}</span>`;
    return `
    <tr>
      <td>${d}</td>
      <td class="num"><strong>${gen === undefined ? "—" : fmtPts(gen)}</strong></td>
      <td class="num">${red ? `<span class="trend-down">−${fmtPts(red)}</span>` : `<span class="trend-flat">—</span>`}</td>
      <td class="num">${trk ? fmtPts(trk) : "—"}</td>
      <td class="num">${diffHtml}</td>
      <td>${gen === undefined ? "" : `<button class="btn small danger" data-gen-del="${d}" type="button">Delete</button>`}</td>
    </tr>`;
  }).join("");
  $("#generated-log").innerHTML = head + `<tbody>${rows || `<tr><td class="empty" colspan="6">No days yet. Add one below.</td></tr>`}</tbody>`;
}

function renderCurrency() {
  const opts = CURRENCIES.map((c) => `<option value="${c}">${c}</option>`).join("");
  const s1 = $("#currency"), s2 = $("#currency2");
  if (!s1.options.length) s1.innerHTML = opts;
  if (!s2.options.length) s2.innerHTML = opts;
  s1.value = state.currency;
  s2.value = cur2();
}

function renderStatus() {
  $("#rate-status").textContent = fx.status;
  $("#rate-hint").textContent = `Conversion: 1 point = $${usdPerPoint().toFixed(4)} USD = ${fmtPeso(usdPerPoint())} · 1 USD = ${rateFor(cur2()).toFixed(2)} ${cur2()}`;
}

function upsertChart(key, canvasId, config) {
  if (typeof Chart === "undefined") return;
  const legend = config.options && config.options.plugins && config.options.plugins.legend;
  if (legend) legend.onClick = (e, item) => onLegendPick(key, item);
  if (charts[key]) charts[key].destroy();
  charts[key] = new Chart(document.getElementById(canvasId), config);
}

// Same project always gets the same color, on every chart
function colorFor(name) {
  if (theme.projects && theme.projects[name]) return theme.projects[name];
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

function fmtDisplay(v, digits = 2) {
  const c = state.currency;
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: c, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
  } catch (e) { return c + " " + v.toFixed(digits); }
}

const centerTotalPlugin = {
  id: "centerTotal",
  afterDraw(chart) {
    const { ctx, chartArea, config } = chart;
    if (!chartArea) return;
    const total = config.options.plugins.centerTotal || 0;
    const x = (chartArea.left + chartArea.right) / 2;
    const y = (chartArea.top + chartArea.bottom) / 2;
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#e5e7eb";
    ctx.font = "700 20px Inter, system-ui, sans-serif";
    ctx.fillText(total.toFixed(2), x, y - 8);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "500 12px Inter, system-ui, sans-serif";
    ctx.fillText("total points", x, y + 14);
    ctx.restore();
  }
};

const dayTotalsPlugin = {
  id: "dayTotals",
  afterDatasetsDraw(chart) {
    const { ctx } = chart;
    const bars = chart.data.datasets
      .map((ds, i) => ({ ds, i }))
      .filter((o) => o.ds.type !== "line" && (o.ds.yAxisID || "y") === "y");
    if (!bars.length) return;
    const topMeta = chart.getDatasetMeta(bars[bars.length - 1].i);
    chart.data.labels.forEach((_, x) => {
      const el = topMeta.data[x];
      if (!el) return;
      const sum = bars.reduce((s, o) => s + (o.ds.data[x] || 0), 0);
      ctx.save();
      ctx.textAlign = "center";
      ctx.fillStyle = "#f8fafc";
      ctx.font = "600 12px Inter, system-ui, sans-serif";
      ctx.fillText(sum.toFixed(4) + " pts", el.x, el.y - 8);
      ctx.restore();
    });
  }
};

/* ---------- Main chart (selectable type) ---------- */
const CHART_TITLES = {
  bar: "Total points per project",
  line: "Daily total points",
  area: "Cumulative points over time",
  pie: "Share of points (top 6)",
  histogram: "Distribution of point amounts",
  scatter: "Latest day vs previous day",
  box: "Daily spread per project"
};

function quartiles(values) {
  const s = [...values].sort((x, y) => x - y);
  const q = (p) => {
    const pos = (s.length - 1) * p, lo = Math.floor(pos), hi = Math.ceil(pos);
    return s[lo] + (s[hi] - s[lo]) * (pos - lo);
  };
  return { min: s[0], q1: q(0.25), med: q(0.5), q3: q(0.75), max: s[s.length - 1] };
}

// Draws one box (Q1 to Q3, median line, whiskers to min and max) per project
const boxPlotPlugin = {
  id: "boxPlot",
  afterDatasetsDraw(chart) {
    const boxes = chart.options.plugins.boxData || [];
    if (!boxes.length) return;
    const { ctx, scales: { x, y } } = chart;
    const half = Math.min(26, (x.width / boxes.length) * 0.22);
    ctx.save();
    ctx.lineWidth = 2;
    boxes.forEach((b, i) => {
      const cx = x.getPixelForValue(i);
      const yMin = y.getPixelForValue(b.min), yMax = y.getPixelForValue(b.max);
      const yQ1 = y.getPixelForValue(b.q1), yQ3 = y.getPixelForValue(b.q3), yMed = y.getPixelForValue(b.med);
      ctx.strokeStyle = b.color;
      ctx.fillStyle = b.color + "45";
      ctx.beginPath(); ctx.moveTo(cx, yMax); ctx.lineTo(cx, yQ3); ctx.moveTo(cx, yQ1); ctx.lineTo(cx, yMin); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - half / 2, yMax); ctx.lineTo(cx + half / 2, yMax); ctx.moveTo(cx - half / 2, yMin); ctx.lineTo(cx + half / 2, yMin); ctx.stroke();
      ctx.fillRect(cx - half, yQ3, half * 2, yQ1 - yQ3);
      ctx.strokeRect(cx - half, yQ3, half * 2, yQ1 - yQ3);
      ctx.beginPath(); ctx.moveTo(cx - half, yMed); ctx.lineTo(cx + half, yMed); ctx.stroke();
    });
    ctx.restore();
  }
};

// Every date with a CurseForge total or a project row
function allDates() {
  return [...new Set([...Object.keys(state.generated), ...state.entries.map((e) => e.date)])].sort();
}
function sumEntriesOn(iso) {
  return state.entries.filter((e) => e.date === iso).reduce((s, e) => s + e.points, 0);
}
// Points generated on a day: the CurseForge total when entered, else the project rows
function earnedOn(iso) {
  return state.generated[iso] !== undefined ? state.generated[iso] : sumEntriesOn(iso);
}
// Totals are used unless one specific project is selected
function usesTotals() {
  return state.view === "generated" || !state.projectFilter || state.projectFilter === "all";
}
function isoFromDayNum(n) {
  return new Date(n * 86400000).toISOString().slice(0, 10);
}

// Analysis for the selected date range (charts only; cards and tables stay full)
function scopedAnalysis() {
  const range = state.range || "all";
  const totals = usesTotals();
  let entries = state.entries;
  if (!totals) entries = entries.filter((e) => e.project === state.projectFilter);
  const dates = allDates();
  if (!dates.length) return analyze([], null);
  const first = dates[0], last = dates[dates.length - 1];
  if (range === "all") return analyze(entries, { start: first, end: last });
  const days = parseInt(range, 10);
  const cutoff = dayNum(last) - days + 1;
  return analyze(entries.filter((e) => dayNum(e.date) >= cutoff), { start: isoFromDayNum(cutoff), end: last });
}

// Every day in the window, including days with no records (shown as 0)
function dayRange(a) {
  if (!a.window) return [];
  const totals = usesTotals();
  const out = [];
  for (let n = dayNum(a.window.start); n <= dayNum(a.window.end); n++) {
    const iso = isoFromDayNum(n);
    out.push({ date: iso, total: totals ? earnedOn(iso) : (a.dayMap[iso] || 0) });
  }
  return out;
}

function renderMainChart() {
  const a = scopedAnalysis();
  lastMainAnalysis = a;
  const series = dayRange(a);
  const generated = state.view === "generated";
  const type = generated && ["pie", "scatter", "box"].includes(state.chartType) ? "bar" : (state.chartType || "bar");
  const upp = usdPerPoint(), cur = state.currency;
  const title = { display: true, text: generated && (type === "bar" || type === "line") ? "Points generated per day" : generated && type === "area" ? "Cumulative points generated" : CHART_TITLES[type] };
  const legendBottom = { position: "bottom", labels: { boxWidth: 10, usePointStyle: true } };
  const axisTitle = (t) => ({ display: true, text: t });
  const names = a.projects.map((p) => shortName(p.name));
  const colors = a.projects.map((p) => colorFor(p.name));
  const dayLabels = series.map((d) => d.date);
  const dayTotals = series.map((d) => +d.total.toFixed(4));
  let config;

  if (type === "bar" && generated) {
    config = {
      type: "bar",
      data: { labels: dayLabels, datasets: [{ label: "Points generated", data: dayTotals, backgroundColor: theme.accent, borderRadius: 6 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { title, legend: { display: false } }, scales: { y: { title: axisTitle("Points") } } }
    };
  } else if (type === "bar") {
    config = {
      type: "bar",
      data: { labels: names, datasets: [{ label: "Total points", data: a.projects.map((p) => +p.total.toFixed(4)), backgroundColor: colors, borderRadius: 6 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { title, legend: { display: false } }, scales: { y: { title: axisTitle("Points") } } }
    };
  } else if (type === "line" || type === "area") {
    let running = 0;
    const cumulative = dayTotals.map((v) => { running += v; return +running.toFixed(4); });
    const isArea = type === "area";
    const datasets = [{
      label: isArea ? "Cumulative points" : "Total points",
      data: isArea ? cumulative : dayTotals,
      borderColor: theme.accent,
      backgroundColor: theme.accent + "40",
      fill: isArea,
      tension: 0.35,
      pointRadius: 5,
      pointBackgroundColor: theme.accent,
      yAxisID: "y"
    }];
    const scales = { y: { title: axisTitle("Points") } };
    if (!isArea) {
      datasets.push({
        label: `Value (${cur})`,
        data: series.map((d) => +toDisplay(d.total * upp).toFixed(2)),
        borderColor: "#f8fafc", backgroundColor: "#f8fafc", tension: 0.35, pointRadius: 4, yAxisID: "y1"
      });
      scales.y1 = { position: "right", grid: { drawOnChartArea: false }, title: axisTitle(cur) };
    }
    config = {
      type: "line",
      data: { labels: dayLabels, datasets },
      options: { responsive: true, maintainAspectRatio: false, interaction: { mode: "index", intersect: false }, plugins: { title, legend: legendBottom }, scales }
    };
  } else if (type === "pie") {
    const top = a.projects.slice(0, 6);
    const rest = a.projects.slice(6).reduce((s, p) => s + p.total, 0);
    config = {
      type: "pie",
      data: {
        labels: top.map((p) => shortName(p.name)).concat(rest > 0 ? ["Others"] : []),
        datasets: [{
          data: top.map((p) => +p.total.toFixed(4)).concat(rest > 0 ? [+rest.toFixed(4)] : []),
          backgroundColor: top.map((p) => colorFor(p.name)).concat(rest > 0 ? ["#64748b"] : []),
          borderColor: "#0d1322", borderWidth: 2
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          title, legend: legendBottom,
          tooltip: { callbacks: { label: (ctx) => ` ${ctx.label}: ${ctx.parsed.toFixed(4)} pts (${(ctx.parsed / a.totalPts * 100).toFixed(1)}%)` } }
        }
      }
    };
  } else if (type === "histogram") {
    const values = a.entries.map((e) => e.points);
    const maxV = Math.max(0.1, ...values);
    const bins = Math.max(1, Math.ceil(maxV * 10));
    const counts = new Array(bins).fill(0);
    values.forEach((v) => { counts[Math.min(bins - 1, Math.floor(v * 10))] += 1; });
    config = {
      type: "bar",
      data: {
        labels: counts.map((_, i) => `${(i / 10).toFixed(1)}–${((i + 1) / 10).toFixed(1)}`),
        datasets: [{ label: "Entries", data: counts, backgroundColor: theme.accent, borderColor: "#0d1322", borderWidth: 1, barPercentage: 1, categoryPercentage: 1 }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { title, legend: { display: false } },
        scales: {
          x: { title: axisTitle("Points per entry (0.1 steps)"), ticks: { maxRotation: 0, autoSkip: true } },
          y: { title: axisTitle("Entries"), ticks: { precision: 0 } }
        }
      }
    };
  } else if (type === "scatter") {
    config = {
      type: "scatter",
      data: {
        datasets: a.projects.map((p) => ({
          label: shortName(p.name),
          data: [{ x: +p.yesterday.toFixed(4), y: +p.today.toFixed(4) }],
          backgroundColor: colorFor(p.name),
          pointRadius: 8,
          pointHoverRadius: 10
        }))
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          title: { display: true, text: a.prevDate ? CHART_TITLES.scatter : "Scatter needs two days of data" },
          legend: legendBottom,
          tooltip: { callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${ctx.parsed.x.toFixed(4)} → ${ctx.parsed.y.toFixed(4)} pts` } }
        },
        scales: {
          x: { title: axisTitle(`Previous day (${a.prevDate || "—"})`) },
          y: { title: axisTitle(`Latest day (${a.latestDate || "—"})`) }
        }
      }
    };
  } else if (type === "box") {
    const boxes = a.projects.map((p) => ({ ...quartiles(Object.values(p.byDay)), color: colorFor(p.name) }));
    config = {
      type: "bar",
      data: { labels: names, datasets: [{ data: boxes.map((b) => b.max), backgroundColor: "transparent", borderWidth: 0 }] },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { title, legend: { display: false }, boxData: boxes },
        scales: { y: { beginAtZero: true, title: axisTitle("Points per day") } }
      },
      plugins: [boxPlotPlugin]
    };
  }

  upsertChart("daily", "dailyChart", config);
}

function renderCharts(a) {
  lastAnalysis = a;
  if (typeof Chart === "undefined") return;
  const upp = usdPerPoint();
  const cur = state.currency;
  const labels = a.days.map((d) => d[0]);

  renderMainChart(a);

  // 2. Projects: latest day vs previous day
  upsertChart("projects", "projectChart", {
    type: "bar",
    data: {
      labels: a.projects.map((p) => shortName(p.name)),
      datasets: [
        { label: a.latestDate || "Latest day", data: a.projects.map((p) => +p.today.toFixed(4)), backgroundColor: theme.accent, borderRadius: 4 },
        { label: a.prevDate || "Previous day", data: a.projects.map((p) => +p.yesterday.toFixed(4)), backgroundColor: "rgba(148,163,184,0.45)", borderRadius: 4 }
      ]
    },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        title: { display: true, text: "Latest day vs the day before" },
        legend: { position: "bottom", labels: { boxWidth: 12 } },
        tooltip: { callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${ctx.parsed.x.toFixed(4)} pts` } }
      },
      scales: {
        x: { title: { display: true, text: "Points" }, grid: { color: "rgba(255,255,255,0.05)" } },
        y: { grid: { display: false } }
      }
    }
  });

  // 3. Share of total points, with total in the center
  upsertChart("share", "shareChart", {
    type: "doughnut",
    data: {
      labels: a.projects.map((p) => shortName(p.name)),
      datasets: [{ data: a.projects.map((p) => +p.total.toFixed(4)), backgroundColor: a.projects.map((p) => colorFor(p.name)), borderColor: "#0f172a", borderWidth: 2 }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "62%",
      centerTotal: a.totalPts,
      plugins: {
        title: { display: true, text: "Share of total points" },
        legend: { position: "bottom", labels: { boxWidth: 10, usePointStyle: true } },
        tooltip: {
          callbacks: {
            label: (ctx) => ` ${ctx.label}: ${ctx.parsed.toFixed(4)} pts (${(ctx.parsed / a.totalPts * 100).toFixed(1)}%)`
          }
        },
        centerTotal: a.totalPts
      }
    },
    plugins: [centerTotalPlugin]
  });
}

function redeemedOnDay(iso) {
  return state.redemptions.filter((r) => r.date === iso).reduce((s, r) => s + r.points, 0);
}
function netOn(iso) {
  return earnedOn(iso) - redeemedOnDay(iso);
}
function renderDailyTotals() {
  const upp = usdPerPoint();
  const head = `<thead><tr><th>Date</th><th class="num">Total points</th><th class="num">Redeemed</th><th class="num">Value</th><th class="num">Projects</th><th>Change vs previous day</th></tr></thead>`;
  const dates = [...new Set([...allDates(), ...state.redemptions.map((r) => r.date)])].sort().reverse();
  const rows = dates.map((date, i) => {
    const pts = netOn(date);
    const red = redeemedOnDay(date);
    const prev = dates[i + 1];
    const prevPts = prev ? netOn(prev) : 0;
    let change = "—";
    if (prev && prevPts > 0) {
      const c = (pts - prevPts) / prevPts;
      change = `<span class="${c >= 0 ? "trend-up" : "trend-down"}">${c >= 0 ? "▲ +" : "▼ "}${Math.abs(c * 100).toFixed(1)}%</span>`;
    }
    const projects = new Set(state.entries.filter((e) => e.date === date).map((e) => e.project)).size;
    return `<tr>
      <td>${date}</td>
      <td class="num"><strong>${fmtPts(pts)}</strong></td>
      <td class="num">${red ? `<span class="trend-down">−${fmtPts(red)}</span>` : `<span class="trend-flat">—</span>`}</td>
      <td class="num">${fmtMoney(pts * upp)}<br><small class="trend-flat">${fmtPeso(pts * upp)}</small></td>
      <td class="num">${projects}</td>
      <td>${change}</td>
    </tr>`;
  }).join("");
  $("#daily-totals").innerHTML = head + `<tbody>${rows || `<tr><td class="empty" colspan="6">No data yet.</td></tr>`}</tbody>`;
}


function renderAll() {
  const a = analyze();
  renderCurrency();
  renderProjectFilter();
  renderStatus();
  renderStats(a);
  renderFocus(a);
  renderDailyTotals();
  renderProjects(a);
  renderEntries();
  renderRedemptions();
  renderGenerated();
  renderCharts(a);
}

/* ---------- Live rates ---------- */
async function fetchRates(source) {
  const res = await fetch(source.url, { cache: "no-store" });
  if (!res.ok) throw new Error("HTTP " + res.status);
  const json = await res.json();
  if (!json.rates) throw new Error("no rates in response");
  if (json.result && json.result !== "success") throw new Error("source reported an error");
  const date = json.date || new Date((json.time_last_update_unix || Date.now() / 1000) * 1000).toISOString().slice(0, 10);
  return { rates: { ...FALLBACK_RATES, ...json.rates, USD: 1 }, date };
}

async function refreshRates() {
  fx.status = "Updating rates…";
  renderStatus();
  const problems = [];
  for (const source of RATE_SOURCES) {
    try {
      const got = await fetchRates(source);
      fx = { rates: got.rates, status: `Live · ${source.name}, ${got.date}` };
      renderAll();
      return;
    } catch (e) {
      problems.push(`${source.name}: ${e.message}`);
    }
  }
  fx.status = "Offline · approximate rates (" + problems.join("; ") + ")";
  renderAll();
}

/* ---------- Events ---------- */
function bindEvents() {
  $("#entry-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const date = $("#f-date").value || todayISO();
    const project = $("#f-project").value.trim();
    const points = parseFloat($("#f-points").value);
    if (!project || !isFinite(points)) return;
    const result = upsertEntry(date, project, points);
    save();
    $("#f-project").value = "";
    $("#f-points").value = "";
    renderAll();
    $("#import-result").textContent = `${result === "updated" ? "Updated" : "Added"} ${project} for ${date}.`;
  });

  $("#import-btn").addEventListener("click", () => {
    const text = $("#import-text").value;
    if (!text.trim()) {
      $("#import-result").textContent = "Paste the records into the box first.";
      return;
    }
    const fallback = $("#import-date").value || todayISO();
    const totals = parseGeneratedTotals(text);
    const totalDays = Object.keys(totals).length;
    const rows = parseTransactions(text, fallback);
    const redeems = parseRedemptions(text);
    if (!rows.length && !totalDays && !redeems.length) {
      $("#import-result").textContent = "Found nothing to import. Paste lines like: Hugot Pack 0.6035, or a Points generated list.";
      return;
    }
    Object.assign(state.generated, totals);
    let redeemAdded = 0;
    redeems.forEach((r) => {
      const duplicate = state.redemptions.some((x) => sameRedemption(x, r));
      if (duplicate) return;
      state.redemptions.push({ id: uid(), date: r.date, item: r.item, points: r.points, order: r.order });
      redeemAdded++;
    });
    let added = 0, updated = 0;
    rows.forEach((r) => (upsertEntry(r.date, r.name, r.points) === "added" ? added++ : updated++));
    save();
    $("#import-text").value = "";
    renderAll();
    const parts = [];
    if (totalDays) parts.push(`saved ${totalDays} CurseForge day total(s)`);
    if (redeems.length) parts.push(redeemAdded ? `saved ${redeemAdded} redemption(s)` : "redemptions were already saved");
    if (rows.length) parts.push(`added ${added}, updated ${updated} project row(s) across ${new Set(rows.map((r) => r.date)).size} day(s)`);
    $("#import-result").textContent = parts.join(" · ") + ".";
  });

  $("#redeem-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const date = $("#r-date").value || todayISO();
    const item = $("#r-item").value.trim();
    const points = parseFloat($("#r-points").value);
    if (!item || !(points > 0)) {
      $("#redeem-result").textContent = "Enter the reward name and the points used.";
      return;
    }
    const candidate = { date, item, points, order: null };
    const existing = state.redemptions.find((x) => sameRedemption(x, candidate));
    if (existing) {
      $("#redeem-result").textContent = `Already recorded: ${existing.item} on ${existing.date}. Not added again.`;
      return;
    }
    state.redemptions.push({ id: uid(), date, item, points });
    save();
    $("#r-item").value = "";
    $("#r-points").value = "";
    renderAll();
    $("#redeem-result").textContent = `Redeemed ${fmtPts(points)} points for ${item}.`;
  });

  $("#redemptions").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-redeem-del]");
    if (!btn) return;
    state.redemptions = state.redemptions.filter((r) => r.id !== btn.dataset.redeemDel);
    save();
    renderAll();
  });

  $("#gen-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const date = $("#gen-date").value;
    const points = parseFloat($("#gen-points").value);
    if (!date || !(points >= 0)) return;
    state.generated[date] = points;
    save();
    $("#gen-points").value = "";
    renderAll();
  });

  $("#generated-log").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-gen-del]");
    if (!btn) return;
    delete state.generated[btn.dataset.genDel];
    save();
    renderAll();
  });

  $("#shot-file").addEventListener("change", async (e) => {
    const input = e.target;
    const file = input.files && input.files[0];
    if (!file) return;
    if (typeof Tesseract === "undefined") {
      $("#import-result").textContent = "The screenshot reader did not load. Check your internet connection and reload.";
      input.value = "";
      return;
    }
    $("#import-result").textContent = "Reading screenshot… (first time can take a moment)";
    try {
      const result = await Tesseract.recognize(file, "eng", {
        langPath: OCR_LANG_PATH,
        logger: (m) => {
          if (m.status === "recognizing text") {
            $("#import-result").textContent = `Reading screenshot… ${Math.round(m.progress * 100)}%`;
          }
        }
      });
      const text = (result.data.text || "").trim();
      const existing = $("#import-text").value.trim();
      $("#import-text").value = existing ? existing + "\n" + text : text;
      const rows = parseTransactions(text, $("#import-date").value || todayISO());
      $("#import-result").textContent = rows.length
        ? `Found ${rows.length} row(s). Check the text below, fix any numbers, then click Import rows.`
        : "Read the screenshot but found no rows. Check the text below, or paste it by hand.";
    } catch (err) {
      $("#import-result").textContent = "Could not read the screenshot: " + err.message;
    } finally {
      input.value = "";
    }
  });

  $("#balance-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const points = parseFloat($("#b-points").value);
    const usd = parseFloat($("#b-usd").value);
    const asOf = $("#b-asof").value || state.balance.asOf;
    if (!(points >= 0) || !(usd >= 0)) return;
    state.balance = { points, usd, asOf };
    save();
    renderAll();
  });

  $("#currency").addEventListener("change", (e) => {
    state.currency = e.target.value;
    save();
    renderAll();
  });

  $("#refresh-btn").addEventListener("click", refreshRates);

  $("#currency2").addEventListener("change", (e) => {
    state.currency2 = e.target.value;
    save();
    renderAll();
  });

  document.querySelectorAll(".tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("active", b === btn));
      document.querySelectorAll(".tab-pane").forEach((p) => { p.hidden = p.id !== "pane-" + btn.dataset.tab; });
    });
  });

  $("#view").addEventListener("change", (e) => {
    state.view = e.target.value;
    save();
    renderAll();
  });

  $("#project-filter").addEventListener("change", (e) => {
    state.projectFilter = e.target.value;
    save();
    renderAll();
  });

  $("#range").addEventListener("change", (e) => {
    state.range = e.target.value;
    save();
    renderAll();
  });

  $("#chart-type").addEventListener("change", (e) => {
    state.chartType = e.target.value;
    save();
    renderAll();
  });

  [["#c-accent", "accent"], ["#c-chart", "chart"], ["#c-positive", "positive"], ["#c-negative", "negative"]].forEach(([sel, key]) => {
    $(sel).addEventListener("input", (e) => {
      theme[key] = e.target.value;
      saveTheme();
      applyTheme();
      renderAll();
    });
  });

  $("#proj-picker").addEventListener("input", (e) => {
    const name = e.target.dataset.name;
    if (!name) return;
    theme.projects = theme.projects || {};
    theme.projects[name] = e.target.value;
    saveTheme();
    renderAll();
  });

  $("#projects").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-pick]");
    if (btn) pickProjectColor(btn.dataset.pick);
  });

  $("#theme-reset").addEventListener("click", () => {
    theme = { ...THEME_DEFAULTS, projects: {} };
    saveTheme();
    applyTheme();
    syncColorInputs();
    renderAll();
  });
  $("#entry-search").addEventListener("input", renderEntries);

  $("#entries").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-del]");
    if (!btn) return;
    state.entries = state.entries.filter((x) => x.id !== btn.dataset.del);
    save();
    renderAll();
  });

  $("#export-btn").addEventListener("click", () => {
    const upp = usdPerPoint();
    const rows = [["date", "project", "points", "usd", cur2().toLowerCase()]];
    for (const e of state.entries) rows.push([e.date, `"${e.project.replace(/"/g, '""')}"`, e.points.toFixed(4), (e.points * upp).toFixed(4), (e.points * upp * rateFor(cur2())).toFixed(2)]);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv" }));
    a.download = `curseforge-earnings-${todayISO()}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  let clearArmed = false;
  $("#clear-btn").addEventListener("click", (e) => {
    const btn = e.currentTarget;
    if (!clearArmed) {
      clearArmed = true;
      btn.textContent = "Click again to delete";
      setTimeout(() => { clearArmed = false; btn.textContent = "Clear all data"; }, 3000);
      return;
    }
    clearArmed = false;
    btn.textContent = "Clear all data";
    state.entries = [];
    state.redemptions = [];
    state.generated = {};
    state.balance = { points: 0, usd: 0, asOf: todayISO() };
    $("#b-points").value = 0;
    $("#b-usd").value = 0;
    $("#b-asof").value = state.balance.asOf;
    save();
    renderAll();
  });
}

/* ---------- Init ---------- */
function init() {
  if (typeof Chart !== "undefined") {
    Chart.defaults.color = "#cbd5e1";
    Chart.defaults.borderColor = "rgba(255,255,255,0.08)";
    Chart.defaults.font.family = "Inter, Segoe UI, system-ui, sans-serif";
  }
  $("#f-date").value = todayISO();
  $("#r-date").value = todayISO();
  $("#gen-date").value = todayISO();
  $("#chart-type").value = state.chartType;
  $("#range").value = state.range;
  $("#view").value = state.view;
  $("#import-date").value = todayISO();
  $("#b-points").value = state.balance.points;
  $("#b-usd").value = state.balance.usd;
  $("#b-asof").value = state.balance.asOf;
  applyTheme();
  syncColorInputs();
  bindEvents();
  renderAll();
  refreshRates();
  setInterval(refreshRates, RATE_REFRESH_MS);
}
init();

