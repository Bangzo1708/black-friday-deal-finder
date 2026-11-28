// Price Proof — rendering, search, filters, sorting, view modes and
// the cross-store comparison. All data comes from deals.js, which
// assembles one file per category; nothing is fetched over the network,
// so the finder works offline from its own files. Filter state lives
// in the URL query string, so a filtered view is shareable and the
// screenshots can show a filter actually working.
//
// Three view modes — the three layout candidates built for round 4,
// judged against each other on: most verified deals visible at first
// glance, densest and most informative first screen, and how close
// each sits to the brief (search + filters + verdict + compare):
//   - "grid" (Dense grid, the default): every deal as a compact card
//     in one 4-column grid, best verdict first. Shows the most deals
//     per screen, so the cover screenshot carries the most proof.
//   - "best" (Best first): the 5 strongest deals as large hero cards
//     on top, then the same grid sorted by biggest discount. The hero
//     eats vertical space, so fewer deals fit above the fold.
//   - "stores" (By store): the grid grouped under one heading per
//     store, each with that store's best deal called out. Great for
//     comparing stores, but the headings cost room and repeat the
//     store name on every card.
// Dense grid won on all three counts, so it is the default; the other
// two stay one click away in the view switcher.

import { CATEGORIES, CHECKED_ON, DEALS, VERDICTS } from "./deals.js";

const grid = document.getElementById("deal-grid");
const heroStrip = document.getElementById("hero-strip");
const countLine = document.getElementById("result-count");
const searchBox = document.getElementById("search");
const categoryRow = document.getElementById("category-chips");
const storeSelect = document.getElementById("store-filter");
const discountSelect = document.getElementById("discount-filter");
const verdictSelect = document.getElementById("verdict-filter");
const sortSelect = document.getElementById("sort");
const viewRow = document.getElementById("view-switcher");
const compareBox = document.getElementById("compare-list");
const topPicksBox = document.getElementById("top-picks");

// Verdict order, worst to best — the "best verdict first" sort.
const VERDICT_RANK = { modest: 0, routine: 1, strong: 2, "true-low": 3 };

const VIEW_MODES = {
  grid: { label: "Dense grid", hint: "Most deals per screen" },
  best: { label: "Best first", hint: "Top 5 as hero cards" },
  stores: { label: "By store", hint: "Grouped per store" },
};

function money(n) {
  return "$" + n.toFixed(2).replace(/\.00$/, "");
}

function discountPct(deal) {
  return Math.round((1 - deal.sale / deal.was) * 100);
}

