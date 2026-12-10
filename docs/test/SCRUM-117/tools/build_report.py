"""Dựng PA5-FitHub-Test-Report.xlsx từ PA5-FitHub-Test-Cases.xlsx (SCRUM-117).

Chạy lại mỗi khi file Test Cases thay đổi:  python -I tools/build_report.py
- Sheet "Data - Test cases": bản sao cột UC / Case ID / Status / Tester / Tested Date
  từ file Test Cases (chỉ đọc, script tự sinh lại).
- Sheet "Test summary report": thống kê 19 UC bằng COUNTIFS trên sheet Data.
- Sheet "Bug report": các dòng trong BUGS bên dưới (sửa trạng thái lỗi ở đây rồi chạy lại).
"""
import datetime as dt
import os
import sys

import openpyxl
from openpyxl.formatting.rule import CellIsRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pa5_common import CASES_FILE, INPUT, REPORT_FILE, TESTER, copy_style  # noqa: E402

sys.stdout.reconfigure(encoding="utf-8")

REPORT_DATE = dt.datetime(2026, 12, 8)
BUILD_NOTE = ("08/12/2026 trên origin/main 965648d (merge PR #35): API chạy tsx kèm đồng hồ kiểm thử, DB fithub_test. "
              "Chạy lại 24 ca UC03/05/08, chạy 36 ca mới của 9 UC PA4, retest BUG-UC05-002 và lỗi đăng nhập; "
              "kiểm qua API + DB, chưa chụp UI. 7 UC PA5 mới có khung ca (Not Run).")

# Trạng thái lỗi PA5 — cập nhật ở đây rồi chạy lại script.
# key = Defect ID trong file PA4 (giữ nguyên các cột gốc), giá trị = cột cần ghi đè.
BUGS_FROM_PA4 = {
    "BUG-UC05-002": {
        "Status": "Open",
        "Comment_prefix": (
            "RETEST PA5 08/12/2026 — KHÔNG ĐẠT, giữ Open. Build origin/main 965648d (merge PR #35), API tsx, DB fithub_test. "
            "Khoản thu GD000031 (Admin đăng ký gói cho HV001, đã hủy sau khi test). POST /api/payments/{id}/confirm body "
            "{\"method\":\"CASH\"} → HTTP 400 VALIDATION_ERROR, vẫn KHÔNG có fieldErrors.idempotencyKey/fieldErrors.amount "
            "(chỉ có message gộp \"idempotencyKey must be a UUID; amount must not be less than 1; …\"). Payment vẫn PENDING, "
            "không sinh Invoice. Minh chứng: evidence/965648d/UC05/retest-BUG-UC05-002.json.\n"
            "— RETEST PA5 05/12/2026 — KHÔNG ĐẠT, giữ Open. Build origin/main bdd6f6f (đã gộp nhánh quyen, PR #30), "
            "API chạy bằng tsx (npm run dev:api), DB fithub_test. Khoản thu GD000001 (Admin đăng ký gói cho HV001, "
            "hủy sau khi test). POST /api/payments/{id}/confirm body {\"method\":\"CASH\"} → HTTP 400, "
            "code = VALIDATION_ERROR (đã hết INTERNAL_ERROR) nhưng KHÔNG có fieldErrors.idempotencyKey/"
            "fieldErrors.amount (chỉ có message gộp). Payment vẫn PENDING, không sinh Invoice. "
            "Ghi chú: các tệp sửa nêu trong file giao (common/pipes/dto-validation.pipe.ts, ánh xạ mã theo status, "
            "tách fieldErrors) không có trên main hay nhánh nào trên GitHub tại thời điểm retest; main chỉ có "
            "phần ánh xạ 400 + mảng message → VALIDATION_ERROR (commit 569ac4d). "
            "Minh chứng: evidence/bdd6f6f/UC05/retest-BUG-UC05-002.json.\n— Ghi chú PA4: "),
    },
}

