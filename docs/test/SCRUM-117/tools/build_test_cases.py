"""Dựng khung PA5-FitHub-Test-Cases.xlsx (Việc 1, SCRUM-117).

Chỉ chạy MỘT LẦN để tạo khung: file sau đó được điền tay/bằng script chạy ca.
Không ghi đè file đã có trừ khi truyền --force.

Nguồn:
- Định dạng: _input/UC03-Test-cases.xlsx (bản PA4 dựng từ template v1.1 khi còn sạch;
  template trên Drive đã bị ghi đè dữ liệu UC05 nên không dùng làm gốc).
- 24 ca PA4: _input/UC03|UC05|UC08-Test-cases.xlsx (nghiệm thu 22/11/2026, build 6305e35).
"""
import os
import sys
from copy import copy as _copy

import openpyxl
from openpyxl.formatting.rule import CellIsRule
from openpyxl.styles import Alignment, PatternFill
from openpyxl.worksheet.datavalidation import DataValidation

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pa5_common import CASES_FILE, INPUT, STATUSES, UCS, copy_style  # noqa: E402

sys.stdout.reconfigure(encoding="utf-8")

if os.path.exists(CASES_FILE) and "--force" not in sys.argv:
    sys.exit(f"Đã có {CASES_FILE}; không ghi đè (dùng --force nếu thật sự muốn dựng lại).")

PA4_NOTE = ("Kết quả PA4 (nghiệm thu 22/11/2026, build 6305e35), chép nguyên văn; "
            "sẽ chạy lại trên build PA5 ở Việc 2 và thay Actual Result/Tested Date.")

src = {uc: openpyxl.load_workbook(os.path.join(INPUT, f"{uc}-Test-cases.xlsx"))
       for uc in ("UC03", "UC05", "UC08")}

wb = openpyxl.load_workbook(os.path.join(INPUT, "UC03-Test-cases.xlsx"))

# ---------- Sheet Features ----------
fs = wb["Features"]
fs["A1"] = "Project: FitHub (NMCNPM-CQ2024-4)"
fs["A2"] = "Team: 13"
style_snap = [(c.font, c.fill, c.border, c.alignment) for c in (fs.cell(6, k) for k in range(1, 5))]

for r in range(6, fs.max_row + 1):
    for c in range(1, 5):
        fs.cell(r, c).value = None

for i, (uc, name, desc, phase, n) in enumerate(UCS):
    r = 6 + i
    if name is None:
        f = src[uc]["Features"]
        name, desc = f["B6"].value, f["C6"].value
        remark = f"Nhóm PA4 · {n} ca chép từ nghiệm thu PA4 (build 6305e35); chạy lại ở đợt PA5."
    elif phase == "PA4":
        remark = f"Nhóm PA4 · {n} ca, thiết kế và chạy ở đợt 1 PA5 (Việc 3)."
    else:
        remark = f"Nhóm PA5 · dự kiến {n} ca; viết khung trước (Not Run), chạy khi dev bàn giao."
    for c, v in enumerate((uc, name, desc, remark), start=1):
        cell = fs.cell(r, c, v)
        font, fill, border, align = style_snap[c - 1]
        cell.font, cell.fill, cell.border = _copy(font), _copy(fill), _copy(border)
        cell.alignment = _copy(align)
        cell.alignment = Alignment(horizontal=align.horizontal, wrap_text=True, vertical="top")

# ---------- Sheet Test cases ----------
ws = wb["Test cases"]
group_style = [_copy(ws.cell(2, c)._style) for c in range(1, 11)]
for r in range(2, ws.max_row + 1):
    ws.row_dimensions[r].height = None
    for c in range(1, 11):
        cell = ws.cell(r, c)
        cell.value = None
        cell.hyperlink = None
ws.delete_rows(2, ws.max_row)

row = 2
for uc, name, *_ in UCS:
    if name is None:
        name = src[uc]["Features"]["B6"].value
    num = int(uc[2:])
    for c in range(1, 11):
        ws.cell(row, c)._style = _copy(group_style[c - 1])
    ws.cell(row, 1, f"Function {num:02d}: {name}")
    row += 1
    if uc not in src:
        continue
    s = src[uc]["Test cases"]
    for sr in range(3, s.max_row + 1):
        if not s.cell(sr, 2).value:
            continue
        for c in range(1, 11):
            sc, dc = s.cell(sr, c), ws.cell(row, c)
            dc.value = sc.value
            copy_style(sc, dc)
            if sc.hyperlink:
                dc.hyperlink = sc.hyperlink.target.replace("../../evidence/", "evidence/")
        if ws.cell(row, 7).value == "Pass":
            ws.cell(row, 7).value = "Passed"
        elif ws.cell(row, 7).value == "Fail":
            ws.cell(row, 7).value = "Failed"
        ws.cell(row, 10).value = PA4_NOTE + "\n" + (ws.cell(row, 10).value or "")
        row += 1

# Chỉ cho chọn Passed / Failed / Not Run ở cột Status, tô màu theo trạng thái
dv = DataValidation(type="list", formula1='"' + ",".join(STATUSES) + '"', allow_blank=True,
                    showErrorMessage=True, errorTitle="Status",
                    error="Chỉ dùng Passed, Failed (hoặc Not Run cho UC PA5 chưa có API).")
ws.add_data_validation(dv)
dv.add("G3:G1000")
for val, color in (("Passed", "FFC6EFCE"), ("Failed", "FFFFC7CE"), ("Not Run", "FFEDEDED")):
    ws.conditional_formatting.add(
        "G3:G1000", CellIsRule(operator="equal", formula=[f'"{val}"'],
                               fill=PatternFill("solid", fgColor=color)))

wb.save(CASES_FILE)
print("Đã ghi", CASES_FILE, "— dòng cuối:", row - 1)