function dollarsSaved(deal) {
  return deal.was - deal.sale;
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function dealCard(deal, large) {
  const pct = discountPct(deal);
  const verdict = VERDICTS[deal.verdict];
  const article = document.createElement("article");
  article.className = "deal-card verdict-" + deal.verdict + (large ? " hero-card" : "");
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

// Filter state: read from the URL, written back on every change.
function readState() {
  const params = new URLSearchParams(window.location.search);
  const view = params.get("view") || "grid";
  return {
    q: (params.get("q") || "").trim().toLowerCase(),
    category: params.get("cat") || "All",
    store: params.get("store") || "All",
    minDiscount: Number(params.get("min") || 0),
    verdict: params.get("verdict") || "all",
    sort: params.get("sort") || "verdict",
    view: VIEW_MODES[view] ? view : "grid",
  };
}

function verdictPasses(deal, verdict) {
  if (verdict === "all") return true;
  if (verdict === "true-low") return deal.verdict === "true-low";
  if (verdict === "strong-plus") return VERDICT_RANK[deal.verdict] >= 2;
  return true;
}

const SORTERS = {
  verdict: (a, b) =>
    VERDICT_RANK[b.verdict] - VERDICT_RANK[a.verdict] ||
    discountPct(b) - discountPct(a),
  discount: (a, b) => discountPct(b) - discountPct(a),
  priceLow: (a, b) => a.sale - b.sale,
  priceHigh: (a, b) => b.sale - a.sale,
  saved: (a, b) => dollarsSaved(b) - dollarsSaved(a),
};

function applyFilters(state) {
  const list = DEALS.filter((deal) => {
    if (state.category !== "All" && deal.category !== state.category) return false;
    if (state.store !== "All" && deal.store !== state.store) return false;
    if (discountPct(deal) < state.minDiscount) return false;
    if (!verdictPasses(deal, state.verdict)) return false;
    if (state.q) {
      const hay = (deal.name + " " + deal.store + " " + deal.category).toLowerCase();
      if (!hay.includes(state.q)) return false;
    }
    return true;
  });
  return list.slice().sort(SORTERS[state.sort] || SORTERS.verdict);
}

// The 5 strongest verified deals, by verdict then discount. A curated
// shortlist, not a separate data source — it reads the same DEALS array.
function strongestDeals(count) {
  return DEALS.slice()
    .sort((a, b) =>
      VERDICT_RANK[b.verdict] - VERDICT_RANK[a.verdict] ||
      discountPct(b) - discountPct(a))
    .slice(0, count);
}

// View "best": the 5 strongest as large hero cards above the grid,
// the grid itself re-sorted by biggest discount.
function renderBestFirst(list, state) {
  heroStrip.innerHTML = "";
  heroStrip.hidden = false;
  const heading = document.createElement("h2");
  heading.className = "hero-heading";
  heading.textContent = "The 5 strongest verified deals";
  heroStrip.appendChild(heading);
  for (const deal of strongestDeals(5)) heroStrip.appendChild(dealCard(deal, true));
  grid.innerHTML = "";
  const rest = list.slice().sort(SORTERS.discount);
  for (const deal of rest) grid.appendChild(dealCard(deal));
  renderCountLine(list, state);
}

// View "stores": one section per store, stores ordered by their best
// discount, each headed by the store name and its deal count.
function renderByStore(list, state) {
  heroStrip.innerHTML = "";
  heroStrip.hidden = true;
  grid.innerHTML = "";
  const byStore = {};
  for (const deal of list) (byStore[deal.store] = byStore[deal.store] || []).push(deal);
  const stores = Object.keys(byStore).sort((a, b) => {
    const bestA = Math.max(...byStore[a].map(discountPct));
    const bestB = Math.max(...byStore[b].map(discountPct));
    return bestB - bestA;
  });
  for (const store of stores) {
    const section = document.createElement("section");
    section.className = "store-section";
    const deals = byStore[store].slice().sort(SORTERS.verdict);
    const best = deals[0];
    section.innerHTML =
      '<h3 class="store-heading">' + escapeHtml(store) +
      ' <span class="count">' + deals.length + " deal" + (deals.length === 1 ? "" : "s") + "</span>" +
      '<span class="store-best">Best: ' + escapeHtml(best.name) + " −" +
      discountPct(best) + "%</span></h3>";
    const sectionGrid = document.createElement("div");
    sectionGrid.className = "deal-grid store-grid";
    for (const deal of deals) sectionGrid.appendChild(dealCard(deal));
    section.appendChild(sectionGrid);
    grid.appendChild(section);
  }
  renderCountLine(list, state);
}

// View "grid" (default): one dense grid, best verdict first.
function renderDenseGrid(list, state) {
  heroStrip.innerHTML = "";
  heroStrip.hidden = true;
  grid.innerHTML = "";
  if (list.length === 0) {
    grid.innerHTML =
      '<p class="empty-note">No deals match that search. ' +
      "Try a shorter word, another category, or a lower discount.</p>";
  } else {
    for (const deal of list) grid.appendChild(dealCard(deal));
  }
  renderCountLine(list, state);
}

function renderCountLine(list, state) {
  const shown = list.length;
  const total = DEALS.length;
  countLine.textContent =
    shown === total
      ? "Showing all " + total + " verified deals across " +
        new Set(DEALS.map((deal) => deal.store)).size + " stores"
      : "Showing " + shown + " of " + total + " verified deals" +
        (state.q ? ' for "' + state.q + '"' : "");
}

// Category chips carry their deal counts, so the scale of each aisle
// is visible before a shopper clicks.
function renderCategoryChips(state) {
  categoryRow.innerHTML = "";
  for (const category of CATEGORIES) {
    const count =
      category === "All"
        ? DEALS.length
        : DEALS.filter((deal) => deal.category === category).length;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip" + (state.category === category ? " active" : "");
    button.innerHTML =
      escapeHtml(category) + ' <span class="count">' + count + "</span>";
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
    option.textContent =
      store === "All"
        ? "All stores"
        : store + " (" + DEALS.filter((deal) => deal.store === store).length + ")";
    option.selected = state.store === store;
    storeSelect.appendChild(option);
  }
}

function renderViewSwitcher(state) {
  viewRow.innerHTML = "";
  for (const [key, mode] of Object.entries(VIEW_MODES)) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "view-button" + (state.view === key ? " active" : "");
    button.title = mode.hint;
    button.textContent = mode.label;
    button.setAttribute("aria-pressed", String(state.view === key));
    button.addEventListener("click", () => {
      setParam("view", key === "grid" ? null : key);
    });
    viewRow.appendChild(button);
  }
}

function setParam(key, value) {
  const params = new URLSearchParams(window.location.search);
  if (value === null || value === "" || value === "All" || value === "0" || value === "all") {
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
  const best = strongestDeals(5);
  topPicksBox.innerHTML = "";
  best.forEach((deal, index) => {
    const item = document.createElement("li");
    item.innerHTML =
      '<span class="pick-rank">#' + (index + 1) + " " + VERDICTS[deal.verdict].label + "</span> " +
      '<span class="pick-name">' + escapeHtml(deal.name) + "</span> " +
      '<span class="pick-store">' + escapeHtml(deal.store) + "</span> " +
      '<span class="pick-price">' + money(deal.sale) +
      ' <s>' + money(deal.was) + "</s> −" + discountPct(deal) + "%</span>";
    topPicksBox.appendChild(item);
  });
}

// Cross-store comparison: the same product at two or three stores, side by
// side, with the cheapest store named outright. A tie names both stores.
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
    const tied = sorted.filter((deal) => deal.sale === cheapest.sale);
    const row = document.createElement("div");
    row.className = "compare-row";
    let cells = "";
    for (const deal of sorted) {
      cells += compareCell(deal, deal.sale === cheapest.sale, deal.sale - cheapest.sale);
    }
    const note =
      tied.length > 1
        ? "Same price at <strong>" +
          tied.map((deal) => escapeHtml(deal.store)).join("</strong> and <strong>") +
          "</strong> — pick whichever store you prefer."
        : "Buy at <strong>" + escapeHtml(cheapest.store) + "</strong> — it saves " +
          money(sorted[sorted.length - 1].sale - cheapest.sale) + " over " +
          escapeHtml(sorted[sorted.length - 1].store) + " for the identical product.";
    row.innerHTML =
      '<h3 class="compare-name">' + escapeHtml(cheapest.name) + "</h3>" +
      '<div class="compare-prices">' + cells + "</div>" +
      '<p class="compare-note">' + note + "</p>";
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
  verdictSelect.value = state.verdict;
  sortSelect.value = state.sort;
  renderCategoryChips(state);
  renderStoreOptions(state);
  renderViewSwitcher(state);
  const list = applyFilters(state);
  if (state.view === "best") renderBestFirst(list, state);
  else if (state.view === "stores") renderByStore(list, state);
  else renderDenseGrid(list, state);
}

let searchTimer = null;
searchBox.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => setParam("q", searchBox.value.trim() || null), 250);
});
storeSelect.addEventListener("change", () => setParam("store", storeSelect.value));
discountSelect.addEventListener("change", () => setParam("min", discountSelect.value));
verdictSelect.addEventListener("change", () => setParam("verdict", verdictSelect.value));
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
document.getElementById("biggest-saving").textContent = money(
  Math.max(...DEALS.map((deal) => dollarsSaved(deal))),
);

renderTopPicks();
renderCompare();
renderAll();
