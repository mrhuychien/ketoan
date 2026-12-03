# Ketoan — Portal Kế toán Tác nghiệp

Custom app cho **Frappe/ERPNext v16**. Là **lớp tác nghiệp** ngồi trên ERPNext
(system of record): tổ chức quanh **hàng đợi công việc + cảnh báo**, đọc dữ liệu
thật và **deep-link bấm thẳng xuống Desk** để thao tác. **Human-in-loop** — portal
phát hiện · phân tích · gợi ý; người quyết định và ấn nút.

> Xây theo phong cách **NPP** (nextcode + frappe-portal-spa + frappe-sales-analytics
> + frappe-app-shipping-gotchas). Blueprint: [`docs/blueprint/00_blueprint_p0.md`](docs/blueprint/00_blueprint_p0.md).

## P0 — Bàn làm việc Công nợ & Quỹ

- **Dashboard hôm nay**: tổng nợ, quá hạn theo rổ, #NPP vượt hạn mức, số dư quỹ, khoản thu treo.
- **Công nợ phải thu**: bảng kê theo khách + tuổi nợ (aging) + DSO.
- **360° khách hàng**: hóa đơn outstanding, hạn mức, khoản thu chưa khớp.
- **Sổ quỹ & dòng tiền**: số dư TK tiền mặt/tiền gửi, thu/chi theo ngày, list giao dịch.
- **Cảnh báo**: vượt hạn mức · quá hạn >30/>60/>90 · khoản thu chưa khớp · quỹ tiền mặt âm.
- **Tiện ích**: tìm khách → 360°; **nhập sổ quỹ** nhanh (tạo Journal Entry DRAFT, kèm QR VietQR).

UI là **SPA portal no-build** (vanilla JS, hash router, ES module code-split) phục vụ tại
`/ketoan`. Backend là **whitelisted method Python có guard** (không Server Script rải rác).

## Theo dõi thu hồi — hàng siêu thị xuất trả về công ty

Nối tiếp app **vanchuyen**: bên đó tạo yêu cầu xuất trả (`Lo Thu Hoi` — khách, điểm, mail
siêu thị dán nguyên văn, đơn vị thu hồi Viettel Post / Nhất Tín + mã vận đơn, đính kèm) và
chạy 3 chặng vận chuyển *Tạo yêu cầu → Đã lấy hàng → Đã nhận hàng*; kế toán nhận tiếp từ chặng
**Đã nhận hàng** với DocType riêng `Kiem Hang Thu Hoi` (tên = mã lô):
*Đang kiểm → Đã kiểm hàng → Đã nhập chứng từ → Xong*. Blueprint:
[`docs/thu-hoi/blueprint-thu-hoi.md`](docs/thu-hoi/blueprint-thu-hoi.md).

- **Tab "Thu hồi"** (`#/thu-hoi`): mọi lô bên vận chuyển + chặng gộp, lọc theo chặng,
  tìm lô / khách / điểm / số phiếu siêu thị / mã vận đơn; bảng trên máy tính, thẻ trên điện
  thoại. Màn lô hiện mail siêu thị dán nguyên văn (giữ cột) + file đính kèm: ảnh / PDF mở
  trong tab, Excel / Word / mail tải về.
- **Kiểm hàng trên điện thoại** (`#/kiem-hang/<lô>`, dựng theo màn Ghi hộp app sx): quét
  mã vạch (camera / súng quét / gõ tay) hoặc gõ tìm mã → bàn số phím to có tab Thùng/Hộp →
  lưu ngay từng lần; quét lại mã đã có là cộng thêm; chạm số để sửa, ✕ để xóa. Danh sách
  tìm chỉ có **Hàng truyền thống + Hàng Tết** (Item Group, kể cả nhóm con —
  `thu_hoi.NHOM_KIEM`); mã hay trả (siêu thị khai + khách mua 6 tháng) nổi lên đầu kết quả.
  **Đếm mù**: màn kiểm hàng không nhận số siêu thị khai (cả mail dán nguyên văn — trừ phiếu
  *theo phiếu* của lô hủy tại chỗ, xem dưới); bảng so khai / kiểm (lô cũ có bảng hàng khai)
  chỉ hiện sau khi chốt.
