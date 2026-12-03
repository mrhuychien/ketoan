#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""payroll_khoan_check — lương CÔNG KHOÁN của trang Tính lương lấy từ `SX Phieu Luong`.

════════════════════════════════════════════════════════════════════════════
MỘT PHIẾU, BA APP CÙNG NHÌN
════════════════════════════════════════════════════════════════════════════

Từ 10/2026 lương khoán nằm ở `SX Phieu Luong`: app sx lập lúc chốt ngày và tính
mọi con số ở máy chủ; app ns xem / in / duyệt trên đúng phiếu đó. Trang Tính
lương của ketoan trước đây đọc `SalaryProduct` (app lam-luong cũ, không ai ghi
nữa) ⇒ bảng lương trình ký THIẾU cả bộ phận sản xuất mà không báo gì.

Phép kiểm này canh sáu điều, mỗi điều một cách tờ trình nói sai:

  1. Máy chủ đọc đúng phiếu: chưa huỷ, đủ các khoản, kèm tài khoản / ngân hàng
     từ HỒ SƠ nhân viên (phiếu khoán không có ô ngân hàng). Có chốt quyền.
  2. Đọc MỀM: site chưa cài sx ⇒ rỗng + lời nhắn (không nổ); cột sx chưa
     migrate ⇒ 0; hồ sơ thiếu ô chủ tài khoản ⇒ vẫn chạy.
  3. Duyệt đi qua controller của sx: phiếu chưa nhập Ngày sản xuất bị chặn,
     phiếu sx từ chối (nợ đơn giá) lùi riêng, không kéo phiếu khác.
  4. Trang đọc qua máy chủ chứ không qua `frappe.client` (kế toán không có
     quyền DocType), và mỗi cột trên giấy mang ĐÚNG ô của phiếu.
  5. Số trên bảng công khoán cộng ra đúng: thu nhập − khấu trừ = thực nhận,
     tổng bảng = ô "Bộ phận Sản Xuất" của tờ tổng hợp; có bảo hiểm ⇒ chuyển
     khoản bằng tài khoản trên hồ sơ, không có ⇒ tiền mặt.
  6. Tên ô ketoan đọc CÓ THẬT trong DocType của sx (khi repo sx nằm cạnh) —
     gõ sai tên ô thì đọc mềm trả 0 chứ không báo lỗi.

Mục 7 ép hỏng từng chỗ để chắc các chốt trên thật sự đang canh.

Chạy KHÔNG cần bench:
    python3 docs/verified/payroll_khoan_check.py   # exit 0 = đạt
