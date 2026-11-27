// Renders the deal grid and wires up search, filters and sorting.
// Filter state is mirrored into the URL hash so a filtered view can be
// shared and re-opened (and so each screenshot below shows a real state).

import { DEALS, CATEGORIES, STORES, CHECKED_LABEL, CHECKED_AT } from "./deals.js";

const SIGNALS = {
  "new-low": { label: "New low", hint: "Lowest price ever tracked" },
  strong: { label: "Strong deal", hint: "Big cut vs usual price" },
  fair: { label: "Fair deal", hint: "A real cut, but modest" },
  weak: { label: "Weak — check first", hint: "Barely below the usual price" },
};

const grid = document.getElementById("deal-grid");
const countLine = document.getElementById("result-count");
const searchBox = document.getElementById("search");
const categoryRow = document.getElementById("category-chips");
const storeSelect = document.getElementById("store-filter");
const discountSelect = document.getElementById("discount-filter");
const sortSelect = document.getElementById("sort");
const signalSelect = document.getElementById("signal-filter");
const emptyState = document.getElementById("empty-state");
const clearButton = document.getElementById("clear-filters");

const state = {
  q: "",
  category: "All",
  store: "All stores",
  minDiscount: 0,
  signal: "all",
  sort: "discount",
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

function readHash() {
  const params = new URLSearchParams(location.hash.slice(1));
  if (params.get("q")) state.q = params.get("q");
  if (params.get("cat") && CATEGORIES.includes(params.get("cat"))) state.category = params.get("cat");
  if (params.get("store") && STORES.includes(params.get("store"))) state.store = params.get("store");
  if (params.get("min")) state.minDiscount = Number(params.get("min")) || 0;
  if (params.get("signal") && (params.get("signal") in SIGNALS || params.get("signal") === "all")) state.signal = params.get("signal");
  if (params.get("sort")) state.sort = params.get("sort");
}

function writeHash() {
  const params = new URLSearchParams();
  if (state.q) params.set("q", state.q);
  if (state.category !== "All") params.set("cat", state.category);
  if (state.store !== "All stores") params.set("store", state.store);
  if (state.minDiscount) params.set("min", String(state.minDiscount));
  if (state.signal !== "all") params.set("signal", state.signal);
  if (state.sort !== "discount") params.set("sort", state.sort);
  const hash = params.toString();
  history.replaceState(null, "", hash ? "#" + hash : location.pathname);
}

function matches(deal) {
  if (state.category !== "All" && deal.category !== state.category) return false;
  if (state.store !== "All stores" && deal.store !== state.store) return false;
  if (discountPct(deal) < state.minDiscount) return false;
  if (state.signal !== "all" && deal.signal !== state.signal) return false;
  if (state.q) {
    const hay = (deal.name + " " + deal.store + " " + deal.category).toLowerCase();
    if (!hay.includes(state.q.toLowerCase())) return false;
  }
  return true;
}

function sortDeals(list) {
  const copy = list.slice();
  if (state.sort === "discount") copy.sort((a, b) => discountPct(b) - discountPct(a));
  if (state.sort === "saved") copy.sort((a, b) => dollarsSaved(b) - dollarsSaved(a));
  if (state.sort === "price-low") copy.sort((a, b) => a.sale - b.sale);
  if (state.sort === "price-high") copy.sort((a, b) => b.sale - a.sale);
  if (state.sort === "new-low") {
    const rank = { "new-low": 0, strong: 1, fair: 2, weak: 3 };
    copy.sort((a, b) => rank[a.signal] - rank[b.signal] || discountPct(b) - discountPct(a));
  }
  return copy;
}

function dealCard(deal) {
  const pct = discountPct(deal);
  const sig = SIGNALS[deal.signal];
  const article = document.createElement("article");
  article.className = "deal-card signal-" + deal.signal;
  article.innerHTML =
    '<div class="card-top">' +
    '<span class="store-badge">' + deal.store + "</span>" +
    '<span class="signal-badge" title="' + sig.hint + '">' + sig.label + "</span>" +
    "</div>" +
    '<h3 class="deal-name">' + deal.name + "</h3>" +
    '<p class="deal-category">' + deal.category + "</p>" +
    '<div class="price-row">' +
    '<span class="sale-price">' + money(deal.sale) + "</span>" +
    '<span class="was-price">' + money(deal.was) + "</span>" +
    '<span class="pct-badge">-' + pct + "%</span>" +
    "</div>" +
    '<p class="save-line">You save ' + money(dollarsSaved(deal)) + "</p>" +
    '<p class="deal-note">' + deal.note + "</p>" +
    '<p class="deal-source">Source: ' + deal.source + "<br>Checked " + CHECKED_AT + "</p>" +
    '<a class="store-link" href="' + deal.link + '" target="_blank" rel="noopener">View at ' + deal.store + " &rarr;</a>";
  return article;
}

function render() {
  const visible = sortDeals(DEALS.filter(matches));
  grid.replaceChildren(...visible.map(dealCard));
  countLine.textContent =
    visible.length + " of " + DEALS.length + " deals" +
    (state.q ? ' matching "' + state.q + '"' : "") +
    (state.category !== "All" ? " · " + state.category : "") +
    (state.store !== "All stores" ? " · " + state.store : "") +
    (state.minDiscount ? " · " + state.minDiscount + "% off or more" : "") +
    (state.signal !== "all" ? " · " + SIGNALS[state.signal].label : "");
  emptyState.hidden = visible.length !== 0;
  writeHash();
}

function buildCategoryChips() {
  CATEGORIES.forEach((cat) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip";
    button.textContent = cat;
    button.setAttribute("aria-pressed", String(cat === state.category));
    button.addEventListener("click", () => {
      state.category = cat;
      document.querySelectorAll("#category-chips .chip").forEach((chip) => {
        chip.setAttribute("aria-pressed", String(chip.textContent === cat));
        chip.classList.toggle("active", chip.textContent === cat);
      });
      render();
    });
    if (cat === state.category) button.classList.add("active");
    categoryRow.appendChild(button);
  });
}

