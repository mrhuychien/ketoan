# -*- coding: utf-8 -*-
"""Lương CÔNG KHOÁN cho trang Tính lương — đọc và duyệt `SX Phieu Luong` (app sx).

Lương khoán không còn nằm ở `SalaryProduct` (app lam-luong cũ): từ 10/2026 app
sx tự lập phiếu `SX Phieu Luong` lúc chốt ngày, mỗi người một phiếu mỗi tháng,
và tính mọi con số ở máy chủ (controller của sx). App ns xem / in / duyệt cũng
trên đúng phiếu đó. Trang Tính lương của kế toán vì vậy lấy công khoán TỪ
PHIẾU NÀY — cùng một phiếu công nhân cầm, không tính lại số nào.

Vì sao không gọi `frappe.client.get_list` / `submit` như công nhật:
  * `SX Phieu Luong` chỉ mở quyền cho `SX Quan Ly`; kế toán tiền lương không
    có quyền DocType ⇒ đọc sau chốt quyền của portal (`guard_payroll`).
  * Phiếu KHÔNG có ô tài khoản / ngân hàng (phiếu công nhật có). File chuyển
    khoản cần ba ô đó ⇒ lấy từ hồ sơ nhân viên (Employee: `bank_ac_no`,
    `bank_name`, chủ tài khoản `custom_bankowner`) — đúng nguồn mẫu in phiếu
    lương của app ns dùng.

Đọc MỀM bảng của app khác: site chưa cài sx thì trả rỗng kèm ghi chú, cột sx
chưa migrate thì coi như 0 — không `Unknown column`. Ketoan không sửa số nào
trên phiếu; "duyệt" đi qua chính controller của sx (`doc.submit()`), nên chốt
của sx vẫn nguyên: phiếu còn dòng nợ đơn giá thì không duyệt được.
"""

import re
import unicodedata

import frappe
from frappe import _
from frappe.utils import cint, flt

from ketoan.api._guard import guard_payroll

DT = "SX Phieu Luong"

# Cột của phiếu mà trang Tính lương dùng (tên field của sx).
COT_CHU = ("employee", "ten_nhan_vien", "trang_thai")
COT_SO = (
    "thang", "nam", "ngay_san_xuat", "ngay_cong",
    "luong_san_pham", "tien_an", "chuyen_can", "ho_tro_ngay_cong",
    "thuong_tham_nien", "ho_tro", "tong_tien",
    "bao_hiem", "tien_phat", "tong_khau_tru", "luong_thuc_nhan",
)
# Cột bắt buộc: thiếu một trong các cột này thì không còn là phiếu lương dùng được.
COT_BAT_BUOC = ("employee", "thang", "nam", "luong_thuc_nhan")

# Hồ sơ nhân viên → tên ô trang Tính lương đang dùng cho file chuyển khoản.
COT_NHAN_VIEN = (
    ("bank_ac_no", "taikhoan"),
    ("bank_name", "nganhang"),
    ("custom_bankowner", "chutaikhoan"),
)

TOI_DA = 500                    # số phiếu một lượt duyệt
SP = "ketoan_duyet_khoan"       # tên savepoint


def _co_bang():
    return bool(frappe.db.table_exists(DT))


def _cot_co(doctype, cot):
    return [c for c in cot if frappe.db.has_column(doctype, c)]


def _khoa_ten(ten):
    """Khoá xếp tên không dấu ("Đỗ" đứng cùng chỗ với "Do", không rơi xuống cuối bảng)."""
    s = unicodedata.normalize("NFD", (ten or "").lower().replace("đ", "d"))
    return "".join(ch for ch in s if unicodedata.category(ch) != "Mn")


def _ngan_hang(employees):
    """{employee: {taikhoan, nganhang, chutaikhoan}} từ hồ sơ — cột nào site chưa có thì bỏ."""
    employees = sorted({e for e in employees if e})
    cot = [(f, k) for f, k in COT_NHAN_VIEN if frappe.db.has_column("Employee", f)]
    if not employees or not cot:
        return {}
    ra = {}
    for r in frappe.get_all("Employee", filters={"name": ("in", employees)},
                            fields=["name", "employee_name"] + [f for f, _k in cot],
                            limit_page_length=0):
        ra[r.get("name")] = dict({k: (r.get(f) or "") for f, k in cot},
                                 employee_name=r.get("employee_name") or "")
    return ra


