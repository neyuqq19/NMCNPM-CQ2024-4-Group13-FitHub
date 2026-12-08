"""Điền kết quả đợt 1 PA5 vào PA5-FitHub-Test-Cases.xlsx (SCRUM-117, Việc 2–4).

Chạy:  python -I tools/fill_test_cases.py   (sau đó chạy tools/build_report.py)
- 24 ca PA4 (UC03/05/08): thay Actual / Status / Tested Date / Remark bằng lần chạy lại trên build 965648d.
- 36 ca mới (9 UC PA4): tên/bước/ER từ pa5_cases_data.NEW_CASES, kết quả từ results/965648d.json.
- Khung Not Run 7 UC PA5: từ pa5_cases_data.SKELETON.
Chạy lại nhiều lần cho cùng kết quả (Remark lịch sử PA4 đọc từ _input/UCxx-Test-cases.xlsx).
Sao lưu file cũ vào _backup/ trước khi ghi.
"""
import datetime as dt
import json
import os
import shutil
import sys
from copy import copy as _copy

import openpyxl
from openpyxl.styles import Alignment

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pa5_cases_data import NEW_CASES, SKELETON  # noqa: E402
from pa5_common import CASES_FILE, INPUT, ROOT, TESTER, UCS  # noqa: E402

sys.stdout.reconfigure(encoding="utf-8")

SHA = "965648d"
BUILD_LINE = (f"Build: {SHA} (origin/main, merge PR #35 ngày 07/12/2026) — API chạy tsx kèm đồng hồ kiểm thử "
              "(tools/qa-clock.mjs), DB fithub_test")
NO_UI = "— (đợt này kiểm qua API + DB, chưa chụp UI)"
NOTES = {
    "TC-UC01-001": "Build 965648d (commit b8b876d) tạo tài khoản ACTIVE ngay khi tự đăng ký, không còn bước OTP như file giao — cần nhóm xác nhận lại đặc tả UC01.",
    "TC-UC01-003": "OTP chỉ còn áp dụng cho tài khoản tạo tại quầy (PENDING_VERIFY). Local không có RESEND_API_KEY nên OTP được gắn sẵn vào DB, băm HMAC như backend.",
    "TC-UC01-004": "Nhánh gửi lại OTP trong 60 giây (OTP_RESEND_TOO_SOON) CHƯA kiểm được: local không có RESEND_API_KEY nên API trả 503 EMAIL_NOT_CONFIGURED. Cần chạy bổ sung khi có key test.",
    "TC-UC02-002": "Thêm kiểm hội viên đăng nhập nền tảng WEB (403 PLATFORM_FORBIDDEN).",
    "TC-UC10-001": "Build dùng trạng thái OPERATIONAL (file giao gọi AVAILABLE).",
    "TC-UC10-003": "Build dùng trạng thái OPERATIONAL (file giao gọi AVAILABLE).",
    "TC-UC13-004": "Đồng hồ nghỉ (Rest Timer) là phần UI Mobile, chưa kiểm ở đợt này.",
    "TC-UC15-001": "Hóa đơn có trạng thái ISSUED (enum InvoiceStatus chỉ có ISSUED/FAILED; file giao ghi SIMULATED).",
    "TC-UC15-003": "vnpay-simulate luôn trả HTTP 200; kết quả IPN nằm trong body.ipn (httpStatus 400, code INVALID_SIGNATURE). IPN tự ký bằng khóa VNPay mô phỏng của môi trường dev.",
    "TC-UC16-004": "Chặn đọc thông báo của người khác: đạt. Đăng ký thiết bị platform \"TV\" trả 400 INVALID_PLATFORM (notifications.service.ts, registerDevice) thay vì 400 VALIDATION_ERROR như ER → BUG-PA5-UC16-001.",
}
BUG_OF = {"TC-UC16-004": "BUG-PA5-UC16-001"}
SKELETON_SRC = {
    "UC09": "src/docs/api-contracts/UC09-completion-qr.md; docs/test/SCRUM-114-ACCEPTANCE.md; src/docs/UC09-UC11-FRONTEND-QA.md",
    "UC11": "src/docs/api-contracts/UC11-equipment-incident.md; docs/test/SCRUM-114-ACCEPTANCE.md; src/docs/UC09-UC11-FRONTEND-QA.md",
    "UC12": "src/docs/QUANG-PA5-QA-GUIDE.md mục 3 (UC12)",
    "UC14": "src/docs/QUANG-PA5-QA-GUIDE.md mục 3 (UC14); backend/src/modules/progress/progress.rules.ts",
    "UC17": "src/docs/api-contracts/UC17-operations-report.md; docs/test/SCRUM-114-ACCEPTANCE.md",
    "UC18": "src/docs/QUANG-PA5-QA-GUIDE.md mục 3–6 (UC18); src/docs/UC18-FRONTEND-QA.md",
    "UC19": "src/docs/QUANG-PA5-QA-GUIDE.md mục 3–6 (UC19); backend/src/modules/ai/exercise-assistant",
}

results = json.load(open(os.path.join(ROOT, "results", f"{SHA}.json"), encoding="utf-8"))


def vn_time(iso):
    t = dt.datetime.fromisoformat(iso.replace("Z", "+00:00")) + dt.timedelta(hours=7)
    return t.replace(tzinfo=None, microsecond=0)


