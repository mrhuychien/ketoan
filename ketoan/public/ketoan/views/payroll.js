// views/payroll.js — Tính lương tháng trong portal (SalaryDay + SX Phieu Luong).
// Port từ trang "Làm lương" chuẩn: quét & duyệt phiếu nháp, xuất 7 file Excel (ExcelJS;
// riêng file chuyển khoản do máy chủ điền vào MẪU CỦA NGÂN HÀNG — payroll_bank.py),
// in PDF.
//   · Công nhật = SalaryDay: frappe.client.get_list/get/submit (tôn trọng quyền DocType).
//   · Công khoán = SX Phieu Luong (app sx lập lúc chốt ngày; app ns xem / in cùng phiếu
//     đó) — thay SalaryProduct của app lam-luong cũ. Đọc và duyệt qua
//     ketoan/api/payroll_khoan.py: phiếu chỉ mở quyền cho SX Quan Ly, và tài khoản /
//     ngân hàng nằm trên hồ sơ nhân viên chứ không nằm trên phiếu.
// Gate: chỉ Kế toán trưởng (cap manager).
import { api } from "../lib/api.js";

const CSS = `
#lpay-app { --lp-bg:#f4f5f7; --lp-card:#fff; --lp-ink:#1f272e; --lp-sub:#6b7682;
  --lp-line:#e2e6ea; --lp-blue:#2490ef; --lp-blue-d:#1579d0; --lp-warn:#e8a33d;
  --lp-warn-d:#cf8a23; --lp-green:#28a745; --lp-red:#e24c4b; --lp-radius:8px;
  font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Roboto,sans-serif; color:var(--lp-ink); }
#lpay-app *, #lpay-app *::before, #lpay-app *::after { box-sizing:border-box; }
#lpay-app .lpay-wrap { max-width:860px; margin:0 auto; padding:4px 0 24px; }
#lpay-app .lpay-head { margin-bottom:18px; }
#lpay-app .lpay-title { font-size:22px; font-weight:700; margin:0; line-height:1.2; }
#lpay-app .lpay-sub { color:var(--lp-sub); margin:4px 0 0; font-size:14px; }
#lpay-app .lpay-panel { background:var(--lp-card); border:1px solid var(--lp-line); border-radius:var(--lp-radius); padding:18px; margin-bottom:16px; }
#lpay-app .lpay-period { display:flex; align-items:flex-end; gap:12px; flex-wrap:wrap; }
#lpay-app .lpay-label { display:block; font-size:13px; font-weight:600; color:var(--lp-sub); margin-bottom:6px; }
#lpay-app .lpay-month { height:38px; padding:0 12px; font-size:15px; border:1px solid var(--lp-line); border-radius:6px; background:#fff; color:var(--lp-ink); font-family:inherit; }
#lpay-app .lpay-month:focus { outline:none; border-color:var(--lp-blue); box-shadow:0 0 0 3px rgba(36,144,239,.15); }
#lpay-app select.lpay-month { min-width:180px; cursor:pointer; }
#lpay-app .lpay-period-field { display:flex; flex-direction:column; }
#lpay-app .lpay-period-field .lpay-link { font-weight:500; margin-left:6px; }
#lpay-app .lpay-h2 { font-size:16px; font-weight:700; margin:0 0 14px; display:flex; align-items:center; gap:9px; }
#lpay-app .lpay-h2-plain { margin:0; }
#lpay-app .lpay-step-no { display:inline-flex; align-items:center; justify-content:center; width:24px; height:24px; border-radius:50%; background:var(--lp-blue); color:#fff; font-size:13px; font-weight:700; flex:none; }
#lpay-app .lpay-note { font-size:13px; color:var(--lp-sub); margin:-4px 0 14px; }
#lpay-app .lpay-btn { height:38px; padding:0 16px; border:1px solid transparent; border-radius:6px; font-size:14px; font-weight:600; cursor:pointer; font-family:inherit; transition:background .12s,border-color .12s,opacity .12s; white-space:nowrap; }
#lpay-app .lpay-btn:disabled { opacity:.5; cursor:not-allowed; }
#lpay-app .lpay-btn-primary { background:var(--lp-blue); color:#fff; }
#lpay-app .lpay-btn-primary:not(:disabled):hover { background:var(--lp-blue-d); }
#lpay-app .lpay-btn-warn { background:var(--lp-warn); color:#fff; }
#lpay-app .lpay-btn-warn:not(:disabled):hover { background:var(--lp-warn-d); }
#lpay-app .lpay-btn-sm { height:32px; padding:0 12px; font-size:13px; }
#lpay-app .lpay-cards { display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-bottom:16px; }
#lpay-app .lpay-c { border:1px solid var(--lp-line); border-radius:var(--lp-radius); padding:14px; }
#lpay-app .lpay-c-name { font-size:14px; font-weight:700; margin:0 0 2px; }
#lpay-app .lpay-c-dt { font-size:11px; color:var(--lp-sub); margin:0 0 12px; font-family:ui-monospace,Menlo,monospace; }
#lpay-app .lpay-c-row { display:flex; justify-content:space-between; align-items:baseline; padding:5px 0; font-size:13px; }
#lpay-app .lpay-c-row + .lpay-c-row { border-top:1px dashed var(--lp-line); }
#lpay-app .lpay-c-k { color:var(--lp-sub); }
#lpay-app .lpay-c-v { font-weight:700; font-size:18px; }
#lpay-app .lpay-c-v.lpay-zero { color:var(--lp-sub); font-weight:600; }
#lpay-app .lpay-c-v.lpay-has { color:var(--lp-warn-d); }
#lpay-app .lpay-c-btn { margin-top:12px; width:100%; }
#lpay-app .lpay-actions { display:flex; align-items:center; gap:14px; flex-wrap:wrap; }
#lpay-app .lpay-hint { font-size:12px; color:var(--lp-sub); }
#lpay-app .lpay-note b { color:var(--lp-ink); }
#lpay-app .lpay-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:10px; }
#lpay-app .lpay-btn-export { background:#fff; border-color:var(--lp-line); color:var(--lp-ink); height:48px; justify-content:center; display:flex; align-items:center; }
#lpay-app .lpay-btn-export:not(:disabled):hover { border-color:var(--lp-blue); color:var(--lp-blue); background:#f6fafe; }
#lpay-app .lpay-btn-wide { grid-column:1 / -1; background:#f6fafe; border-color:var(--lp-blue); color:var(--lp-blue-d); }
#lpay-app .lpay-grid-2 { grid-template-columns:1fr 1fr; }
#lpay-app .lpay-btn-print { background:#fff; border-color:var(--lp-line); color:var(--lp-ink); height:48px; display:flex; align-items:center; justify-content:center; }
#lpay-app .lpay-btn-print:not(:disabled):hover { border-color:var(--lp-green); color:var(--lp-green); background:#f4fbf6; }
#lpay-app .lpay-note-sm { font-size:12px; margin:12px 0 0; }
#lpay-app .lpay-log-head { display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; }
#lpay-app .lpay-link { background:none; border:none; color:var(--lp-blue); cursor:pointer; font-size:13px; font-family:inherit; padding:0; }
#lpay-app .lpay-link:hover { text-decoration:underline; }
#lpay-app .lpay-log { max-height:240px; overflow-y:auto; font-size:13px; line-height:1.5; font-family:ui-monospace,Menlo,Consolas,monospace; }
#lpay-app .lpay-log:empty::after { content:"Chưa có hoạt động."; color:var(--lp-sub); font-family:inherit; font-style:italic; }
#lpay-app .lpay-li { padding:5px 0; border-bottom:1px solid var(--lp-line); display:flex; gap:9px; }
#lpay-app .lpay-li:last-child { border-bottom:none; }
#lpay-app .lpay-t { color:var(--lp-sub); flex:none; }
#lpay-app .lpay-m-ok { color:var(--lp-green); }
#lpay-app .lpay-m-err { color:var(--lp-red); }
#lpay-app .lpay-m-info { color:var(--lp-ink); }
#lpay-app .lpay-spin { display:inline-block; width:13px; height:13px; border:2px solid rgba(255,255,255,.5); border-top-color:#fff; border-radius:50%; animation:lpay-rot .7s linear infinite; vertical-align:-2px; }
@keyframes lpay-rot { to { transform:rotate(360deg); } }
@media (max-width:640px) { #lpay-app .lpay-cards { grid-template-columns:1fr; } #lpay-app .lpay-grid { grid-template-columns:1fr 1fr; } #lpay-app .lpay-btn-export { height:44px; font-size:13px; padding:0 8px; } }
`;

