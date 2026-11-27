// Price Proof — black-friday-deal-finder-01 entry (Node 22, standard library only).
//
// The site lives in this repository's app/ folder: plain static files a
// browser opens at app/index.html (one HTML page, one stylesheet, two ES
// modules, no build step, no network load), its 39 verified Black Friday
// deals held in app/deals.js. This program hands the entry in: it copies
// app/ and screenshots/ from beside this file into the output directory
// and writes output/dossier.json, the summary the judge reads (the
// screenshots, the first load's files and bytes, and the site's source),
// built with the vendored make.fun library.
//
// Leave vendor/makefun-frontend.ts exactly as the kit shipped it: the
// scorer rebuilds the dossier with its own copy and requires the two to
// match byte for byte.
//
// Run it outside the grader with MAKEFUN_OUTPUT_DIR standing in for
// /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve the site locally with any static server pointed at app/, for
// example `python3 -m http.server --directory app 8080`, then open
// http://localhost:8080 in desktop Chrome and at a phone's size.

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Copy the site first, then the screenshots beside it. Both copies are
// plain recursive copies, so a second run writes exactly the same bytes.
// Fail loudly if the site's entry page is missing instead of shipping
// an app/ folder a browser cannot open.
if (!existsSync(join(repoRoot, 'app', 'index.html'))) {
  throw new Error('app/index.html is missing — the site has no entry page');
}
mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'app'), join(outputDir, 'app'), { recursive: true });

const shotsDir = join(repoRoot, 'screenshots');
const shotsOut = join(outputDir, 'screenshots');
mkdirSync(shotsOut, { recursive: true });
if (existsSync(shotsDir)) {
  cpSync(shotsDir, shotsOut, { recursive: true });
}

// Refuse to hand in an entry with no screenshots: the gate needs 3 or 4,
// and a missing folder would only surface as a failed check later. The
// dossier is written only after this count passes, so a bad screenshots/
// folder fails loudly here instead of silently shipping a broken entry.
const shotCount = readdirSync(shotsOut).filter((name) => !name.startsWith('.')).length;
if (shotCount < 3 || shotCount > 4) {
  throw new Error(`expected 3 or 4 screenshots, found ${shotCount}`);
}

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes
// the dossier's bytes; the other limits refuse an entry the scorer would
// refuse anyway (more than 4 screenshots or one over 256 KiB; more than
// 993 files and directories in app/ or 16 MiB of app files — app/ counts
// beside /output's own 1000-entry cap, its screenshots/ and dossier.json).
writeFileSync(
  join(outputDir, 'dossier.json'),
  buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    app_max_files: 993,
    app_max_bytes: 16777216,
  }),
);
