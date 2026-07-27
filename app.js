const pdfInput = document.getElementById('pdf-input');
const status = document.getElementById('status');
const downloadBtn = document.getElementById('download-btn');
const printHint = document.getElementById('print-hint');
const iosHint = document.getElementById('ios-hint');

let generatedBlobUrl = null;

// Detect iOS to show hint
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
const isStandalone = window.matchMedia('(display-mode: standalone)').matches;

if (isIOS && !isStandalone) {
    iosHint.classList.remove('hidden');
}

pdfInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    status.textContent = "Verarbeite PDF...";
    downloadBtn.classList.add('hidden');
    printHint.classList.add('hidden');

    try {
        const arrayBuffer = await file.arrayBuffer();
        const bookletPdfBytes = await createBooklet(arrayBuffer);

        const blob = new Blob([bookletPdfBytes], { type: 'application/pdf' });
        generatedBlobUrl = URL.createObjectURL(blob);

        status.textContent = "✅ Fertig!";
        downloadBtn.classList.remove('hidden');
        printHint.classList.remove('hidden');

        // Setup download
        downloadBtn.onclick = () => {
            const link = document.createElement('a');
            link.href = generatedBlobUrl;
            link.download = file.name.replace('.pdf', '-booklet.pdf');
            link.click();
        };

        // Try to share (Mobile)
        if (navigator.canShare && navigator.canShare({ files: [new File([blob], 'booklet.pdf', { type: 'application/pdf' })] })) {
            downloadBtn.onclick = async () => {
                const fileToShare = new File([blob], file.name.replace('.pdf', '-booklet.pdf'), { type: 'application/pdf' });
                try {
                    await navigator.share({
                        files: [fileToShare],
                        title: 'Booklet PDF',
                    });
                } catch (err) {
                    // Fallback to standard download if share fails/is cancelled
                    const link = document.createElement('a');
                    link.href = generatedBlobUrl;
                    link.download = fileToShare.name;
                    link.click();
                }
            };
        }

    } catch (err) {
        console.error(err);
        status.textContent = "❌ Fehler: " + err.message;
    }
});

async function createBooklet(inputPdfBytes) {
    const { PDFDocument, PageSizes } = PDFLib;
    const srcDoc = await PDFDocument.load(inputPdfBytes);
    const outDoc = await PDFDocument.create();
    const n = srcDoc.getPageCount();
    const order = bookletOrder(n);

    // A3 Landscape dimensions in points
    // A3 = 420 x 297 mm -> ~1190.55 x 841.89 pt
    const A3_WIDTH = 1190.55;
    const A3_HEIGHT = 841.89;
    const A4_WIDTH = 595.28;
    const A4_HEIGHT = 841.89;

    for (let i = 0; i < order.length; i += 2) {
        // Each pair in order array is one side of an A3 sheet
        // order = [S0-Front-L, S0-Front-R, S0-Back-L, S0-Back-R, S1-Front-L, ...]
        // i is the start of a 'side' (either front or back)

        const page = outDoc.addPage([A3_WIDTH, A3_HEIGHT]);

        // Slot 1 (Left)
        if (order[i] !== null) {
            const [embedded] = await outDoc.embedPdf(srcDoc, [order[i] - 1]);
            page.drawPage(embedded, {
                x: 0,
                y: 0,
                width: A4_WIDTH,
                height: A4_HEIGHT
            });
        }

        // Slot 2 (Right)
        if (order[i+1] !== null) {
            const [embedded] = await outDoc.embedPdf(srcDoc, [order[i+1] - 1]);
            page.drawPage(embedded, {
                x: A4_WIDTH,
                y: 0,
                width: A4_WIDTH,
                height: A4_HEIGHT
            });
        }
    }

    return await outDoc.save();
}