const HTML = `
<div id="lpay-app"><div class="lpay-wrap">
  <header class="lpay-head">
    <h1 class="lpay-title">Tính lương tháng</h1>
    <p class="lpay-sub">Quét &amp; duyệt phiếu lương, xuất Excel &amp; in PDF theo kỳ · <a href="#/vt/payroll">Hướng dẫn &amp; lối tắt</a></p>
  </header>
  <section class="lpay-panel">
    <div class="lpay-period">
      <div class="lpay-period-field">
        <label class="lpay-label" for="lpay-period">Kỳ lương <span class="lpay-link" id="lpay-reload-period" role="button" tabindex="0">tải lại</span> · <span class="lpay-link" id="lpay-show-fields" role="button" tabindex="0">xem field</span></label>
        <select id="lpay-period" class="lpay-month"><option value="">Đang nạp kỳ…</option></select>
      </div>
      <button id="lpay-scan" class="lpay-btn lpay-btn-primary" type="button">Quét phiếu</button>
    </div>
  </section>
  <section class="lpay-panel" id="lpay-step1" hidden>
    <h2 class="lpay-h2"><span class="lpay-step-no">1</span> Quét &amp; duyệt phiếu nháp</h2>
    <div class="lpay-cards" id="lpay-cards"></div>
    <div class="lpay-actions">
      <button id="lpay-submit-all" class="lpay-btn lpay-btn-warn" type="button" disabled>Duyệt tất cả phiếu nháp</button>
      <span class="lpay-hint">Duyệt = submit phiếu trên ERPNext (không thể hoàn tác hàng loạt).</span>
    </div>
  </section>
  <section class="lpay-panel" id="lpay-step2" hidden>
    <h2 class="lpay-h2"><span class="lpay-step-no">2</span> Xuất file Excel</h2>
    <p class="lpay-note">Chỉ lấy dữ liệu đã <b>duyệt</b> (submitted) trong kỳ đã chọn.</p>
    <div class="lpay-grid">
      <button class="lpay-btn lpay-btn-export" data-loai="thnhat" type="button">Tổng hợp công nhật</button>
      <button class="lpay-btn lpay-btn-export" data-loai="thkhoan" type="button">Tổng hợp công khoán</button>
      <button class="lpay-btn lpay-btn-export" data-loai="nganhang" type="button">Chuyển khoản ngân hàng</button>
      <button class="lpay-btn lpay-btn-export" data-loai="tmnhat" type="button">Tiền mặt công nhật</button>
      <button class="lpay-btn lpay-btn-export" data-loai="tmkhoan" type="button">Tiền mặt công khoán</button>
      <button class="lpay-btn lpay-btn-export" data-loai="butru" type="button">Bù trừ chuyển khoản</button>
      <button class="lpay-btn lpay-btn-export lpay-btn-wide" data-loai="tonghop" type="button">Bảng tổng hợp lương</button>
    </div>
  </section>
  <section class="lpay-panel" id="lpay-step3" hidden>
    <h2 class="lpay-h2"><span class="lpay-step-no">3</span> In PDF</h2>
    <p class="lpay-note">Mở hộp thoại in — chọn “Đích/Máy in” là <b>Lưu thành PDF</b>.<br>
      <b>In bảng lương</b> ra 4 trang theo thứ tự: Tổng hợp lương → Bộ phận công nhật → Bộ phận công khoán → Ban lãnh đạo.</p>
    <div class="lpay-grid lpay-grid-2">
      <button class="lpay-btn lpay-btn-print" data-group="bangluong" type="button" title="4 trang: Tổng hợp lương → Công nhật → Công khoán → Ban lãnh đạo">In bảng lương</button>
      <button class="lpay-btn lpay-btn-print" data-group="phatluong" type="button">In phát lương</button>
    </div>
    <p class="lpay-note lpay-note-sm">Bảng lương: công nhật + chuyển khoản. Phát lương: tiền mặt công nhật + công khoán + bù trừ (dòng cao để ký nhận).</p>
  </section>
  <section class="lpay-panel">
    <div class="lpay-log-head"><h2 class="lpay-h2 lpay-h2-plain">Nhật ký</h2><button id="lpay-clear-log" class="lpay-link" type="button">Xoá</button></div>
    <div id="lpay-log" class="lpay-log" aria-live="polite"></div>
  </section>
</div></div>
`;

const EXCELJS_SRC = "https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js";
function loadExcelJS() {
  return new Promise((resolve, reject) => {
    if (window.ExcelJS) return resolve();
    let s = document.getElementById("lpay-exceljs");
    if (s) { s.addEventListener("load", () => resolve()); s.addEventListener("error", () => reject(new Error("Không tải được ExcelJS"))); return; }
    s = document.createElement("script");
    s.id = "lpay-exceljs"; s.src = EXCELJS_SRC;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Không tải được ExcelJS (kiểm tra mạng/CSP)"));
    document.head.appendChild(s);
  });
}

