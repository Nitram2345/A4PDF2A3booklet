# Booklet PWA — Design

**Date:** 2026-07-26
**Status:** Approved

## Problem

PDFs are authored as sequential A4 portrait pages (page 1, 2, 3, …). To print a
saddle-stitch booklet, the pages must be reordered and laid two-up onto A3
landscape sheets, printed double-sided, flipped on the short edge, then folded.
The reorder depends on the total page count, which is error-prone to do by hand.

This app takes an A4 PDF and produces a print-ready A3 booklet PDF.

## Scope

**In scope (MVP):**
- Input: a single PDF of A4 portrait pages.
- Output: A3 landscape PDF, pages imposed in saddle-stitch order for
  double-sided / short-edge / fold printing.
- Auto-pad page count to a multiple of 4 with blank pages at the end.
- Runs fully client-side in the browser; the PDF never leaves the device.
- Installable as a PWA (add to home screen, works offline).
- Hosted on GitHub Pages (static, HTTPS).

**Out of scope (later, if needed):**
- Binding margin / gutter (inner scaling).
- Non-A4 or mixed page sizes / landscape input.
- Long-edge vs short-edge toggle (add only if a real test print comes out
  mirrored — see Risks).
- Cover handling, page selection, multi-file merge.

## Platform & Hosting

- Pure static site: HTML + JS + vendored `pdf-lib`. No server, no build step,
  no npm required to run.
- Client-side PDF processing (privacy: nothing uploaded).
- GitHub Pages provides HTTPS + static hosting, which satisfies PWA
  requirements (service worker needs HTTPS).

## Architecture

Single-screen app. Files:

| File | Purpose |
|------|---------|
| `index.html` | UI: file picker, result/hint area, save/share button |
| `app.js` | Glue: load PDF → impose → save/share |
| `booklet.js` | Pure logic: `bookletOrder(n)` + imposition helpers |
| `pdf-lib.min.js` | Vendored PDF library (offline-capable) |
| `manifest.json` | PWA manifest (name, icon, display: standalone) |
| `service-worker.js` | Cache app shell for offline use |
| `icon-192.png`, `icon-512.png` | App icons |

### Units

- **`bookletOrder(n)`** — pure function. Input: page count `n`. Output: flat
  array of 1-based page numbers in print order (front-left, front-right,
  back-left, back-right, per sheet), with `null` for blank/pad slots. No PDF
  dependency → unit-testable in isolation.
- **Imposition (in `app.js` / `booklet.js`)** — given a loaded PDF and the
  order array, build the A3 output: for each sheet side, create an A3 landscape
  page, embed the two source pages (or leave blank for `null`), draw left at
  x=0, right at x=595.28.
- **UI (in `app.js`)** — wire file input → run pipeline → trigger download and
  `navigator.share` (with fallback to download link).

## Core Algorithm

### Page order

```
N  = number of input pages
P  = ceil(N / 4) * 4            // pad up to multiple of 4
S  = P / 4                      // number of A3 sheets
for i in 0 .. S-1:
    front = [ P - 2i , 1 + 2i ]      // left, right
    back  = [ 2 + 2i , P - 1 - 2i ]  // left, right
```

Page numbers > N map to blank pages.

Worked example, P = 8:
- Sheet 0: front [8, 1], back [2, 7]
- Sheet 1: front [6, 3], back [4, 5]

Stacked and folded, reading order is 1..8. ✓

Worked example, N = 3 → P = 4:
- Sheet 0: front [4(blank), 1], back [2, 3]

### Imposition geometry

- A4 portrait = 595.28 × 841.89 pt.
- A3 landscape = 1190.55 × 841.89 pt = exactly two A4 portrait side by side.
- Left slot at x = 0, right slot at x = 595.28, y = 0.
- No scaling for true A4. Apply scale-to-fit-half as a safety no-op (guards
  against a stray non-A4 page overflowing).
- Blank pages are A4-sized empty pages.

## Output & Print Instructions

- Output filename: `<input>-booklet.pdf`.
- Offer both a download and a share action (`navigator.share` with the file
  where supported; fallback to a download link).
- Display a fixed hint after generation:
  **"Drucken: Querformat, beidseitig, über die kurze Kante wenden."**

## Error Handling

- Non-PDF file selected → show a clear error, do nothing.
- Empty / 0-page PDF → error message, no output.
- Corrupt PDF (pdf-lib throws) → catch, show error.
- Large PDF → runs in-browser; acceptable for expected sizes. No streaming.

## Testing

- `bookletOrder(n)` unit checks with `assert` for n = 1, 3, 4, 8 (covers
  padding and the P=8 two-sheet case). Runnable standalone (Node or a small
  test page).
- Manual verification: one real duplex short-edge test print to confirm the
  back-side layout is not mirrored (see Risks).

## Risks

- **Short-edge vs long-edge back layout.** The correct left/right order of
  back-side pages depends on how the printer flips the sheet. The design
  targets short-edge flip (as specified). If the first real test print comes
  out mirrored, add a single long/short-edge toggle that swaps the back-side
  left/right order. Not built in MVP.