- **Lô có phiếu trả về đi kèm hàng — ghi tay, chụp, nhập sau**: người kiểm ghi số đếm thẳng lên
  phiếu rồi bấm **📷 Chụp phiếu** ở màn kiểm hàng (mở camera, ảnh nén còn cạnh dài 2400px rồi
  gửi; xóa được ảnh chụp nhầm). Ảnh gắn vào phiếu kiểm (private, xem qua proxy có guard; chỉ
  nhận ảnh thật). Tab Thu hồi có pill **📷 Chờ nhập số**; ngồi máy mở **Nhập số theo ảnh phiếu**:
  ảnh lớn bên trái (xoay / phóng to), ô nhập bên phải, gõ phím thật (Enter ở ô tìm chọn mã đầu;
  bàn số nhận số, ←/→ đổi Thùng/Hộp, Enter là lưu), rồi chốt.
- **Hóa đơn trả về — không cần chọn hóa đơn gốc**: sau khi chốt, bấm **Lập hóa đơn trả về** →
  một **Sales Invoice trả về (nháp)** cho toàn bộ số còn lại, mỗi mã một dòng ĐVT kho, không
  `return_against`; đơn giá = lần bán gần nhất cho đúng khách (ưu tiên đúng điểm giao), mã chưa
  từng bán thì theo bảng giá (màn hình báo mã nào); thuế theo mẫu của hóa đơn vừa cho giá;
  `update_stock = 0`, TK 5213. Tờ này ghi giảm công nợ khách mà KHÔNG trừ vào hóa đơn bán nào
  (`mt._returns_join` / sổ Hàng hoàn chỉ nhận phiếu trả có hóa đơn gốc) — cần thì đối trừ trên
  ERPNext. **Tùy chọn "Hoặc trả theo hóa đơn gốc…"** vẫn còn: chọn trong MỌI hóa đơn đã ghi sổ
  của đúng khách + đúng điểm giao (đủ HĐĐT, PO, địa chỉ, số tiền, còn nợ, đã trả về; tìm theo số
  HĐ / PO / HĐĐT; "Xem mọi điểm của khách") → `make_return_doc`, không vượt số còn được trả của
  từng dòng gốc. "Cập nhật" dựng lại các bản nháp theo số kiểm mới (bản nối hóa đơn gốc chia
  trước, bản tự do nhận phần còn lại và giữ giá đã sửa), xóa được bản nháp. Ghi sổ trên Desk.
- **Trạng thái tự đi**: hook `Sales Invoice` (insert/update/submit/cancel/trash) tính lại
  chặng của phiếu kiểm — đủ số và mọi hóa đơn đã ghi sổ thì **Xong**. Không lập hóa đơn
  (hàng hủy, đổi hàng…) thì chỉ Kế toán trưởng kết luận được, có ghi lý do.
- **Lô bên vận chuyển đã HỦY yêu cầu** ("Đã hủy" + lý do): không tính vào "Đang mở", có pill
  riêng; màn lô hiện ai hủy · lúc nào · lý do, không mở phiếu kiểm được ("Bắt đầu kiểm" đọc
  lô bằng khóa để không chạy đua với nút Hủy bên kia). Muốn hủy lô kế toán đã mở phiếu kiểm:
  xóa phiếu kiểm trước, hoặc KTT kết luận không lập hóa đơn.
- **Lô HỦY TẠI CHỖ** (siêu thị hủy hàng, không thu về — bên vận chuyển bấm khi lô còn *Tạo
  yêu cầu*): lô đứng thẳng ở **Đã kiểm hàng** (nhận đủ theo phiếu), 3 nấc lấy / nhận / đếm
  vẽ bỏ qua. Nút **Nhập hàng theo phiếu hủy** mở phiếu kiểm *theo phiếu* (cờ `theo_phieu`,
  phiếu tạo tay trên Desk cũng tự bật): màn nhập hiện mail dán + biên bản đính kèm để chép
  mã + số lượng, đang chép không lùi về Đang kiểm; **Chốt theo phiếu** rồi lập hóa đơn trả
  về như lô thường. Cập nhật bản này cần `bench --site <site> migrate` (field mới).
- Quyền: kế toán bán hàng (NPP / MT / Du lịch) + KTT; lập hóa đơn dùng **quyền tạo Sales
  Invoice của chính người bấm**. Ketoan chỉ **đọc** bảng của vanchuyen (đọc mềm — chưa cài
  vanchuyen thì tab rỗng, không lỗi), không bao giờ ghi.
- Kiểm không cần bench: `python3 docs/verified/thu_hoi_check.py` (server) và
  `python3 docs/verified/thu_hoi_ui_check.py` (màn hình trong Chromium, cần playwright).

## Tính lương — công khoán lấy từ phiếu lương của app sx (`SX Phieu Luong`)