// ════════════════════ builders (window.PB tương đương) ════════════════════
const PB = (function () {
  "use strict";
  function XLSX_LIB() { var E = (typeof window !== "undefined" && window.ExcelJS); if (!E) throw new Error("Chưa tải được thư viện ExcelJS."); return E; }

  var DT_NHAT = "SalaryDay";
  var DT_KHOAN = "SX Phieu Luong";
  var FN = {
    employee_name: "employee_name", thang: "month", nam: "year", baohiem: "baohiem",
    luongthucnhan: "luongthucnhan", luongck: "luongck", chutaikhoan: "chutaikhoan",
    taikhoan: "taikhoan", nganhang: "nganhang", luongcoban: "luongcoban", congngay: "congngay",
    lamthem: "lamthem", luongngaycong: "luongngaycong", luonglamthem: "luonglamthem",
    anca: "anca", chuyencan: "chuyencan", hotrongaycong: "hotrongaycong", hotro: "hotro",
  };
  // Công khoán: tên ô của SX Phieu Luong (app sx). Ba ô tài khoản do máy chủ lấy từ
  // hồ sơ nhân viên rồi trả kèm — phiếu khoán không có ô ngân hàng.
  //   tổng thu nhập = lương SP + tiền ăn + chuyên cần + hỗ trợ ngày công + thâm niên + hỗ trợ khác
  //   thực nhận     = tổng thu nhập − (bảo hiểm + tiền phạt)
  // Số nào cũng lấy NGUYÊN từ phiếu (controller sx đã tính) — trang này không tính lại.
  var FN_KHOAN = {
    employee_name: "ten_nhan_vien", luongsanpham: "luong_san_pham", anca: "tien_an",
    chuyencan: "chuyen_can", hotrongaycong: "ho_tro_ngay_cong", thamnien: "thuong_tham_nien",
    hotro: "ho_tro", tongthunhap: "tong_tien", baohiem: "bao_hiem", tienphat: "tien_phat",
    luongthucnhan: "luong_thuc_nhan",
    chutaikhoan: "chutaikhoan", taikhoan: "taikhoan", nganhang: "nganhang",
  };
  var SIGN_DAY = 10;
  // ── LƯƠNG BAN LÃNH ĐẠO ───────────────────────────────────────────────
  // NGUỒN SỰ THẬT DUY NHẤT của khối này. Tổng trang 1 và cột "Lương thực
  // nhận" của bảng bù trừ đều DẪN XUẤT từ đây; gõ lại con số ở chỗ thứ hai
  // là sớm muộn hai chỗ nói hai điều khác nhau trên cùng một tờ trình.
  var BLD_LUONG = [
    { ten: "Nguyễn Thị Nga", luong: 42000000 },
    { ten: "Nguyễn Thị Miên", luong: 47000000 },
    { ten: "Khương Thị Minh Lý", luong: 64000000 },
    { ten: "Lê Thị Phượng", luong: 13000000 },
  ];
  var BANLANHDAO_TONG = BLD_LUONG.reduce(function (a, b) { return a + flt(b.luong); }, 0);
  var CK_NOIDUNG = "CK LUONG";
  var CK_ROUND = 1;
  var PERIOD = {
    nhat: { mode: "fields", monthField: "month", yearField: "year" },
    khoan: { mode: "fields", monthField: "thang", yearField: "nam" },
  };
  // Ô "Ngân hàng hưởng" ghi ĐÚNG chuỗi trong danh sách của mẫu ngân hàng (mẫu
  // 11/2026) — trước đây là chi nhánh "NHTMCP DTPT VN-CN HAI DUONG - 31202005" /
  // "… THANH DONG-HAI DUONG - 31202004", đều BIDV.
  var NH_BIDV = "01202001 - Ngan hang TMCP Dau tu va Phat trien Viet Nam - BIDV";
  var BLD_NGANHANG = [
    { ten: "NGUYEN THI NGA", tk: "8848292453", tien: 15500000, cn: NH_BIDV },
    { ten: "NGUYEN THI TRANG NHUNG", tk: "8802759555", tien: 15500000, cn: NH_BIDV },
    { ten: "KHUONG THI MINH LY", tk: "8824175155", tien: 21700000, cn: NH_BIDV },
    { ten: "DAO VAN TIEN", tk: "4600018088", tien: 21700000, cn: NH_BIDV },
    { ten: "NGUYEN THI MIEN", tk: "4681729200", tien: 15500000, cn: NH_BIDV },
    { ten: "DAO QUANG HON", tk: "8888292440", tien: 15500000, cn: NH_BIDV },
    { ten: "LE THI PHUONG", tk: "4681673079", tien: 13000000, cn: NH_BIDV },
    { ten: "DOAN THI HUONG", tk: "8828988889", tien: 15500000, cn: NH_BIDV },
  ];
  // Bảng bù trừ chỉ cần biết ĐÃ CHUYỂN KHOẢN cho người này bao nhiêu — số đó
  // gộp cả tiền vào tài khoản người khác đứng tên hộ, nên lớn hơn dòng mang
  // tên chính họ ở `BLD_NGANHANG` (bà Nga: 31.000.000 ở đây, 15.500.000 ở
  // danh sách ngân hàng). App KHÔNG ghi ai đứng tên hộ ai — chỉ ghi tổng đã
  // chuyển cho từng người; đừng suy ra cặp đôi từ việc số cộng vừa khớp.
  // Phần còn thiếu trả tiền mặt. Bà Đoàn Thị Hương KHÔNG thuộc Ban lãnh đạo
  // nhưng có đứng tên nhận hộ, nên bù trừ của bà là số ÂM.
  var BLD_CK_DA_NHAN = [
    { ten: "Nguyễn Thị Nga", lck: 31000000 },
    { ten: "Nguyễn Thị Miên", lck: 37200000 },
    { ten: "Khương Thị Minh Lý", lck: 37200000 },
    { ten: "Đoàn Thị Hương", lck: 15500000 },
  ];
  function bldLuongCua(ten) {
    for (var i = 0; i < BLD_LUONG.length; i++) if (BLD_LUONG[i].ten === ten) return flt(BLD_LUONG[i].luong);
    return 0;
  }
  var BLD_BUTRU = BLD_CK_DA_NHAN.map(function (b) {
    return { ten: b.ten, ltn: bldLuongCua(b.ten), lck: flt(b.lck) };
  });
  var FIXED_NHAT = [];

  var COLSPEC_NHAT = [
    ["STT", null, "stt"], ["Họ tên", "employee_name", "txt"], ["Lương CB", "luongcoban", "money"],
    ["Công chính", "congngay", "qty"], ["Làm thêm", "lamthem", "qty"], ["Lương ngày công", "luongngaycong", "money"],
    ["Lương làm thêm", "luonglamthem", "money"], ["Ăn ca", "anca", "money"], ["Thưởng chuyên cần", "chuyencan", "money"],
    ["Hỗ trợ ngày công", "hotrongaycong", "money"], ["Trách nhiệm/Độc hại/Xăng xe", "hotro", "money"],
    ["Bảo hiểm", "baohiem", "money"], ["Tổng thu nhập", "luongthucnhan", "money"], ["Ký nhận", null, "sign"],
  ];
  // Đúng các khoản và thứ tự của phiếu lương công khoán (thẻ Phiếu lương app sx, mẫu in
  // app ns): thu nhập → Tổng thu nhập → khấu trừ (BHXH, tiền phạt) → Thực nhận.
  var COLSPEC_KHOAN = [
    ["STT", null, "stt"], ["Họ tên", "employee_name", "txt"], ["Lương sản phẩm", "luongsanpham", "money"],
    ["Tiền ăn ca + ăn đêm", "anca", "money"], ["Thưởng chuyên cần", "chuyencan", "money"], ["Hỗ trợ ngày công", "hotrongaycong", "money"],
    ["Thưởng thâm niên", "thamnien", "money"], ["Hỗ trợ khác", "hotro", "money"], ["Tổng thu nhập", "tongthunhap", "money"],
    ["BHXH", "baohiem", "money"], ["Tiền phạt", "tienphat", "money"], ["Thực nhận", "luongthucnhan", "money"], ["Ký nhận", null, "sign"],
  ];
  var NHAT_KEYS = ["employee_name", "luongcoban", "congngay", "lamthem", "luongngaycong", "luonglamthem", "anca", "chuyencan", "hotrongaycong", "hotro", "baohiem", "luongthucnhan", "luongck", "chutaikhoan", "taikhoan", "nganhang"];
  var KHOAN_KEYS = ["employee_name", "luongsanpham", "anca", "chuyencan", "hotrongaycong", "thamnien", "hotro", "tongthunhap", "baohiem", "tienphat", "luongthucnhan", "chutaikhoan", "taikhoan", "nganhang"];

  var FONT = "Times New Roman";
  var FMT_VND = "#,##0;(#,##0)";
  var FMT_QTY = "#,##0.##";
  var BORDER = { top: { style: "thin" }, left: { style: "thin" }, bottom: { style: "thin" }, right: { style: "thin" } };

  function flt(v) { if (v === null || v === undefined || v === "") return 0; var n = Number(v); return isNaN(n) ? 0 : n; }
  function roundCK(n) { n = flt(n); return CK_ROUND > 0 ? Math.round(n / CK_ROUND) * CK_ROUND : n; }
  function cint(v) { var n = parseInt(Number(v), 10); return isNaN(n) ? 0 : n; }
  function pad2(n) { return String(n).padStart(2, "0"); }
  function sum(arr, key) { return arr.reduce(function (a, r) { return a + flt(r[key]); }, 0); }
  function colLetter(n) { var s = ""; while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }

  function hdr(cell, val) { cell.value = val; cell.font = { name: FONT, bold: true, size: 11 }; cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true }; cell.border = BORDER; cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDDDDDD" } }; }
  function sty(c, o) { o = o || {}; c.font = { name: FONT, size: 11, bold: !!o.bold, italic: !!o.italic }; c.border = BORDER; if (o.num) { c.numFmt = o.qty ? FMT_QTY : FMT_VND; c.alignment = { horizontal: "right", vertical: "middle" }; } else { c.alignment = { horizontal: o.center ? "center" : "left", vertical: "middle" }; } }

  var COMPANY = "CÔNG TY CỔ PHẦN HOÀNG GIANG";
  function titleFor(loai, thang, nam) {
    var T = { thnhat: "BẢNG LƯƠNG BỘ PHẬN CÔNG NHẬT", thkhoan: "BẢNG LƯƠNG BỘ PHẬN CÔNG KHOÁN", tmnhat: "BẢNG THANH TOÁN TIỀN MẶT (CÔNG NHẬT)", tmkhoan: "BẢNG THANH TOÁN TIỀN MẶT (CÔNG KHOÁN)", butru: "BẢNG BÙ TRỪ LƯƠNG", nganhang: "DANH SÁCH CHUYỂN KHOẢN LƯƠNG", tonghop: "TỔNG HỢP LƯƠNG", bld: "BẢNG LƯƠNG BAN LÃNH ĐẠO" };
    return (T[loai] || "BẢNG LƯƠNG") + " THÁNG " + pad2(cint(thang)) + "/" + cint(nam);
  }
  function titleRows(ws, opts, nCol) {
    var line = 0;
    function mergeText(row, text, size) { ws.mergeCells(row, 1, row, nCol); var c = ws.getCell(row, 1); c.value = text; c.font = { name: FONT, bold: true, size: size }; c.alignment = { horizontal: "center", vertical: "middle" }; }
    if (opts.company) { line++; mergeText(line, opts.company, 12); }
    if (opts.title) { line++; mergeText(line, opts.title, 14); ws.getRow(line).height = 26; }
    return line > 0 ? line + 2 : 1;
  }
  function fmtVND(n) { n = Math.round(flt(n)); var neg = n < 0; n = Math.abs(n); var s = String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ","); return neg ? "(" + s + ")" : s; }
  function fmtQty(n) { n = flt(n); return String(Math.round(n * 100) / 100); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>]/g, function (m) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[m]; }); }

  function buildSalary(recs, colspec, opts) {
    opts = opts || {}; var ExcelJS = XLSX_LIB(); var wb = new ExcelJS.Workbook(); var ws = wb.addWorksheet("Tong hop");
    var nCol = colspec.length; var hRow = titleRows(ws, opts, nCol);
    colspec.forEach(function (cs, j) { hdr(ws.getCell(hRow, j + 1), cs[0]); }); ws.getRow(hRow).height = 44;
    var first = hRow + 1, r = first;
    recs.forEach(function (rec, i) {
      colspec.forEach(function (cs, jj) { var key = cs[1], kind = cs[2], c = ws.getCell(r, jj + 1);
        if (kind === "stt") { c.value = i + 1; sty(c, { center: true }); }
        else if (kind === "sign") { sty(c); }
        else if (kind === "txt") { c.value = rec[key] || ""; sty(c); }
        else { c.value = flt(rec[key]); sty(c, { num: true, qty: kind === "qty" }); } });
      if (opts.tall) ws.getRow(r).height = 34; r++;
    });
    var last = r - 1;
    if (recs.length) {
      ws.mergeCells(r, 1, r, 2); var t = ws.getCell(r, 1); t.value = "Tổng"; t.font = { name: FONT, bold: true, size: 11 }; t.alignment = { horizontal: "center", vertical: "middle" };
      ws.getCell(r, 1).border = BORDER; ws.getCell(r, 2).border = BORDER;
      colspec.forEach(function (cs, jj) { var kind = cs[2], j = jj + 1; if (j <= 2) return; var c = ws.getCell(r, j);
        if (kind === "money" || kind === "qty") { var L = colLetter(j); c.value = { formula: "SUM(" + L + first + ":" + L + last + ")" }; sty(c, { num: true, bold: true, qty: kind === "qty" }); } else { sty(c, { bold: true }); } });
    }
    var w = { stt: 6, txt: 24, sign: 16, money: 13, qty: 9 };
    colspec.forEach(function (cs, jj) { ws.getColumn(jj + 1).width = w[cs[2]] || 13; });
    ws.views = [{ state: "frozen", ySplit: hRow }]; return wb;
  }

  // File "Chuyển khoản ngân hàng" KHÔNG dựng ở đây: máy chủ điền thẳng vào
  // file mẫu của ngân hàng (ketoan/api/payroll_bank.py) — mẫu có danh sách thả
  // xuống, tên vùng công thức và khóa cấu trúc mà ExcelJS đọc-ghi lại là rơi
  // mất. Trang chỉ tính DÒNG (`bankRows`) rồi gửi đi.

  function buildButru(empRows, opts) {
    opts = opts || {}; var ExcelJS = XLSX_LIB(); var wb = new ExcelJS.Workbook(); var ws = wb.addWorksheet("SalaryDay");
    var H = ["STT", "Họ và tên", "Lương thực nhận", "Lương chuyển khoản", "Bù trừ", "Ký nhận"];
    var hRow = titleRows(ws, opts, 6); H.forEach(function (h, j) { hdr(ws.getCell(hRow, j + 1), h); }); ws.getRow(hRow).height = 30;
    function row(r, idx, ten, ltn, lck) { var c;
      c = ws.getCell(r, 1); c.value = idx; sty(c, { center: true });
      c = ws.getCell(r, 2); c.value = ten || ""; sty(c);
      c = ws.getCell(r, 3); c.value = flt(ltn); sty(c, { num: true });
      c = ws.getCell(r, 4); c.value = flt(lck); sty(c, { num: true });
      c = ws.getCell(r, 5); c.value = { formula: "C" + r + "-D" + r }; sty(c, { num: true });
      c = ws.getCell(r, 6); sty(c); if (opts.tall) ws.getRow(r).height = 34; }
    var first = hRow + 1, r = first, idx = 1;
    empRows.forEach(function (rec) { row(r, idx, rec.employee_name, flt(rec.luongthucnhan), flt(rec.luongck)); r++; idx++; });
    BLD_BUTRU.forEach(function (b) { row(r, idx, b.ten, flt(b.ltn), flt(b.lck)); r++; idx++; });
    var last = r - 1;
    ws.mergeCells(r, 1, r, 2); var t = ws.getCell(r, 1); t.value = "Tổng"; t.font = { name: FONT, bold: true, size: 11 }; t.alignment = { horizontal: "center", vertical: "middle" };
    for (var col = 1; col <= 6; col++) ws.getCell(r, col).border = BORDER;
    var ce = ws.getCell(r, 5); ce.value = { formula: "SUM(E" + first + ":E" + last + ")" }; sty(ce, { num: true, bold: true });
    [6, 24, 16, 16, 15, 12].forEach(function (wd, j) { ws.getColumn(j + 1).width = wd; });
    ws.views = [{ state: "frozen", ySplit: hRow }]; return wb;
  }

  function buildTonghop(agg, thang, nam) {
    var ExcelJS = XLSX_LIB(); var wb = new ExcelJS.Workbook(); var ws = wb.addWorksheet("Tong hop");
    function money(c, v, o) { o = o || {}; c.value = v; c.font = { name: FONT, size: 11, bold: !!o.bold, italic: !!o.italic }; c.alignment = { horizontal: "right", vertical: "middle" }; c.numFmt = FMT_VND; c.border = BORDER; }
    function label(c, v, o) { o = o || {}; c.value = v; c.font = { name: FONT, size: 11, bold: !!o.bold, italic: !!o.italic }; c.alignment = { horizontal: o.center ? "center" : "left", vertical: "middle" }; c.border = BORDER; }
    ws.mergeCells("A1:C1"); var tt = ws.getCell(1, 1); tt.value = (COMPANY ? COMPANY + "\n" : "") + "TỔNG LƯƠNG THÁNG " + pad2(cint(thang)) + "/" + cint(nam); tt.font = { name: FONT, bold: true, size: 13 }; tt.alignment = { horizontal: "center", vertical: "middle", wrapText: true }; ws.getRow(1).height = COMPANY ? 44 : 28;
    ["STT", "Tên bộ phận", "Số tiền"].forEach(function (h, j) { hdr(ws.getCell(3, j + 1), h); });
    label(ws.getCell(4, 1), 1, { center: true }); label(ws.getCell(4, 2), "Bộ phận Công nhật"); money(ws.getCell(4, 3), agg.tong_nhat);
    label(ws.getCell(5, 1), 2, { center: true }); label(ws.getCell(5, 2), "Bộ phận Sản Xuất"); money(ws.getCell(5, 3), agg.tong_khoan);
    label(ws.getCell(6, 1), 3, { center: true }); label(ws.getCell(6, 2), "Lương Ban lãnh đạo"); money(ws.getCell(6, 3), agg.tong_bld);
    ws.mergeCells("A7:B7"); label(ws.getCell(7, 1), "Tổng", { bold: true, center: true }); ws.getCell(7, 2).border = BORDER; money(ws.getCell(7, 3), { formula: "SUM(C4:C6)" }, { bold: true });
    label(ws.getCell(9, 1), 1, { bold: true, center: true }); label(ws.getCell(9, 2), "Lương chuyển khoản", { bold: true }); money(ws.getCell(9, 3), agg.tong_ck, { bold: true });
    label(ws.getCell(10, 1), 2, { bold: true, center: true }); label(ws.getCell(10, 2), "Tiền mặt", { bold: true }); money(ws.getCell(10, 3), { formula: "C11+C12+C13" }, { bold: true });
    label(ws.getCell(11, 1), "2.1", { italic: true, center: true }); label(ws.getCell(11, 2), "Tiền mặt công nhật", { italic: true }); money(ws.getCell(11, 3), agg.tm_nhat, { italic: true });
    label(ws.getCell(12, 1), "2.2", { italic: true, center: true }); label(ws.getCell(12, 2), "Tiền mặt công khoán", { italic: true }); money(ws.getCell(12, 3), agg.tm_khoan, { italic: true });
    label(ws.getCell(13, 1), "2.3", { italic: true, center: true }); label(ws.getCell(13, 2), "Tiền mặt bù trừ", { italic: true }); money(ws.getCell(13, 3), agg.tm_butru, { italic: true });
    ws.mergeCells("A14:B14"); label(ws.getCell(14, 1), "Tổng", { bold: true, center: true }); ws.getCell(14, 2).border = BORDER; money(ws.getCell(14, 3), { formula: "C9+C10" }, { bold: true });
    ws.mergeCells("A16:C16"); var tm = cint(thang) + 1, ny = cint(nam); if (tm > 12) { tm = 1; ny++; }
    var f1 = ws.getCell(16, 1); f1.value = "Hải Dương, ngày " + pad2(SIGN_DAY) + " tháng " + pad2(tm) + " năm " + ny; f1.font = { name: FONT, size: 11, italic: true }; f1.alignment = { horizontal: "right" };
    ws.mergeCells("A17:C17"); var f2 = ws.getCell(17, 1); f2.value = "Giám đốc duyệt"; f2.font = { name: FONT, size: 11, bold: true }; f2.alignment = { horizontal: "right" };
    [8, 30, 20].forEach(function (wd, j) { ws.getColumn(j + 1).width = wd; }); return wb;
  }

  function computeAgg(nhat, khoan) {
    var bankEmp = 0;
    nhat.forEach(function (r) { if (flt(r.baohiem) > 0) { var lck = flt(r.luongck); bankEmp += lck > 0 ? lck : flt(r.luongthucnhan); } });
    khoan.forEach(function (r) { if (flt(r.baohiem) > 0) bankEmp += flt(r.luongthucnhan); });
    return {
      tong_nhat: sum(nhat, "luongthucnhan"), tong_khoan: sum(khoan, "luongthucnhan"), tong_bld: BANLANHDAO_TONG,
      tong_ck: bankEmp + BLD_NGANHANG.reduce(function (a, b) { return a + b.tien; }, 0),
      tm_nhat: nhat.filter(function (r) { return flt(r.baohiem) <= 0; }).reduce(function (a, r) { return a + flt(r.luongthucnhan); }, 0),
      tm_khoan: khoan.filter(function (r) { return flt(r.baohiem) <= 0; }).reduce(function (a, r) { return a + flt(r.luongthucnhan); }, 0),
      tm_butru: nhat.filter(function (r) { return flt(r.luongck) > 0; }).reduce(function (a, r) { return a + (flt(r.luongthucnhan) - flt(r.luongck)); }, 0) + BLD_BUTRU.reduce(function (a, b) { return a + (b.ltn - b.lck); }, 0),
    };
  }
  function bankRows(nhat, khoan) {
    var data = [];
    nhat.forEach(function (r) { if (flt(r.baohiem) > 0) { var lck = flt(r.luongck); data.push([r.chutaikhoan || r.employee_name || "", r.taikhoan, roundCK(lck > 0 ? lck : flt(r.luongthucnhan)), r.nganhang || ""]); } });
    khoan.forEach(function (r) { if (flt(r.baohiem) > 0) data.push([r.chutaikhoan || r.employee_name || "", r.taikhoan, roundCK(flt(r.luongthucnhan)), r.nganhang || ""]); });
    BLD_NGANHANG.forEach(function (b) { data.push([b.ten, b.tk, roundCK(b.tien), b.cn]); });
    return data;
  }

  function secHead(opts) { var h = ""; if (opts.company) h += '<div class="co">' + esc(opts.company) + "</div>"; if (opts.title) h += '<div class="ti">' + esc(opts.title) + "</div>"; return h; }
  function section(opts, inner) { return "<section>" + secHead(opts) + "<table>" + inner + "</table></section>"; }
  // Trang có NHIỀU bảng (tổng hợp, ban lãnh đạo) — `section` ép đúng một <table>.
  function sectionRaw(opts, inner) { return "<section>" + secHead(opts) + inner + "</section>"; }
  var COLW = { stt: "3%", txt: "13%", qty: "4.5%", money: "7.5%", sign: "7%" };
  function colgroupFor(colspec) { return "<colgroup>" + colspec.map(function (cs) { return '<col style="width:' + (COLW[cs[2]] || "8%") + '">'; }).join("") + "</colgroup>"; }
  function htmlSalary(recs, colspec, opts) {
    opts = opts || {};
    var th = colspec.map(function (cs) { return "<th>" + esc(cs[0]) + "</th>"; }).join(""); var body = "";
    recs.forEach(function (rec, i) { var tds = colspec.map(function (cs) { var key = cs[1], kind = cs[2];
      if (kind === "stt") return '<td class="c">' + (i + 1) + "</td>"; if (kind === "sign") return "<td></td>"; if (kind === "txt") return "<td>" + esc(rec[key] || "") + "</td>";
      var v = flt(rec[key]); return '<td class="n">' + (kind === "qty" ? fmtQty(v) : fmtVND(v)) + "</td>"; }).join("");
      body += "<tr" + (opts.tall ? ' class="tall"' : "") + ">" + tds + "</tr>"; });
    var foot = "";
    if (recs.length) { var cells = colspec.map(function (cs, jj) { var kind = cs[2], j = jj + 1; if (j <= 2) return "";
      if (kind === "money" || kind === "qty") { var s = recs.reduce(function (a, r) { return a + flt(r[cs[1]]); }, 0); return '<td class="n b">' + (kind === "qty" ? fmtQty(s) : fmtVND(s)) + "</td>"; } return "<td></td>"; }).join("");
      foot = '<tr class="tot"><td class="c b" colspan="2">Tổng</td>' + cells + "</tr>"; }
    return section(opts, colgroupFor(colspec) + "<thead><tr>" + th + "</tr></thead><tbody>" + body + foot + "</tbody>");
  }
  function htmlNganhang(data, opts) {
    opts = opts || {}; var heads = ["STT", "Tên người thụ hưởng", "Tài khoản", "Số tiền", "Chi nhánh ngân hàng", "Nội dung"]; var th = heads.map(function (h) { return "<th>" + esc(h) + "</th>"; }).join("");
    var body = "", s = 0; data.forEach(function (row, i) { s += flt(row[2]); body += "<tr" + (opts.tall ? ' class="tall"' : "") + '><td class="c">' + (i + 1) + "</td><td>" + esc(row[0]) + "</td><td>" + esc(String(row[1] == null ? "" : row[1])) + '</td><td class="n">' + fmtVND(row[2]) + "</td><td>" + esc(row[3]) + "</td><td>" + esc(CK_NOIDUNG) + "</td></tr>"; });
    var foot = '<tr class="tot"><td class="c b" colspan="3">Tổng</td><td class="n b">' + fmtVND(s) + "</td><td></td><td></td></tr>";
    return section(opts, "<thead><tr>" + th + "</tr></thead><tbody>" + body + foot + "</tbody>");
  }
  function htmlButru(empRows, opts) {
    opts = opts || {}; var heads = ["STT", "Họ và tên", "Lương thực nhận", "Lương chuyển khoản", "Bù trừ", "Ký nhận"]; var th = heads.map(function (h) { return "<th>" + esc(h) + "</th>"; }).join("");
    var rows = []; empRows.forEach(function (r) { rows.push([r.employee_name, flt(r.luongthucnhan), flt(r.luongck)]); }); BLD_BUTRU.forEach(function (b) { rows.push([b.ten, flt(b.ltn), flt(b.lck)]); });
    var body = "", sBt = 0; rows.forEach(function (x, i) { var bt = x[1] - x[2]; sBt += bt; body += "<tr" + (opts.tall ? ' class="tall"' : "") + '><td class="c">' + (i + 1) + "</td><td>" + esc(x[0]) + '</td><td class="n">' + fmtVND(x[1]) + '</td><td class="n">' + fmtVND(x[2]) + '</td><td class="n">' + fmtVND(bt) + "</td><td></td></tr>"; });
    var foot = '<tr class="tot"><td class="c b" colspan="4">Tổng</td><td class="n b">' + fmtVND(sBt) + "</td><td></td></tr>";
    var cg = '<colgroup><col style="width:6%"><col style="width:30%"><col style="width:18%"><col style="width:18%"><col style="width:16%"><col style="width:12%"></colgroup>';
    return section(opts, cg + "<thead><tr>" + th + "</tr></thead><tbody>" + body + foot + "</tbody>");
  }
  // ── TRANG 1: TỔNG HỢP LƯƠNG ──────────────────────────────────────────
  //
  // Bản HTML của `buildTonghop` (file Excel "tonghop"). Cùng đọc `computeAgg`
  // nên hai đường không bao giờ ra hai con số — chép công thức sang đây là tạo
  // bản sao thứ hai, và bản sao sẽ lệch ngay kỳ đầu có người vào/ra.
  function htmlTonghop(agg, thang, nam) {
    var tongBoPhan = flt(agg.tong_nhat) + flt(agg.tong_khoan) + flt(agg.tong_bld);
    var tienMat = flt(agg.tm_nhat) + flt(agg.tm_khoan) + flt(agg.tm_butru);
    var tongChi = flt(agg.tong_ck) + tienMat;
    function r(stt, ten, tien, o) { o = o || {};
      var cls = o.italic ? ' class="it"' : (o.bold ? ' class="b"' : "");
      return "<tr" + cls + '><td class="c">' + esc(String(stt)) + "</td><td>" + esc(ten) + '</td><td class="n">' + fmtVND(tien) + "</td></tr>"; }
    function tot(nhan, tien) { return '<tr class="tot"><td class="c b" colspan="2">' + esc(nhan) + '</td><td class="n b">' + fmtVND(tien) + "</td></tr>"; }
    var cg = '<colgroup><col style="width:10%"><col style="width:62%"><col style="width:28%"></colgroup>';
    var th = "<thead><tr><th>STT</th><th>Tên bộ phận</th><th>Số tiền</th></tr></thead>";

    var t1 = '<table class="narrow">' + cg + th + "<tbody>"
      + r(1, "Bộ phận Công nhật", agg.tong_nhat)
      + r(2, "Bộ phận Sản Xuất", agg.tong_khoan)
      + r(3, "Lương Ban lãnh đạo", agg.tong_bld)
      + tot("Tổng", tongBoPhan) + "</tbody></table>";

    var t2 = '<table class="narrow gap">' + cg + "<tbody>"
      + r(1, "Lương chuyển khoản", agg.tong_ck, { bold: true })
      + r(2, "Tiền mặt", tienMat, { bold: true })
      + r("2.1", "Tiền mặt công nhật", agg.tm_nhat, { italic: true })
      + r("2.2", "Tiền mặt công khoán", agg.tm_khoan, { italic: true })
      + r("2.3", "Tiền mặt bù trừ", agg.tm_butru, { italic: true })
      + tot("Tổng", tongChi) + "</tbody></table>";

    // Hai phép cộng phải ra CÙNG một số: chia theo bộ phận và chia theo hình
    // thức chi là hai lát cắt của cùng một khoản tiền. Lệch thì NÓI RA ngay
    // trên giấy — một tờ trình giám đốc ký mà hai ô "Tổng" khác nhau, không ai
    // đọc bảng Excel nào nữa để biết bên nào đúng.
    var warn = "";
    if (Math.abs(tongBoPhan - tongChi) > 1) {
      warn = '<div class="warn">⚠ Tổng theo bộ phận (' + fmtVND(tongBoPhan) + ') KHÁC tổng theo hình thức chi ('
        + fmtVND(tongChi) + "), lệch " + fmtVND(tongBoPhan - tongChi) + " — kiểm lại trước khi trình ký.</div>";
    }

    var tm = cint(thang) + 1, ny = cint(nam); if (tm > 12) { tm = 1; ny++; }
    var sign = '<div class="sign"><div>Hải Dương, ngày ' + pad2(SIGN_DAY) + " tháng " + pad2(tm) + " năm " + ny
      + '</div><div class="b">Giám đốc duyệt</div></div>';
    return sectionRaw({ company: COMPANY, title: titleFor("tonghop", thang, nam) }, t1 + t2 + warn + sign);
  }

  // ── TRANG 4: BẢNG LƯƠNG BAN LÃNH ĐẠO ─────────────────────────────────
  //
  // Ba bảng, ba việc khác nhau, cùng chốt về một số:
  //   1. AI ĐƯỢC BAO NHIÊU  — `BLD_LUONG`, thứ người ta ký nhận.
  //   2. TIỀN ĐI ĐƯỜNG NGÂN HÀNG — `BLD_NGANHANG`, kể cả khoản vào tài khoản
  //      người đứng tên hộ.
  //   3. TIỀN MẶT BÙ TRỪ — `BLD_BUTRU`, phần còn thiếu và phần đòi lại của
  //      người nhận hộ (số âm).
  // Cộng (2) + (3) phải ra đúng tổng của (1). Không khớp thì in cảnh báo lên
  // chính tờ giấy — chứ không phải để giám đốc ký rồi mới phát hiện.
  function _bldKey(s) {
    return String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/đ/g, "d").replace(/\s+/g, " ").trim();
  }
  // Đã chuyển khoản cho MỘT lãnh đạo. Ưu tiên số gộp ở `BLD_CK_DA_NHAN` vì nó
  // đã tính cả tiền vào tài khoản người khác đứng tên hộ; không có tên trong
  // đó thì người này nhận thẳng vào tài khoản mình — dò danh sách ngân hàng
  // theo tên bỏ dấu (bảng lương ghi "Lê Thị Phượng", ngân hàng ghi "LE THI
  // PHUONG"). Trùng tên bỏ dấu thì CỘNG DỒN các dòng khớp, không lấy dòng
  // đầu: lấy một dòng sẽ ghi thiếu tiền cho người đó mà tổng vẫn tròn.
  function bldCkCua(ten) {
    for (var i = 0; i < BLD_CK_DA_NHAN.length; i++) if (BLD_CK_DA_NHAN[i].ten === ten) return flt(BLD_CK_DA_NHAN[i].lck);
    var k = _bldKey(ten), s = 0;
    BLD_NGANHANG.forEach(function (b) { if (_bldKey(b.ten) === k) s += flt(b.tien); });
    return s;
  }

  function htmlBanLanhDao(thang, nam) {
    var ck = BLD_NGANHANG.reduce(function (a, b) { return a + flt(b.tien); }, 0);
    var bt = BLD_BUTRU.reduce(function (a, b) { return a + (flt(b.ltn) - flt(b.lck)); }, 0);

    // 1. Bảng lương từng người — cột chính của trang.
    var b0 = "", k0 = 0, sL = 0, sCk = 0, sTm = 0;
    BLD_LUONG.forEach(function (e) {
      k0++; var l = flt(e.luong), c = bldCkCua(e.ten), t = l - c;
      sL += l; sCk += c; sTm += t;
      b0 += '<tr><td class="c">' + k0 + "</td><td>" + esc(e.ten) + '</td><td class="n">' + fmtVND(l)
        + '</td><td class="n">' + fmtVND(c) + '</td><td class="n">' + fmtVND(t) + "</td><td></td></tr>";
    });
    var t0 = '<div class="sub">1. Lương từng người</div><table class="mid">'
      + '<colgroup><col style="width:7%"><col style="width:33%"><col style="width:15%"><col style="width:15%"><col style="width:15%"><col style="width:15%"></colgroup>'
      + "<thead><tr><th>STT</th><th>Họ và tên</th><th>Lương tháng</th><th>Chuyển khoản</th><th>Tiền mặt</th><th>Ký nhận</th></tr></thead><tbody>"
      + b0 + '<tr class="tot"><td class="c b" colspan="2">Tổng</td><td class="n b">' + fmtVND(sL)
      + '</td><td class="n b">' + fmtVND(sCk) + '</td><td class="n b">' + fmtVND(sTm) + "</td><td></td></tr></tbody></table>";

    var b1 = "", i = 0;
    BLD_NGANHANG.forEach(function (b) { i++; b1 += '<tr><td class="c">' + i + "</td><td>" + esc(b.ten)
      + '</td><td class="n">' + fmtVND(b.tien) + "</td><td></td></tr>"; });
    var t1 = '<div class="sub gap">2. Phần chuyển khoản</div><table class="mid">'
      + '<colgroup><col style="width:8%"><col style="width:46%"><col style="width:26%"><col style="width:20%"></colgroup>'
      + "<thead><tr><th>STT</th><th>Họ và tên</th><th>Số tiền chuyển khoản</th><th>Ký nhận</th></tr></thead><tbody>"
      + b1 + '<tr class="tot"><td class="c b" colspan="2">Tổng</td><td class="n b">' + fmtVND(ck) + "</td><td></td></tr></tbody></table>";

    var b2 = "", j = 0;
    BLD_BUTRU.forEach(function (b) { j++; var d = flt(b.ltn) - flt(b.lck);
      b2 += '<tr><td class="c">' + j + "</td><td>" + esc(b.ten) + '</td><td class="n">' + fmtVND(b.ltn)
        + '</td><td class="n">' + fmtVND(b.lck) + '</td><td class="n">' + fmtVND(d) + "</td><td></td></tr>"; });
    var t2 = '<div class="sub gap">3. Phần bù trừ (nhận tiền mặt)</div><table class="mid">'
      + '<colgroup><col style="width:8%"><col style="width:32%"><col style="width:16%"><col style="width:16%"><col style="width:16%"><col style="width:12%"></colgroup>'
      + "<thead><tr><th>STT</th><th>Họ và tên</th><th>Lương thực nhận</th><th>Lương chuyển khoản</th><th>Bù trừ</th><th>Ký nhận</th></tr></thead><tbody>"
      + b2 + '<tr class="tot"><td class="c b" colspan="4">Tổng</td><td class="n b">' + fmtVND(bt) + "</td><td></td></tr></tbody></table>";

    var tong = ck + bt;
    var foot = '<div class="sub gap">Tổng lương Ban lãnh đạo: <b>' + fmtVND(tong)
      + "</b> &nbsp;(chuyển khoản " + fmtVND(ck) + " + bù trừ " + fmtVND(bt) + ")</div>";

    // Con số này phải bằng ô "Lương Ban lãnh đạo" ở trang 1 — nay `BANLANHDAO_TONG`
    // cộng thẳng từ `BLD_LUONG`, nên đây là phép đối chiếu THẬT giữa bảng lương
    // và hai đường tiền, không còn là so một hằng số với chính nó.
    if (Math.abs(tong - flt(BANLANHDAO_TONG)) > 1) {
      foot += '<div class="warn">⚠ Tiền đã chi (' + fmtVND(tong) + ") KHÁC tổng bảng lương ("
        + fmtVND(BANLANHDAO_TONG) + "), lệch " + fmtVND(tong - flt(BANLANHDAO_TONG))
        + " — kiểm lại trước khi trình ký.</div>";
    }

    // Tiền rời ngân hàng nhiều hơn phần ghi cho 4 lãnh đạo đúng bằng khoản
    // chuyển vào tài khoản người đứng tên hộ, và khoản đó phải được đòi lại
    // bằng các dòng bù trừ ÂM. Lệch nghĩa là có một khoản chuyển khoản không
    // ai đứng ra chịu — tiền ra khỏi công ty mà không vào bảng lương ai cả.
    var chuyenHo = ck - sCk;
    var truLai = -BLD_BUTRU.reduce(function (a, b) { return a + (flt(b.ltn) > 0 ? 0 : flt(b.ltn) - flt(b.lck)); }, 0);
    if (Math.abs(chuyenHo - truLai) > 1) {
      foot += '<div class="warn">⚠ Chuyển vào tài khoản đứng tên hộ ' + fmtVND(chuyenHo)
        + " nhưng chỉ trừ lại " + fmtVND(truLai) + ", lệch " + fmtVND(chuyenHo - truLai)
        + " — có khoản chuyển khoản chưa vào lương của ai.</div>";
    }
    return sectionRaw({ company: COMPANY, title: titleFor("bld", thang, nam) }, t0 + t1 + t2 + foot);
  }

  function buildPrintHTML(group, nhat, khoan, thang, nam) {
    var nhatAll = (nhat || []).concat(FIXED_NHAT); khoan = khoan || []; var co = COMPANY; var secs = "";
    if (group === "bangluong") {
      // THỨ TỰ LÀ MỘT YÊU CẦU, không phải chuyện thẩm mỹ: tờ trình để giám đốc
      // ký mở ra phải thấy con số tổng trước, rồi mới tới từng bộ phận.
      //   trang 1  Tổng hợp lương
      //   trang 2  Bảng lương bộ phận công nhật
      //   trang 3  Bảng lương bộ phận công khoán
      //   trang 4  Bảng lương Ban lãnh đạo
      // `PRINT_CSS` đặt `section + section { page-break-before: always }` nên
      // mỗi section là một trang — thứ tự nối chuỗi ở đây CHÍNH LÀ thứ tự in.
      secs += htmlTonghop(computeAgg(nhatAll, khoan), thang, nam);
      secs += htmlSalary(nhatAll, COLSPEC_NHAT, { title: titleFor("thnhat", thang, nam), company: co });
      secs += htmlSalary(khoan, COLSPEC_KHOAN, { title: titleFor("thkhoan", thang, nam), company: co });
      secs += htmlBanLanhDao(thang, nam);
    }
    else { secs += htmlSalary(nhatAll.filter(function (r) { return flt(r.baohiem) <= 0; }), COLSPEC_NHAT, { title: titleFor("tmnhat", thang, nam), company: co, tall: true }); secs += htmlSalary(khoan.filter(function (r) { return flt(r.baohiem) <= 0; }), COLSPEC_KHOAN, { title: titleFor("tmkhoan", thang, nam), company: co, tall: true }); secs += htmlButru(nhatAll.filter(function (r) { return flt(r.luongck) > 0; }), { title: titleFor("butru", thang, nam), company: co, tall: true }); }
    return secs;
  }
  function buildFile(loai, nhat, khoan, thang, nam) {
    nhat = (nhat || []).concat(FIXED_NHAT); khoan = khoan || []; var co = COMPANY; function ti(l) { return titleFor(l, thang, nam); }
    switch (loai) {
      case "thnhat": return { wb: buildSalary(nhat, COLSPEC_NHAT, { title: ti("thnhat"), company: co }), rows: nhat.length };
      case "thkhoan": return { wb: buildSalary(khoan, COLSPEC_KHOAN, { title: ti("thkhoan"), company: co }), rows: khoan.length };
      case "tmnhat": { var f1 = nhat.filter(function (r) { return flt(r.baohiem) <= 0; }); return { wb: buildSalary(f1, COLSPEC_NHAT, { title: ti("tmnhat"), company: co, tall: true }), rows: f1.length }; }
      case "tmkhoan": { var f2 = khoan.filter(function (r) { return flt(r.baohiem) <= 0; }); return { wb: buildSalary(f2, COLSPEC_KHOAN, { title: ti("tmkhoan"), company: co, tall: true }), rows: f2.length }; }
      // Không có `wb`: `dong` gửi lên máy chủ để điền vào mẫu của ngân hàng.
      case "nganhang": { var dong = bankRows(nhat, khoan); return { dong: dong, rows: dong.length }; }
      case "butru": { var f3 = nhat.filter(function (r) { return flt(r.luongck) > 0; }); return { wb: buildButru(f3, { title: ti("butru"), company: co, tall: true }), rows: f3.length + BLD_BUTRU.length }; }
      case "tonghop": return { wb: buildTonghop(computeAgg(nhat, khoan), thang, nam), rows: nhat.length + khoan.length };
    }
    throw new Error("Loại file không hợp lệ: " + loai);
  }
  var NEED = { thnhat: "n", tmnhat: "n", butru: "n", thkhoan: "k", tmkhoan: "k", nganhang: "nk", tonghop: "nk" };

  return {
    buildFile: buildFile, computeAgg: computeAgg, buildPrintHTML: buildPrintHTML,
    // Xuất ra để phép kiểm gọi thẳng với số liệu LỆCH — chốt cảnh báo mà không
    // ai bắt nó kêu thử thì gỡ đi cũng không ai biết.
    htmlTonghop: htmlTonghop, htmlBanLanhDao: htmlBanLanhDao,
    COLSPEC_NHAT: COLSPEC_NHAT, COLSPEC_KHOAN: COLSPEC_KHOAN, NHAT_KEYS: NHAT_KEYS, KHOAN_KEYS: KHOAN_KEYS, NEED: NEED,
    FN: FN, FN_KHOAN: FN_KHOAN, DT_NHAT: DT_NHAT, DT_KHOAN: DT_KHOAN, PERIOD: PERIOD, flt: flt, cint: cint,
    CK_NOIDUNG: CK_NOIDUNG,
  };
})();

