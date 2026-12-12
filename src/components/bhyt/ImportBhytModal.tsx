'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, FileSpreadsheet, Loader2, Upload, AlertCircle } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { detectHeaderRow, mapColumnsByRegex, readSheetMatrix, rowsToObjects, readSheetNames } from '@/lib/excelImport';
import type { BhytCustomerInput } from '@/lib/types';

const COLUMN_RULES: [RegExp, string][] = [
  [/ho ten|ho va ten|^ten$|ten khach|ten benh nhan|ten nguoi benh|ten nguoi tiem/, 'hoTen'],
  [/ma so bhxh|ma bhxh|ma so bhyt|ma bhyt|ma the bhyt|^so bhxh$|^so the$/, 'maBHXH'],
  [/cccd|cmnd|can cuoc|so dinh danh/, 'cccd'],
  [/ngay.*sinh|nam sinh/, 'ngaySinh'],
  [/gioi tinh|^phai$|^gt$/, 'gioiTinh'],
  [/khai sinh/, 'noiKhaiSinh'],
  [/kcb ban dau|noi kcb|noi dkkcb/, 'noiKCB'],
  [/ngay bien lai/, 'ngayBienLai'],
  [/so bien lai/, 'soBienLai'],
  [/tien luong|so tien dong|muc dong/, 'soTienDong'],
  [/ho tro/, 'hoTroThem'],
  [/ma so nhan vien thu|ma nv thu/, 'maNVThu'],
  [/dien thoai|so dien thoai|^sdt$|^dt$/, 'dienThoai'],
  [/thoi han su dung the.*den ngay|han the den ngay|han the bhyt|^han the$|han su dung|thoi han the|ngay het han|gia tri den|^den ngay$/, 'hanThe'],
  [/gia han tang moi|loai ho so/, 'loaiHoSo'],
  [/ngay goi/, 'ngayGoi'],
  [/trang thai xu ly/, 'workflowStatus'],
  [/nguoi quen|nguoi nha nv/, 'nguoiGioiThieu'],
  [/ghi chu/, 'ghiChu'],
];

interface ImportBhytModalProps {
  open: boolean;
  file: File | null;
  onClose: () => void;
  onImported: () => void;
}

