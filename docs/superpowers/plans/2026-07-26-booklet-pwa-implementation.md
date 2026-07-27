# Booklet PWA Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A PWA that converts A4 portrait PDFs into A3 landscape saddle-stitch booklets for short-edge duplex printing.

**Architecture:** A static single-page application (SPA) using HTML5, CSS3, and vanilla JavaScript. It uses `pdf-lib` for all PDF manipulation entirely in the browser. The app is installable as a PWA via a Service Worker and Manifest.

**Tech Stack:** HTML5, Vanilla JS, `pdf-lib` (vendored), Service Worker, Web App Manifest.

## Global Constraints

- **Input:** Single PDF, A4 portrait pages.
- **Output:** A3 landscape, 2-up imposition, saddle-stitch order.
- **Printing:** Designed for "Short-edge" duplex.
- **Hosting:** Static (GitHub Pages compatible).
- **Privacy:** Client-side only; no uploads.
- **PWA:** Must be installable (Android) and provide iOS install hints.

---

### Task 1: Project Scaffolding & Core Logic Tests

**Files:**
- Create: `booklet.js`
- Create: `tests/booklet.test.js`

**Interfaces:**
- Produces: `bookletOrder(n: number): (number | null)[]`

- [ ] **Step 1: Write the failing test**

```javascript
// tests/booklet.test.js
// Mocking a simple test runner since we are in vanilla JS
const assert = (condition, msg) => { if (!condition) throw new Error(msg); };

// The function we are testing
// (This will be in booklet.js)
// function bookletOrder(n) { ... }

function testBookletOrder() {
    console.log("Running bookletOrder tests...");

    // Case 1: P=4 (N=3 or 4)
    // Sheet 0: Front [4, 1], Back [2, 3]
    // Expected: [4, 1, 2, 3] (using 1-based indexing, null for blanks)
    // Since N=3, 4 is blank.
    const res3 = bookletOrder(3);
    assert(res3.length === 4, "P must be 4");
    assert(res3[0] === null, "Page 4 should be blank");
    assert(res3[1] === 1, "Page 1 should be at index 1");
    assert(res3[2] === 2, "Page 2 should be at index 2");
    assert(res3[3] === 3, "Page 3 should be at index 3");

    // Case 2: P=8 (N=8)
    // Sheet 0: Front [8, 1], Back [2, 7]
    // Sheet 1: Front [6, 3], Back [4, 5]
    // Expected: [8, 1, 2, 7, 6, 3, 4, 5]
    const res8 = bookletOrder(8);
    assert(res8.length === 8, "P must be 8");
    assert(res8[0] === 8 && res8[1] === 1, "Sheet 0 Front failed");
    assert(res8[2] === 2 && res8[3] === 7, "Sheet 0 Back failed");
    assert(res8[4] === 6 && res8[5] === 3, "Sheet 1 Front failed");
    assert(res8[6] === 4 && res8[7] === 5, "Sheet 1 Back failed");

    console.log("All bookletOrder tests passed!");
}

// Implementation to be added in next step
function bookletOrder(n) { return []; }

testBookletOrder();
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node tests/booklet.test.js` (or equivalent)
Expected: FAIL with "Sheet 0 Front failed" (since it returns `[]`)

- [ ] **Step 3: Write minimal implementation**

```javascript
// booklet.js
function bookletOrder(n) {
    const P = Math.ceil(n / 4) * 4;
    const S = P / 4;
    const order = [];
    
    for (let i = 0; i < S; i++) {
        // Front side
        const fLeft = P - 2 * i;
        const fRight = 1 + 2 * i;
        order.push(fLeft <= n ? fLeft : null);
        order.push(fRight <= n ? fRight : null);
        
        // Back side
        const bLeft = 2 + 2 * i;
        const bRight = P - 1 - 2 * i;
        order.push(bLeft <= n ? bLeft : null);
        order.push(bRight <= n ? bRight : null);
    }
    return order;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node tests/booklet.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add booklet.js tests/booklet.test.js
git commit -m "feat: add booklet order logic and tests"
```

### Task 2: PDF Imposition Engine

**Files:**
- Create: `app.js`
- Modify: `index.html` (to include `pdf-lib.min.js` and `booklet.js`)
- Test: `tests/imposition.test.js`

**Interfaces:**
- Consumes: `bookletOrder(n)` from `booklet.js`
- Produces: A `PDFDocument` object (from `pdf-lib`)

- [ ] **Step 1: Setup HTML shell & Vendoring**

Create `index.html` with:
- `<input type="file" id="pdf-input" accept=".pdf">`
- `<div id="status"></div>`
- `<button id="download-btn" disabled>Download Booklet</button>`
- `<div id="ios-hint" style="display:none">...</div>`
- Scripts: `<script src="pdf-lib.min.js"></script>`, `<script src="booklet.js"></script>`, `<script src="app.js"></script>`

