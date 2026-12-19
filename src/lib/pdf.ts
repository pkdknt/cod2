/**
 * Export rendered print sheets to PDF via html2canvas + jsPDF.
 * Both libraries are imported dynamically so they are only downloaded when the
 * user actually clicks "Xuất PDF" — never in the initial bundle.
 */

export interface PdfExportOptions {
  fileName: string;
  format?: 'a3' | 'a4' | 'a5' | 'a6';
  orientation?: 'landscape' | 'portrait';
  scale?: number;
}

export async function exportElementsToPdf(
  selector: string,
  options: PdfExportOptions
): Promise<void> {
  const nodes = Array.from(document.querySelectorAll<HTMLElement>(selector));
  if (nodes.length === 0) {
    throw new Error('Không tìm thấy nội dung để xuất PDF.');
  }

  const { default: html2canvas } = await import('html2canvas');
  const { jsPDF } = await import('jspdf');

  const pdf = new jsPDF({
    orientation: options.orientation ?? 'landscape',
    unit: 'mm',
    format: options.format ?? 'a3',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const defaultScale = (options.format ?? 'a3') === 'a3' ? 1.65 : 2;

  for (let i = 0; i < nodes.length; i++) {
    const canvas = await html2canvas(nodes[i], {
      scale: options.scale ?? defaultScale,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
      removeContainer: true,
    });
    const image = canvas.toDataURL('image/jpeg', 0.92);
    if (i > 0) pdf.addPage();
    pdf.addImage(image, 'JPEG', 0, 0, pageWidth, pageHeight, undefined, 'FAST');
    // Yield to the main thread between pages so the browser stays responsive
    if (i < nodes.length - 1) {
      await new Promise<void>((r) => setTimeout(r, 0));
    }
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