# Lỗi mới phát hiện ở đợt PA5 (mã BUG-PA5-UCxx-NNN).
NEW_BUGS = [
    {
        "Defect ID": "BUG-PA5-UC02-001",
        "Defect Title": "Đăng nhập không kiểm tra dữ liệu khi API chạy bằng tsx: thiếu trường trả 500, deviceId sai định dạng vẫn đăng nhập được",
        "Defect Description": (
            "Build bdd6f6f (origin/main), API chạy bằng tsx (npm run dev:api), DB fithub_test.\n"
            "Bước tái hiện: 1) POST /api/auth/login body {\"identifier\":\"admin@fithub.vn\",\"password\":\"***\"} "
            "(thiếu platform/deviceId/requestId). 2) POST /api/auth/login đủ trường nhưng deviceId = \"not-a-uuid\".\n"
            "ER: cả hai trả 400 VALIDATION_ERROR, không cấp token (LoginDto: @IsIn platform, @IsUUID deviceId/requestId).\n"
            "Actual: (1) HTTP 500 INTERNAL_ERROR \"Lỗi hệ thống máy chủ nội bộ\"; (2) HTTP 200, cấp accessToken và tạo "
            "phiên mới với deviceId sai định dạng.\n"
            "Nguyên nhân dự kiến: tsx (esbuild) không sinh metadata kiểu tham số nên ValidationPipe toàn cục không biết "
            "LoginDto và bỏ qua kiểm tra; AuthController chưa khai báo ValidationPipe({ expectedType: LoginDto }) như "
            "SalesController. Bản build tsc không bị (đợt PA4 ghi nhận 400)."),
        "Function ID": "UC02",
        "Severity": "Low",
        "Reported By": "Nguyễn Trần Minh Trí",
        "Date Reported": dt.datetime(2026, 12, 5),
        "Status": "Open",
        "Comment": (
            "Đã ghi ở mục Quan sát ngoài phạm vi của báo cáo PA4 (22/11) nhưng chưa đăng ký lỗi; file giao SCRUM-117 "
            "yêu cầu xác nhận đã sửa — retest 05/12 chưa đạt nên đăng ký lỗi. Chỉ xảy ra ở chế độ chạy phát triển "
            "(dev:api), nhưng hướng dẫn kiểm thử của nhóm dùng chế độ này. "
            "Minh chứng: evidence/bdd6f6f/UC05/retest-BUG-UC05-002.json (loginMissingFields, loginInvalidDeviceId).\n"
            "RETEST 08/12/2026 trên 965648d (API tsx): vẫn lỗi — thiếu trường → 500 INTERNAL_ERROR; deviceId \"not-a-uuid\" → 200 "
            "cấp token. Giữ Open. Minh chứng: evidence/965648d/UC05/retest-BUG-UC05-002.json."),
    },
    {
        "Defect ID": "BUG-PA5-UC16-001",
        "Defect Title": "Đăng ký thiết bị nhận thông báo với platform sai trả mã INVALID_PLATFORM thay vì VALIDATION_ERROR",
        "Defect Description": (
            "Build 965648d (origin/main), API chạy bằng tsx, DB fithub_test. Ca TC-UC16-004.\n"
            "Bước tái hiện: 1) Hội viên fixture đăng nhập MOBILE. 2) POST /api/notifications/devices body "
            "{\"deviceId\":\"<uuid>\",\"platform\":\"TV\",\"pushToken\":\"***\"}.\n"
            "ER (file giao SCRUM-117): 400 VALIDATION_ERROR.\n"
            "Actual: HTTP 400, code INVALID_PLATFORM, message \"Nền tảng chỉ nhận WEB hoặc MOBILE.\", không có fieldErrors. "
            "Không tạo thiết bị (đúng). Platform MOBILE hợp lệ → 200.\n"
            "Nguyên nhân: notifications.service.ts, hàm registerDevice tự ném fail(\"INVALID_PLATFORM\", …) thay vì trả "
            "VALIDATION_ERROR như các lỗi dữ liệu đầu vào khác."),
        "Function ID": "UC16",
        "Severity": "Low",
        "Reported By": "Nguyễn Trần Minh Trí",
        "Date Reported": dt.datetime(2026, 12, 8),
        "Status": "Open",
        "Comment": (
            "Chỉ lệch mã lỗi, dữ liệu vẫn được chặn đúng. Nếu nhóm chốt INVALID_PLATFORM là mã hợp lệ thì sửa ER của "
            "TC-UC16-004 và đóng lỗi. Minh chứng: evidence/965648d/UC16/TC-UC16-004/api-db.json."),
    },
]

HEAD_FILL = PatternFill("solid", fgColor="FF4F81BD")
SECTION_FILL = PatternFill("solid", fgColor="FFC6D9F0")
THIN = Side(style="thin", color="FF000000")
BOX = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
WRAP_TOP = Alignment(wrap_text=True, vertical="top")
CENTER = Alignment(horizontal="center", vertical="center", wrap_text=True)

# ---------- đọc file Test Cases ----------
cases_wb = openpyxl.load_workbook(CASES_FILE)
cws = cases_wb["Test cases"]
cases = []
for r in range(2, cws.max_row + 1):
    uc, cid = cws.cell(r, 1).value, cws.cell(r, 2).value
    if not cid:
        continue
    cases.append((uc, cid, cws.cell(r, 7).value, cws.cell(r, 8).value, cws.cell(r, 9).value))
features = cases_wb["Features"]
ucs = []
for r in range(6, features.max_row + 1):
    if features.cell(r, 1).value:
        ucs.append((features.cell(r, 1).value, features.cell(r, 2).value))
assert len(ucs) == 19, f"Sheet Features cần 19 UC, đang có {len(ucs)}"

