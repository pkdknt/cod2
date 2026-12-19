import React from 'react';
import { LESION_LABELS, type DentalHeader, type DentalRecord } from '@/lib/dentalRecord';

interface VitalLine {
  label: string;
  unit: string;
}

const VITAL_ROWS: Record<number, VitalLine> = {};
[2, 10, 18, 26].forEach((start) => {
  VITAL_ROWS[start] = { label: 'Mạch:', unit: 'lần/phút' };
  VITAL_ROWS[start + 1] = { label: 'Huyết áp:', unit: 'mmHg' };
  VITAL_ROWS[start + 2] = { label: 'Nhiệt độ:', unit: '°C' };
  VITAL_ROWS[start + 3] = { label: 'Nhịp thở:', unit: 'lần/phút' };
});

function val(v?: string) {
  return v && String(v).trim() ? String(v).trim() : '';
}

function DailyTable({ record }: { record: DentalRecord }) {
  return (
    <>
      <div className="dr-daily-title">KẾ HOẠCH ĐIỀU TRỊ</div>
      <table className="dr-daily-table">
        <thead>
          <tr>
            <th style={{ width: '11%' }}>NGÀY<br />GIỜ</th>
            <th style={{ width: '31%' }}>DIỄN BIẾN</th>
            <th style={{ width: '31%' }}>XỬ TRÍ</th>
            <th style={{ width: '13%' }}>KÝ TÊN</th>
            <th style={{ width: '14%' }}>GHI CHÚ</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: 30 }).map((_, r) => {
            const vital = VITAL_ROWS[r];
            return (
              <tr key={r}>
                <td>&nbsp;</td>
                <td>
                  {vital ? (
                    <span className="dr-vital-line">
                      <span>{vital.label}</span>
                      <span>{vital.unit}</span>
                    </span>
                  ) : (
                    '\u00A0'
                  )}
                </td>
                <td>{r === 0 ? val(record.xuTri) || '\u00A0' : '\u00A0'}</td>
                <td>&nbsp;</td>
                <td>{r === 0 ? val(record.ghiChu) || '\u00A0' : '\u00A0'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}

function AdminBlock({ record, header }: { record: DentalRecord; header: DentalHeader }) {
  const hasBhyt = Boolean(val(record.soTheBHYT) || val(record.bhytDen));
  return (
    <div className="dr-front-admin">
      <div className="dr-clinic-tl">
        {header.soYTe}
        <br />
        <b>{header.tenPhongKham}</b>
        <br />
        {header.khoa}
      </div>

      <div className="dr-code-tr">
        MS16/BV-01
        <br />
        Số ngoại trú: {val(record.soNgoaiTru) || '................'}
        <br />
        Số lưu trữ: {val(record.soLuuTru) || '................'}
      </div>

      <div className="dr-main-title">
        {header.tieuDe1}
        <br />
        {header.tieuDe2}
      </div>

      <div style={{ height: '12mm' }} />

      <div className="dr-section-title">I. HÀNH CHÍNH:</div>
      <div className="dr-row">
        1. Họ và tên <i>(In hoa)</i>:{' '}
        <span className="dr-line dr-inline-full">{val(record.hoTen).toUpperCase()}</span>
      </div>
      <div className="dr-row">
        2. Năm sinh: <span className="dr-line dr-w-small">{val(record.namSinh)}</span>
        Tuổi: <span className="dr-line dr-w-small">{val(record.tuoi)}</span>
      </div>
      <div className="dr-row">
        3. Giới tính: <span className="dr-line dr-w-small">{val(record.gioiTinh)}</span>
      </div>
      <div className="dr-row">
        4. Nghề nghiệp: <span className="dr-line dr-w-med">{val(record.ngheNghiep)}</span>
      </div>
      <div className="dr-row">
        5. Dân tộc: <b>{val(record.danToc) || 'Kinh'}</b> &nbsp;&nbsp;&nbsp; 6. Ngoại kiều:{' '}
        <span className="dr-line dr-w-med">{val(record.ngoaiKieu)}</span>
      </div>
      <div className="dr-row">
        7. Địa chỉ: <span className="dr-line dr-inline-full">{val(record.diaChi)}</span>
      </div>
      <div className="dr-row">
        8. Nơi làm việc: <span className="dr-line dr-w-med">{val(record.noiLamViec)}</span>
        <span className="dr-doituong">
          9. Đối tượng: <i>BHYT</i> <span className="dr-checkbox">{hasBhyt ? 'X' : ''}</span>
          <i>2.Thu phí</i> <span className="dr-checkbox">{!hasBhyt ? 'X' : ''}</span>
          <i>3.Miễn</i> <span className="dr-checkbox" />
          <i>4.Khác</i> <span className="dr-checkbox" />
        </span>
      </div>
      <div className="dr-row">
        10. BHYT giá trị đến: <span className="dr-line dr-w-med">{val(record.bhytDen)}</span>
        Số thẻ BHYT: <span className="dr-line dr-w-med">{val(record.soTheBHYT)}</span>
      </div>
      <div className="dr-row">
        11. Họ tên, địa chỉ người nhà khi cần báo tin:{' '}
        <span className="dr-line dr-full">{val(record.nguoiNha)}</span>
      </div>
      <div className="dr-row">
        <span className="dr-line dr-full" />
        Điện thoại số: <span className="dr-line dr-w-med">{val(record.dienThoai)}</span>
      </div>
      <div className="dr-row">
        12. Đến khám bệnh ngày:{' '}
        <span className="dr-line dr-inline-full">{val(record.denKhamLuc)}</span>
        &nbsp; 1.Y tế &nbsp; 2.Tự đến <span className="dr-checkbox">X</span>
      </div>
      <div className="dr-row">
        13. Chẩn đoán và xử lý của nơi giới thiệu:{' '}
        <span className="dr-line dr-full">{val(record.chanDoanNoiGioiThieu)}</span>
      </div>

      <div className="dr-section-title">
        II. LÝ DO VÀO VIỆN: <span className="dr-line dr-full">{val(record.lyDo)}</span>
      </div>

      <div className="dr-section-title">III. HỎI BỆNH:</div>
      <div>
        <b>1. Quá trình bệnh lý:</b>
      </div>
      <div className="dr-para-line">{val(record.quaTrinhBenhLy)}</div>
      <div className="dr-para-line" />
      <div className="dr-para-line" />

      <div>
        <b>2. Tiền sử bệnh:</b>
      </div>
      <div className="dr-para-line">+ Bản thân: {val(record.tienSuBanThan)}</div>
      <div className="dr-para-line">+ Gia đình: {val(record.giaDinh)}</div>

      <div className="dr-section-title">IV. KHÁM BỆNH:</div>
      <div className="dr-vital-box">
        Mạch {val(record.mach) || '....................'} lần/ph
        <br />
        Nhiệt độ {val(record.nhietDo) || '..................'} °C
        <br />
        Huyết áp {val(record.huyetAp) || '......./.....'} mmHg
        <br />
        Nhịp thở {val(record.nhipTho) || '.................'} lần/ph
        <br />
        Cân nặng {val(record.canNang) || '................'} kg
      </div>
      <div>
        <b>1. Toàn thân:</b>
      </div>
      <div className="dr-para-line">{val(record.toanThan)}</div>
      <div className="dr-para-line" />
      <div className="dr-para-line" />

      <div>
        <b>2. Bệnh chuyên khoa:</b>
      </div>
      {Array.from({ length: 12 }).map((_, i) => (
        <div key={i} className="dr-para-line">
          {i === 0 ? val(record.chanDoan) : ''}
        </div>
      ))}
    </div>
  );
}

function BackHead({ header }: { header: DentalHeader }) {
  return (
    <div className="dr-head">
      <div className="syte">{header.soYTe}</div>
      <div className="pk">{header.tenPhongKham}</div>
      <div className="tieude">{header.tieuDe1}</div>
      <div className="tieude">{header.tieuDe2}</div>
      <div className="khoa">{header.khoa}</div>
    </div>
  );
}

function BackRow({ label, value }: { label: string; value?: string }) {
  return (
    <div className="dr-row">
      <b>{label}</b> {val(value)}
    </div>
  );
}

export default function DentalRecord({
  record,
  header,
  index,
  showFront = true,
  showBack = true,
  frontLast = false,
  backLast = false,
}: {
  record: DentalRecord;
  header: DentalHeader;
  index: number;
  showFront?: boolean;
  showBack?: boolean;
  frontLast?: boolean;
  backLast?: boolean;
}) {
  return (
    <>
      {/* FRONT */}
      <section className={`dr-sheet${showFront ? '' : ' dr-hidden'}${frontLast ? ' dr-no-break' : ''}`}>
        <div className="dr-a3grid">
          <div className="dr-half">
            <DailyTable record={record} />
          </div>
          <div className="dr-half">
            <AdminBlock record={record} header={header} />
          </div>
        </div>
        <div className="dr-page-no">Hồ sơ {index + 1} — Mặt trước</div>
      </section>

      {/* BACK */}
      <section className={`dr-sheet${showBack ? '' : ' dr-hidden'}${backLast ? ' dr-no-break' : ''}`}>
        <BackHead header={header} />
        <div className="dr-grid-back">
          <div className="dr-half" style={{ display: 'flex', flexDirection: 'column', gap: '2mm' }}>
            <div className="dr-section-title">3. HÌNH VẼ MÔ TẢ TỔN THƯƠNG</div>
            <div className="dr-lesion-grid">
              {LESION_LABELS.map((label) => (
                <div key={label}>
                  <div className="dr-lesion-box">(hình vẽ)</div>
                  <div className="dr-lesion-label">{label}</div>
                </div>
              ))}
            </div>
            <div className="dr-section" style={{ marginTop: '2mm' }}>
              <BackRow label="4. Tóm tắt bệnh án:" value={record.quaTrinhBenhLy} />
            </div>
            <div className="dr-section">
              <BackRow label="5. Chẩn đoán:" value={record.chanDoan} />
            </div>
            <div className="dr-section">
              <BackRow label="6. Xử lý tuyến dưới:" value={record.chanDoanNoiGioiThieu} />
            </div>
            <div className="dr-section">
              <BackRow label="7. Điều trị ngoại trú:" value={record.xuTri} />
            </div>
            <div className="dr-sign">
              <div>
                <div className="role">{header.giamDocPhongKham}</div>
                <div className="space" />
                <div>{val(record.namKy) || ''}</div>
              </div>
              <div>
                <div className="role">{header.bacSyKhamBenh}</div>
                <div className="space" />
                <div />
              </div>
            </div>
          </div>
          <div className="dr-half">
            <div className="dr-section-title">TỔNG KẾT BỆNH ÁN</div>
            <div className="dr-section">
              <BackRow label="1. Lý do vào viện:" value={record.lyDo} />
              <BackRow label="2. Quá trình bệnh lý:" value={record.quaTrinhBenhLy} />
              <BackRow label="3. Tiền sử:" value={record.tienSuBanThan} />
              <BackRow label="4. Khám toàn thân:" value={record.toanThan} />
              <BackRow label="5. Chẩn đoán:" value={record.chanDoan} />
              <BackRow label="6. Xử trí và điều trị:" value={record.xuTri} />
              <BackRow label="Ghi chú:" value={record.ghiChu} />
            </div>
          </div>
        </div>
        <div className="dr-page-no">Hồ sơ {index + 1} — Mặt sau</div>
      </section>
    </>
  );
}
