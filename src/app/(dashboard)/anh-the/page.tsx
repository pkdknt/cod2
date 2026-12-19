'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Download,
  Image as ImageIcon,
  Printer,
  RotateCcw,
  Shirt,
  Sparkles,
  Upload,
} from 'lucide-react';
import Button from '@/components/ui/Button';
import Card, { CardHeader } from '@/components/ui/Card';
import { Field, Select } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import PageStyle from '@/components/print/PageStyle';
import { exportElementsToPdf, printNow } from '@/lib/pdf';
import {
  analyzeBackground,
  drawOutfitOverlay,
  removeBackgroundToWhite,
  type BgAnalysis,
  type BgMode,
  type OutfitConfig,
  type OutfitType,
  type PhotoAdjustments,
} from '@/lib/idPhoto';
import '@/styles/print.css';

type PhotoSizeKey = '2x3' | '3x4' | '4x6' | '3.5x4.5';
type PaperSizeKey = 'A4' | 'A5' | 'A6';

const PHOTO_SIZES: Record<PhotoSizeKey, { label: string; wMm: number; hMm: number }> = {
  '2x3': { label: '2 × 3 cm', wMm: 20, hMm: 30 },
  '3x4': { label: '3 × 4 cm', wMm: 30, hMm: 40 },
  '3.5x4.5': { label: '3.5 × 4.5 cm (Hộ chiếu)', wMm: 35, hMm: 45 },
  '4x6': { label: '4 × 6 cm', wMm: 40, hMm: 60 },
};

const PAPER_SIZES: Record<PaperSizeKey, { label: string; wMm: number; hMm: number; pdfFormat: 'a4' | 'a5' | 'a6' }> = {
  A4: { label: 'Khổ A4 (210 × 297 mm)', wMm: 210, hMm: 297, pdfFormat: 'a4' },
  A5: { label: 'Khổ A5 (148 × 210 mm)', wMm: 148, hMm: 210, pdfFormat: 'a5' },
  A6: { label: 'Khổ A6 (105 × 148 mm)', wMm: 105, hMm: 148, pdfFormat: 'a6' },
};

const OUTFIT_OPTIONS: { value: OutfitType; label: string }[] = [
  { value: 'none', label: 'Giữ nguyên trang phục gốc' },
  { value: 'male_shirt', label: 'Áo sơ mi Nam' },
  { value: 'male_shirt_tie', label: 'Áo sơ mi Nam + Cà vạt' },
  { value: 'male_suit', label: 'Áo Vest Nam + Cà vạt' },
  { value: 'female_shirt', label: 'Áo sơ mi Nữ' },
  { value: 'female_suit', label: 'Áo Vest Nữ' },
  { value: 'ao_dai', label: 'Áo dài truyền thống' },
];

const COLOR_SWATCHES = [
  { name: 'Trắng', hex: '#ffffff' },
  { name: 'Xanh nhạt', hex: '#dbeafe' },
  { name: 'Xanh dương', hex: '#2563eb' },
  { name: 'Xanh đen', hex: '#1e293b' },
  { name: 'Đen', hex: '#111827' },
  { name: 'Xám', hex: '#64748b' },
  { name: 'Hồng phấn', hex: '#fce7f3' },
  { name: 'Đỏ đô', hex: '#991b1b' },
  { name: 'Vàng kem', hex: '#fef3c7' },
];

const DEFAULT_OUTFIT: OutfitConfig = {
  type: 'none',
  color: '#ffffff',
  tieColor: '#1e3a8a',
  scale: 1,
  offsetX: 0,
  offsetY: 0,
};

const DEFAULT_ADJ: PhotoAdjustments = {
  zoom: 1,
  panX: 0,
  panY: 0,
  brightness: 102,
  contrast: 102,
};