export default function ImportBhytModal({ open, file, onClose, onImported }: ImportBhytModalProps) {
  const { toast } = useToast();
  const [sheets, setSheets] = useState<string[]>([]);
  const [sheet, setSheet] = useState('');
  const [status, setStatus] = useState('');
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [done, setDone] = useState(false);

  const reset = () => {
    setSheets([]);
    setSheet('');
    setStatus('');
    setProgress(0);
    setErrorMsg('');
    setDone(false);
  };

  const executeImport = async (targetFile: File, targetSheet?: string) => {
    setBusy(true);
    setErrorMsg('');
    setStatus('Đang phân tích dữ liệu Excel...');
    setProgress(5);

    try {
      const matrix = await readSheetMatrix(targetFile, targetSheet || undefined);
      const headerIndex = detectHeaderRow(
        matrix,
        [
          (k) => k.includes('ten'),
          (k) => k.includes('bhxh') || k.includes('bhyt') || k.includes('sinh') || k.includes('cccd'),
        ],
        0
      );
      const headers = (matrix[headerIndex] || []).map((c) => String(c ?? ''));
      const fieldMap = mapColumnsByRegex(headers, COLUMN_RULES);

      if (fieldMap.hoTen === undefined && fieldMap.maBHXH === undefined) {
        throw new Error('Không tìm thấy cột Họ tên hoặc Mã số BHXH trong file.');
      }

      const raw = rowsToObjects(matrix, headerIndex, fieldMap);
      const records: BhytCustomerInput[] = raw
        .map((r) => {
          const out: BhytCustomerInput = { hoTen: String(r.hoTen ?? '').trim() };
          for (const [field, value] of Object.entries(r)) {
            if (field === 'hoTen') continue;
            (out as Record<string, unknown>)[field] = value == null ? '' : String(value).trim();
          }
          return out;
        })
        .filter((r) => r.hoTen || r.maBHXH);

      if (records.length === 0) {
        const found = headers.filter(Boolean).join('", "');
        throw new Error(`Không tìm thấy dòng dữ liệu hợp lệ. Các cột đọc được: "${found}"`);
      }

      const BATCH_SIZE = 100;
      let totalInserted = 0;
      let totalUpdated = 0;
      let totalMerged = 0;
      const totalBatches = Math.ceil(records.length / BATCH_SIZE);

      for (let i = 0; i < records.length; i += BATCH_SIZE) {
        const chunk = records.slice(i, i + BATCH_SIZE);
        const currentBatch = Math.floor(i / BATCH_SIZE) + 1;
        const currentProcessed = Math.min(i + BATCH_SIZE, records.length);
        const pct = Math.round((currentProcessed / records.length) * 90) + 5;
        setProgress(pct);
        setStatus(`Đang nhập gói ${currentBatch}/${totalBatches} (${currentProcessed}/${records.length} dòng)...`);

        const res = await fetch('/api/bhyt/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: chunk }),
        });
        const result = await res.json();
        if (!res.ok) throw new Error(result.message || 'Lỗi server khi nhập dữ liệu');

        totalInserted += result.inserted || 0;
        totalUpdated += result.updated || 0;
        totalMerged += result.merged || 0;
      }

      setProgress(100);
      setDone(true);
      const successMsg = `Đã nhập xong: ${totalInserted} mới, cập nhật ${totalUpdated}, gộp ${totalMerged} bản ghi.`;
      setStatus(successMsg);
      toast(successMsg, 'success');
      setTimeout(() => {
        reset();
        onClose();
        onImported();
      }, 1200);
    } catch (err) {
      const msg = (err as Error).message;
      setErrorMsg(msg);
      setStatus('');
      toast('Nhập dữ liệu thất bại: ' + msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!open || !file) {
      reset();
      return;
    }

    let active = true;
    (async () => {
      setStatus('Đang đọc cấu trúc file...');
      try {
        const names = await readSheetNames(file);
        if (!active) return;
        setSheets(names);
        // Tự động tìm sheet ưu tiên: 'DL', 'Sheet1' hoặc sheet đầu tiên
        const preferred = names.find((n) => n.toUpperCase() === 'DL' || n.toUpperCase() === 'SHEET1') || names[0] || '';
        setSheet(preferred);

        // Tự động tiến hành nhập luôn, không bắt người dùng bấm thêm nút nào
        await executeImport(file, preferred);
      } catch (err) {
        if (!active) return;
        setErrorMsg((err as Error).message);
        setStatus('');
      }
    })();

    return () => {
      active = false;
    };
  }, [open, file]);

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!busy) {
          reset();
          onClose();
        }
      }}
      title="Tiến trình nhập Excel BHYT"
      footer={
        <div className="flex w-full items-center justify-between">
          <span className="text-xs text-ink-muted">
            {file ? file.name : ''}
          </span>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {done ? 'Đóng' : 'Hủy'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-2">
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-canvas p-4">
          <FileSpreadsheet className="h-8 w-8 text-primary shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-ink">{file?.name || 'File Excel'}</p>
            <p className="text-[11px] font-semibold text-ink-muted">
              {sheets.length > 1 ? `Đang xử lý sheet: "${sheet}" (${sheets.length} sheets)` : 'Dữ liệu BHYT'}
            </p>
          </div>
          {busy && <Loader2 className="h-5 w-5 animate-spin text-primary shrink-0" />}
          {done && <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />}
          {errorMsg && <AlertCircle className="h-5 w-5 text-rose-500 shrink-0" />}
        </div>

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-[11px] font-bold text-ink-muted">
            <span>{busy ? 'Đang xử lý...' : done ? 'Hoàn tất' : errorMsg ? 'Đã dừng' : 'Chuẩn bị'}</span>
            <span>{progress}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full transition-all duration-300 rounded-full ${
                errorMsg ? 'bg-rose-500' : done ? 'bg-emerald-500' : 'bg-primary'
              }`}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {status && (
          <div className="rounded-xl border border-teal-100 bg-primary-soft p-3 text-[11px] font-semibold leading-relaxed text-primary-strong">
            {status}
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-rose-100 bg-rose-50 p-3 text-[11px] font-semibold leading-relaxed text-rose-600">
            Lỗi: {errorMsg}
          </div>
        )}

        {/* Khi có nhiều sheet và bị lỗi hoặc cần đổi sheet */}
        {sheets.length > 1 && !busy && errorMsg && (
          <div>
            <label className="block text-xs font-bold text-ink-soft mb-1">Chọn lại sheet dữ liệu</label>
            <div className="flex gap-2">
              <select
                value={sheet}
                onChange={(e) => setSheet(e.target.value)}
                className="w-full rounded-xl border border-line bg-surface p-2 text-xs font-semibold outline-none focus:border-primary"
              >
                {sheets.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <Button
                variant="primary"
                size="sm"
                onClick={() => file && executeImport(file, sheet)}
              >
                Thử lại
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
