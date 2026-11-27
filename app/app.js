// Price Proof — rendering, search, filters, sorting and the cross-store
// comparison. All data comes from deals.js; nothing is fetched over the
// network, so the finder works offline from its own files.

import { CHECKED_ON, DEALS, VERDICTS } from "./deals.js";

const grid = document.getElementById("deal-grid");
const countLine = document.getElementById("result-count");
const searchBox = document.getElementById("search");
const categoryRow = document.getElementById("category-chips");
const storeSelect = document.getElementById("store-filter");
const discountSelect = document.getElementById("discount-filter");
const sortSelect = document.getElementById("sort");
const compareBox = document.getElementById("compare-list");
const topPicksBox = document.getElementById("top-picks");

const CATEGORIES = ["All", "Tech", "Audio", "TVs", "Home", "Kitchen", "Toys"];

function money(n) {
  return "$" + n.toFixed(2).replace(/\.00$/, "");
}

function discountPct(deal) {
  return Math.round((1 - deal.sale / deal.was) * 100);
}

function dollarsSaved(deal) {
  return deal.was - deal.sale;
}

// The verdict scale, worst to best, used by the "best verdict first" sort.
const VERDICT_RANK = { modest: 0, routine: 1, strong: 2, "true-low": 3 };

function dealCard(deal) {
  const pct = discountPct(deal);
  const verdict = VERDICTS[deal.verdict];
  const article = document.createElement("article");
  article.className = "deal-card verdict-" + deal.verdict;
  article.innerHTML =
    '<div class="card-top">' +
    '<span class="store-tag">' + escapeHtml(deal.store) + '</span>' +
    '<span class="cat-tag">' + escapeHtml(deal.category) + '</span>' +
    "</div>" +
    '<h3 class="deal-name">' + escapeHtml(deal.name) + "</h3>" +
    '<div class="price-row">' +
    '<span class="sale-price">' + money(deal.sale) + "</span>" +
    '<span class="was-price">was ' + money(deal.was) + "</span>" +
    '<span class="pct-badge">−' + pct + "%</span>" +
    "</div>" +
    '<p class="save-line">You save ' + money(dollarsSaved(deal)) + "</p>" +
    '<p class="verdict verdict-' + deal.verdict + '">' +
    '<strong>' + verdict.label + "</strong> — " + escapeHtml(deal.evidence) +
    "</p>" +
    '<p class="checked-line">Checked ' + escapeHtml(deal.checked) +
    " · Source: " + escapeHtml(deal.source) + "</p>" +
    '<a class="store-link" href="' + escapeHtml(deal.url) +
    '" target="_blank" rel="noopener">View at ' + escapeHtml(deal.store) + " →</a>";
  return article;
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function readState() {
  const params = new URLSearchParams(window.location.search);
  return {
    q: (params.get("q") || "").trim().toLowerCase(),
    category: params.get("cat") || "All",
    store: params.get("store") || "All",
    minDiscount: Number(params.get("min") || 0),
    sort: params.get("sort") || "verdict",
  };
}

function applyFilters(state) {
  let list = DEALS.filter((deal) => {
    if (state.category !== "All" && deal.category !== state.category) return false;
    if (state.store !== "All" && deal.store !== state.store) return false;
    if (discountPct(deal) < state.minDiscount) return false;
    if (state.q) {
      const hay = (deal.name + " " + deal.store + " " + deal.category).toLowerCase();
      if (!hay.includes(state.q)) return false;
    }
    return true;
  });

  const sorters = {
    verdict: (a, b) =>
      VERDICT_RANK[b.verdict] - VERDICT_RANK[a.verdict] ||
      discountPct(b) - discountPct(a),
    discount: (a, b) => discountPct(b) - discountPct(a),
    priceLow: (a, b) => a.sale - b.sale,
    priceHigh: (a, b) => b.sale - a.sale,
    saved: (a, b) => dollarsSaved(b) - dollarsSaved(a),
  };
  list = list.slice().sort(sorters[state.sort] || sorters.verdict);
  return list;
}

function renderGrid(list, state) {
  grid.innerHTML = "";
  if (list.length === 0) {
    grid.innerHTML =
      '<p class="empty-note">No deals match that search. ' +
      "Try a shorter word, another category, or a lower discount.</p>";
  } else {
    for (const deal of list) grid.appendChild(dealCard(deal));
  }
  const shown = list.length;
  const total = DEALS.length;
  countLine.textContent =
    shown === total
      ? "Showing all " + total + " verified deals"
      : "Showing " + shown + " of " + total + " verified deals" +
        (state.q ? ' for "' + state.q + '"' : "");
}

function renderCategoryChips(state) {
  categoryRow.innerHTML = "";
  for (const category of CATEGORIES) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip" + (state.category === category ? " active" : "");
    button.textContent = category;
    button.setAttribute("aria-pressed", String(state.category === category));
    button.addEventListener("click", () => {
      setParam("cat", category === "All" ? null : category);
    });
    categoryRow.appendChild(button);
  }
}

