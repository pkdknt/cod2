import React from 'react';
import { parseDentalDateParts, type DentalHeader, type DentalRecord } from '@/lib/dentalRecord';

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

const LESION_DIAGRAMS = [
  { label: 'Phải', src: '/lesions/phai.png' },
  { label: 'Thẳng', src: '/lesions/thang.png' },
  { label: 'Trái', src: '/lesions/trai.png' },
  { label: 'Hàm trên và họng', src: '/lesions/hamtren.png' },
  { label: 'Hàm dưới', src: '/lesions/hamduoi.png' },
  { label: 'Phân loại khe hở', src: '/lesions/kheho.png' },
];

const RECORD_ATTACHMENTS = [
  '- X - quang',
  '- CT Scanner',
  '- Siêu âm',
  '- Xét nghiệm',
  '- Khác................',
  '- Toàn bộ hồ sơ',
];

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
      <div className="dr-front-header">
        <div className="dr-clinic-tl">
          {header.soYTe}
          <br />
          <b>{header.tenPhongKham}</b>
          <br />
          {header.khoa}
        </div>

        <div className="dr-main-title">
          {header.tieuDe1}
          <br />
          {header.tieuDe2}
        </div>

        <div className="dr-code-tr">
          MS16/BV-01
          <br />
          Số ngoại trú: {val(record.soNgoaiTru) || '................'}
          <br />
          Số lưu trữ: {val(record.soLuuTru) || '................'}
        </div>
      </div>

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
        &nbsp; 1.Y tế <span className="dr-checkbox" /> &nbsp; 2.Tự đến <span className="dr-checkbox">X</span>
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

