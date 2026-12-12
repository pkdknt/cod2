'use client';

import React, { useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Download, FileSpreadsheet, Plus, Printer, Settings2, UserPlus } from 'lucide-react';
import Button from '@/components/ui/Button';
import Card, { CardHeader } from '@/components/ui/Card';
import { Field, Input, Select } from '@/components/ui/Field';
import { EmptyState } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import HealthCard, { type HealthCardData, type HealthCardTemplate, type Signer } from '@/components/print/HealthCard';
import PageStyle from '@/components/print/PageStyle';
import { detectHeaderRow, mapColumnsByRegex, readSheetMatrix, rowsToObjects } from '@/lib/excelImport';
import { displayDate } from '@/lib/bhyt';
import { exportElementsToPdf, printNow } from '@/lib/pdf';
import '@/styles/print.css';
import '@/styles/health-card.css';

const DEFAULT_TEMPLATE: HealthCardTemplate = {
  companyLine1: 'CTY TNHH PKĐK NHƠN TÂM',
  companyLine2: 'PHÒNG KHÁM ĐA KHOA',
  companyLine3: 'NHƠN TÂM',
  certPrefix: 'Số:',
  certSuffix: '/26/CNSKTX',
  nation: 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM',
  nationSub: 'Độc lập - Tự do - Hạnh phúc',
  title: 'CHỨNG NHẬN SỨC KHỎE',
  labelName: 'Họ tên:',
  labelBirth: 'Sinh năm:',
  labelGender: 'Giới tính:',
  labelAddress: 'Địa chỉ hiện tại:',
  labelUnit: 'Đơn vị:',
  labelExamDate: 'Kiểm tra sức khỏe ngày:',
  labelConclusion: 'Kết luận:',
  conclusion: 'ĐỦ SỨC KHỎE',
};

const TEMPLATE_FIELDS: { key: keyof HealthCardTemplate; label: string }[] = [
  { key: 'companyLine1', label: 'Dòng 1' },
  { key: 'companyLine2', label: 'Dòng 2' },
  { key: 'companyLine3', label: 'Dòng 3' },
  { key: 'certPrefix', label: 'Tiền tố số' },
  { key: 'certSuffix', label: 'Hậu tố số' },
  { key: 'title', label: 'Tiêu đề' },
  { key: 'conclusion', label: 'Kết luận' },
];

const COLUMN_RULES: [RegExp, string][] = [
  [/^code$|^ma$|^ma so$|^so$|^stt$|^so tt$|^so the$|^so phieu$|^so chung nhan$/, 'code'],
  [/^ten$|ho ten|ho va ten|ten khach|ten nguoi/, 'name'],
  [/^ns$|nam sinh|ngay sinh|ngay thang nam sinh/, 'birth'],
  [/^gt$|gioi tinh|^phai$/, 'gender'],
  [/dia chi hien tai|dia chi|cu ngu|cu tru|cho o/, 'address'],
  [/^cty$|don vi|cong ty|to chuc|noi lam viec/, 'unit'],
  [/ngay ket luan|ngay kham|ngay kiem tra|^ngay$/, 'examDate'],
];

const DIRECTOR: Signer = { role: 'GIÁM ĐỐC', name: 'BS. CKI. NGUYỄN THỊ HIỀN' };
const VICE: Signer = { role: 'PHÓ GIÁM ĐỐC', name: 'BS. CKI. LÊ THỊ THU BA' };

const EMPTY_MANUAL: HealthCardData = {
  code: '',
  name: '',
  birth: '',
  gender: '',
  address: '',
  unit: '',
  examDate: '',
};

/** Render a date cell as dd/mm/yyyy (Excel dates arrive as serial numbers). */
function fmtDateCell(value: unknown): string {
  return displayDate(value) || String(value ?? '').trim();
}

function signerFor(index: number, mode: string): Signer {
  if (mode === 'director') return DIRECTOR;
  if (mode === 'vice') return VICE;
  return index % 2 === 0 ? DIRECTOR : VICE;
}