function renderStoreOptions(state) {
  const stores = ["All", ...new Set(DEALS.map((deal) => deal.store))].sort();
  storeSelect.innerHTML = "";
  for (const store of stores) {
    const option = document.createElement("option");
    option.value = store;
    option.textContent = store === "All" ? "All stores" : store;
    option.selected = state.store === store;
    storeSelect.appendChild(option);
  }
}

function setParam(key, value) {
  const params = new URLSearchParams(window.location.search);
  if (value === null || value === "" || value === "All" || value === "0") {
    params.delete(key);
  } else {
    params.set(key, value);
  }
  const next = params.toString();
  history.replaceState(null, "", next ? "?" + next : window.location.pathname);
  renderAll();
}

// Top 5: the strongest verified deals, by verdict then discount. A curated
// shortlist, not a separate data source — it reads the same DEALS array.
function renderTopPicks() {
  const best = DEALS.slice()
    .sort((a, b) =>
      VERDICT_RANK[b.verdict] - VERDICT_RANK[a.verdict] ||
      discountPct(b) - discountPct(a))
    .slice(0, 5);
  topPicksBox.innerHTML = "";
  best.forEach((deal, index) => {
    const item = document.createElement("li");
    item.innerHTML =
      '<span class="pick-rank">#' + (index + 1) + "</span> " +
      '<span class="pick-name">' + escapeHtml(deal.name) + "</span> " +
      '<span class="pick-store">' + escapeHtml(deal.store) + "</span> " +
      '<span class="pick-price">' + money(deal.sale) +
      ' <s>' + money(deal.was) + "</s> −" + discountPct(deal) + "%</span>";
    topPicksBox.appendChild(item);
  });
}

// Cross-store comparison: the same product at two stores, side by side,
// with the cheaper store named outright.
function renderCompare() {
  const groups = {};
  for (const deal of DEALS) {
    if (!deal.group) continue;
    (groups[deal.group] = groups[deal.group] || []).push(deal);
  }
  compareBox.innerHTML = "";
  for (const group of Object.values(groups)) {
    if (group.length < 2) continue;
    const sorted = group.slice().sort((a, b) => a.sale - b.sale);
    const cheapest = sorted[0];
    const other = sorted[1];
    const diff = other.sale - cheapest.sale;
    const row = document.createElement("div");
    row.className = "compare-row";
    row.innerHTML =
      '<h3 class="compare-name">' + escapeHtml(cheapest.name) + "</h3>" +
      '<div class="compare-prices">' +
      compareCell(cheapest, true, diff) +
      compareCell(other, false, diff) +
      "</div>" +
      '<p class="compare-note">Buy at <strong>' + escapeHtml(cheapest.store) +
      "</strong> — it saves " + money(diff) + " over " +
      escapeHtml(other.store) + " for the identical product.</p>";
    compareBox.appendChild(row);
  }
}

function compareCell(deal, isCheapest, diff) {
  return (
    '<div class="compare-cell' + (isCheapest ? " cheapest" : "") + '">' +
    '<span class="compare-store">' + escapeHtml(deal.store) + "</span>" +
    '<span class="compare-price">' + money(deal.sale) + "</span>" +
    '<span class="compare-was">was ' + money(deal.was) + " · −" +
    discountPct(deal) + "%</span>" +
    (isCheapest
      ? '<span class="compare-win">CHEAPEST</span>'
      : '<span class="compare-more">+' + money(diff) + " more</span>") +
    '<a class="store-link small" href="' + escapeHtml(deal.url) +
    '" target="_blank" rel="noopener">View at ' + escapeHtml(deal.store) + " →</a>" +
    "</div>"
  );
}

function renderAll() {
  const state = readState();
  searchBox.value = state.q;
  discountSelect.value = String(state.minDiscount);
  sortSelect.value = state.sort;
  renderCategoryChips(state);
  renderStoreOptions(state);
  renderGrid(applyFilters(state), state);
}

let searchTimer = null;
searchBox.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => setParam("q", searchBox.value.trim() || null), 250);
});
storeSelect.addEventListener("change", () => setParam("store", storeSelect.value));
discountSelect.addEventListener("change", () => setParam("min", discountSelect.value));
sortSelect.addEventListener("change", () => setParam("sort", sortSelect.value));

document.getElementById("checked-date").textContent = CHECKED_ON;
document.getElementById("deal-total").textContent = String(DEALS.length);
document.getElementById("store-total").textContent = String(
  new Set(DEALS.map((deal) => deal.store)).size,
);
document.getElementById("true-low-total").textContent = String(
  DEALS.filter((deal) => deal.verdict === "true-low").length,
);
document.getElementById("avg-discount").textContent =
  Math.round(DEALS.reduce((sum, deal) => sum + discountPct(deal), 0) / DEALS.length) + "%";

renderTopPicks();
renderCompare();
renderAll();