export default function AnhThePage() {
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  const [sourceCanvas, setSourceCanvas] = useState<HTMLCanvasElement | null>(null);
  const [bgRemovedCanvas, setBgRemovedCanvas] = useState<HTMLCanvasElement | null>(null);
  const [bgAnalysis, setBgAnalysis] = useState<BgAnalysis | null>(null);
  const [bgMode, setBgMode] = useState<BgMode>('auto');
  const [tolerance, setTolerance] = useState(48);

  const [outfit, setOutfit] = useState<OutfitConfig>(DEFAULT_OUTFIT);
  const [adj, setAdj] = useState<PhotoAdjustments>(DEFAULT_ADJ);

  const [photoSize, setPhotoSize] = useState<PhotoSizeKey>('3x4');
  const [paperSize, setPaperSize] = useState<PaperSizeKey>('A4');
  const [countMode, setCountMode] = useState<string>('auto');
  const [finalDataUrl, setFinalDataUrl] = useState<string>('');

  // Load image from File/Blob into normalized high-res working canvas (max 1200px)
  const loadImageFile = useCallback(
    (file: File | Blob) => {
      const url = URL.createObjectURL(file);
      const img = new window.Image();
      img.onload = () => {
        const maxSide = 1200;
        const ratio = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * ratio));
        const h = Math.max(1, Math.round(img.height * ratio));

        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d')!;
        ctx.drawImage(img, 0, 0, w, h);

        const analysis = analyzeBackground(ctx.getImageData(0, 0, w, h));
        setBgAnalysis(analysis);
        setSourceCanvas(c);
        setBgMode('auto');
        setAdj(DEFAULT_ADJ);
        URL.revokeObjectURL(url);

        if (analysis.detected === 'white') {
          toast('Nhận diện nền trắng — giữ nguyên nền gốc rõ nét.', 'info');
        } else if (analysis.detected === 'blue') {
          toast('Nhận diện nền xanh — đã tự động chuyển sang nền trắng.', 'success');
        } else {
          toast('Đã tải ảnh lên thành công.', 'success');
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        toast('Không thể đọc file ảnh này.', 'error');
      };
      img.src = url;
    },
    [toast]
  );

  // Support Ctrl+V paste image directly anywhere on the page
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            loadImageFile(blob);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [loadImageFile]);

  // Re-run background removal only when source, bgMode, or tolerance changes
  useEffect(() => {
    if (!sourceCanvas || !bgAnalysis) {
      setBgRemovedCanvas(null);
      return;
    }

    const shouldRemove =
      bgMode === 'force_white' || (bgMode === 'auto' && bgAnalysis.shouldRemove);

    if (!shouldRemove) {
      setBgRemovedCanvas(sourceCanvas);
      return;
    }

    const processed = removeBackgroundToWhite(sourceCanvas, bgAnalysis, tolerance);
    setBgRemovedCanvas(processed);
  }, [sourceCanvas, bgAnalysis, bgMode, tolerance]);

  // Render final high-DPI cropped ID photo + outfit overlay
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas || !bgRemovedCanvas) {
      setFinalDataUrl('');
      return;
    }

    const spec = PHOTO_SIZES[photoSize];
    // 300 DPI equivalent (~118 px per cm -> e.g. 3x4 = 354 x 472, use 2x crisp = 600 x 800)
    const outW = Math.round(spec.wMm * 20);
    const outH = Math.round(spec.hMm * 20);
    canvas.width = outW;
    canvas.height = outH;

    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Pure white base
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outW, outH);

    // Cover-fit source image with user zoom & pan
    const srcW = bgRemovedCanvas.width;
    const srcH = bgRemovedCanvas.height;
    const baseScale = Math.max(outW / srcW, outH / srcH) * adj.zoom;
    const drawW = srcW * baseScale;
    const drawH = srcH * baseScale;
    const drawX = (outW - drawW) / 2 + adj.panX * outW;
    const drawY = (outH - drawH) / 2 + adj.panY * outH;

    ctx.save();
    ctx.filter = `brightness(${adj.brightness}%) contrast(${adj.contrast}%)`;
    ctx.drawImage(bgRemovedCanvas, drawX, drawY, drawW, drawH);
    ctx.restore();

    // Draw selected crisp vector outfit
    drawOutfitOverlay(ctx, outW, outH, outfit);

    setFinalDataUrl(canvas.toDataURL('image/png', 1.0));
  }, [bgRemovedCanvas, photoSize, adj, outfit]);

  // Compute paper print grid
  const printLayout = useMemo(() => {
    const paper = PAPER_SIZES[paperSize];
    const photo = PHOTO_SIZES[photoSize];
    const marginMm = 6;
    const gapMm = 3;
    const usableW = paper.wMm - marginMm * 2;
    const usableH = paper.hMm - marginMm * 2;

    const cols = Math.max(1, Math.floor((usableW + gapMm) / (photo.wMm + gapMm)));
    const rows = Math.max(1, Math.floor((usableH + gapMm) / (photo.hMm + gapMm)));
    const maxCount = cols * rows;
    const count = countMode === 'auto' ? maxCount : Math.min(Number(countMode) || maxCount, maxCount);

    return { paper, photo, cols, maxCount, count, gapMm };
  }, [paperSize, photoSize, countMode]);

  const downloadSinglePng = () => {
    if (!finalDataUrl) return;
    const a = document.createElement('a');
    a.href = finalDataUrl;
    a.download = `Anh_The_${photoSize}_${Date.now()}.png`;
    a.click();
    toast('Đã tải ảnh thẻ PNG sắc nét.', 'success');
  };

  const handleExportPdf = async () => {
    try {
      await exportElementsToPdf('.id-print-sheet', {
        fileName: `Anh_The_${photoSize}_${paperSize}.pdf`,
        format: printLayout.paper.pdfFormat,
        orientation: 'portrait',
      });
      toast('Đã xuất file PDF in ảnh thẻ.', 'success');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const bgBadge =
    !bgAnalysis
      ? null
      : bgAnalysis.detected === 'white'
        ? { text: 'Phát hiện: Nền trắng (Giữ nguyên)', cls: 'bg-slate-100 text-slate-700 border-slate-200' }
        : bgAnalysis.detected === 'blue'
          ? { text: 'Phát hiện: Nền xanh → Tự chuyển nền trắng', cls: 'bg-teal-50 text-teal-700 border-teal-200' }
          : { text: 'Nền ảnh gốc', cls: 'bg-amber-50 text-amber-700 border-amber-200' };

  return (
    <div className="flex flex-col gap-4">
      <PageStyle size={`${paperSize} portrait`} margin="5mm" />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-black tracking-tight text-ink md:text-2xl">
            <Camera className="h-5 w-5 text-primary md:h-6 md:w-6" /> TẠO ẢNH THẺ CHUYÊN NGHIỆP
          </h1>
          <p className="mt-0.5 text-[11px] font-semibold text-ink-muted md:text-xs">
            Tự động chuyển nền xanh sang trắng, giữ nguyên khuôn mặt & tóc, thay áo sơ mi / vest / áo dài, in khổ A6 / A5 / A4.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) loadImageFile(f);
              e.target.value = '';
            }}
          />
          <Button variant="secondary" icon={<Upload className="h-4 w-4" />} onClick={() => fileRef.current?.click()}>
            Chọn / Dán ảnh (Ctrl+V)
          </Button>
          <Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={downloadSinglePng} disabled={!finalDataUrl}>
            Tải ảnh đơn
          </Button>
          <Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={handleExportPdf} disabled={!finalDataUrl}>
            Xuất PDF
          </Button>
          <Button variant="primary" icon={<Printer className="h-4 w-4" />} onClick={printNow} disabled={!finalDataUrl}>
            In ảnh thẻ
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[410px_1fr]">
        {/* Left Controls */}
        <div className="space-y-4 print:hidden">
          {/* 1. Background & Image Adjustments */}
          <Card flush>
            <div className="p-4 space-y-3">
              <CardHeader
                title="1. Xử lý nền & Căn chỉnh ảnh"
                actions={
                  <button
                    type="button"
                    onClick={() => {
                      setAdj(DEFAULT_ADJ);
                      setOutfit(DEFAULT_OUTFIT);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-ink-muted hover:text-ink"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Đặt lại
                  </button>
                }
              />

              {bgBadge && (
                <div className={`rounded-xl border px-3 py-2 text-xs font-bold flex items-center gap-2 ${bgBadge.cls}`}>
                  <Sparkles className="h-4 w-4 shrink-0" />
                  <span>{bgBadge.text}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <Field label="Chế độ nền">
                  <Select value={bgMode} onChange={(e) => setBgMode(e.target.value as BgMode)}>
                    <option value="auto">Tự động (Xanh → Trắng)</option>
                    <option value="force_white">Luôn chuyển nền trắng</option>
                    <option value="keep">Giữ nền gốc</option>
                  </Select>
                </Field>
                <Field label={`Độ mượt viền (${tolerance})`}>
                  <input
                    type="range"
                    min={20}
                    max={85}
                    value={tolerance}
                    onChange={(e) => setTolerance(Number(e.target.value))}
                    className="w-full accent-teal-600 mt-2"
                  />
                </Field>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <Field label={`Phóng to (${Math.round(adj.zoom * 100)}%)`}>
                  <input
                    type="range"
                    min={80}
                    max={200}
                    value={Math.round(adj.zoom * 100)}
                    onChange={(e) => setAdj({ ...adj, zoom: Number(e.target.value) / 100 })}
                    className="w-full accent-teal-600"
                  />
                </Field>
                <Field label="Dịch ngang">
                  <input
                    type="range"
                    min={-40}
                    max={40}
                    value={Math.round(adj.panX * 100)}
                    onChange={(e) => setAdj({ ...adj, panX: Number(e.target.value) / 100 })}
                    className="w-full accent-teal-600"
                  />
                </Field>
                <Field label="Dịch dọc">
                  <input
                    type="range"
                    min={-40}
                    max={40}
                    value={Math.round(adj.panY * 100)}
                    onChange={(e) => setAdj({ ...adj, panY: Number(e.target.value) / 100 })}
                    className="w-full accent-teal-600"
                  />
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <Field label={`Độ sáng (${adj.brightness}%)`}>
                  <input
                    type="range"
                    min={85}
                    max={125}
                    value={adj.brightness}
                    onChange={(e) => setAdj({ ...adj, brightness: Number(e.target.value) })}
                    className="w-full accent-teal-600"
                  />
                </Field>
                <Field label={`Tương phản (${adj.contrast}%)`}>
                  <input
                    type="range"
                    min={85}
                    max={125}
                    value={adj.contrast}
                    onChange={(e) => setAdj({ ...adj, contrast: Number(e.target.value) })}
                    className="w-full accent-teal-600"
                  />
                </Field>
              </div>
            </div>
          </Card>

          {/* 2. Outfit Replacement */}
          <Card flush>
            <div className="p-4 space-y-3">
              <CardHeader title="2. Thay trang phục (Áo sơ mi / Vest / Áo dài)" />
              <Field label="Chọn kiểu áo">
                <Select
                  value={outfit.type}
                  onChange={(e) => setOutfit({ ...outfit, type: e.target.value as OutfitType })}
                >
                  {OUTFIT_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </Select>
              </Field>

              {outfit.type !== 'none' && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-ink-soft mb-1.5">Màu áo tự chọn</label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {COLOR_SWATCHES.map((c) => (
                        <button
                          key={c.hex}
                          type="button"
                          title={c.name}
                          onClick={() => setOutfit({ ...outfit, color: c.hex })}
                          className={`h-6 w-6 rounded-full border transition-transform ${
                            outfit.color.toLowerCase() === c.hex
                              ? 'scale-110 ring-2 ring-primary border-white'
                              : 'border-slate-300 hover:scale-105'
                          }`}
                          style={{ backgroundColor: c.hex }}
                        />
                      ))}
                      <label className="inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1 text-[11px] font-bold text-ink-soft cursor-pointer hover:bg-canvas">
                        <Shirt className="h-3.5 w-3.5" />
                        <span>Khác</span>
                        <input
                          type="color"
                          value={outfit.color}
                          onChange={(e) => setOutfit({ ...outfit, color: e.target.value })}
                          className="sr-only"
                        />
                      </label>
                    </div>
                  </div>

                  {(outfit.type === 'male_shirt_tie' || outfit.type === 'male_suit') && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-ink-soft">Màu cà vạt:</span>
                      <input
                        type="color"
                        value={outfit.tieColor}
                        onChange={(e) => setOutfit({ ...outfit, tieColor: e.target.value })}
                        className="h-7 w-14 rounded border border-line cursor-pointer"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2">
                    <Field label={`Cỡ áo (${Math.round(outfit.scale * 100)}%)`}>
                      <input
                        type="range"
                        min={65}
                        max={150}
                        value={Math.round(outfit.scale * 100)}
                        onChange={(e) => setOutfit({ ...outfit, scale: Number(e.target.value) / 100 })}
                        className="w-full accent-teal-600"
                      />
                    </Field>
                    <Field label="Áo Trái/Phải">
                      <input
                        type="range"
                        min={-25}
                        max={25}
                        value={Math.round(outfit.offsetX * 100)}
                        onChange={(e) => setOutfit({ ...outfit, offsetX: Number(e.target.value) / 100 })}
                        className="w-full accent-teal-600"
                      />
                    </Field>
                    <Field label="Áo Lên/Xuống">
                      <input
                        type="range"
                        min={-25}
                        max={25}
                        value={Math.round(outfit.offsetY * 100)}
                        onChange={(e) => setOutfit({ ...outfit, offsetY: Number(e.target.value) / 100 })}
                        className="w-full accent-teal-600"
                      />
                    </Field>
                  </div>
                </>
              )}
            </div>
          </Card>

          {/* 3. Print Layout Settings */}
          <Card flush>
            <div className="p-4 space-y-3">
              <CardHeader title="3. Kích thước ảnh & Khổ giấy in" />
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Field label="Cỡ ảnh thẻ">
                  <Select value={photoSize} onChange={(e) => setPhotoSize(e.target.value as PhotoSizeKey)}>
                    {Object.entries(PHOTO_SIZES).map(([k, v]) => (
                      <option key={k} value={k}>{v.label}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Khổ giấy in">
                  <Select value={paperSize} onChange={(e) => setPaperSize(e.target.value as PaperSizeKey)}>
                    {Object.entries(PAPER_SIZES).map(([k, v]) => (
                      <option key={k} value={k}>{v.label}</option>
                    ))}
                  </Select>
                </Field>
              </div>
              <Field
                label="Số ảnh trên 1 trang giấy"
                hint={`Khổ ${paperSize} chứa tối đa ${printLayout.maxCount} ảnh ${PHOTO_SIZES[photoSize].label}`}
              >
                <Select value={countMode} onChange={(e) => setCountMode(e.target.value)}>
                  <option value="auto">Tự động đầy trang ({printLayout.maxCount} ảnh)</option>
                  {[1, 2, 4, 6, 8, 9, 12]
                    .filter((n) => n <= printLayout.maxCount)
                    .map((n) => (
                      <option key={n} value={String(n)}>{n} ảnh / trang</option>
                    ))}
                </Select>
              </Field>
            </div>
          </Card>
        </div>

        {/* Right Live Preview & Print Sheet */}
        <div className="space-y-4">
          {/* Hidden High-DPI working canvas */}
          <canvas ref={previewCanvasRef} className="hidden" />

          {!sourceCanvas ? (
            <div
              onClick={() => fileRef.current?.click()}
              className="print:hidden flex min-h-[420px] cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-line bg-surface p-8 text-center transition-colors hover:border-primary hover:bg-primary-soft/20"
            >
              <ImageIcon className="mb-3 h-12 w-12 text-primary" />
              <h3 className="text-base font-black text-ink">Chưa có ảnh — Bấm để chọn ảnh hoặc nhấn Ctrl+V</h3>
              <p className="mt-1 max-w-md text-xs font-medium text-ink-muted">
                Hỗ trợ ảnh từ máy tính, Zalo, điện thoại. Ảnh nền xanh sẽ tự động chuyển sang nền trắng rõ nét; ảnh nền trắng được giữ nguyên.
              </p>
              <Button variant="primary" size="sm" className="mt-4" icon={<Upload className="h-4 w-4" />}>
                Chọn ảnh từ máy
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Single ID Photo Preview Card */}
              <div className="print:hidden flex flex-wrap items-center gap-6 rounded-2xl border border-line bg-surface p-4 shadow-card">
                <div className="shrink-0">
                  <p className="mb-1.5 text-[11px] font-bold uppercase text-ink-muted">Xem trước 1 ảnh ({PHOTO_SIZES[photoSize].label})</p>
                  {finalDataUrl && (
                    <img
                      src={finalDataUrl}
                      alt="Ảnh thẻ xem trước"
                      className="h-44 w-auto rounded-lg border border-slate-300 object-contain shadow-sm"
                    />
                  )}
                </div>
                <div className="space-y-1.5 text-xs text-ink-soft">
                  <p className="font-bold text-ink">Bố cục trang in: {paperSize} — {printLayout.count} ảnh</p>
                  <p>Kích thước mỗi ảnh: <b>{printLayout.photo.wMm} × {printLayout.photo.hMm} mm</b></p>
                  <p>Độ phân giải xuất: <b>Chất lượng in cao (không răn cưa)</b></p>
                  <p className="text-[11px] text-ink-muted">
                    Mẹo: Dùng các thanh kéo <b>Áo Lên/Xuống</b> và <b>Cỡ áo</b> bên trái để cổ áo khớp tự nhiên với cổ người.
                  </p>
                </div>
              </div>

              {/* Printable Sheet */}
              <div className="print-area overflow-auto rounded-2xl border border-line bg-slate-200/70 p-4 print:border-0 print:bg-white print:p-0">
                <div
                  className="id-print-sheet print-sheet mx-auto bg-white shadow-md print:shadow-none"
                  style={{
                    width: `${printLayout.paper.wMm}mm`,
                    minHeight: `${printLayout.paper.hMm}mm`,
                    padding: '6mm',
                    boxSizing: 'border-box',
                  }}
                >
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: `repeat(${printLayout.cols}, ${printLayout.photo.wMm}mm)`,
                      gap: `${printLayout.gapMm}mm`,
                      justifyContent: 'center',
                    }}
                  >
                    {Array.from({ length: printLayout.count }).map((_, i) => (
                      <div
                        key={i}
                        style={{
                          width: `${printLayout.photo.wMm}mm`,
                          height: `${printLayout.photo.hMm}mm`,
                          border: '0.25mm dashed #cbd5e1',
                          overflow: 'hidden',
                          boxSizing: 'border-box',
                        }}
                      >
                        {finalDataUrl && (
                          <img
                            src={finalDataUrl}
                            alt={`Ảnh ${i + 1}`}
                            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