export default function TheXanhPage() {
  const { toast } = useToast();
  const [rows, setRows] = useState<HealthCardData[]>([]);
  const [template, setTemplate] = useState<HealthCardTemplate>(DEFAULT_TEMPLATE);
  const [signMode, setSignMode] = useState('alternate');
  const [defaultCode, setDefaultCode] = useState('07072602');
  const [defaultExamDate, setDefaultExamDate] = useState('');
  const [showSettings, setShowSettings] = useState(true);
  const [showManual, setShowManual] = useState(false);
  const [manual, setManual] = useState<HealthCardData>(EMPTY_MANUAL);
  const [paperSize, setPaperSize] = useState<'A4' | 'A5'>('A4');
  const [cardsPerPage, setCardsPerPage] = useState<1 | 2 | 3 | 4>(4);
  const fileRef = useRef<HTMLInputElement>(null);

  const effectivePerPage = paperSize === 'A5' ? 1 : cardsPerPage;

  const pages = useMemo(() => {
    const out: HealthCardData[][] = [];
    for (let i = 0; i < rows.length; i += effectivePerPage) {
      out.push(rows.slice(i, i + effectivePerPage));
    }
    return out;
  }, [rows, effectivePerPage]);

  const handlePaperChange = (next: 'A4' | 'A5') => {
    setPaperSize(next);
    if (next === 'A5') setCardsPerPage(1);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const matrix = await readSheetMatrix(file);
      const headerIndex = detectHeaderRow(
        matrix,
        [(k) => k.includes('ten'), (k) => k.includes('sinh') || k.includes('code') || k.includes('ma') || k === 'ns' || k === 'gt' || k.includes('cty') || k.includes('diachi')],
        0
      );
      const headers = (matrix[headerIndex] || []).map((c) => String(c ?? ''));
      const fieldMap = mapColumnsByRegex(headers, COLUMN_RULES);
      const raw = rowsToObjects(matrix, headerIndex, fieldMap);

      const data: HealthCardData[] = raw.map((r) => ({
        code: String(r.code ?? ''),
        name: String(r.name ?? ''),
        birth: fmtDateCell(r.birth),
        gender: String(r.gender ?? ''),
        address: String(r.address ?? ''),
        unit: String(r.unit ?? ''),
        examDate: fmtDateCell(r.examDate),
      }));

      if (!data.some((d) => d.name)) {
        throw new Error('Không tìm thấy cột tên người kiểm tra trong file.');
      }
      setRows(data);
      toast(`Đã đọc ${data.length} dòng dữ liệu.`, 'success');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  const applyManualSingle = () => {
    if (!manual.name.trim()) {
      toast('Vui lòng nhập họ tên.', 'error');
      return;
    }
    const entry: HealthCardData = {
      ...manual,
      birth: fmtDateCell(manual.birth),
      examDate: fmtDateCell(manual.examDate),
    };
    setRows([entry]);
    toast('Đã tạo 1 thẻ từ thông tin vừa nhập.', 'success');
  };

  const appendManualRow = () => {
    if (!manual.name.trim()) {
      toast('Vui lòng nhập họ tên.', 'error');
      return;
    }
    const entry: HealthCardData = {
      ...manual,
      birth: fmtDateCell(manual.birth),
      examDate: fmtDateCell(manual.examDate),
    };
    setRows((prev) => [...prev, entry]);
    setManual(EMPTY_MANUAL);
    toast('Đã thêm thẻ vào danh sách in.', 'success');
  };

  const handleExportPdf = async () => {
    try {
      await exportElementsToPdf('.hc-page', {
        fileName: `The_Chung_Nhan_Suc_Khoe_${paperSize}.pdf`,
        format: paperSize === 'A5' ? 'a5' : 'a4',
        orientation: 'landscape',
      });
      toast('Đã xuất PDF.', 'success');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  const pageClass =
    paperSize === 'A5'
      ? 'hc-page hc-page--a5'
      : effectivePerPage === 1
        ? 'hc-page hc-page--1'
        : effectivePerPage === 2
          ? 'hc-page hc-page--2'
          : 'hc-page';

  return (
    <div className="flex flex-col gap-4">
      <PageStyle size={paperSize === 'A5' ? 'A5 landscape' : 'A4 landscape'} margin="6mm" />
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-black tracking-tight text-ink md:text-2xl">
            <FileSpreadsheet className="h-5 w-5 text-primary md:h-6 md:w-6" /> THẺ CHỨNG NHẬN SỨC KHỎE
          </h1>
          <p className="mt-0.5 text-[11px] font-semibold text-ink-muted md:text-xs">
            Mail merge {paperSize} ngang — {effectivePerPage} thẻ trên 1 mặt giấy, luân phiên người ký.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" icon={<UserPlus className="h-4 w-4" />} onClick={() => setShowManual((s) => !s)}>
            {showManual ? 'Ẩn tự nhập 1 người' : 'Tự nhập 1 người'}
          </Button>
          <Button variant="secondary" icon={<Settings2 className="h-4 w-4" />} onClick={() => setShowSettings((s) => !s)}>
            {showSettings ? 'Ẩn cài đặt' : 'Hiện cài đặt'}
          </Button>

          {/* Paper Size & Cards Per Page Print Selectors */}
          <div className="flex items-center gap-1.5 rounded-xl border border-line bg-surface px-2 py-1">
            <select
              aria-label="Khổ giấy in"
              value={paperSize}
              onChange={(e) => handlePaperChange(e.target.value as 'A4' | 'A5')}
              className="bg-transparent text-xs font-bold text-ink outline-none cursor-pointer"
            >
              <option value="A4">Khổ A4</option>
              <option value="A5">Khổ A5</option>
            </select>
            <span className="text-line-strong">|</span>
            <select
              aria-label="Số thẻ trên 1 mặt giấy"
              value={effectivePerPage}
              disabled={paperSize === 'A5'}
              onChange={(e) => setCardsPerPage(Number(e.target.value) as 1 | 2 | 3 | 4)}
              className="bg-transparent text-xs font-bold text-ink outline-none cursor-pointer disabled:opacity-60"
            >
              <option value={1}>1 thẻ / mặt</option>
              <option value={2}>2 thẻ / mặt</option>
              <option value={3}>3 thẻ / mặt</option>
              <option value={4}>4 thẻ / mặt</option>
            </select>
            <Button variant="primary" size="sm" icon={<Printer className="h-4 w-4" />} onClick={printNow} disabled={!rows.length}>
              In thẻ
            </Button>
          </div>

          <Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={handleExportPdf} disabled={!rows.length}>
            Xuất PDF
          </Button>
        </div>
      </div>

      {/* Collapsible Single-Person Manual Entry Card */}
      {showManual && (
        <div className="print:hidden">
          <Card flush>
            <div className="p-5">
              <CardHeader
                title="Tự nhập thông tin 1 người"
                subtitle="Nhập nhanh thông tin trực tiếp lên thẻ mà không cần file Excel"
                actions={
                  <button
                    type="button"
                    onClick={() => setShowManual(false)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-ink-muted hover:text-ink"
                  >
                    Thu gọn <ChevronUp className="h-4 w-4" />
                  </button>
                }
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Field label="Họ tên *">
                  <Input
                    placeholder="VD: NGUYỄN VĂN A"
                    value={manual.name}
                    onChange={(e) => setManual({ ...manual, name: e.target.value })}
                  />
                </Field>
                <Field label="Ngày sinh">
                  <Input
                    placeholder="dd/mm/yyyy hoặc năm"
                    value={manual.birth}
                    onChange={(e) => setManual({ ...manual, birth: e.target.value })}
                  />
                </Field>
                <Field label="Giới tính">
                  <Select
                    value={manual.gender}
                    onChange={(e) => setManual({ ...manual, gender: e.target.value })}
                  >
                    <option value="">—</option>
                    <option value="Nam">Nam</option>
                    <option value="Nữ">Nữ</option>
                  </Select>
                </Field>
                <Field label="Số thẻ (bỏ trống sẽ lấy mặc định)">
                  <Input
                    placeholder={defaultCode}
                    value={manual.code}
                    onChange={(e) => setManual({ ...manual, code: e.target.value })}
                  />
                </Field>
                <Field label="Địa chỉ hiện tại" className="sm:col-span-2">
                  <Input
                    placeholder="Nhập địa chỉ..."
                    value={manual.address}
                    onChange={(e) => setManual({ ...manual, address: e.target.value })}
                  />
                </Field>
                <Field label="Đơn vị (CTY)">
                  <Input
                    placeholder="Nhập tên công ty / đơn vị..."
                    value={manual.unit}
                    onChange={(e) => setManual({ ...manual, unit: e.target.value })}
                  />
                </Field>
                <Field label="Ngày kết luận sức khỏe">
                  <Input
                    type="date"
                    value={manual.examDate}
                    onChange={(e) => setManual({ ...manual, examDate: e.target.value })}
                  />
                </Field>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="primary" size="sm" onClick={applyManualSingle}>
                  Hiển thị 1 thẻ này
                </Button>
                <Button variant="secondary" size="sm" icon={<Plus className="h-4 w-4" />} onClick={appendManualRow}>
                  Thêm vào danh sách ({rows.length})
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}

      {!showManual && (
        <div className="print:hidden flex justify-start">
          <button
            type="button"
            onClick={() => setShowManual(true)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
          >
            <ChevronDown className="h-3.5 w-3.5" /> Mở form tự nhập thông tin 1 người
          </button>
        </div>
      )}

      <div className={`grid grid-cols-1 gap-4 ${showSettings ? 'xl:grid-cols-[360px_1fr]' : ''}`}>
        {showSettings && (
          <div className="space-y-4 print:hidden">
            <Card flush>
              <div className="p-5">
                <CardHeader title="Dữ liệu nguồn" subtitle="Đọc file Excel (.xlsx / .csv)" />
                <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleImport} className="block w-full text-xs" />
                <p className="mt-3 text-[11px] font-medium leading-relaxed text-ink-muted">
                  Cột hỗ trợ: Mã/Số, Tên, NS (Ngày sinh), GT (Giới tính), Địa chỉ, CTY (Đơn vị), Ngày khám.
                </p>
              </div>
            </Card>

            <Card flush>
              <div className="p-5">
                <CardHeader title="Nội dung thẻ" />
                <div className="space-y-3">
                  {TEMPLATE_FIELDS.map((f) => (
                    <Field key={String(f.key)} label={f.label}>
                      <Input
                        value={template[f.key]}
                        onChange={(e) => setTemplate({ ...template, [f.key]: e.target.value })}
                      />
                    </Field>
                  ))}
                  <Field label="Mã số mặc định (khi thiếu trong Excel)">
                    <Input value={defaultCode} onChange={(e) => setDefaultCode(e.target.value)} />
                  </Field>
                  <Field label="Ngày kết luận sức khỏe" hint="Áp dụng cho thẻ khi file Excel không có cột ngày khám.">
                    <Input type="date" value={defaultExamDate} onChange={(e) => setDefaultExamDate(e.target.value)} />
                  </Field>
                  <Field label="Người ký">
                    <Select value={signMode} onChange={(e) => setSignMode(e.target.value)}>
                      <option value="alternate">Luân phiên 2 người</option>
                      <option value="director">Tất cả: Giám đốc</option>
                      <option value="vice">Tất cả: Phó Giám đốc</option>
                    </Select>
                  </Field>
                </div>
              </div>
            </Card>
          </div>
        )}

        <div className="print-area">
          {rows.length === 0 ? (
            <EmptyState
              title="Chưa có dữ liệu"
              description="Nhập file Excel hoặc bấm 'Tự nhập 1 người' để tạo thẻ chứng nhận sức khỏe."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button variant="primary" size="sm" onClick={() => fileRef.current?.click()}>
                    Chọn file Excel
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => setShowManual(true)}>
                    Tự nhập 1 người
                  </Button>
                </div>
              }
            />
          ) : (
            pages.map((pageRows, pageIndex) => (
              <div key={pageIndex} className={pageClass}>
                {pageRows.map((row, i) => (
                  <HealthCard
                    key={`${pageIndex}-${i}`}
                    data={{
                      ...row,
                      code: row.code || defaultCode,
                      examDate: row.examDate || (defaultExamDate ? displayDate(defaultExamDate) : ''),
                    }}
                    template={template}
                    signer={signerFor(pageIndex * effectivePerPage + i, signMode)}
                    logoSrc="/logo-nhontam.png"
                  />
                ))}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