function BackLeftBlock({ record, header }: { record: DentalRecord; header: DentalHeader }) {
  const dateParts = parseDentalDateParts(record.denKhamLuc);
  const yearText = val(record.namKy) || dateParts?.yyyy || '2026';
  const signDateLine = dateParts
    ? `Ngày ${dateParts.dd} tháng ${dateParts.mm} năm ${yearText}`
    : `Ngày.......tháng.......năm ${yearText}`;
  return (
    <div className="dr-back-left">
      <div className="dr-back-top">
        <b>3. Hình vẽ mô tả tổn thương khi vào viện</b>
        <div className="dr-lesion-diagram">
          <div className="dr-lesion-grid">
            {LESION_DIAGRAMS.map((item) => (
              <div key={item.label} className="dr-lesion-item">
                <div className="dr-lesion-imgbox">
                  <img src={item.src} alt={item.label} />
                </div>
                <div className="dr-lesion-label">{item.label}</div>
              </div>
            ))}
          </div>
          <div className="dr-cleft-note">
            1 và 4 là khe hở môi.
            <br />
            2 và 5 là khe hở xương ổ răng
            <br />
            3 và 6 là khe hở cung hàm
            <br />
            7 và 8 là khe hở vòm miệng
            <br />
            9 là khe hở vòm miệng mềm
          </div>
        </div>

        <div className="dr-section-title">4. Tóm tắt bệnh án:</div>
        {Array.from({ length: 5 }).map((_, r) => (
          <div key={r} className="dr-para-line">
            {r === 0 ? val(record.quaTrinhBenhLy) : ''}
          </div>
        ))}

        <div className="dr-section-title">5. Chẩn đoán của khoa khám bệnh:</div>
        {Array.from({ length: 3 }).map((_, r) => (
          <div key={r} className="dr-para-line">
            {r === 0 ? val(record.chanDoan) : ''}
          </div>
        ))}

        <div className="dr-section-title">6. Đã xử lý của tuyến dưới:</div>
        <div className="dr-sec6-lines">
          {Array.from({ length: 9 }).map((_, r) => (
            <div key={r} className="dr-para-line">
              {r === 0 ? val(record.xuTri) : ''}
            </div>
          ))}
        </div>
      </div>

      <div className="dr-outpatient-block">
        <div className="dr-section-title">
          7. Điều trị ngoại trú từ ngày {dateParts ? `${dateParts.dd}/${dateParts.mm}/${dateParts.yyyy}` : '....../....../........'} đến ngày ....../....../........
        </div>
        <div className="dr-signs">
          <div>
            <b>{header.giamDocPhongKham || 'GIÁM ĐỐC PHÒNG KHÁM'}</b>
            <div className="dr-sign-name">Họ và tên................................................................</div>
          </div>
          <div>
            <i>{signDateLine}</i>
            <br />
            <b>{header.bacSyKhamBenh || 'BÁC SỸ KHÁM BỆNH'}</b>
            <div className="dr-sign-name">Họ và tên................................................................</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function BackRightBlock({ record }: { record: DentalRecord }) {
  const dateParts = parseDentalDateParts(record.denKhamLuc);
  const yearText = val(record.namKy) || dateParts?.yyyy || '2026';
  const signDateLine = dateParts
    ? `Ngày ${dateParts.dd} tháng ${dateParts.mm} năm ${yearText}`
    : `Ngày......tháng......năm ${yearText}`;
  return (
    <div className="dr-summary-box">
      <div className="dr-top-title">TỔNG KẾT BỆNH ÁN:</div>

      <b>1. Quá trình bệnh lý và diễn biến lâm sàng:</b>
      {Array.from({ length: 5 }).map((_, r) => (
        <div key={r} className="dr-para-line">
          {r === 0 ? val(record.quaTrinhBenhLy) : ''}
        </div>
      ))}

      <b>2. Tóm tắt kết quả xét nghiệm cận lâm sàng có giá trị chẩn đoán:</b>
      {Array.from({ length: 3 }).map((_, r) => (
        <div key={r} className="dr-para-line" />
      ))}

      <b>3. Chẩn đoán ra viện:</b>
      <div className="dr-diag-row">
        <span className="dr-diag-text">- Bệnh chính: {val(record.chanDoan)}</span>
        <span className="dr-icd-boxes">
          <span className="dr-icd-box" />
          <span className="dr-icd-box" />
          <span className="dr-icd-box" />
          <span className="dr-icd-box" />
        </span>
      </div>
      <div className="dr-diag-row">
        <span className="dr-diag-text">- Bệnh kèm theo <i>(nếu có)</i>:</span>
        <span className="dr-icd-boxes">
          <span className="dr-icd-box" />
          <span className="dr-icd-box" />
          <span className="dr-icd-box" />
          <span className="dr-icd-box" />
        </span>
      </div>

      <b>4. Phương pháp điều trị:</b>
      {Array.from({ length: 3 }).map((_, r) => (
        <div key={r} className="dr-para-line">
          {r === 0 ? val(record.xuTri) : ''}
        </div>
      ))}

      <b>5. Tình trạng người bệnh ra viện:</b>
      {Array.from({ length: 3 }).map((_, r) => (
        <div key={r} className="dr-para-line" />
      ))}

      <b>6. Hướng điều trị và các chế độ tiếp theo:</b>
      <div className="dr-sec6-lines">
        {Array.from({ length: 11 }).map((_, r) => (
          <div key={r} className="dr-para-line" />
        ))}
      </div>

      <table className="dr-record-table">
        <tbody>
          <tr>
            <td className="dr-rec-left">
              <div className="dr-rec-title">Hồ sơ, phim, ảnh</div>
              <div className="dr-rec-sub">
                <div>Loại</div>
                <div>Số tờ</div>
              </div>
              {RECORD_ATTACHMENTS.map((item) => (
                <div key={item} className="dr-rec-left-row">
                  <div>{item}</div>
                  <div />
                </div>
              ))}
            </td>
            <td className="dr-rec-mid">
              <div className="dr-rec-person">
                <b>Người giao hồ sơ:</b>
                <div className="dr-rec-line">Họ tên...........................</div>
              </div>
              <div className="dr-rec-person">
                <b>Người nhận hồ sơ:</b>
                <div className="dr-rec-line">Họ tên...........................</div>
              </div>
            </td>
            <td className="dr-rec-right">
              <div className="dr-rec-doctor">
                <div>
                  <div className="date">{signDateLine}</div>
                  <b>Bác sỹ điều trị</b>
                </div>
                <div className="dr-rec-line">Họ tên..............................</div>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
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
      </section>

      {/* BACK */}
      <section className={`dr-sheet${showBack ? '' : ' dr-hidden'}${backLast ? ' dr-no-break' : ''}`}>
        <div className="dr-a3grid">
          <div className="dr-half">
            <BackLeftBlock record={record} header={header} />
          </div>
          <div className="dr-half">
            <BackRightBlock record={record} />
          </div>
        </div>
      </section>
    </>
  );
}