- [ ] **Step 2: Implement core imposition logic in `app.js`**

```javascript
// app.js (snippet)
async function createBooklet(inputPdfBytes) {
    const srcDoc = await PDFLib.PDFDocument.load(inputPdfBytes);
    const outDoc = await PDFLib.PDFDocument.create();
    const n = srcDoc.getPageCount();
    const order = bookletOrder(n);
    
    // A3 Landscape dimensions in points
    const A3_WIDTH = 1190.55;
    const A3_HEIGHT = 841.89;
    const A4_WIDTH = 595.28;
    const A4_HEIGHT = 841.89;

    for (let i = 0; i < order.length; i += 2) {
        // Create one A3 page per pair of slots (front/back are separate in order array)
        // Actually, the order array is [F-L, F-R, B-L, B-R, ...]
        // Every 2 entries in 'order' is one side of an A3 sheet.
        // Wait, the order array is flat: [S0F-L, S0F-R, S0B-L, S0B-R, S1F-L, ...]
        // Every 4 entries = 1 full A3 sheet (2 sides).
        
        if (i % 4 === 0) {
            // Start of a new sheet (Front side)
            const page = outDoc.addPage([A3_WIDTH, A3_HEIGHT]);
            // Slot 1 (Left)
            if (order[i] !== null) {
                const [embedded, _] = await outDoc.embedPdf(srcDoc, [order[i] - 1]);
                page.drawPage(embedded, { x: 0, y: 0, width: A4_WIDTH, height: A4_HEIGHT });
            }
            // Slot 2 (Right)
            if (order[i+1] !== null) {
                const [embedded, _] = await outDoc.embedPdf(srcDoc, [order[i+1] - 1]);
                page.drawPage(embedded, { x: A4_WIDTH, y: 0, width: A4_WIDTH, height: A4_HEIGHT });
            }
        } else {
            // Back side of the sheet
            const page = outDoc.addPage([A3_WIDTH, A3_HEIGHT]);
            // Slot 3 (Left)
            if (order[i] !== null) {
                const [embedded, _] = await outDoc.embedPdf(srcDoc, [order[i] - 1]);
                page.drawPage(embedded, { x: 0, y: 0, width: A4_WIDTH, height: A4_HEIGHT });
            }
            // Slot 4 (Right)
            if (order[i+1] !== null) {
                const [embedded, _] = await outDoc.embedPdf(srcDoc, [order[i+1] - 1]);
                page.drawPage(embedded, { x: A4_WIDTH, y: 0, width: A4_WIDTH, height: A4_HEIGHT });
            }
        }
    }
    return outDoc;
}
```

- [ ] **Step 3: UI Integration**

Connect file input to `createBooklet`, show progress, and enable download button.

- [ ] **Step 4: Commit**

```bash
git add index.html app.js booklet.js
git commit -m "feat: implement PDF imposition engine"
```

### Task 3: PWA & Offline Support

**Files:**
- Create: `manifest.json`
- Create: `service-worker.js`
- Create: `icon-192.png`, `icon-512.png` (use placeholder/simple colored squares)
- Modify: `index.html` (register SW)

- [ ] **Step 1: Create Manifest**

```json
// manifest.json
{
  "name": "Booklet Maker",
  "short_name": "Booklet",
  "start_url": ".",
  "display": "standalone",
  "background_color": "#ffffff",
  "theme_color": "#000000",
  "icons": [
    { "src": "icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "icon-512.png", "sizes": "512x512", "type": "image/png" }
  ]
}
```

- [ ] **Step 2: Create Service Worker**

Basic caching of `index.html`, `app.js`, `booklet.js`, `pdf-lib.min.js`, `manifest.json`.

- [ ] **Step 3: Add iOS Installation Hint**

In `app.js`, detect if user is on iOS (using `navigator.userAgent`) and if the app is NOT in standalone mode. If so, show the `#ios-hint` div.

- [ ] **Step 4: Add Android Install Prompt**

Listen for `beforeinstallprompt` and show an "Install App" button if it fires.

- [ ] **Step 5: Commit**

```bash
git add manifest.json service-worker.js icon-*.png
git commit -m "feat: add PWA support and installation hints"
```

### Task 4: Final Polish & Deployment Readiness

**Files:**
- Create: `README.md`
- Create: `.github/workflows/deploy.yml`

- [ ] **Step 1: Documentation**

Write `README.md` with instructions: how to use, "Druckhinweis: Querformat, beidseitig, kurze Kante".

- [ ] **Step 2: GitHub Actions for GH Pages**

Create a workflow to deploy the `main` branch to `gh-pages`.

- [ ] **Step 3: Final Verification**

Verify all files are present. Ensure `pdf-lib.min.js` is actually downloaded/placed in the folder.

- [ ] **Step 4: Commit**

```bash
git add .
git commit -m "docs: add readme and deploy workflow"
```