// ════════════════════════ controller ════════════════════════
var cint = PB.cint;
var LABEL = { thnhat: "Tổng hợp công nhật", thkhoan: "Tổng hợp công khoán", nganhang: "Chuyển khoản ngân hàng", tmnhat: "Tiền mặt công nhật", tmkhoan: "Tiền mặt công khoán", butru: "Bù trừ chuyển khoản", tonghop: "Bảng tổng hợp lương" };
var PREFIX_FILE = { thnhat: "TH_cong_nhat", thkhoan: "TH_cong_khoan", nganhang: "Chuyen_khoan_NH", tmnhat: "TM_cong_nhat", tmkhoan: "TM_cong_khoan", butru: "Bu_tru", tonghop: "Bang_tong_hop" };
var SUBMIT_ALL_LABEL = "Duyệt tất cả phiếu nháp";
var STD_FIELDS = { name: 1, owner: 1, creation: 1, modified: 1, modified_by: 1, docstatus: 1, idx: 1, parent: 1, parentfield: 1, parenttype: 1, doctype: 1 };

var $ = function (id) { return document.getElementById(id); };
var logBox, P = null, DATA = { nhat: [], khoan: [], loaded: false }, PF = { nhat: null, khoan: null };

function pad2(n) { return String(n).padStart(2, "0"); }
function nowt() { var d = new Date(); return pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds()); }
function esc(s) { return String(s).replace(/[&<>]/g, function (m) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[m]; }); }
function log(msg, kind) { kind = kind || "info"; if (!logBox) return; var li = document.createElement("div"); li.className = "lpay-li"; li.innerHTML = '<span class="lpay-t">' + nowt() + "</span><span class=\"lpay-m-" + kind + '">' + esc(msg) + "</span>"; logBox.appendChild(li); logBox.scrollTop = logBox.scrollHeight; }
function shortErr(e) { var m = (e && e.message) ? e.message : String(e); return m.length > 200 ? m.slice(0, 200) + "…" : m; }
function call(method, args) { return api.call(method, args || {}); }