"""

import importlib
import json
import os
import re
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
JS = os.path.join(REPO, "ketoan/public/ketoan/views/payroll.js")
PY = os.path.join(REPO, "ketoan/api/payroll_khoan.py")
SX_JSON = os.path.join(os.path.dirname(REPO), "sx/sx/sx/doctype/sx_phieu_luong/sx_phieu_luong.json")
sys.path.insert(0, os.path.join(REPO, "docs/mt/verified"))

import regression_check as rc  # noqa: E402

ok_all = True


def check(label, cond, detail=""):
    global ok_all
    print(("  ✅ " if cond else "  ❌ ") + label + (f"  ({detail})" if detail else ""))
    if not cond:
        ok_all = False
    return cond


def muc(t):
    print("-" * 78)
    print("── " + t + " " + "─" * max(0, 70 - len(t)))


BIDV = "01202001 - Ngan hang TMCP Dau tu va Phat trien Viet Nam - BIDV"


def phieu(name, emp, ten, thang, nam, ds, sx, sp, an, cc, htnc, tn, ht, bh, phat):
    tong = sp + an + cc + htnc + tn + ht
    return {"name": name, "docstatus": ds, "employee": emp, "ten_nhan_vien": ten, "thang": thang, "nam": nam,
            "trang_thai": {0: "Nháp", 1: "Đã duyệt", 2: "Đã huỷ"}[ds], "ngay_san_xuat": sx, "ngay_cong": 25,
            "luong_san_pham": sp, "tien_an": an, "chuyen_can": cc, "ho_tro_ngay_cong": htnc,
            "thuong_tham_nien": tn, "ho_tro": ht, "tong_tien": tong, "bao_hiem": bh, "tien_phat": phat,
            "tong_khau_tru": bh + phat, "luong_thuc_nhan": tong - bh - phat}


# Tháng 11/2026: 2 phiếu đã duyệt (1 có bảo hiểm, 1 không) + 3 nháp + 1 đã huỷ; 1 phiếu tháng 10.
PHIEU = [
    phieu("PL-2026-11-NV001", "NV001", "Lê Văn C", 11, 2026, 1, 26, 8000000, 600000, 300000, 0, 1150000, 200000, 600000, 50000),
    phieu("PL-2026-11-NV002", "NV002", "Phạm Thị D", 11, 2026, 1, 26, 7000000, 580000, 0, 70000, 0, 0, 0, 0),
    phieu("PL-2026-11-NV003", "NV003", "Bùi Văn E", 11, 2026, 0, 0, 6000000, 500000, 0, 0, 0, 0, 0, 0),
    phieu("PL-2026-11-NV004", "NV004", "Đỗ Thị G", 11, 2026, 0, 26, 6500000, 520000, 300000, 0, 0, 0, 500000, 0),
    phieu("PL-2026-11-NV005", "NV005", "An Văn H", 11, 2026, 0, 26, 5000000, 400000, 0, 0, 0, 0, 0, 0),
    phieu("PL-2026-11-NV006", "NV006", "Vũ Thị K", 11, 2026, 2, 26, 9999999, 0, 0, 0, 0, 0, 0, 0),
    phieu("PL-2026-10-NV001", "NV001", "Lê Văn C", 10, 2026, 1, 25, 7500000, 500000, 200000, 0, 0, 0, 600000, 0),
]
NHAN_VIEN = [
    {"name": "NV001", "employee_name": "Lê Văn C", "bank_ac_no": "1234567890", "bank_name": BIDV,
     "custom_bankowner": "LE VAN C"},
    {"name": "NV002", "employee_name": "Phạm Thị D", "bank_ac_no": "", "bank_name": "", "custom_bankowner": ""},
    {"name": "NV003", "employee_name": "Bùi Văn E", "bank_ac_no": None, "bank_name": None, "custom_bankowner": None},
    {"name": "NV004", "employee_name": "Đỗ Thị G", "bank_ac_no": "5566778899", "bank_name": BIDV,
     "custom_bankowner": ""},
    {"name": "NV005", "employee_name": "An Văn H", "bank_ac_no": "", "bank_name": "", "custom_bankowner": ""},
]
NO_GIA = "PL-2026-11-NV005"       # controller sx từ chối duyệt (còn dòng nợ đơn giá)


class May:
    """Bộ giả site: bảng SX Phieu Luong + Employee, lọc như frappe.get_all."""

    def __init__(self, fr):
        self.fr = fr
        self.co_bang = True
        self.thieu_cot = set()          # (doctype, cột) coi như site chưa có
        self.phieu = [dict(p) for p in PHIEU]
        self.da_luu, self.da_lui, self.roles = [], [], ["Ke Toan Tien Luong"]
        fr.get_roles = lambda *a, **k: list(self.roles)
        fr.parse_json = json.loads
        fr.clear_messages = lambda: None
        fr.db.table_exists = lambda dt: self.co_bang if dt == "SX Phieu Luong" else True
        fr.db.has_column = lambda dt, c: (dt, c) not in self.thieu_cot
        fr.db.exists = lambda dt, n=None: n if any(p["name"] == n for p in self.phieu) else None
        fr.db.savepoint = lambda n: self.da_luu.append(n)
        fr.db.rollback = lambda save_point=None: self.da_lui.append(save_point)
        fr.get_all = self.get_all
        fr.get_doc = self.get_doc

    @staticmethod
    def _khop(v, dk):
        if isinstance(dk, (tuple, list)):
            op, x = dk
            return {"<": lambda: v < x, "in": lambda: v in x, "!=": lambda: v != x}[op]()
        return v == dk

    def get_all(self, dt, filters=None, fields=None, **k):
        nguon = self.phieu if dt == "SX Phieu Luong" else NHAN_VIEN
        ra = []
        for r in nguon:
            if all(self._khop(r.get(f), dk) for f, dk in (filters or {}).items()):
                thieu = [f for f in (fields or []) if (dt, f) in self.thieu_cot]
                if thieu:
                    raise RuntimeError("Unknown column " + thieu[0])
                ra.append(self.fr._dict({f: r.get(f) for f in (fields or r)}))
        return ra

    def get_doc(self, dt, n):
        may, p = self, next(x for x in self.phieu if x["name"] == n)

        class Doc:
            flags = type("F", (), {})()
            docstatus = p["docstatus"]

            def get(self, f):
                return p.get(f)

            def submit(self):
                if not getattr(self.flags, "ignore_permissions", False):
                    raise may.fr.PermissionError("không có quyền SX Phieu Luong")
                if n == NO_GIA:
                    raise may.fr.ValidationError("Phiếu lương còn dòng đang NỢ ĐƠN GIÁ (0 đồng):<br>• SP01 ngày "
                                                 "2026-11-03 (NDG-1)<br><br>Khai giá rồi Áp giá, trước khi duyệt.")
                p["docstatus"] = 1
        return Doc()


def run_js(may_chu, src_override=None):
    """Chạy payroll.js THẬT trong node: `api.call` trả đúng thứ máy chủ (Python) vừa trả."""
    src = src_override if src_override is not None else open(JS, encoding="utf-8").read()
    src = re.sub(r"^import .*?;\s*$", "", src, flags=re.M)
    src = re.sub(r"^export ", "", src, flags=re.M)
    harness = (
        "const CALLS=[]; const SERVER=" + json.dumps(may_chu, ensure_ascii=False) + ";\n"
        "const api={call:async(m,a)=>{CALLS.push([m,a]);"
        " if(m==='frappe.client.get_list') return [];"
        " if(m==='ketoan.api.payroll_khoan.danh_sach') return SERVER.danh_sach;"
        " if(m==='ketoan.api.payroll_khoan.duyet') return SERVER.duyet[a.names[0]];"
        " throw new Error('gọi lạ: '+m);}};\n"
        "const document={getElementById:()=>null,"
        "createElement:()=>({style:{},addEventListener(){}}),"
        "head:{appendChild(){}},body:{appendChild(){}},querySelectorAll:()=>[]};\n"
        "const window={};\n"
        + src
        + "\n(async()=>{\n"
        "const LOGS=[]; logBox={appendChild(li){LOGS.push(li.innerHTML);},scrollTop:0,scrollHeight:0};\n"
        "const rows = await fetchKhoan();\n"
        "PF.khoan = resolvePeriod(PB.PERIOD.khoan, rows); DATA.khoan = rows; P = {thang: 11, nam: 2026};\n"
        "const duyet = normKhoan(inPeriod(rows, PF.khoan, 1)), nhap = inPeriod(rows, PF.khoan, 0);\n"
        "const bl = PB.buildPrintHTML('bangluong', [], duyet, 11, 2026);\n"
        "const pl = PB.buildPrintHTML('phatluong', [], duyet, 11, 2026);\n"
        "const kq = {};\n"
        "for (const n of Object.keys(SERVER.duyet)) {"
        " try { await submitOne({dt: PB.DT_KHOAN, name: n}); kq[n] = 'ok'; } catch (e) { kq[n] = String(e.message); } }\n"
        "await submitOne({dt: PB.DT_NHAT, name: 'SD-1'}).catch(()=>{});\n"
        "console.log(JSON.stringify({note: KHOAN_NOTE, ok: PF.khoan.ok, duyet, so_nhap: nhap.length, bl, pl,\n"
        "  agg: PB.computeAgg([], duyet), dong: PB.buildFile('nganhang', [], duyet, 11, 2026).dong,\n"
        "  cols: PB.COLSPEC_KHOAN, dt: PB.DT_KHOAN, kq, calls: CALLS.map(c=>c[0]), logs: LOGS}));\n"
        "})().catch(e=>{console.error(e);process.exit(1);});\n"
    )
    with tempfile.NamedTemporaryFile("w", suffix=".mjs", delete=False, encoding="utf-8") as f:
        f.write(harness)
        tmp = f.name
    try:
        r = subprocess.run(["node", tmp], capture_output=True, text=True)
    finally:
        os.unlink(tmp)
    if r.returncode != 0:
        raise RuntimeError((r.stderr or "").strip()[-300:] or "node lỗi")
    return json.loads(r.stdout)


def so(s):
    s = re.sub(r"<[^>]+>", "", s).strip()
    n = re.sub(r"[^\d]", "", s)
    return (-int(n) if s.startswith("(") else int(n)) if n else 0


def bang_khoan(html, tieu_de):
    """Trang có tiêu đề `tieu_de` → (đầu cột, {tên: [ô tiền]}, [ô tiền dòng Tổng])."""
    sec = next(s for s in html.split("<section>")[1:] if tieu_de in s)
    th = re.findall(r"<th>(.*?)</th>", sec)
    dong, tong = {}, []
    for row in re.findall(r"<tr[^>]*>(.*?)</tr>", sec, re.S):
        td = re.findall(r"<td[^>]*>(.*?)</td>", row, re.S)
        if not td:
            continue
        if "Tổng" in td[0]:
            tong = [so(x) for x in td[1:]]
        else:
            dong[td[1]] = [so(x) for x in td[2:-1]]
    return th, dong, tong


def main():
    print("=" * 78)
    print("payroll_khoan_check — công khoán của trang Tính lương = SX Phieu Luong")
    print("=" * 78)
    fr = rc._stub_frappe()
    sys.path.insert(0, REPO)
    may = May(fr)
    pk = importlib.import_module("ketoan.api.payroll_khoan")

    # ── 1. Máy chủ đọc đúng phiếu ──────────────────────────────────────
    muc("1. Máy chủ: phiếu chưa huỷ, đủ khoản, tài khoản lấy từ hồ sơ")
    r = pk.danh_sach()
    rows = {x["name"]: x for x in r["rows"]}
    check("trả 6 phiếu chưa huỷ, KHÔNG có phiếu đã huỷ",
          len(rows) == 6 and "PL-2026-11-NV006" not in rows, f"{len(rows)} phiếu")
    a = rows.get("PL-2026-11-NV001", {})
    check("mọi khoản của phiếu về nguyên số (lương SP, ăn, chuyên cần, thâm niên, hỗ trợ, BH, phạt, thực nhận)",
          [a.get(k) for k in ("luong_san_pham", "tien_an", "chuyen_can", "thuong_tham_nien", "ho_tro",
                              "tong_tien", "bao_hiem", "tien_phat", "luong_thuc_nhan")]
          == [8000000, 600000, 300000, 1150000, 200000, 10250000, 600000, 50000, 9600000])
    check("tài khoản / ngân hàng / chủ tài khoản lấy từ hồ sơ nhân viên",
          (a.get("taikhoan"), a.get("nganhang"), a.get("chutaikhoan")) == ("1234567890", BIDV, "LE VAN C"))
    check("hồ sơ để trống (None) ⇒ chuỗi rỗng, không phải None",
          (rows["PL-2026-11-NV003"]["taikhoan"], rows["PL-2026-11-NV003"]["nganhang"]) == ("", ""))
    thu_tu = [x["name"] for x in r["rows"]]
    check("xếp kỳ mới trước, trong kỳ theo tên không dấu (An · Bùi · Đỗ · Lê · Phạm)",
          [x[-5:] for x in thu_tu] == ["NV005", "NV003", "NV004", "NV001", "NV002", "NV001"], " · ".join(thu_tu)[:76])
    check("lọc được theo tháng", [x["name"] for x in pk.danh_sach(10, 2026)["rows"]] == ["PL-2026-10-NV001"])
    for roles, duoc in ((["Ke Toan Tien Luong"], True), (["Ke Toan Truong"], True), (["Ke Toan NPP"], False), ([], False)):
        may.roles = roles
        try:
            pk.danh_sach()
            qua = True
        except Exception:  # noqa: BLE001
            qua = False
        check(f"vai trò {roles or '(không có)'} ⇒ {'đọc được' if duoc else 'BỊ CHẶN'}", qua == duoc)
    may.roles = ["Ke Toan Tien Luong"]

    # ── 2. Đọc mềm ─────────────────────────────────────────────────────
    muc("2. Đọc mềm: chưa cài sx / thiếu cột không nổ, và NÓI RA")
    may.co_bang = False
    r0 = pk.danh_sach()
    check("site chưa có bảng ⇒ rỗng + lời nhắn (không nổ)",
          r0["rows"] == [] and r0["co_bang"] is False and "SX Phieu Luong" in r0["ghi_chu"])
    may.co_bang = True
    may.thieu_cot = {("SX Phieu Luong", "thuong_tham_nien"), ("Employee", "custom_bankowner")}
    r1 = pk.danh_sach()
    x1 = {x["name"]: x for x in r1["rows"]}["PL-2026-11-NV001"]
    check("cột sx chưa migrate ⇒ 0 và kê tên cột thiếu, không `Unknown column`",
          x1["thuong_tham_nien"] == 0 and "thuong_tham_nien" in r1["thieu_cot"])
    check("hồ sơ thiếu ô chủ tài khoản ⇒ vẫn có tài khoản + ngân hàng",
          x1["chutaikhoan"] == "" and x1["taikhoan"] == "1234567890")
    may.thieu_cot = {("SX Phieu Luong", "luong_thuc_nhan")}
    r2 = pk.danh_sach()
    check("thiếu cột bắt buộc (thực nhận) ⇒ không trả phiếu nào + lời nhắn",
          r2["rows"] == [] and "luong_thuc_nhan" in r2["ghi_chu"])
    may.thieu_cot = set()

    # ── 3. Duyệt ───────────────────────────────────────────────────────
    muc("3. Duyệt qua controller sx: chặn đúng, lỗi phiếu nào lùi phiếu đó")
    tra = json.loads(json.dumps(pk.danh_sach()))        # trước khi duyệt — cho mục 4-5
    kq = pk.duyet(json.dumps(["PL-2026-11-NV003", "PL-2026-11-NV004", NO_GIA, "PL-2026-11-NV001", "PL-X"]))
    check("phiếu đủ điều kiện được duyệt", [x["name"] for x in kq["da"]] == ["PL-2026-11-NV004"]
          and next(p for p in may.phieu if p["name"] == "PL-2026-11-NV004")["docstatus"] == 1)
    loi = {x["name"]: x["loi"] for x in kq["loi"]}
    check("chưa nhập Ngày sản xuất ⇒ CHẶN, không submit",
          "Ngày sản xuất" in loi.get("PL-2026-11-NV003", "")
          and next(p for p in may.phieu if p["name"] == "PL-2026-11-NV003")["docstatus"] == 0)
    check("sx từ chối (nợ đơn giá) ⇒ trả câu lỗi của phiếu đó, đã bỏ thẻ HTML của hộp thoại Desk",
          "NỢ ĐƠN GIÁ (0 đồng): • SP01 ngày 2026-11-03 (NDG-1) Khai giá" in loi.get(NO_GIA, "")
          and "<" not in loi.get(NO_GIA, ""), loi.get(NO_GIA, "")[:60])
    check("và lùi đúng savepoint của phiếu đó", may.da_lui == [pk.SP] and len(may.da_luu) == 2,
          f"lưu {len(may.da_luu)} · lùi {len(may.da_lui)}")
    check("phiếu đã duyệt ⇒ bỏ qua; phiếu không có ⇒ báo",
          [x["name"] for x in kq["bo_qua"]] == ["PL-2026-11-NV001"] and "PL-X" in loi)
    check("tổng thực nhận của lượt duyệt = thực nhận phiếu vừa duyệt", kq["tong_thuc_nhan"] == 6820000,
          str(kq["tong_thuc_nhan"]))
    may.roles = ["Ke Toan NPP"]
    try:
        pk.duyet(["PL-2026-11-NV003"])
        chan = False
    except Exception:  # noqa: BLE001
        chan = True
    check("không phải kế toán tiền lương / trưởng ⇒ không duyệt được", chan)
    may.roles = ["Ke Toan Tien Luong"]
    try:
        pk.duyet("[]")
        rong = False
    except Exception:  # noqa: BLE001
        rong = True
    check("danh sách rỗng ⇒ báo, không lặng lẽ 'đã duyệt 0'", rong)

    # ── 4. Trang đọc qua máy chủ, cột nào ô nấy ────────────────────────
    muc("4. Trang Tính lương: đọc qua máy chủ, mỗi cột đúng ô của phiếu")
    server = {"danh_sach": tra, "duyet": {
        "PL-2026-11-NV004": {"da": [{"name": "PL-2026-11-NV004"}], "bo_qua": [], "loi": []},
        "PL-2026-11-NV003": {"da": [], "bo_qua": [], "loi": [{"name": "PL-2026-11-NV003", "loi": "Chưa nhập Ngày sản xuất"}]},
    }}
    try:
        d = run_js(server)
    except Exception as e:  # noqa: BLE001
        check("chạy được payroll.js thật trong node", False, str(e)[:200])
        print("=" * 78)
        print("KẾT QUẢ: CÓ MỤC KHÔNG ĐẠT ❌")
        return 1
    check("DocType công khoán là SX Phieu Luong", d["dt"] == "SX Phieu Luong", d["dt"])
    check("đọc công khoán bằng method của ketoan, KHÔNG get_list thẳng DocType",
          "ketoan.api.payroll_khoan.danh_sach" in d["calls"], str(d["calls"])[:70])
    check("kỳ lương nhận ra từ ô tháng / năm của phiếu", d["ok"] is True)
    check("kỳ 11/2026: 2 phiếu đã duyệt vào bảng, 3 nháp đứng ngoài",
          [x["employee_name"] for x in d["duyet"]] == ["Lê Văn C", "Phạm Thị D"] and d["so_nhap"] == 3,
          f"{len(d['duyet'])} duyệt · {d['so_nhap']} nháp")
    th, dong, tong = bang_khoan(d["bl"], "BẢNG LƯƠNG BỘ PHẬN CÔNG KHOÁN")
    mong_cot = ["STT", "Họ tên", "Lương sản phẩm", "Tiền ăn ca + ăn đêm", "Thưởng chuyên cần", "Hỗ trợ ngày công",
                "Thưởng thâm niên", "Hỗ trợ khác", "Tổng thu nhập", "BHXH", "Tiền phạt", "Thực nhận", "Ký nhận"]
    check("đầu cột đúng các khoản của phiếu lương khoán, đúng thứ tự", th == mong_cot, " · ".join(th)[:76])
    check("dòng Lê Văn C: từng ô đúng số trên phiếu",
          dong.get("Lê Văn C") == [8000000, 600000, 300000, 0, 1150000, 200000, 10250000, 600000, 50000, 9600000],
          str(dong.get("Lê Văn C")))
    check("dòng Phạm Thị D: hỗ trợ ngày công 70.000 nằm đúng cột",
          dong.get("Phạm Thị D") == [7000000, 580000, 0, 70000, 0, 0, 7650000, 0, 0, 7650000],
          str(dong.get("Phạm Thị D")))
    check("duyệt công khoán gọi method của ketoan; công nhật vẫn frappe.client",
          d["calls"].count("ketoan.api.payroll_khoan.duyet") == 2 and "frappe.client.get" in d["calls"])
    check("máy chủ trả lỗi của phiếu ⇒ trang báo đúng câu đó, không tính là đã duyệt",
          d["kq"] == {"PL-2026-11-NV004": "ok", "PL-2026-11-NV003": "Chưa nhập Ngày sản xuất"}, str(d["kq"]))

    # ── 5. Số cộng ra đúng ─────────────────────────────────────────────
    muc("5. Bảng công khoán: cộng tay ra đúng, khớp tờ tổng hợp và đường tiền")
    for ten, o in dong.items():
        check(f"{ten}: các khoản thu nhập = Tổng thu nhập; trừ BHXH + phạt = Thực nhận",
              sum(o[:6]) == o[6] and o[6] - o[7] - o[8] == o[9], str(o))
    cot = list(zip(*dong.values()))
    check("dòng Tổng = cộng tay từng cột", tong == [sum(c) for c in cot] + [0], str(tong))
    check("tổng Thực nhận của bảng = ô “Bộ phận Sản Xuất” (computeAgg)",
          tong[9] == round(d["agg"]["tong_khoan"]) == 17250000, f"{tong[9]:,}")
    p1 = d["bl"].split("<section>")[1]
    m = re.search(r"Bộ phận Sản Xuất</td><td class=\"n\">([^<]*)</td>", p1)
    check("và đúng số in ở trang 1", bool(m) and so(m.group(1)) == 17250000, m.group(1) if m else "không thấy")
    khoan_ck = [x for x in d["dong"] if x[0] == "LE VAN C"]
    check("có bảo hiểm ⇒ chuyển khoản: chủ TK / số TK / ngân hàng từ hồ sơ, đủ thực nhận",
          khoan_ck == [["LE VAN C", "1234567890", 9600000, BIDV]], str(khoan_ck))
    check("không bảo hiểm ⇒ KHÔNG vào file chuyển khoản, vào tiền mặt công khoán",
          not any("Phạm" in str(x[0]) or "PHAM" in str(x[0]) for x in d["dong"])
          and round(d["agg"]["tm_khoan"]) == 7650000, str(round(d["agg"]["tm_khoan"])))
    _th, dong_tm, _t = bang_khoan(d["pl"], "BẢNG THANH TOÁN TIỀN MẶT (CÔNG KHOÁN)")
    check("tờ phát tiền mặt công khoán chỉ có người nhận tiền mặt", list(dong_tm) == ["Phạm Thị D"], str(list(dong_tm)))
    check("chuyển khoản + tiền mặt công khoán = tổng bộ phận",
          9600000 + round(d["agg"]["tm_khoan"]) == round(d["agg"]["tong_khoan"]))
    may.co_bang = False
    d0 = run_js({"danh_sach": json.loads(json.dumps(pk.danh_sach())), "duyet": {}})
    may.co_bang = True
    check("site chưa có bảng ⇒ trang giữ lời nhắn của máy chủ để ghi nhật ký",
          "SX Phieu Luong" in d0["note"] and d0["duyet"] == [])

    # ── 6. Tên ô có thật bên sx ────────────────────────────────────────
    muc("6. Tên ô ketoan đọc phải CÓ THẬT trong DocType của sx")
    js = open(JS, encoding="utf-8").read()
    fn = dict(re.findall(r'(\w+): "(\w+)"', re.search(r"var FN_KHOAN = \{(.*?)\};", js, re.S).group(1)))
    doc_cot = set(pk.COT_CHU + pk.COT_SO) | {k for _f, k in pk.COT_NHAN_VIEN}
    check("mọi ô trang đọc đều được máy chủ trả", set(fn.values()) <= doc_cot, str(set(fn.values()) - doc_cot))
    check("mọi cột của bảng in đều có ô nguồn",
          all(c[1] in fn for c in d["cols"] if c[1]), str([c[1] for c in d["cols"] if c[1] and c[1] not in fn]))
    if os.path.exists(SX_JSON):
        sx = {f["fieldname"]: f for f in json.load(open(SX_JSON, encoding="utf-8"))["fields"]}
        thieu = [c for c in pk.COT_CHU + pk.COT_SO if c not in sx]
        check("mọi cột máy chủ đọc đều là field của SX Phieu Luong (repo sx cạnh bên)", not thieu, str(thieu))
        check("các ô tiền đúng kiểu Currency",
              all(sx[c]["fieldtype"] == "Currency" for c in pk.COT_SO
                  if c not in ("thang", "nam", "ngay_san_xuat", "ngay_cong")))
    else:
        print("  ·  (không có repo sx cạnh bên — bỏ qua đối chiếu DocType)")
    src_py = open(PY, encoding="utf-8").read()
    check("không ghi thẳng bảng của sx (không set_value / db.sql / db_set)",
          not re.search(r"set_value|db_set|db\.sql|\.save\(", src_py))
    # Tên DocType dùng trong code luôn nằm trong nháy; lời dẫn nhắc "thay SalaryProduct" thì không.
    con = [f for f in ("ketoan/public/ketoan/views/payroll.js", "ketoan/public/ketoan/lib/workspaces.js",
                       "ketoan/api/supervision.py", "ketoan/api/tasks.py")
           if re.search(r"""["'(/]salary_?product""", open(os.path.join(REPO, f), encoding="utf-8").read(), re.I)]
    check("màn hình và bộ đếm không còn đọc SalaryProduct", not con, str(con))

    # ── 7. Thử phá ─────────────────────────────────────────────────────
    muc("7. Thử phá — mỗi chốt trên phải KÊU khi bị gỡ")

    def js_hong(a, b):
        assert a in js, a
        return run_js(server, src_override=js.replace(a, b, 1))

    h = js_hong('luongthucnhan: "luong_thuc_nhan",', 'luongthucnhan: "tong_tien",')
    check("lấy Tổng thu nhập làm Thực nhận ⇒ bảng lệch (mục 5 bắt)",
          bang_khoan(h["bl"], "CÔNG KHOÁN")[1]["Lê Văn C"][9] != 9600000)
    h = js_hong('hotrongaycong: "ho_tro_ngay_cong"', 'hotrongaycong: "ho_tro"')
    check("đổi nhầm ô Hỗ trợ ngày công ⇒ dòng Phạm Thị D lệch (mục 4 bắt)",
          bang_khoan(h["bl"], "CÔNG KHOÁN")[1]["Phạm Thị D"][3] != 70000)
    h = js_hong('khoan: { mode: "fields", monthField: "thang", yearField: "nam" }',
                'khoan: { mode: "date", dateField: "ngay" }')
    check("để kỳ theo ô ngày của SalaryProduct ⇒ 0 phiếu, cờ kỳ tắt (mục 4 bắt)",
          h["ok"] is False and h["duyet"] == [])
    try:
        h = js_hong("if (item.dt !== PB.DT_KHOAN) return call", "if (true) return call")
        goi = h["calls"].count("ketoan.api.payroll_khoan.duyet")
    except Exception:  # noqa: BLE001
        goi = 0
    check("duyệt công khoán bằng frappe.client ⇒ không còn gọi method ketoan (mục 4 bắt)", goi == 0)

    def py_hong(a, b):
        src = open(PY, encoding="utf-8").read()
        assert a in src, a
        mod = type(sys)("pk_hong")
        mod.__dict__["__name__"] = "pk_hong"
        exec(compile(src.replace(a, b, 1), PY, "exec"), mod.__dict__)  # noqa: S102
        return mod

    may2 = May(fr)
    h = py_hong('loc = {"docstatus": ("<", 2)}', 'loc = {"docstatus": ("<", 3)}')
    check("bỏ lọc phiếu đã huỷ ⇒ phiếu huỷ lọt vào (mục 1 bắt)",
          any(x["name"] == "PL-2026-11-NV006" for x in h.danh_sach()["rows"]))
    h = py_hong('if flt(doc.get("ngay_san_xuat")) <= 0:', "if False:")
    h.duyet(["PL-2026-11-NV003"])
    check("gỡ chốt Ngày sản xuất ⇒ phiếu chưa nhập bị duyệt (mục 3 bắt)",
          next(p for p in may2.phieu if p["name"] == "PL-2026-11-NV003")["docstatus"] == 1)
    h = py_hong("    guard_payroll()\n    return doc_phieu(thang, nam)", "    return doc_phieu(thang, nam)")
    may2.roles = []
    try:
        h.danh_sach()
        lot = True
    except Exception:  # noqa: BLE001
        lot = False
    check("gỡ chốt quyền ở hàm đọc ⇒ người không vai trò đọc được lương (mục 1 bắt)", lot)

    print("=" * 78)
    if ok_all:
        print("KẾT QUẢ: ĐẠT — công khoán lấy từ SX Phieu Luong, cột nào ô nấy, số cộng ra đúng, "
              "duyệt qua controller sx.")
        return 0
    print("KẾT QUẢ: CÓ MỤC KHÔNG ĐẠT ❌")
    return 1


if __name__ == "__main__":
    sys.exit(main())
