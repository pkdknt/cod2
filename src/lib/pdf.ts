/**
 * Ultra-fast PDF export via html2canvas + jsPDF (~10-30s even for large batches).
 * Optimizations:
 * 1. Filters & sanitizes CSS once before the loop (keeps only print-sheet & base rules,
 *    and strips CSS Color 4 functions like `oklch`/`lab` unsupported by html2canvas).
 * 2. Uses `ignoreElements` so html2canvas NEVER clones sibling sheets, sidebar, or modals.
 * 3. Renders up to 3 pages concurrently with `FAST` JPEG compression.
 */

export interface PdfExportOptions {
  fileName: string;
  format?: 'a3' | 'a4' | 'a5' | 'a6';
  orientation?: 'landscape' | 'portrait';
  scale?: number;
}

const UNSUPPORTED_COLOR_RE = /\b(?:oklch|oklab|lab|lch|color-mix)\([^)]*(?:\([^)]*\)[^)]*)*\)/gi;
const KEEP_RULE_RE = /\.(?:dr-|cv-|hc-|id-|print-)|^(?:\*|html|body|table|thead|tbody|tr|th|td|img|b|i|div|span)\b/i;

function buildSanitizedPrintCss(): string {
  const collected: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const rules = sheet.cssRules;
      if (!rules) continue;
      for (const rule of Array.from(rules)) {
        const text = rule.cssText;
        if (!text) continue;
        if (text.startsWith('@keyframes') || text.startsWith('@media print')) continue;
        if (KEEP_RULE_RE.test(text)) {
          collected.push(text.replace(UNSUPPORTED_COLOR_RE, '#111827'));
        }
      }
    } catch {
      // Cross-origin stylesheet — skip safely
    }
  }
  return collected.join('\n');
}

export async function exportElementsToPdf(
  selector: string,
  options: PdfExportOptions
): Promise<void> {
  const nodes = Array.from(document.querySelectorAll<HTMLElement>(selector));
  if (nodes.length === 0) {
    throw new Error('Không tìm thấy nội dung để xuất PDF.');
  }

  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import('html2canvas'),
    import('jspdf'),
  ]);

  const pdf = new jsPDF({
    orientation: options.orientation ?? 'landscape',
    unit: 'mm',
    format: options.format ?? 'a3',
    compress: true,
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const defaultScale = (options.format ?? 'a3') === 'a3' ? 1.25 : 1.65;
  const sanitizedCss = buildSanitizedPrintCss();

  const renderPage = async (node: HTMLElement, idx: number): Promise<string> => {
    const marker = `pdf-target-${idx}`;
    node.setAttribute('data-pdf-target', marker);
    try {
      const canvas = await html2canvas(node, {
        scale: options.scale ?? defaultScale,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
        removeContainer: true,
        ignoreElements: (el) => {
          const tag = el.tagName;
          if (tag === 'HEAD' || tag === 'HTML' || tag === 'BODY') return false;
          if (el === node || node.contains(el) || el.contains(node)) return false;
          return true;
        },
        onclone: (clonedDoc) => {
          clonedDoc.querySelectorAll('link[rel="stylesheet"], style').forEach((el) => el.remove());
          const style = clonedDoc.createElement('style');
          style.textContent = sanitizedCss;
          clonedDoc.head.appendChild(style);

          const target = clonedDoc.querySelector<HTMLElement>(`[data-pdf-target="${marker}"]`);
          if (target) {
            target.style.margin = '0';
            target.style.boxShadow = 'none';
            clonedDoc.body.style.margin = '0';
            clonedDoc.body.style.padding = '0';
            clonedDoc.body.style.background = '#ffffff';
          }
        },
      });
      return canvas.toDataURL('image/jpeg', 0.82);
    } finally {
      node.removeAttribute('data-pdf-target');
    }
  };

  // Process in concurrent batches of 3 for ~3x faster multi-page rendering
  const CONCURRENCY = 3;
  const images: string[] = new Array(nodes.length);
  for (let start = 0; start < nodes.length; start += CONCURRENCY) {
    const batch = nodes.slice(start, start + CONCURRENCY);
    const results = await Promise.all(batch.map((n, offset) => renderPage(n, start + offset)));
    results.forEach((img, offset) => {
      images[start + offset] = img;
    });
    await new Promise<void>((r) => setTimeout(r, 0));
  }

  for (let i = 0; i < images.length; i++) {
    if (i > 0) pdf.addPage();
    pdf.addImage(images[i], 'JPEG', 0, 0, pageWidth, pageHeight, undefined, 'FAST');
  }

  pdf.save(options.fileName);
}

/** Trigger the browser print dialog after fonts/layout have settled. */
export async function printNow(): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }
  await new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  );
  window.print();
}