wb = openpyxl.Workbook()

# ---------- Sheet Data - Test cases ----------
data = wb.active
data.title = "Data - Test cases"
data_head = ("UC", "Case ID", "Status", "Tester", "Tested Date")
for c, h in enumerate(data_head, 1):
    cell = data.cell(1, c, h)
    cell.font, cell.fill, cell.border, cell.alignment = Font(bold=True, color="FFFFFFFF"), HEAD_FILL, BOX, CENTER
for i, row in enumerate(cases, 2):
    for c, v in enumerate(row, 1):
        cell = data.cell(i, c, v)
        cell.border = BOX
        if c == 5 and isinstance(v, dt.datetime):
            cell.number_format = "dd/mm/yyyy hh:mm"
for col, w in zip("ABCDE", (8, 14, 10, 24, 18)):
    data.column_dimensions[col].width = w
data.freeze_panes = "A2"
note_r = len(cases) + 3
data.cell(note_r, 1, "Sheet này do tools/build_report.py sinh lại từ PA5-FitHub-Test-Cases.xlsx — không sửa tay.").font = Font(italic=True, color="FF808080")
last = max(len(cases) + 1, 2)
RNG_UC = f"'Data - Test cases'!$A$2:$A${last}"
RNG_ST = f"'Data - Test cases'!$C$2:$C${last}"

# ---------- Sheet Test summary report ----------
ws = wb.create_sheet("Test summary report", 0)
for col, w in zip("ABCDEFGH", (14, 36, 11, 11, 11, 11, 12, 48)):
    ws.column_dimensions[col].width = w


def section(r, text):
    cell = ws.cell(r, 1, text)
    cell.font, cell.fill = Font(bold=True, size=12), SECTION_FILL
    for c in range(1, 9):
        ws.cell(r, c).fill, ws.cell(r, c).border = SECTION_FILL, BOX


def kv(r, key, value, height=None):
    k = ws.cell(r, 1, key)
    k.font, k.alignment = Font(bold=True), WRAP_TOP
    ws.cell(r, 2, value).alignment = WRAP_TOP
    ws.merge_cells(start_row=r, start_column=2, end_row=r, end_column=8)
    for c in range(1, 9):
        ws.cell(r, c).border = BOX
    if height:
        ws.row_dimensions[r].height = height


ws["A1"], ws["B1"] = "Tester", TESTER
ws["A2"], ws["B2"] = "Date", REPORT_DATE
ws["B2"].number_format = "dd/mm/yyyy"
ws["A2"].alignment = ws["B2"].alignment = Alignment(horizontal="left")
for a in ("A1", "A2"):
    ws[a].font = Font(bold=True)

section(4, "1. Thông tin đợt kiểm thử")
kv(5, "Dự án / Nhóm", "FitHub (NMCNPM-CQ2024-4) — Nhóm 13 — Kiểm thử PA5 (19 UC)")
kv(6, "Đợt", "Đợt 1 — checkpoint 05/12/2026 (SCRUM-117). Đợt cuối: regression 15–17/12/2026 trên commit đóng băng cho buổi thuyết trình 19/12/2026.")
kv(7, "Build", BUILD_NOTE, 30)
kv(8, "Nguồn số liệu", "Bảng mục 3 đếm bằng COUNTIFS trên sheet \"Data - Test cases\" (sao từ PA5-FitHub-Test-Cases.xlsx bằng tools/build_report.py; chạy lại script sau mỗi lần cập nhật file Test Cases).", 30)

section(10, "2. Tổng quan")
first, lastuc = 18, 18 + len(ucs) - 1
overview = [
    ("Số UC đã test", f"=SUMPRODUCT(--((D{first}:D{lastuc}+E{first}:E{lastuc})>0))&\" / 19\"",
     "UC có ít nhất 1 ca Passed hoặc Failed."),
    ("Tổng số ca", f"=C{lastuc + 1}", "Mọi ca trong file Test Cases (kể cả Not Run)."),
    ("Số ca Passed", f"=D{lastuc + 1}", ""),
    ("Số ca Failed", f"=E{lastuc + 1}", ""),
    ("Số ca Not Run", f"=F{lastuc + 1}", "Chỉ chấp nhận ở checkpoint đợt 1 cho 7 UC PA5; bản nộp 22/12 phải bằng 0."),
]
for i, (k, f, note) in enumerate(overview):
    r = 11 + i
    ws.cell(r, 1, k).font = Font(bold=True)
    v = ws.cell(r, 2, f)
    v.font, v.alignment = Font(bold=True, size=12), Alignment(horizontal="left")
    ws.cell(r, 3, note).font = Font(italic=True, color="FF595959")
    ws.merge_cells(start_row=r, start_column=3, end_row=r, end_column=8)
    for c in range(1, 9):
        ws.cell(r, c).border = BOX