def doc_phieu(thang=None, nam=None):
    """Mọi phiếu khoán chưa huỷ (hoặc của một tháng) — KHÔNG kiểm quyền, người gọi kiểm."""
    if not _co_bang():
        return {"co_bang": False, "rows": [], "thieu_cot": [],
                "ghi_chu": _("Site chưa có bảng {0} (chưa cài app sx).").format(DT)}
    co = _cot_co(DT, COT_CHU + COT_SO)
    thieu = [c for c in COT_CHU + COT_SO if c not in co]
    if any(c in thieu for c in COT_BAT_BUOC):
        return {"co_bang": True, "rows": [], "thieu_cot": thieu,
                "ghi_chu": _("Bảng {0} thiếu cột {1} — cập nhật app sx rồi migrate.").format(
                    DT, ", ".join(c for c in COT_BAT_BUOC if c in thieu))}
    loc = {"docstatus": ("<", 2)}
    if cint(thang):
        loc["thang"] = cint(thang)
    if cint(nam):
        loc["nam"] = cint(nam)
    rows = frappe.get_all(DT, filters=loc, fields=["name", "docstatus"] + co,
                          limit_page_length=0)
    nh = _ngan_hang(r.get("employee") for r in rows)
    ra = []
    for r in rows:
        nv = nh.get(r.get("employee")) or {}
        d = {"name": r.get("name"), "docstatus": cint(r.get("docstatus"))}
        for c in COT_CHU:
            d[c] = r.get(c) or ""
        for c in COT_SO:
            d[c] = flt(r.get(c))
        d["thang"], d["nam"] = cint(d["thang"]), cint(d["nam"])
        # Phiếu cũ để trống tên ⇒ tên trên hồ sơ, rồi mới tới mã nhân viên.
        d["ten_nhan_vien"] = d["ten_nhan_vien"] or nv.get("employee_name") or d["employee"]
        for _f, k in COT_NHAN_VIEN:
            d[k] = nv.get(k) or ""
        ra.append(d)
    # Bảng lương in ra để ký: xếp theo tên như thẻ Phiếu lương của sx / bảng lương của ns.
    ra.sort(key=lambda d: (-d["nam"], -d["thang"], _khoa_ten(d["ten_nhan_vien"]), d["name"]))
    return {"co_bang": True, "rows": ra, "thieu_cot": thieu, "ghi_chu": ""}


@frappe.whitelist()
def danh_sach(thang=None, nam=None):
    """Phiếu lương công khoán cho trang Tính lương (nháp + đã duyệt, kèm tài khoản từ hồ sơ)."""
    guard_payroll()
    return doc_phieu(thang, nam)


def _ten(names):
    if isinstance(names, str):
        try:
            names = frappe.parse_json(names)
        except Exception:
            names = [names]
    if not isinstance(names, (list, tuple)):
        names = [names]
    ds = []
    for n in names:
        n = str(n or "").strip()
        if n and n not in ds:
            ds.append(n)
    if not ds:
        frappe.throw(_("Chưa chọn phiếu nào."))
    if len(ds) > TOI_DA:
        frappe.throw(_("Mỗi lần tối đa {0} phiếu.").format(TOI_DA))
    return ds


def _loi_gon(e):
    """Câu lỗi của controller sx thành MỘT dòng chữ: sx viết cho hộp thoại Desk (có <br>),
    nhật ký của trang Tính lương hiện chữ trần."""
    s = re.sub(r"<br\s*/?>", " ", str(e) or "")
    s = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", s)).strip()
    return s or type(e).__name__


def _nop(doc):
    """Submit MỘT phiếu trong savepoint riêng: lỗi thì lùi đúng phiếu này, trả câu lỗi."""
    frappe.db.savepoint(SP)
    try:
        # Đã qua `guard_payroll`; quyền DocType của sx chỉ mở cho SX Quan Ly.
        doc.flags.ignore_permissions = True
        doc.submit()
        return None
    except Exception as e:  # noqa: BLE001
        frappe.db.rollback(save_point=SP)
        if hasattr(frappe, "clear_messages"):
            frappe.clear_messages()
        return _loi_gon(e)


@frappe.whitelist(methods=["POST"])
def duyet(names):
    """Duyệt (submit) các phiếu khoán NHÁP đã chọn. Trả đã duyệt / bỏ qua / lỗi từng phiếu.

    Chặn giống app ns: phiếu chưa nhập "Số ngày xưởng chạy" (Ngày sản xuất) thì chuyên
    cần / hỗ trợ ngày công chưa tính — duyệt là khoá cứng số sai. Còn nợ đơn giá, trùng
    phiếu cùng người cùng tháng… do controller của sx chặn lúc submit.
    """
    guard_payroll()
    if not _co_bang():
        frappe.throw(_("Site chưa có bảng {0} (chưa cài app sx).").format(DT))
    da, bo_qua, loi = [], [], []
    for n in _ten(names):
        if not frappe.db.exists(DT, n):
            loi.append({"name": n, "loi": _("Không tìm thấy phiếu.")})
            continue
        doc = frappe.get_doc(DT, n)
        if cint(doc.docstatus) != 0:
            bo_qua.append({"name": n, "ly_do": _("Đã duyệt") if cint(doc.docstatus) == 1 else _("Đã huỷ")})
            continue
        if flt(doc.get("ngay_san_xuat")) <= 0:
            loi.append({"name": n, "loi": _("Chưa nhập Ngày sản xuất — chuyên cần / hỗ trợ ngày công "
                                           "tính theo ô này.")})
            continue
        e = _nop(doc)
        if e:
            loi.append({"name": n, "loi": e})
        else:
            da.append({"name": n, "employee": doc.get("employee"),
                       "thuc_nhan": flt(doc.get("luong_thuc_nhan"))})
    return {"da": da, "bo_qua": bo_qua, "loi": loi,
            "tong_thuc_nhan": sum(x["thuc_nhan"] for x in da)}