function readPeriod() { var sel = $("lpay-period"); var o = sel && sel.selectedOptions && sel.selectedOptions[0]; if (!o || !o.dataset || !o.dataset.year) return null; var thang = Number(o.dataset.month), nam = Number(o.dataset.year); if (!nam || !thang) return null; return { thang: thang, nam: nam }; }
function normalize(rows, keys, fnMap) { fnMap = fnMap || PB.FN; return rows.map(function (r) { var o = {}; keys.forEach(function (k) { var fn = fnMap[k]; o[k] = (fn in r) ? r[fn] : undefined; }); return o; }); }
function normNhat(rows) { return normalize(rows, PB.NHAT_KEYS, PB.FN); }
function normKhoan(rows) { return normalize(rows, PB.KHOAN_KEYS, PB.FN_KHOAN); }
// Công khoán: máy chủ đọc SX Phieu Luong sau chốt quyền của portal, kèm tài khoản từ
// hồ sơ nhân viên (ketoan/api/payroll_khoan.py). `KHOAN_NOTE` = lời máy chủ nhắn khi
// site chưa có bảng / thiếu cột — phải hiện ra, không được lặng lẽ coi như 0 phiếu.
var KHOAN_LIST = "ketoan.api.payroll_khoan.danh_sach";
var KHOAN_SUBMIT = "ketoan.api.payroll_khoan.duyet";
var KHOAN_NOTE = "";
function fetchKhoan() { return call(KHOAN_LIST, {}).then(function (r) { r = r || {}; KHOAN_NOTE = r.ghi_chu || ""; return r.rows || []; }); }
function fetchAll(doctype) { var PAGE = 500, all = []; function more(start) { return call("frappe.client.get_list", { doctype: doctype, fields: ["*"], limit_start: start, limit_page_length: PAGE, order_by: "modified desc" }).then(function (rows) { rows = rows || []; all = all.concat(rows); if (rows.length === PAGE) return more(start + PAGE); return all; }); } return more(0); }
function keysOf(rows) { return rows.length ? Object.keys(rows[0]) : []; }
function parseYM(v) { if (v === null || v === undefined || v === "") return null; var m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) return null; var yr = +m[1], mo = +m[2]; if (mo < 1 || mo > 12 || yr < 2000 || yr > 2100) return null; return { mo: mo, yr: yr }; }
function periodOf(r, pf) { if (!pf || !pf.ok) return null; if (pf.mode === "date") return parseYM(r[pf.dateField]); var mo = cint(r[pf.monthField]), yr = cint(r[pf.yearField]); if (mo >= 1 && mo <= 12 && yr >= 2000 && yr <= 2100) return { mo: mo, yr: yr }; return null; }
function resolvePeriod(cfg, rows) { var out = { mode: cfg.mode, monthField: cfg.monthField, yearField: cfg.yearField, dateField: cfg.dateField, ok: false }; if (!rows.length) { out.ok = true; return out; } var keys = keysOf(rows); if (cfg.mode === "date") out.ok = keys.indexOf(cfg.dateField) >= 0; else out.ok = keys.indexOf(cfg.monthField) >= 0 && keys.indexOf(cfg.yearField) >= 0; return out; }
function srcTxt(pf) { return pf.mode === "date" ? ("trường ngày ‘" + pf.dateField + "’") : ("field ‘" + pf.monthField + "’ & ‘" + pf.yearField + "’"); }