section(16, "3. Kết quả theo Use Case")
heads = ("UC", "Chức năng", "Tổng ca", "Passed", "Failed", "Not Run", "Chưa điền", "Ghi chú")
for c, h in enumerate(heads, 1):
    cell = ws.cell(17, c, h)
    cell.font, cell.fill, cell.border, cell.alignment = Font(bold=True, color="FFFFFFFF"), HEAD_FILL, BOX, CENTER
for i, (uc, name) in enumerate(ucs):
    r = first + i
    ws.cell(r, 1, uc)
    ws.cell(r, 2, name)
    ws.cell(r, 3, f"=COUNTIFS({RNG_UC},A{r})")
    ws.cell(r, 4, f'=COUNTIFS({RNG_UC},A{r},{RNG_ST},"Passed")')
    ws.cell(r, 5, f'=COUNTIFS({RNG_UC},A{r},{RNG_ST},"Failed")')
    ws.cell(r, 6, f'=COUNTIFS({RNG_UC},A{r},{RNG_ST},"Not Run")')
    ws.cell(r, 7, f"=C{r}-D{r}-E{r}-F{r}")
    feat_remark = features.cell(6 + i, 4).value or ""
    ws.cell(r, 8, feat_remark)
    for c in range(1, 9):
        cell = ws.cell(r, c)
        cell.border = BOX
        cell.alignment = CENTER if 3 <= c <= 7 else WRAP_TOP
tot = lastuc + 1
ws.cell(tot, 1, "Tổng").font = Font(bold=True)
for c, col in zip(range(3, 8), "CDEFG"):
    ws.cell(tot, c, f"=SUM({col}{first}:{col}{lastuc})").font = Font(bold=True)
ws.cell(tot, 8, "Tỷ lệ Passed = Passed / (Passed + Failed).")
for c in range(1, 9):
    ws.cell(tot, c).border = BOX
    ws.cell(tot, c).alignment = CENTER if 3 <= c <= 7 else WRAP_TOP
# Tô đỏ ô Failed > 0 và ô Chưa điền > 0
ws.conditional_formatting.add(f"E{first}:E{tot}", CellIsRule(operator="greaterThan", formula=["0"], fill=PatternFill("solid", fgColor="FFFFC7CE")))
ws.conditional_formatting.add(f"G{first}:G{tot}", CellIsRule(operator="greaterThan", formula=["0"], fill=PatternFill("solid", fgColor="FFFFEB9C")))

# ---------- Sheet Bug report ----------
bug = wb.create_sheet("Bug report")
pa4 = openpyxl.load_workbook(os.path.join(INPUT, "FitHub-Test-Report-PA4.xlsx"))["Bug report"]
headers = [pa4.cell(1, c).value for c in range(1, 10)]
for c in range(1, 10):
    copy_style(pa4.cell(1, c), bug.cell(1, c))
    bug.cell(1, c, headers[c - 1])
    bug.cell(1, c).font = Font(bold=True, color="FFFFFFFF")
    bug.cell(1, c).fill, bug.cell(1, c).border, bug.cell(1, c).alignment = HEAD_FILL, BOX, CENTER
out = 2
for r in range(2, pa4.max_row + 1):
    bid = pa4.cell(r, 1).value
    if bid not in BUGS_FROM_PA4:
        continue
    upd = BUGS_FROM_PA4[bid]
    for c in range(1, 10):
        src_cell, dst = pa4.cell(r, c), bug.cell(out, c)
        copy_style(src_cell, dst)
        dst.value = src_cell.value
        dst.border = BOX
    bug.cell(out, headers.index("Status") + 1, upd["Status"])
    ci = headers.index("Comment") + 1
    bug.cell(out, ci, upd["Comment_prefix"] + (pa4.cell(r, ci).value or ""))
    bug.cell(out, headers.index("Date Reported") + 1).number_format = "dd/mm/yyyy"
    bug.row_dimensions[out].height = 330
    out += 1
for nb in NEW_BUGS:
    for c, h in enumerate(headers, 1):
        cell = bug.cell(out, c, nb.get(h))
        cell.border, cell.alignment = BOX, WRAP_TOP
        if h == "Date Reported":
            cell.number_format = "dd/mm/yyyy"
    bug.row_dimensions[out].height = 230
    out += 1
for col, w in zip("ABCDEFGHI", (15, 30, 70, 11, 10, 22, 14, 10, 70)):
    bug.column_dimensions[col].width = w
bug.freeze_panes = "A2"

wb.calculation.fullCalcOnLoad = True
wb.save(REPORT_FILE)
n = {s: sum(1 for x in cases if x[2] == s) for s in ("Passed", "Failed", "Not Run")}
print(f"Đã ghi {REPORT_FILE}: {len(cases)} ca ({n}), {out - 2} lỗi.")