Màn **Tính lương tháng** (`#/luong`) gồm hai nguồn: công nhật = `SalaryDay`, **công khoán =
`SX Phieu Luong`** — phiếu app **sx** tự lập lúc chốt ngày (mỗi người một phiếu mỗi tháng, mọi
số tính ở máy chủ) và app **ns** xem / in / duyệt trên đúng phiếu đó. `SalaryProduct` của app
lam-luong cũ không ai ghi nữa (từ 10/2026) nên không còn được đọc.

- **Bảng lương công khoán** (Excel + bản in) mang đúng các khoản của phiếu: *Lương sản phẩm ·
  Tiền ăn ca + ăn đêm · Thưởng chuyên cần · Hỗ trợ ngày công · Thưởng thâm niên · Hỗ trợ khác ·
  **Tổng thu nhập** · BHXH · Tiền phạt · **Thực nhận***. Số lấy nguyên từ phiếu, không tính lại.
  Tờ tổng hợp, tiền mặt công khoán, file chuyển khoản dùng cột **Thực nhận**.
- **Chuyển khoản hay tiền mặt**: như cũ — phiếu có trừ bảo hiểm thì chuyển khoản đủ thực nhận,
  không thì tiền mặt. Phiếu khoán không có ô ngân hàng ⇒ số tài khoản / ngân hàng / chủ tài khoản
  lấy từ **hồ sơ nhân viên** (`bank_ac_no`, `bank_name`, `custom_bankowner`); thiếu thì file
  chuyển khoản báo tên người thiếu như trước.
- **Duyệt** công khoán từ màn này đi qua controller của sx: phiếu còn **nợ đơn giá** không duyệt
  được (câu lỗi của sx hiện ở nhật ký); phiếu **chưa nhập Ngày sản xuất** bị chặn như app ns —
  nhập ở app Nhân sự (*Lương → Ngày sản xuất*) trước.
- Quyền: Kế toán tiền lương + Kế toán trưởng (`guard_payroll`). `SX Phieu Luong` chỉ mở quyền
  DocType cho `SX Quan Ly`, nên ketoan đọc / duyệt qua `ketoan/api/payroll_khoan.py` sau chốt
  quyền của portal; chỉ đọc mềm (site chưa cài sx thì nhật ký báo, không lỗi) và không sửa số
  nào trên phiếu.
- Cập nhật bản này: `bench build --app ketoan` → `bench restart` (không có field mới, không cần
  migrate).
- Kiểm không cần bench: `python3 docs/verified/payroll_khoan_check.py` (máy chủ + `payroll.js`
  thật trong node, có thử phá), cùng `payroll_print_check.py` và `payroll_bank_check.py`.

## Cài đặt

```bash
# trong frappe-bench/
bench get-app ketoan <repo-url>
bench --site <site> install-app ketoan
bench --site <site> migrate
bench build --app ketoan
bench restart
```

Mở portal tại: `https://<site>/ketoan`

### Vai trò (workspace) — 1 user chọn nhiều
Nav portal tổ chức theo **vai trò**; mỗi vai trò 1 trang riêng gồm 3 mục
*Tác nghiệp (deep-link Desk) · Báo cáo · Công cụ*, cô lập theo vai trò:

| Role | Bàn làm việc |
|---|---|
| `Ke Toan Ban Hang` | Công nợ phải thu, đối chiếu NPP, thu tiền khách |
| `Ke Toan Mua Hang` | Công nợ phải trả, hóa đơn/thanh toán NCC |
| `Ke Toan Tien Luong` | Tính lương (quét·duyệt·xuất Excel·in PDF) |
| `Ke Toan Hach Toan` | Quỹ tiền mặt/ngân hàng, bút toán, nhập sao kê |
| `Ke Toan Truong` | Tổng quan toàn phòng, cảnh báo, cấu hình (xem tất cả) |

5 role tạo tự động khi `install-app`/`migrate` (xem `ketoan/install.py`). Kế toán trưởng
(+ Accounts Manager/System Manager) đi qua mọi guard. Cấu hình tại **Ketoan Portal Settings**.

## Cấu trúc

```
ketoan/
├── hooks.py            # app config, jinja, after_install
├── install.py          # tạo roles + cấp quyền (idempotent)
├── utils.py            # jinja helpers (format_vnd)
├── api/                # whitelisted methods (read-only + cashbook)
├── ketoan/doctype/ketoan_portal_settings/
├── patches/v0_0_1/
├── public/ketoan/      # SPA: shell, lib, components, views  -> /assets/ketoan/
└── www/ketoan.{html,py}
```