function buildPeriodOptions(keep) {
  var sel = $("lpay-period"); var prev = keep ? sel.value : null; var map = {};
  function addFrom(rows, pf) { rows.forEach(function (r) { var p = periodOf(r, pf); if (p) map[p.yr * 100 + p.mo] = { mo: p.mo, yr: p.yr }; }); }
  addFrom(DATA.nhat, PF.nhat); addFrom(DATA.khoan, PF.khoan);
  var periods = Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return (b.yr * 100 + b.mo) - (a.yr * 100 + a.mo); });
  sel.innerHTML = ""; if (!periods.length) { sel.innerHTML = '<option value="">(không có kỳ)</option>'; return; }
  periods.forEach(function (p) { var o = document.createElement("option"); o.value = p.yr + "-" + pad2(p.mo); o.dataset.month = p.mo; o.dataset.year = p.yr; o.textContent = "Tháng " + pad2(p.mo) + "/" + p.yr; sel.appendChild(o); });
  sel.selectedIndex = 0; if (prev) { for (var i = 0; i < sel.options.length; i++) { if (sel.options[i].value === prev) { sel.selectedIndex = i; break; } } }
}
function loadData(keep) {
  var sel = $("lpay-period"); sel.innerHTML = '<option value="">Đang nạp dữ liệu…</option>';
  return Promise.all([fetchAll(PB.DT_NHAT), fetchKhoan()]).then(function (res) {
    DATA.nhat = res[0]; DATA.khoan = res[1]; DATA.loaded = true;
    if (KHOAN_NOTE) log("Công khoán: " + KHOAN_NOTE + " Bảng lương sẽ KHÔNG có công khoán.", "err");
    if (!DATA.nhat.length && !DATA.khoan.length) { sel.innerHTML = '<option value="">(chưa có dữ liệu)</option>'; log("Hai DocType chưa có bản ghi nào.", "info"); return; }
    PF.nhat = resolvePeriod(PB.PERIOD.nhat, DATA.nhat); PF.khoan = resolvePeriod(PB.PERIOD.khoan, DATA.khoan);
    function lbl(dt, pf, arr) { if (!arr.length) return dt + ": 0 bản ghi"; if (!pf.ok) return dt + ": " + arr.length + " bản ghi, THIẾU trường kỳ (" + srcTxt(pf) + ") — bấm “xem field”"; return dt + ": " + arr.length + " bản ghi, kỳ theo " + srcTxt(pf); }
    var okN = !DATA.nhat.length || PF.nhat.ok, okK = !DATA.khoan.length || PF.khoan.ok;
    log(lbl(PB.DT_NHAT, PF.nhat, DATA.nhat) + " · " + lbl(PB.DT_KHOAN, PF.khoan, DATA.khoan), (okN && okK) ? "ok" : "err");
    if (!okN || !okK) log("DocType nào THIẾU trường kỳ sẽ hiện 0 phiếu — kiểm tên trường trong CONFIG (PERIOD).", "err");
    buildPeriodOptions(keep);
  }).catch(function (e) { sel.innerHTML = '<option value="">(lỗi nạp)</option>'; log("Không nạp được dữ liệu: " + shortErr(e), "err"); });
}
function showFields() {
  if (!DATA.loaded) { log("Chưa có dữ liệu — nạp xong mới xem được field.", "info"); return; }
  function dump(dt, rows) { if (!rows.length) { log(dt + ": chưa có bản ghi.", "info"); return; } log(dt + " field: " + Object.keys(rows[0]).filter(function (k) { return k.charAt(0) !== "_" && !STD_FIELDS[k]; }).join(", "), "info"); }
  dump(PB.DT_NHAT, DATA.nhat); dump(PB.DT_KHOAN, DATA.khoan);
}
function inPeriod(rows, pf, docstatus) { if (!pf || !pf.ok) return []; return rows.filter(function (r) { var p = periodOf(r, pf); return p && p.mo === P.thang && p.yr === P.nam && (docstatus === undefined || cint(r.docstatus) === docstatus); }); }

