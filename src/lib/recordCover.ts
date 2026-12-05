/** Bìa bệnh án (medical-record covers) — shared types, presets and column map. */

export interface CoverRecord {
  soLuuTru?: string;
  maVaoVien?: string;
  maBenhNhan?: string;
  hoTen?: string;
  gioiTinh?: string;
  namSinh?: string;
  cccd?: string;
  diaChi?: string;
  maBHYT?: string;
  ngayVaoVien?: string;
  dienThoai?: string;
}

export interface CoverHeader {
  tenApp: string;
  tenBenhAn: string;
  soLuuTru: string;
  dongPK1: string;
  dongPK2: string;
  dongPK3: string;
}

export type CoverType = 'ngoaitru' | 'rhm' | 'yhct';

/** Clinic header lines are locked to the saved template (never overwritten by Excel). */
export const COVER_LOCKED_FIELDS: (keyof CoverHeader)[] = ['dongPK1', 'dongPK2', 'dongPK3'];

export const COVER_PRESETS: Record<CoverType, string> = {
  ngoaitru: 'BỆNH ÁN NGOẠI TRÚ',
  rhm: 'BỆNH ÁN RĂNG HÀM MẶT',
  yhct: 'BỆNH ÁN Y HỌC CỔ TRUYỀN',
};

export const CLINIC_LINES = {
  dongPK1: 'PHÒNG KHÁM ĐA KHOA NHƠN TÂM',
  dongPK2: 'Địa chỉ: 469 Nguyễn Văn Tạo, xã Hiệp Phước, TP. HCM',
  dongPK3: 'ĐT: 028 3780 1479 – Hotline: 0987 519 115',
};

export function defaultCoverHeader(type: CoverType): CoverHeader {
  return {
    tenApp: `Bìa bệnh án ${type === 'ngoaitru' ? 'Ngoại Trú' : type === 'rhm' ? 'RHM' : 'YHCT'}`,
    tenBenhAn: COVER_PRESETS[type],
    soLuuTru: '',
    ...CLINIC_LINES,
  };
}

export const COVER_FIELDS: { key: keyof CoverRecord | 'tenBenhAn'; label: string }[] = [
  { key: 'soLuuTru', label: 'Số lưu trữ' },
  { key: 'maVaoVien', label: 'Mã số vào viện' },
  { key: 'maBenhNhan', label: 'Mã bệnh nhân' },
  { key: 'hoTen', label: 'Họ và tên bệnh nhân' },
  { key: 'gioiTinh', label: 'Giới tính' },
  { key: 'namSinh', label: 'Năm sinh' },
  { key: 'cccd', label: 'Mã định danh cá nhân/CCCD' },
  { key: 'diaChi', label: 'Địa chỉ' },
  { key: 'maBHYT', label: 'Mã BHYT' },
  { key: 'ngayVaoVien', label: 'Ngày giờ vào viện' },
  { key: 'dienThoai', label: 'Số điện thoại' },
];

/** Fuzzy column mapping for the cover Excel import. */
export const COVER_COLUMN_RULES: [RegExp, string][] = [
  [/so luu tru|so hs|ho so|ma ho so/, 'soLuuTru'],
  [/ma vao vien|so vao vien|ma vv/, 'maVaoVien'],
  [/ma benh nhan|ma bn|ma nguoi benh/, 'maBenhNhan'],
  [/ho va ten|ho ten|^ten$|ten benh nhan/, 'hoTen'],
  [/gioi tinh|^phai$|^sex$/, 'gioiTinh'],
  [/nam sinh|ngay sinh/, 'namSinh'],
  [/cccd|cmnd|dinh danh|can cuoc/, 'cccd'],
  [/dia chi|^address$/, 'diaChi'],
  [/ma bhyt|ma the|so the|^bhyt$/, 'maBHYT'],
  [/ngay vao vien|ngay gio vao vien|ngay vv|^ngay$/, 'ngayVaoVien'],
  [/dien thoai|^sdt$|^phone$|so dt/, 'dienThoai'],
];

export const COVER_LABELS: { key: keyof CoverRecord; label: string }[] = [
  { key: 'hoTen', label: 'Họ và tên bệnh nhân:' },
  { key: 'gioiTinh', label: 'Giới tính:' },
  { key: 'namSinh', label: 'Năm sinh:' },
  { key: 'cccd', label: 'Mã định danh cá nhân/CCCD:' },
  { key: 'diaChi', label: 'Địa chỉ:' },
  { key: 'maBHYT', label: 'Mã BHYT:' },
  { key: 'ngayVaoVien', label: 'Ngày giờ vào viện:' },
  { key: 'dienThoai', label: 'Số điện thoại:' },
];

const pad2 = (n: number) => String(n).padStart(2, '0');

/** Format Excel serial or date string into `dd/mm/yyyy` (or 4-digit year). */
export function formatCoverBirthDate(v: unknown): string {
  const s = String(v ?? '').trim();
  if (!s) return '';
  if (/^\d{4}$/.test(s)) return s;
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    const serial = Math.floor(Number(s));
    const d = new Date(Date.UTC(1899, 11, 30) + serial * 86400000);
    return `${pad2(d.getUTCDate())}/${pad2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
  }
  const dmy = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/);
  if (dmy) return `${pad2(+dmy[1])}/${pad2(+dmy[2])}/${dmy[3]}`;
  const ymd = s.match(/^(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})$/);
  if (ymd) return `${pad2(+ymd[3])}/${pad2(+ymd[2])}/${ymd[1]}`;
  return s;
}

/** Format Excel serial / datetime string into `"HH giờ MM phút SS giây, ngày dd/mm/yyyy"`. */
export function formatCoverAdmissionDateTime(v: unknown): string {
  const s = String(v ?? '').trim();
  if (!s) return '';

  // Excel serial number (e.g. 46293.4234375)
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    const num = Number(s);
    const days = Math.floor(num);
    const frac = num - days;
    const d = new Date(Date.UTC(1899, 11, 30) + days * 86400000);
    const dateStr = `${pad2(d.getUTCDate())}/${pad2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
    if (frac > 0) {
      const totalSec = Math.round(frac * 86400);
      const hh = Math.floor(totalSec / 3600) % 24;
      const mm = Math.floor((totalSec % 3600) / 60);
      const ss = totalSec % 60;
      return `${pad2(hh)} giờ ${pad2(mm)} phút ${pad2(ss)} giây, ngày ${dateStr}`;
    }
    return dateStr;
  }

  // Already formatted
  if (s.includes('giờ') && s.includes('ngày')) return s;

  // dd/mm/yyyy HH:mm(:ss) or HH:mm(:ss) dd/mm/yyyy
  const dmyTime = s.match(/(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?/);
  if (dmyTime) {
    const dateStr = `${pad2(+dmyTime[1])}/${pad2(+dmyTime[2])}/${dmyTime[3]}`;
    return `${pad2(+dmyTime[4])} giờ ${pad2(+dmyTime[5])} phút ${pad2(+(dmyTime[6] ?? 0))} giây, ngày ${dateStr}`;
  }
  const timeDmy = s.match(/(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?\s+(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})/);
  if (timeDmy) {
    const dateStr = `${pad2(+timeDmy[4])}/${pad2(+timeDmy[5])}/${timeDmy[6]}`;
    return `${pad2(+timeDmy[1])} giờ ${pad2(+timeDmy[2])} phút ${pad2(+(timeDmy[3] ?? 0))} giây, ngày ${dateStr}`;
  }

  return s;
}
