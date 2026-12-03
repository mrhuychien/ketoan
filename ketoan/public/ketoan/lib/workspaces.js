// workspaces.js — cấu hình nghiệp vụ theo vai trò kế toán.
// `home`: trang LÀM VIỆC chính của vai trò — nav & trang chủ trỏ thẳng vào đây.
// guide + sections (Thực hiện / Báo cáo / Công cụ) hiển thị ở trang tham khảo
// /vt/:key ("Hướng dẫn & lối tắt") — mỗi đích chỉ xuất hiện 1 lần, link vào tab
// thì mang ?tab= để rơi đúng màn hình.
// item.type: "desk" (href ra /desk), "route" (route nội bộ #/...).

import { isoDate } from "./format.js";

const CTX = window.KETOAN_CONTEXT || {};

// URL Sổ cái CHUẨN duy nhất của portal: /desk/query-report/General%20Ledger
// với filter company + 30 ngày gần nhất + Categorize by Voucher (Consolidated)
// + dimensions + default book entries. `extra` để lọc thêm/ghi đè:
// glUrl({ account }) · glUrl({ party_type, party }) · glUrl({ from_date }).
// KHÔNG dùng dạng tắt /desk/general-ledger — site không nhận route đó.
export function glUrl(extra = {}) {
  const fmt = isoDate;
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - 30);
  const p = new URLSearchParams({
    company: CTX.company || "",
    from_date: fmt(from),
    to_date: fmt(to),
    categorize_by: "Categorize by Voucher (Consolidated)",
    include_dimensions: "1",
    include_default_book_entries: "1",
    ...extra,
  });
  return "/desk/query-report/General%20Ledger?" + p.toString();
}

