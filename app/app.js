// Price Proof — renders the Black Friday deal finder from the local
// deal files. No network, no build step: DEALS is imported, filtered
// in memory, and drawn into the page. Three layouts share one card
// builder, so a deal looks the same in every view.
//
// State lives in one object; every control only ever changes state
// and calls render(). The search box also reads ?q= on load, so a
// link like /?q=dyson opens straight onto the filtered deals.

import { CATEGORIES, CHECKED_ON, DEALS, VERDICTS } from "./deals.js";

const $ = (selector) => document.querySelector(selector);

const state = {
  query: "",
  category: "All",
  store: "All",
  verdict: "All",
  sort: "discount",
  view: "dense",
};

// ---- Small helpers -------------------------------------------------

const escapeHtml = (text) =>
  String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

const money = (amount) =>
  "$" +
  amount.toLocaleString("en-US", {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });

const pctOff = (deal) => Math.round((1 - deal.sale / deal.was) * 100);
const saved = (deal) => deal.was - deal.sale;

const sorters = {
  discount: (a, b) => pctOff(b) - pctOff(a) || saved(b) - saved(a),
  saving: (a, b) => saved(b) - saved(a) || pctOff(b) - pctOff(a),
  "price-low": (a, b) => a.sale - b.sale,
  "price-high": (a, b) => b.sale - a.sale,
};

// ---- Filtering ------------------------------------------------------

function visibleDeals() {
  const needle = state.query.trim().toLowerCase();
  return DEALS.filter((deal) => {
    if (state.category !== "All" && deal.category !== state.category) return false;
    if (state.store !== "All" && deal.store !== state.store) return false;
    if (state.verdict !== "All" && deal.verdict !== state.verdict) return false;
    if (needle) {
      const haystack = `${deal.name} ${deal.store} ${deal.category}`.toLowerCase();
      if (!haystack.includes(needle)) return false;
    }
    return true;
  }).sort(sorters[state.sort]);
}

// ---- One card, used by all three views ------------------------------

function cardHtml(deal, extraClass = "") {
  const verdict = VERDICTS[deal.verdict];
  return `
<article class="deal-card verdict-${deal.verdict}${extraClass ? ` ${extraClass}` : ""}">
  <div class="card-top">
    <span class="store-tag">${escapeHtml(deal.store)}</span>
    <span class="cat-tag">${escapeHtml(deal.category)}</span>
  </div>
  <h3 class="deal-name">${escapeHtml(deal.name)}</h3>
  <p class="price-row">
    <span class="sale-price">${money(deal.sale)}</span>
    <s class="was-price">${money(deal.was)}</s>
    <span class="pct-badge">${pctOff(deal)}% off</span>
  </p>
  <p class="save-line">Save ${money(saved(deal))}</p>
  <p class="verdict verdict-${deal.verdict}"><strong>${verdict.label}</strong> — ${escapeHtml(deal.evidence)}</p>
  <p class="checked-line">Checked ${escapeHtml(deal.checked)} · ${escapeHtml(deal.source)}</p>
  <a class="store-link" href="${escapeHtml(deal.url)}" target="_blank" rel="noopener">See it at ${escapeHtml(deal.store)} &rarr;</a>
</article>`;
}

function emptyHtml() {
  return `<p class="empty-note">No deals match that search. Try a shorter word —
    “tv”, “lego”, “dyson” — or clear a filter above.</p>`;
}

// ---- The three views -------------------------------------------------

function denseView(deals) {
  return `
<h2 class="grid-heading">All deals — ${deals.length} found</h2>
<div class="deal-grid">${deals.map((d) => cardHtml(d)).join("") || emptyHtml()}</div>`;
}

function bestView(deals) {
  const heroes = [...deals].sort((a, b) => pctOff(b) - pctOff(a)).slice(0, 5);
  return `
<div class="hero-strip">
  <h2 class="hero-heading">Best first — the deepest cuts</h2>
  ${heroes.map((d) => cardHtml(d, "hero-card")).join("")}
</div>
<h2 class="grid-heading">Everything else, biggest % off first</h2>
<div class="deal-grid">${deals.map((d) => cardHtml(d)).join("") || emptyHtml()}</div>`;
}

function storesView(deals) {
  const byStore = new Map();
  for (const deal of deals) {
    if (!byStore.has(deal.store)) byStore.set(deal.store, []);
    byStore.get(deal.store).push(deal);
  }
  const stores = [...byStore.entries()].sort(
    (a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]),
  );
  return stores
    .map(([store, items]) => {
      const best = [...items].sort((a, b) => pctOff(b) - pctOff(a))[0];
      return `
<section class="store-section">
  <h2 class="store-heading">${escapeHtml(store)} <span class="count">${items.length} deal${items.length === 1 ? "" : "s"}</span>
    <span class="store-best">Best here: ${escapeHtml(best.name)} — ${money(best.sale)} (${pctOff(best)}% off)</span>
  </h2>
  <div class="store-grid">${items.map((d) => cardHtml(d)).join("")}</div>
</section>`;
    })
    .join("") || emptyHtml();
}

// ---- Static sections: stats, picks, compare -------------------------

function renderStats() {
  $("#checked-on").textContent = CHECKED_ON;
  $("#stat-deals").textContent = DEALS.length;
  $("#stat-stores").textContent = new Set(DEALS.map((d) => d.store)).size;
  $("#stat-lows").textContent = DEALS.filter((d) => d.verdict === "true-low").length;
  $("#stat-saving").textContent = money(Math.max(...DEALS.map(saved)));
}