function setBusy(btn, busy, label) { if (!btn) return; if (busy) { if (btn.dataset.label === undefined) btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="lpay-spin"></span> ' + (label || "Đang xử lý…"); } else { btn.disabled = false; if (btn.dataset.label !== undefined) { btn.innerHTML = btn.dataset.label; delete btn.dataset.label; } } }
function setProg(btn, txt) { btn.disabled = true; btn.innerHTML = '<span class="lpay-spin"></span> ' + txt; }

function scan() {
  P = readPeriod(); if (!P) { log("Chưa chọn kỳ lương.", "err"); return Promise.resolve(); }
  if (!DATA.loaded) { log("Dữ liệu chưa nạp xong — đợi giây lát rồi thử lại.", "info"); return Promise.resolve(); }
  var s = { congnhat: { label: "Công nhật", doctype: PB.DT_NHAT, draft: inPeriod(DATA.nhat, PF.nhat, 0).length, submitted: inPeriod(DATA.nhat, PF.nhat, 1).length }, congkhoan: { label: "Công khoán", doctype: PB.DT_KHOAN, draft: inPeriod(DATA.khoan, PF.khoan, 0).length, submitted: inPeriod(DATA.khoan, PF.khoan, 1).length } };
  renderCards(s); $("lpay-step1").hidden = false; $("lpay-step2").hidden = false; $("lpay-step3").hidden = false;
  var td = s.congnhat.draft + s.congkhoan.draft;
  log("Kỳ tháng " + pad2(P.thang) + "/" + P.nam + ": " + td + " phiếu nháp (công nhật " + s.congnhat.draft + ", công khoán " + s.congkhoan.draft + "); đã duyệt " + (s.congnhat.submitted + s.congkhoan.submitted) + ".", td ? "info" : "ok");
  // Phiếu khoán chưa có "Số ngày xưởng chạy" thì chuyên cần / hỗ trợ ngày công chưa tính — máy chủ không cho duyệt.
  var chuaSX = inPeriod(DATA.khoan, PF.khoan, 0).filter(function (r) { return PB.flt(r.ngay_san_xuat) <= 0; }).length;
  if (chuaSX) log("Công khoán: " + chuaSX + " phiếu nháp chưa nhập Ngày sản xuất — nhập ở app Nhân sự (Lương → Ngày sản xuất) rồi mới duyệt được.", "err");
  return Promise.resolve();
}
function refreshSubmitAll(anyDraft) { var sa = $("lpay-submit-all"); sa.innerHTML = SUBMIT_ALL_LABEL; delete sa.dataset.label; sa.disabled = !anyDraft; }
function renderCards(s) {
  var box = $("lpay-cards"); box.innerHTML = ""; var anyDraft = false;
  [["congnhat", s.congnhat], ["congkhoan", s.congkhoan]].forEach(function (pair) {
    var key = pair[0], c = pair[1]; var hasDraft = c.draft > 0; if (hasDraft) anyDraft = true;
    var card = document.createElement("div"); card.className = "lpay-c";
    card.innerHTML = '<p class="lpay-c-name">' + esc(c.label) + '</p><p class="lpay-c-dt">' + esc(c.doctype) + '</p><div class="lpay-c-row"><span class="lpay-c-k">Phiếu nháp</span><span class="lpay-c-v ' + (hasDraft ? "lpay-has" : "lpay-zero") + '">' + c.draft + '</span></div><div class="lpay-c-row"><span class="lpay-c-k">Đã duyệt</span><span class="lpay-c-v lpay-zero">' + c.submitted + "</span></div>";
    var b = document.createElement("button"); b.className = "lpay-btn lpay-btn-warn lpay-btn-sm lpay-c-btn"; b.type = "button"; b.textContent = "Duyệt " + c.label.toLowerCase(); b.disabled = !hasDraft; b.addEventListener("click", function () { submitDrafts(key, b); });
    card.appendChild(b); box.appendChild(card);
  });
  refreshSubmitAll(anyDraft);
}
// Công nhật: submit bằng quyền DocType của người bấm. Công khoán: máy chủ submit qua
// controller của sx (còn nợ đơn giá / chưa nhập Ngày sản xuất thì trả câu lỗi của phiếu đó).
function submitOne(item) {
  if (item.dt !== PB.DT_KHOAN) return call("frappe.client.get", { doctype: item.dt, name: item.name }).then(function (doc) { return call("frappe.client.submit", { doc: JSON.stringify(doc) }); });
  return call(KHOAN_SUBMIT, { names: [item.name] }).then(function (r) { var l = (r && r.loi) || []; if (l.length) throw new Error(l[0].loi || "Không duyệt được."); });
}
function submitDrafts(loai, btn) {
  if (!P) { log("Chưa chọn kỳ lương.", "err"); return; } if (!DATA.loaded) { log("Dữ liệu chưa nạp xong.", "info"); return; }
  var tenLoai = loai === "all" ? "tất cả phiếu nháp" : (loai === "congnhat" ? "phiếu công nhật" : "phiếu công khoán");
  if (!window.confirm("Duyệt " + tenLoai + " của tháng " + pad2(P.thang) + "/" + P.nam + "?\n\nThao tác này submit phiếu trên ERPNext và KHÔNG thể hoàn tác hàng loạt.")) return;
  var queue = [];
  if (loai === "congnhat" || loai === "all") inPeriod(DATA.nhat, PF.nhat, 0).forEach(function (r) { queue.push({ dt: PB.DT_NHAT, name: r.name }); });
  if (loai === "congkhoan" || loai === "all") inPeriod(DATA.khoan, PF.khoan, 0).forEach(function (r) { queue.push({ dt: PB.DT_KHOAN, name: r.name }); });
  var total = queue.length; if (!total) { log("Không có phiếu nháp để duyệt.", "info"); return; }
  setProg(btn, "Đang duyệt 0/" + total + "…");
  var submitted = 0, failed = 0, errs = []; var seq = Promise.resolve();
  queue.forEach(function (item, i) { seq = seq.then(function () { setProg(btn, "Đang duyệt " + (i + 1) + "/" + total + "…"); return submitOne(item).then(function () { submitted++; }).catch(function (e) { failed++; errs.push({ name: item.name, error: shortErr(e) }); }); }); });
  seq.then(function () { log("Đã duyệt " + submitted + " phiếu" + (failed ? (", lỗi " + failed + ".") : "."), failed ? "err" : "ok"); errs.slice(0, 10).forEach(function (e) { log("• " + e.name + ": " + e.error, "err"); }); }).catch(function (e) { log("Duyệt thất bại: " + shortErr(e), "err"); }).then(function () { return loadData(true); }).then(function () { return scan(); });
}
var XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
// Máy chủ điền vào file mẫu chuyển khoản của ngân hàng (giữ nguyên danh sách
// thả xuống, khóa cấu trúc) — xem ketoan/api/payroll_bank.py.
var BANK_METHOD = "ketoan.api.payroll_bank.xuat_file_chuyen_khoan";
function saveBlob(blob, filename) { var url = URL.createObjectURL(blob); var a = document.createElement("a"); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 2000); }
function downloadWb(wb, filename) { return wb.xlsx.writeBuffer().then(function (buf) { saveBlob(new Blob([buf], { type: XLSX_MIME }), filename); }); }
function b64Blob(b64) { var bin = atob(b64), n = bin.length, u8 = new Uint8Array(n); for (var i = 0; i < n; i++) u8[i] = bin.charCodeAt(i); return new Blob([u8], { type: XLSX_MIME }); }
function fmtTien(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
// Trả Promise; cảnh báo của máy chủ (thiếu tài khoản, ô ngân hàng thiếu mã 8
// số hoặc mã lạ, tài khoản trùng…) ghi ra nhật ký — file vẫn tải về.
function exportBank(dong, fn) {
  return call(BANK_METHOD, { dong: dong, noi_dung: PB.CK_NOIDUNG }).then(function (r) {
    if (!r || !r.file_b64) throw new Error("Máy chủ không trả file.");
    saveBlob(b64Blob(r.file_b64), fn);
    var cb = r.canh_bao || [], bq = r.bo_qua || [], gc = r.ghi_chu || [];
    log(LABEL.nganhang + " (mẫu ngân hàng): " + r.so_dong + " dòng, tổng " + fmtTien(r.tong_tien) + " đ → đang tải file." + (cb.length ? " Có " + cb.length + " chỗ cần sửa trước khi tải lên ngân hàng:" : ""), cb.length ? "err" : "ok");
    cb.forEach(function (m) { log("• " + m, "err"); });
    bq.forEach(function (m) { log("• Bỏ qua — " + m, "info"); });
    gc.forEach(function (m) { log("• " + m, "info"); });
  });
}
function exportFile(loai, btn) {
  P = readPeriod(); if (!P) { log("Chưa chọn kỳ lương.", "err"); return; } if (!DATA.loaded) { log("Dữ liệu chưa nạp xong.", "info"); return; }
  if (loai !== "nganhang" && !window.ExcelJS) { log("Chưa tải được thư viện ExcelJS — kiểm tra mạng hoặc CSP.", "err"); return; }
  setBusy(btn, true, "Đang tạo…");
  try {
    var need = PB.NEED[loai];
    var nhat = need.indexOf("n") >= 0 ? normNhat(inPeriod(DATA.nhat, PF.nhat, 1)) : [];
    var khoan = need.indexOf("k") >= 0 ? normKhoan(inPeriod(DATA.khoan, PF.khoan, 1)) : [];
    var out = PB.buildFile(loai, nhat, khoan, P.thang, P.nam);
    var fn = PREFIX_FILE[loai] + "_T" + pad2(P.thang) + "_" + P.nam + ".xlsx";
    var job = out.dong ? exportBank(out.dong, fn) : downloadWb(out.wb, fn).then(function () { log(LABEL[loai] + ": " + out.rows + " dòng → đang tải file.", "ok"); });
    job.catch(function (e) { log(LABEL[loai] + " lỗi: " + shortErr(e), "err"); }).then(function () { setBusy(btn, false); });
  } catch (e) { log(LABEL[loai] + " lỗi: " + shortErr(e), "err"); setBusy(btn, false); }
}
var PRINT_CSS = '*{box-sizing:border-box;}body{font-family:"Times New Roman",serif;color:#000;margin:0;}section{padding:0;}section + section{page-break-before:always;}.co{text-align:center;font-weight:bold;font-size:11pt;margin-bottom:1px;}.ti{text-align:center;font-weight:bold;font-size:13pt;margin:1px 0 6px;}table{width:100%;border-collapse:collapse;table-layout:fixed;}th,td{border:0.5pt solid #000;padding:1.5px 3px;font-size:8.5pt;line-height:1.1;vertical-align:middle;word-wrap:break-word;overflow-wrap:break-word;}th{text-align:center;font-weight:bold;background:#eee;font-size:8pt;}td.c{text-align:center;}td.n{text-align:right;}td.b,.b{font-weight:bold;}tr.tall td{height:42px;}thead{display:table-header-group;}tr{page-break-inside:avoid;}table.narrow{width:52%;}table.mid{width:80%;}.gap{margin-top:14px;}.sub{font-size:10pt;font-weight:bold;margin:0 0 4px;}tr.it td{font-style:italic;}tr.b td{font-weight:bold;}.sign{width:52%;margin-top:18px;text-align:right;font-size:11pt;}.sign div:first-child{font-style:italic;}.warn{margin-top:10px;font-size:10pt;font-weight:bold;border:1pt solid #000;padding:4px 6px;}@page{size:A4 landscape;margin:8mm;}';
function printHTML(inner) {
  var old = $("lpay-print-frame"); if (old) old.parentNode.removeChild(old);
  var ifr = document.createElement("iframe"); ifr.id = "lpay-print-frame"; ifr.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;"; document.body.appendChild(ifr);
  var d = ifr.contentWindow.document; d.open(); d.write('<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>In lương</title><style>' + PRINT_CSS + "</style></head><body>" + inner + "</body></html>"); d.close();
  var w = ifr.contentWindow; function cleanup() { setTimeout(function () { if (ifr && ifr.parentNode) ifr.parentNode.removeChild(ifr); }, 800); }
  setTimeout(function () { try { w.focus(); w.print(); if (w.matchMedia) { var mql = w.matchMedia("print"); mql.addListener(function (m) { if (!m.matches) cleanup(); }); } } catch (e) { log("Không mở được hộp thoại in: " + shortErr(e), "err"); } setTimeout(function () { if ($("lpay-print-frame")) cleanup(); }, 60000); }, 400);
}
function exportPDF(group, btn) {
  P = readPeriod(); if (!P) { log("Chưa chọn kỳ lương.", "err"); return; } if (!DATA.loaded) { log("Dữ liệu chưa nạp xong.", "info"); return; }
  setBusy(btn, true, "Đang tạo…");
  try { var nhat = normNhat(inPeriod(DATA.nhat, PF.nhat, 1)); var khoan = normKhoan(inPeriod(DATA.khoan, PF.khoan, 1)); var html = PB.buildPrintHTML(group, nhat, khoan, P.thang, P.nam); printHTML(html); log((group === "bangluong" ? "In bảng lương" : "In phát lương") + " (tháng " + pad2(P.thang) + "/" + P.nam + "): đã mở hộp thoại in.", "ok"); }
  catch (e) { log("In PDF lỗi: " + shortErr(e), "err"); } finally { setBusy(btn, false); }
}

function boot(container) {
  logBox = $("lpay-log");
  $("lpay-scan").addEventListener("click", function () { scan(); });
  $("lpay-submit-all").addEventListener("click", function () { submitDrafts("all", $("lpay-submit-all")); });
  Array.prototype.forEach.call(container.querySelectorAll(".lpay-btn-export"), function (b) { b.addEventListener("click", function () { exportFile(b.dataset.loai, b); }); });
  Array.prototype.forEach.call(container.querySelectorAll(".lpay-btn-print"), function (b) { b.addEventListener("click", function () { exportPDF(b.dataset.group, b); }); });
  $("lpay-clear-log").addEventListener("click", function () { logBox.innerHTML = ""; });
  var rl = $("lpay-reload-period"); rl.addEventListener("click", function () { loadData(true); }); rl.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); loadData(true); } });
  var sf = $("lpay-show-fields"); sf.addEventListener("click", function () { showFields(); }); sf.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); showFields(); } });
  loadExcelJS().catch(function () { log("Thư viện ExcelJS chưa tải — nút xuất Excel sẽ báo lỗi tới khi tải được.", "info"); });
  loadData(false);
}

export async function render({ container }) {
  if (!document.getElementById("lpay-style")) { var st = document.createElement("style"); st.id = "lpay-style"; st.textContent = CSS; document.head.appendChild(st); }
  container.innerHTML = HTML;
  boot(container);
}