export const WORKSPACES = [
  {
    key: "npp",
    label: "Kế toán NPP",
    navLabel: "NPP",
    icon: "fa-handshake",
    home: "/doi-chieu-npp",
    desc: "Kênh nhà phân phối: đối chiếu công nợ, chính sách thu, chiết khấu",
    guide: [
      "Hàng đi: lập Sales Invoice cho NPP; điền số hóa đơn điện tử (vn_einvoice_number). Chưa điền = chưa xuất HĐ — theo dõi ở tab 'Chưa xuất HĐĐT'.",
      "Thu tiền: ghi nhận bằng Payment Entry; theo dõi khoản đến hạn/quá hạn ở tab 'Đến hạn' (ngày 5 & 20; mùa Tết cho nợ 50% HĐ từ 1/11) và nhắc nợ Zalo.",
      "Trả hàng: tab 'Trả hàng' bấm '+ Trả hàng' tạo hóa đơn trả về NHÁP → chờ NPP xuất hóa đơn → đính kèm vào chứng từ → KTT duyệt để trừ công nợ.",
      "Bút toán JE (chiết khấu, thưởng, hỗ trợ...): chiết khấu tạo từ tab 'Chiết khấu', JE khác tạo trong Desk → theo dõi ở tab 'Bút toán JE' → đính kèm hóa đơn NPP → KTT duyệt.",
      "Hồ sơ NPP: hợp đồng, phụ lục thương mại, ĐKKD upload trong 360° khách (khối Hồ sơ khách hàng).",
    ],
    sections: [
      { title: "Thực hiện", icon: "fa-bolt", items: [
        { label: "Hóa đơn bán hàng (Sales Invoice)", icon: "fa-file-invoice", type: "desk", href: "/desk/sales-invoice" },
        { label: "Sổ cái (General Ledger, 30 ngày)", icon: "fa-book", type: "desk", href: glUrl() },
      ]},
      { title: "Báo cáo", icon: "fa-chart-line", items: [
        { label: "Công nợ kênh NPP + tuổi nợ", icon: "fa-file-invoice-dollar", type: "route", route: "/cong-no/npp" },
        { label: "Accounts Receivable", icon: "fa-table", type: "desk", href: "/desk/accounts-receivable" },
      ]},
      { title: "Công cụ", icon: "fa-screwdriver-wrench", items: [
        { label: "Soát giá bán vs bảng giá kênh", icon: "fa-tags", type: "route", route: "/cong-no/npp?tab=gia" },
        { label: "Chiết khấu theo doanh số tháng", icon: "fa-percent", type: "route", route: "/doi-chieu-npp?tab=discount" },
        { label: "Nhắc nợ Zalo / đến hạn", icon: "fa-comment-dots", type: "route", route: "/doi-chieu-npp?tab=due" },
        { label: "Xuất biên bản đối chiếu (PDF)", icon: "fa-file-pdf", type: "route", route: "/doi-chieu-npp?tab=debt" },
        { label: "Hóa đơn VAT — đối soát với MISA", icon: "fa-receipt", type: "route", route: "/hoa-don-vat" },
        { label: "Tìm khách → 360°", icon: "fa-magnifying-glass", type: "route", route: "/tien-ich" },
      ]},
    ],
  },
  {
    key: "mt",
    label: "Kế toán MT",
    navLabel: "Kênh MT",
    icon: "fa-store",
    // Bàn làm việc thật của kế toán MT là màn CHUỖI (`/cong-no-mt`), không
    // phải màn công nợ theo kênh. Trước đây nav có CẢ HAI — "Kế toán MT" trỏ
    // vào màn công nợ, rồi thêm một mục "Công nợ MT" trỏ vào màn chuỗi. Hai
    // mục, hai tên, và tên nào cũng không nói được mục kia là gì.
    home: "/cong-no-mt",
    desc: "Kênh MT (siêu thị/hiện đại): công nợ, đối chiếu, thu tiền",
    guide: [
      "Hàng đi: lập Sales Invoice cho khách MT; điền số hóa đơn điện tử khi phát hành.",
      "Thu tiền: Payment Entry gắn khách; theo dõi công nợ + tuổi nợ kênh MT.",
      "Đối chiếu: tìm khách trong Tiện ích → vào 360° khách → Xuất đối chiếu (PDF) gửi siêu thị định kỳ.",
    ],
    sections: [
      { title: "Thực hiện", icon: "fa-bolt", items: [
        { label: "Lập hóa đơn bán", icon: "fa-file-invoice", type: "desk", href: "/desk/sales-invoice/new" },
        { label: "Phiếu thu tiền", icon: "fa-money-bill-wave", type: "desk", href: "/desk/payment-entry/new" },
        { label: "Khách hàng MT", icon: "fa-users", type: "desk", href: "/desk/customer?customer_group=MT" },
      ]},
      { title: "Báo cáo", icon: "fa-chart-line", items: [
        { label: "Công nợ kênh MT + tuổi nợ", icon: "fa-file-invoice-dollar", type: "route", route: "/cong-no/mt" },
        { label: "Accounts Receivable", icon: "fa-table", type: "desk", href: "/desk/accounts-receivable" },
        { label: "Sales Register", icon: "fa-table", type: "desk", href: "/desk/query-report/Sales Register" },
      ]},
      { title: "Công cụ", icon: "fa-screwdriver-wrench", items: [
        { label: "Soát giá bán vs bảng giá kênh", icon: "fa-tags", type: "route", route: "/cong-no/mt?tab=gia" },
        { label: "Hóa đơn VAT — đối soát với MISA", icon: "fa-receipt", type: "route", route: "/hoa-don-vat" },
        { label: "Tìm khách → 360° · xuất đối chiếu PDF", icon: "fa-magnifying-glass", type: "route", route: "/tien-ich" },
      ]},
    ],
  },
  {
    key: "travel",
    label: "Kế toán Du lịch, Khác",
    navLabel: "Du lịch & Khác",
    icon: "fa-umbrella-beach",
    home: "/cong-no/khac",
    desc: "Kênh du lịch & khách lẻ/khác: công nợ, thu tiền",
    guide: [
      "Hàng đi: lập Sales Invoice; điền số hóa đơn điện tử khi phát hành.",
      "Thu tiền: Payment Entry gắn khách; theo dõi công nợ + tuổi nợ kênh.",
      "Đối chiếu: tìm khách trong Tiện ích → vào 360° khách → Xuất đối chiếu (PDF) khi khách yêu cầu.",
    ],
    sections: [
      { title: "Thực hiện", icon: "fa-bolt", items: [
        { label: "Lập hóa đơn bán", icon: "fa-file-invoice", type: "desk", href: "/desk/sales-invoice/new" },
        { label: "Phiếu thu tiền", icon: "fa-money-bill-wave", type: "desk", href: "/desk/payment-entry/new" },
        { label: "Khách hàng", icon: "fa-users", type: "desk", href: "/desk/customer" },
      ]},
      { title: "Báo cáo", icon: "fa-chart-line", items: [
        { label: "Công nợ kênh Du lịch, Khác + tuổi nợ", icon: "fa-file-invoice-dollar", type: "route", route: "/cong-no/khac" },
        { label: "Accounts Receivable", icon: "fa-table", type: "desk", href: "/desk/accounts-receivable" },
      ]},
      { title: "Công cụ", icon: "fa-screwdriver-wrench", items: [
        { label: "Soát giá bán vs bảng giá kênh", icon: "fa-tags", type: "route", route: "/cong-no/khac?tab=gia" },
        { label: "Hóa đơn VAT — đối soát với MISA", icon: "fa-receipt", type: "route", route: "/hoa-don-vat" },
        { label: "Tìm khách → 360° · xuất đối chiếu PDF", icon: "fa-magnifying-glass", type: "route", route: "/tien-ich" },
      ]},
    ],
  },
  {
    // THU HỒI HÀNG — tab riêng, không nằm trong bàn làm việc MT: lô thu hồi về theo
    // CHUYẾN XE chứ không theo chuỗi, và hàng khách NPP trả cũng đi đúng đường này.
    key: "thuhoi",
    label: "Theo dõi thu hồi",
    navLabel: "Thu hồi",
    icon: "fa-rotate-left",
    home: "/thu-hoi",
    desc: "Hàng siêu thị xuất trả: xe lấy về → kiểm hàng → hóa đơn trả về",
    guide: [
      "Bên vận chuyển tạo lô khi siêu thị gọi trả hàng (dán mail danh sách hàng, kèm phiếu xuất trả), giao đơn vị vận chuyển (Viettel Post / Nhất Tín) vào lấy, bấm 'Đã nhận hàng' khi hàng về kho.",
      "Kế toán tiếp nối từ 'Đã nhận hàng': mở lô → 'Kiểm hàng' trên điện thoại → quét mã vạch / tìm mã → nhập số (thùng + hộp) → lưu từng lần.",
      "Đếm MÙ, không nhìn số siêu thị khai; xong thì 'Chốt phiếu' rồi mới so khai / kiểm — lệch là thứ phải hỏi lại siêu thị hoặc nhà xe.",
      "Sau khi chốt: chọn hóa đơn gốc → 'Lập hóa đơn trả về' (NHÁP). Hàng từ nhiều hóa đơn gốc thì lập lại tới khi phủ đủ. Mở Desk soát rồi ghi sổ.",
      "Trạng thái tự đi: Đã kiểm hàng → Đã nhập chứng từ (đủ hóa đơn nháp) → Xong (mọi hóa đơn trả về đã ghi sổ).",
    ],
    sections: [
      { title: "Thực hiện", icon: "fa-bolt", items: [
        { label: "Theo dõi thu hồi (mọi lô)", icon: "fa-rotate-left", type: "route", route: "/thu-hoi" },
        { label: "Lô chờ kiểm hàng", icon: "fa-barcode", type: "route", route: "/thu-hoi?chang=Đã nhận hàng" },
        { label: "Hóa đơn trả về (Desk)", icon: "fa-file-invoice", type: "desk", href: "/desk/sales-invoice?is_return=1" },
      ]},
      { title: "Báo cáo", icon: "fa-chart-line", items: [
        { label: "Lô đã kiểm, chưa đủ hóa đơn trả về", icon: "fa-hourglass-half", type: "route", route: "/thu-hoi?chang=Đã kiểm hàng" },
      ]},
      { title: "Công cụ", icon: "fa-screwdriver-wrench", items: [
        { label: "Phiếu kiểm hàng thu hồi (Desk)", icon: "fa-list-check", type: "desk", href: "/desk/kiem-hang-thu-hoi" },
      ]},
    ],
  },
  {
    key: "purchase",
    label: "Kế toán mua hàng",
    navLabel: "Mua hàng",
    icon: "fa-truck-field",
    home: "/cong-no-ncc",
    desc: "Công nợ phải trả, hóa đơn NCC, thanh toán mua hàng",
    guide: [
      "Nhận hóa đơn NCC → tạo Purchase Invoice, LUÔN điền số hóa đơn NCC (bill_no) để hệ thống dò trùng.",
      "Khớp 3 chiều PO – nhập kho – hóa đơn: kiểm tra hóa đơn thiếu liên kết Purchase Receipt ở tab 'Kiểm soát'.",
      "Lịch thanh toán: tab 'Đến hạn' xem khoản quá hạn/sắp đến hạn → bấm lập phiếu chi ngay trên dòng.",
      "Theo dõi cảnh báo trùng hóa đơn NCC (cùng NCC + cùng số HĐ) — lỗi nhập hoặc gian lận.",
    ],
    sections: [
      { title: "Thực hiện", icon: "fa-bolt", items: [
        { label: "Hóa đơn mua (Purchase Invoice)", icon: "fa-file-invoice", type: "desk", href: "/desk/purchase-invoice/new" },
        { label: "Phiếu chi thanh toán", icon: "fa-money-bill-transfer", type: "desk", href: "/desk/payment-entry/new" },
        { label: "Nhà cung cấp", icon: "fa-industry", type: "desk", href: "/desk/supplier" },
        { label: "Đơn mua hàng (PO)", icon: "fa-file-lines", type: "desk", href: "/desk/purchase-order" },
      ]},
      { title: "Báo cáo", icon: "fa-chart-line", items: [
        { label: "Công nợ phải trả + tuổi nợ", icon: "fa-file-invoice-dollar", type: "route", route: "/cong-no-ncc" },
        { label: "Accounts Payable (Desk)", icon: "fa-table", type: "desk", href: "/desk/accounts-payable" },
        { label: "Purchase Register", icon: "fa-table", type: "desk", href: "/desk/query-report/Purchase Register" },
        { label: "Sổ chi tiết NCC", icon: "fa-book", type: "desk", href: glUrl({ party_type: "Supplier" }) },
      ]},
      { title: "Công cụ", icon: "fa-screwdriver-wrench", items: [
        { label: "Theo dõi giá nhập nguyên liệu (cảnh báo biến động)", icon: "fa-tags", type: "route", route: "/cong-no-ncc?tab=gia" },
        { label: "Lịch thanh toán đến hạn", icon: "fa-calendar-days", type: "route", route: "/cong-no-ncc?tab=due" },
        { label: "Kiểm soát: trùng HĐ NCC + khớp 3 chiều", icon: "fa-shield-halved", type: "route", route: "/cong-no-ncc?tab=control" },
        { label: "Hóa đơn NCC chờ thanh toán (Desk)", icon: "fa-clock", type: "desk", href: "/desk/purchase-invoice?status=Unpaid" },
      ]},
    ],
  },
  {
    key: "payroll",
    label: "Kế toán tiền lương",
    navLabel: "Tiền lương",
    icon: "fa-money-check-dollar",
    home: "/luong",
    desc: "Tính lương, duyệt phiếu lương, xuất bảng lương",
    guide: [
      "Trong kỳ: phiếu công nhật (SalaryDay) nhập dạng nháp; phiếu công khoán (SX Phieu Luong) do app Sản xuất tự lập mỗi lần chốt ngày — kế toán không nhập tay.",
      "Trước khi duyệt công khoán: nhập Ngày sản xuất cho phiếu ở app Nhân sự (Lương → Ngày sản xuất) — chuyên cần / hỗ trợ ngày công tính theo ô đó; phiếu còn nợ đơn giá thì chưa duyệt được.",
      "Cuối kỳ: mở 'Tính lương tháng' → chọn kỳ → Quét phiếu → duyệt (submit) phiếu nháp.",
      "Xuất 7 file Excel (tổng hợp, chuyển khoản NH, tiền mặt, bù trừ, bảng tổng hợp) và in bảng lương / phát lương PDF.",
    ],
    sections: [
      { title: "Thực hiện", icon: "fa-bolt", items: [
        { label: "Phiếu công nhật (SalaryDay)", icon: "fa-calendar-day", type: "desk", href: "/desk/salaryday/new" },
        { label: "Phiếu công khoán (SX Phieu Luong — cần quyền SX Quan Ly)", icon: "fa-boxes-stacked", type: "desk", href: "/desk/sx-phieu-luong?docstatus=0" },
        { label: "Bảng lương tháng — nhập Ngày sản xuất, in phiếu lương (app Nhân sự)", icon: "fa-users", type: "desk", href: "/ns#/luong" },
        { label: "Payroll Entry", icon: "fa-file-invoice-dollar", type: "desk", href: "/desk/payroll-entry" },
      ]},
      { title: "Báo cáo", icon: "fa-chart-line", items: [
        { label: "Phiếu công nhật", icon: "fa-table", type: "desk", href: "/desk/salaryday" },
        { label: "Phiếu công khoán", icon: "fa-table", type: "desk", href: "/desk/sx-phieu-luong" },
      ]},
      { title: "Công cụ", icon: "fa-screwdriver-wrench", items: [
        { label: "Tính lương tháng (quét · duyệt · xuất Excel · in PDF)", icon: "fa-calculator", type: "route", route: "/luong" },
      ]},
    ],
  },
  {
    key: "gl",
    label: "Kế toán hạch toán",
    navLabel: "Hạch toán",
    icon: "fa-book",
    home: "/quy",
    desc: "Quỹ tiền mặt & ngân hàng, bút toán, sổ cái",
    guide: [
      "Nhập sổ quỹ: phiếu thu/chi tiền mặt tạo NHÁP từ portal (kèm QR VietQR nếu chuyển khoản).",
      "Nhập sao kê ngân hàng (.xlsx): upload → hệ thống lọc trùng + gợi ý TK đối ứng theo quy tắc map → tạo bút toán Bank Entry nháp.",
      "Duyệt: kiểm tra và submit các Journal Entry nháp (kể cả JE nháp do kênh bán hàng tạo).",
      "Theo dõi sổ quỹ & dòng tiền; đối chiếu số dư với sao kê cuối kỳ.",
    ],
    sections: [
      { title: "Thực hiện", icon: "fa-bolt", items: [
        { label: "Bút toán (Journal Entry)", icon: "fa-pen-to-square", type: "desk", href: "/desk/journal-entry/new" },
        { label: "Sổ quỹ & nhập phiếu thu chi", icon: "fa-wallet", type: "route", route: "/quy" },
      ]},
      { title: "Báo cáo", icon: "fa-chart-line", items: [
        { label: "Sổ cái từng tài khoản (trên portal)", icon: "fa-book-open", type: "route", route: "/so-cai" },
        { label: "Sổ cái (General Ledger, 30 ngày)", icon: "fa-book", type: "desk", href: glUrl() },
        { label: "Bảng cân đối (Trial Balance)", icon: "fa-scale-balanced", type: "desk", href: "/desk/query-report/Trial Balance" },
      ]},
      { title: "Công cụ", icon: "fa-screwdriver-wrench", items: [
        { label: "Nhập sao kê ngân hàng", icon: "fa-file-import", type: "route", route: "/nhap-sao-ke" },
        { label: "Quy tắc map sao kê", icon: "fa-sliders", type: "desk", href: "/desk/ketoan-bank-map-rule" },
      ]},
    ],
  },
  {
    key: "chief",
    label: "Kế toán trưởng",
    navLabel: "Kế toán trưởng",
    icon: "fa-user-tie",
    home: "/dashboard",
    desc: "Tổng quan toàn phòng, duyệt hồ sơ, cảnh báo, cấu hình",
    guide: [
      "Mỗi sáng: xem Dashboard tổng hợp + Trung tâm cảnh báo (vượt hạn mức, quá hạn, khoản thu treo, quỹ âm).",
      "Duyệt hồ sơ đối trừ 'Chờ KTT duyệt' (trả hàng/chiết khấu đã đính kèm hóa đơn NPP) — submit để trừ công nợ.",
      "Phân quyền vai trò kế toán cho tài khoản (1 người nhiều vai trò).",
      "Cấu hình ngưỡng: tuổi nợ, chiết khấu, nhóm khách kênh... trong Ketoan Portal Settings.",
      "Bàn làm việc của từng vai trò nằm ngay trên thanh điều hướng — bấm là vào thẳng.",
    ],
    sections: [
      { title: "Thực hiện", icon: "fa-bolt", items: [
        { label: "Duyệt trả hàng NPP (chờ KTT)", icon: "fa-rotate-left", type: "route", route: "/doi-chieu-npp?tab=trahang" },
        { label: "Duyệt bút toán JE (chờ KTT)", icon: "fa-stamp", type: "route", route: "/doi-chieu-npp?tab=butoan" },
      ]},
      { title: "Báo cáo", icon: "fa-chart-line", items: [
        { label: "Giám sát phòng kế toán (toàn bộ chỉ số + Pricing Rule)", icon: "fa-tower-observation", type: "route", route: "/giam-sat" },
        { label: "Dashboard tổng hợp", icon: "fa-gauge-high", type: "route", route: "/dashboard" },
        { label: "Công nợ phải thu toàn bộ", icon: "fa-file-invoice-dollar", type: "route", route: "/cong-no" },
        { label: "Trung tâm cảnh báo", icon: "fa-triangle-exclamation", type: "route", route: "/canh-bao" },
        { label: "Hóa đơn VAT — đối soát với MISA", icon: "fa-receipt", type: "route", route: "/hoa-don-vat" },
        { label: "Sổ cái (General Ledger, 30 ngày)", icon: "fa-book", type: "desk", href: glUrl() },
      ]},
      { title: "Công cụ", icon: "fa-screwdriver-wrench", items: [
        { label: "Phân quyền vai trò kế toán", icon: "fa-user-shield", type: "route", route: "/phan-quyen" },
        { label: "Cấu hình portal (Settings)", icon: "fa-gear", type: "desk", href: "/desk/ketoan-portal-settings" },
        { label: "Quản lý user (Desk)", icon: "fa-users-gear", type: "desk", href: "/desk/user" },
      ]},
    ],
  },
];

export function getWorkspace(key) {
  return WORKSPACES.find((w) => w.key === key) || null;
}

// Danh sách workspace user được thấy (từ KETOAN_CONTEXT.workspaces).
export function myWorkspaces() {
  const allowed = (window.KETOAN_CONTEXT && window.KETOAN_CONTEXT.workspaces) || [];
  return WORKSPACES.filter((w) => allowed.includes(w.key));
}

// Trang làm việc chính của 1 workspace (fallback về trang tham khảo /vt/:key).
export function workHome(w) {
  return w.home || "/vt/" + w.key;
}

// Nhãn hiện trên THANH ĐIỀU HƯỚNG. Không có `navLabel` thì lùi về `label` —
// thêm một workspace mà quên khai nhãn ngắn vẫn hiện được tên, chỉ là dài.
export function navLabel(w) {
  return w.navLabel || w.label;
}
