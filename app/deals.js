// Price Proof — the full deal list, assembled from one file per category
// so each file has a single clear job. The finder renders from DEALS;
// nothing is fetched over the network, so the site works offline from
// its own files. Prices were checked 27–28 Nov 2026 (see `checked` on
// each deal); Cyber Monday ends the sale on 30 Nov 2026.

import { AUDIO_DEALS } from "./deals-audio.js";
import { TECH_DEALS } from "./deals-tech.js";
import { TV_DEALS } from "./deals-tvs.js";
import { HOME_DEALS } from "./deals-home.js";
import { KITCHEN_DEALS } from "./deals-kitchen.js";
import { TOY_DEALS } from "./deals-toys.js";
import { GAMING_DEALS } from "./deals-gaming.js";
import { FASHION_DEALS } from "./deals-fashion.js";
import { BEAUTY_DEALS } from "./deals-beauty.js";

export const CHECKED_ON = "27–28 Nov 2026";

export const DEALS = [
  ...AUDIO_DEALS,
  ...TECH_DEALS,
  ...TV_DEALS,
  ...HOME_DEALS,
  ...KITCHEN_DEALS,
  ...TOY_DEALS,
  ...GAMING_DEALS,
  ...FASHION_DEALS,
  ...BEAUTY_DEALS,
];

// Verdict labels shown on every card. The scale is honest on purpose:
// most sales are routine, only a few are true lows.
export const VERDICTS = {
  "true-low": { label: "TRUE LOW", note: "Best price we could verify" },
  strong: { label: "STRONG DEAL", note: "A real cut, worth buying" },
  routine: { label: "ROUTINE SALE", note: "On sale often — not special" },
  modest: { label: "MODEST CUT", note: "Barely a deal — check twice" },
};

// Category order for the filter chips: the order shoppers scan in.
export const CATEGORIES = [
  "All",
  "Audio",
  "Tech",
  "TVs",
  "Home",
  "Kitchen",
  "Toys",
  "Gaming",
  "Fashion",
  "Beauty",
];