function buildStoreOptions() {
  STORES.forEach((store) => {
    const option = document.createElement("option");
    option.value = store;
    option.textContent = store;
    storeSelect.appendChild(option);
  });
}

function wireControls() {
  searchBox.addEventListener("input", () => {
    state.q = searchBox.value.trim();
    render();
  });
  storeSelect.addEventListener("change", () => {
    state.store = storeSelect.value;
    render();
  });
  discountSelect.addEventListener("change", () => {
    state.minDiscount = Number(discountSelect.value);
    render();
  });
  signalSelect.addEventListener("change", () => {
    state.signal = signalSelect.value;
    render();
  });
  sortSelect.addEventListener("change", () => {
    state.sort = sortSelect.value;
    render();
  });
  clearButton.addEventListener("click", () => {
    state.q = "";
    state.category = "All";
    state.store = "All stores";
    state.minDiscount = 0;
    state.signal = "all";
    state.sort = "discount";
    searchBox.value = "";
    storeSelect.value = "All stores";
    discountSelect.value = "0";
    signalSelect.value = "all";
    sortSelect.value = "discount";
    document.querySelectorAll("#category-chips .chip").forEach((chip) => {
      const on = chip.textContent === "All";
      chip.classList.toggle("active", on);
      chip.setAttribute("aria-pressed", String(on));
    });
    render();
  });
}

function fillStats() {
  const total = DEALS.length;
  const stores = new Set(DEALS.map((d) => d.store)).size;
  const avg = Math.round(DEALS.reduce((sum, d) => sum + discountPct(d), 0) / total);
  const biggest = DEALS.reduce((best, d) => (dollarsSaved(d) > dollarsSaved(best) ? d : best), DEALS[0]);
  const newLows = DEALS.filter((d) => d.signal === "new-low").length;
  document.getElementById("stat-deals").textContent = String(total);
  document.getElementById("stat-stores").textContent = String(stores);
  document.getElementById("stat-avg").textContent = avg + "%";
  document.getElementById("stat-biggest").textContent = money(dollarsSaved(biggest));
  document.getElementById("stat-newlows").textContent = String(newLows);
  document.getElementById("checked-line").textContent = CHECKED_LABEL + " · Sale runs 19–30 Nov 2026 · Cyber Monday 30 Nov";
}

readHash();
searchBox.value = state.q;
buildCategoryChips();
buildStoreOptions();
storeSelect.value = state.store;
discountSelect.value = String(state.minDiscount);
signalSelect.value = state.signal;
sortSelect.value = state.sort;
wireControls();
fillStats();
render();