function renderPicks() {
  const picks = [...DEALS].sort((a, b) => saved(b) - saved(a)).slice(0, 5);
  $("#pick-list").innerHTML = picks
    .map(
      (deal, i) => `
<li>
  <span class="pick-rank">#${i + 1} · saves ${money(saved(deal))}</span>
  <span class="pick-name">${escapeHtml(deal.name)}</span>
  <span class="pick-store">${escapeHtml(deal.store)} · ${escapeHtml(deal.category)}</span>
  <span class="pick-price">${money(deal.sale)} <s>${money(deal.was)}</s></span>
</li>`,
    )
    .join("");
}

function renderCompare() {
  const groups = new Map();
  for (const deal of DEALS) {
    if (!deal.group) continue;
    if (!groups.has(deal.group)) groups.set(deal.group, []);
    groups.get(deal.group).push(deal);
  }
  $("#compare-list").innerHTML = [...groups.values()]
    .map((members) => {
      const ranked = [...members].sort((a, b) => a.sale - b.sale);
      const cheapest = ranked[0];
      const runnerUp = ranked[1];
      const gap = runnerUp.sale - cheapest.sale;
      return `
<div class="compare-row">
  <h3 class="compare-name">${escapeHtml(cheapest.name)}</h3>
  <div class="compare-prices">
    ${ranked
      .map(
        (deal) => `
    <div class="compare-cell${deal === cheapest ? " cheapest" : ""}">
      <span class="compare-store">${escapeHtml(deal.store)}</span>
      <span class="compare-price">${money(deal.sale)}</span>
      <span class="compare-was">was ${money(deal.was)} · ${pctOff(deal)}% off</span>
      ${deal === cheapest ? '<span class="compare-win">CHEAPEST</span>' : ""}
    </div>`,
      )
      .join("")}
  </div>
  <p class="compare-note">${escapeHtml(cheapest.store)} wins by ${money(gap)}
    over ${escapeHtml(runnerUp.store)} — ${escapeHtml(cheapest.evidence)}</p>
</div>`;
    })
    .join("");
}

// ---- Controls ---------------------------------------------------------

function renderChips() {
  $("#category-chips").innerHTML = CATEGORIES.map((category) => {
    const count =
      category === "All"
        ? DEALS.length
        : DEALS.filter((d) => d.category === category).length;
    return `<button type="button" class="chip${category === state.category ? " active" : ""}"
      data-category="${category}">${category} <span class="count">${count}</span></button>`;
  }).join("");
}

function fillSelect(select, values, allLabel) {
  select.innerHTML =
    `<option value="All">${allLabel}</option>` +
    values.map((v) => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join("");
}

function wireControls() {
  const search = $("#search");
  search.addEventListener("input", () => {
    state.query = search.value;
    const params = new URLSearchParams(location.search);
    if (state.query.trim()) params.set("q", state.query.trim());
    else params.delete("q");
    history.replaceState(null, "", `${location.pathname}?${params}`);
    render();
  });

  $("#category-chips").addEventListener("click", (event) => {
    const chip = event.target.closest("[data-category]");
    if (!chip) return;
    state.category = chip.dataset.category;
    render();
  });

  $("#store-filter").addEventListener("change", (event) => {
    state.store = event.target.value;
    render();
  });
  $("#verdict-filter").addEventListener("change", (event) => {
    state.verdict = event.target.value;
    render();
  });
  $("#sort-order").addEventListener("change", (event) => {
    state.sort = event.target.value;
    render();
  });

  $("#view-switcher").addEventListener("click", (event) => {
    const button = event.target.closest("[data-view]");
    if (!button) return;
    state.view = button.dataset.view;
    document.querySelectorAll(".view-button").forEach((b) => {
      const on = b === button;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", String(on));
    });
    render();
  });
}

// ---- Main render -------------------------------------------------------

function render() {
  const deals = visibleDeals();
  const area = $("#deal-area");
  if (state.view === "best") area.innerHTML = bestView(deals);
  else if (state.view === "stores") area.innerHTML = storesView(deals);
  else area.innerHTML = denseView(deals);
  $("#result-count").textContent =
    `Showing ${deals.length} of ${DEALS.length} deals` +
    (state.query.trim() ? ` for “${state.query.trim()}”` : "") +
    (state.category !== "All" ? ` · ${state.category}` : "") +
    (state.store !== "All" ? ` · ${state.store}` : "");
  renderChips();
}

// ---- Boot ---------------------------------------------------------------

function init() {
  const params = new URLSearchParams(location.search);
  const initialQuery = params.get("q") ?? "";
  if (initialQuery) {
    state.query = initialQuery;
    $("#search").value = initialQuery;
  }
  const stores = [...new Set(DEALS.map((d) => d.store))].sort();
  fillSelect($("#store-filter"), stores, "All stores");
  fillSelect(
    $("#verdict-filter"),
    Object.keys(VERDICTS),
    "All verdicts",
  );
  // Verdict options should show the label, not the key.
  $("#verdict-filter").querySelectorAll("option").forEach((option) => {
    if (option.value !== "All") option.textContent = VERDICTS[option.value].label;
  });
  renderStats();
  renderPicks();
  renderCompare();
  wireControls();
  render();
}

init();