def run_remark(cid, extra=None):
    r = results[cid]
    lines = [BUILD_LINE, f"Công cụ: {r['tool']}", f"Dữ liệu: {r['data'] or '—'}",
             f"Minh chứng chính (link): {r['evidence']}",
             "Ảnh/tệp bổ trợ: " + (", ".join(r["files"]) if r["files"] else NO_UI),
             f"Mã lỗi: {BUG_OF.get(cid, '—')}"]
    note = " ".join(x for x in (NOTES.get(cid), extra) if x)
    if r["failedChecks"]:
        note = (f"Tiêu chí không đạt: {', '.join(r['failedChecks'])}. " + note).strip()
    lines.append(f"Ghi chú: {note or '—'}")
    return "\n".join(lines)


# Remark PA4 gốc (để giữ dòng lịch sử) — đọc từ file nghiệm thu PA4
pa4_evidence = {}
for uc in ("UC03", "UC05", "UC08"):
    s = openpyxl.load_workbook(os.path.join(INPUT, f"{uc}-Test-cases.xlsx"))["Test cases"]
    for r in range(3, s.max_row + 1):
        cid, rem = s.cell(r, 2).value, s.cell(r, 10).value or ""
        if cid:
            link = next((ln.split(":", 1)[1].strip() for ln in rem.splitlines() if ln.startswith("Minh chứng chính")), "")
            pa4_evidence[cid] = (s.cell(r, 7).value, link.replace("../../evidence/", "evidence/"))

wb = openpyxl.load_workbook(CASES_FILE)
ws = wb["Test cases"]
old_rows, header_style, case_style = {}, None, None
for r in range(2, ws.max_row + 1):
    a, cid = ws.cell(r, 1).value, ws.cell(r, 2).value
    if a and str(a).startswith("Function") and header_style is None:
        header_style = [_copy(ws.cell(r, c)._style) for c in range(1, 11)]
    if cid:
        old_rows[cid] = [ws.cell(r, c).value for c in range(1, 11)]
        if cid == "TC-UC03-001":
            case_style = [_copy(ws.cell(r, c)._style) for c in range(1, 11)]
assert header_style and case_style, "Không tìm thấy dòng mẫu định dạng"
headers = {}
for r in range(2, ws.max_row + 1):
    a = ws.cell(r, 1).value
    if a and str(a).startswith("Function"):
        headers[int(str(a).split()[1].rstrip(":"))] = a

# Dựng thứ tự dòng mới
rows = []  # (kind, values[10], hyperlink)
for uc, *_ in UCS:
    num = int(uc[2:])
    rows.append(("h", [headers[num]] + [None] * 9, None))
    if uc in ("UC03", "UC05", "UC08"):
        for cid in sorted(k for k in old_rows if k.startswith(f"TC-{uc}-")):
            v = list(old_rows[cid])
            res = results[cid]
            st4, ev4 = pa4_evidence[cid]
            hist = f"Lịch sử: nghiệm thu PA4 22/11/2026 trên build 6305e35 — {'Passed' if st4 in ('Pass', 'Passed') else st4}; minh chứng {ev4}."
            extra = "Chạy lại bằng script API + Prisma (không lặp lại thao tác UI/Playwright của PA4). " + hist
            v[5], v[6], v[7], v[8] = res["actual"], res["status"], TESTER, vn_time(res["testedAt"])
            v[9] = run_remark(cid, extra)
            rows.append(("c", v, res["evidence"]))
    elif uc in NEW_CASES:
        for cid, name, steps, er in NEW_CASES[uc]:
            res = results[cid]
            v = [uc, cid, name, steps, er, res["actual"], res["status"], TESTER, vn_time(res["testedAt"]), run_remark(cid)]
            rows.append(("c", v, res["evidence"]))
    elif uc in SKELETON:
        for cid, name, steps, er, dep in SKELETON[uc]:
            rem = (f"Khung dự thảo Việc 4 (08/12/2026) — chưa chạy.\nNguồn: {SKELETON_SRC[uc]}\n"
                   f"Phụ thuộc quyết định: {dep or '—'}")
            rows.append(("c", [uc, cid, name, steps, er, None, "Not Run", None, None, rem], None))

# Sao lưu rồi ghi lại sheet
bdir = os.path.join(ROOT, "_backup")
os.makedirs(bdir, exist_ok=True)
stamp = dt.datetime.now().strftime("%Y%m%d-%H%M%S")
shutil.copy2(CASES_FILE, os.path.join(bdir, f"PA5-FitHub-Test-Cases.{stamp}.xlsx"))

if ws.max_row > 1:
    for r in range(2, ws.max_row + 1):
        for c in range(1, 11):
            ws.cell(r, c).hyperlink = None
    ws.delete_rows(2, ws.max_row)
for i, (kind, vals, link) in enumerate(rows, start=2):
    ws.row_dimensions[i].height = None
    style = header_style if kind == "h" else case_style
    for c in range(1, 11):
        cell = ws.cell(i, c)
        cell._style = _copy(style[c - 1])
        cell.value = vals[c - 1]
        if kind == "c":
            cell.alignment = Alignment(wrap_text=True, vertical="top", horizontal=cell.alignment.horizontal)
    if kind == "c" and isinstance(vals[8], dt.datetime):
        ws.cell(i, 9).number_format = "dd/mm/yyyy hh:mm"
    if link:
        ws.cell(i, 10).hyperlink = link

wb.save(CASES_FILE)
cnt = {}
for kind, v, _ in rows:
    if kind == "c":
        cnt[v[6]] = cnt.get(v[6], 0) + 1
print(f"Đã ghi {CASES_FILE}: {sum(cnt.values())} ca {cnt}; sao lưu _backup/PA5-FitHub-Test-Cases.{stamp}.xlsx")
