// Automated-Testing-Report-PA5.docx — theo cấu trúc 4 phần ở file 01, mục 2.4
const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType,
  AlignmentType, HeadingLevel, ImageRun, BorderStyle, LevelFormat, Footer, PageNumber,
} = require("docx");

const EV = path.join(__dirname, "..", "evidence");
const OUT = path.join(__dirname, "..", "Automated-Testing-Report-PA5.docx");
const FONT = "Arial";
const GREEN = "16A34A", DARK = "0F172A", GREY = "F1F5F9", LINE = "CBD5E1";
const W = 9638; // A4, lề 2 cm

const t = (text, o = {}) => new TextRun({ text, font: FONT, size: 22, ...o });
const p = (runs, o = {}) => new Paragraph({ children: Array.isArray(runs) ? runs : [t(runs)], spacing: { after: 100 }, ...o });
const h1 = (s) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: s })] });
const h2 = (s) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text: s })] });
const bullet = (runs) => new Paragraph({ numbering: { reference: "b", level: 0 }, children: Array.isArray(runs) ? runs : [t(runs)], spacing: { after: 60 } });
const num = (ref, runs) => new Paragraph({ numbering: { reference: ref, level: 0 }, children: Array.isArray(runs) ? runs : [t(runs)], spacing: { after: 60 } });
const border = { style: BorderStyle.SINGLE, size: 4, color: LINE };
const borders = { top: border, bottom: border, left: border, right: border };

function cell(content, w, o = {}) {
  const kids = (Array.isArray(content) ? content : [content]).map((c) =>
    c instanceof Paragraph ? c : new Paragraph({ children: [t(String(c), { size: 20, bold: o.bold, color: o.color })] }));
  return new TableCell({
    children: kids, width: { size: w, type: WidthType.DXA }, borders,
    shading: o.fill ? { type: ShadingType.CLEAR, color: "auto", fill: o.fill } : undefined,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
  });
}
function table(rows, widths, { header = true, keyCol = false } = {}) {
  return new Table({
    width: { size: widths.reduce((a, b) => a + b, 0), type: WidthType.DXA }, columnWidths: widths,
    rows: rows.map((r, i) => new TableRow({
      tableHeader: header && i === 0,
      children: r.map((c, j) => cell(c, widths[j], header && i === 0
        ? { bold: true, color: "FFFFFF", fill: DARK }
        : keyCol && j === 0 ? { bold: true, fill: GREY } : {})),
    })),
  });
}
function img(file, widthPx) {
  const buf = fs.readFileSync(path.join(EV, file));
  const isPng = file.endsWith(".png");
  const dim = isPng ? { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) } : jpgSize(buf);
  return new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 60 }, children: [new ImageRun({
    type: isPng ? "png" : "jpg", data: buf,
    transformation: { width: widthPx, height: Math.round(dim.h * widthPx / dim.w) },
    altText: { title: file, description: file, name: file } })] });
}
function jpgSize(b) {
  let i = 2;
  while (i < b.length) {
    const m = b[i + 1], len = b.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xc3) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
    i += 2 + len;
  }
  throw new Error("jpg size");
}
const caption = (s) => p([t(s, { size: 18, italics: true, color: "475569" })], { alignment: AlignmentType.CENTER, spacing: { after: 200 } });

// ----- Dữ liệu từng kịch bản (lấy từ script & log lần chạy 01:01:49) -----
const cases = [
  {
    id: "TC_AUTO_UC02_01", name: "Đăng nhập Admin hợp lệ", uc: "UC02 – Đăng nhập", dur: "7,785 s",
    pre: "Web Admin chạy tại http://127.0.0.1:5173/#/login; tài khoản seed admin@fithub.vn tồn tại và đang hoạt động.",
    steps: [
      "Open Browser + Navigate To Url: http://127.0.0.1:5173/#/login",
      "Set Text ô Email/SĐT (#admin-identifier): admin@fithub.vn",
      "Set Text ô Mật khẩu (#admin-password): mật khẩu demo lấy từ Profile/biến môi trường QA_PASSWORD (không ghi cứng)",
      "Click nút Đăng nhập (button[type=submit]); Wait nút Đăng xuất hiển thị",
      "Verify: nút Đăng xuất hiển thị; có tên \"Nguyễn Hữu Quyền\"; có menu Báo cáo vận hành (a[href=\"#/reports/operations\"]); URL không còn #/login",
      "Take Screenshot; Click Đăng xuất để dọn trạng thái; Close Browser",
    ],
    exp: "Đăng nhập thành công, vào khu quản trị (màn Hội viên), hiển thị tên Admin và menu Báo cáo vận hành.",
    act: "Đúng như mong đợi – mọi bước Verify đạt.", shot: "TC_AUTO_UC02_01.png",
  },
  {
    id: "TC_AUTO_UC02_02", name: "Đăng nhập sai thông tin bị từ chối", uc: "UC02 – Đăng nhập", dur: "4,959 s",
    pre: "Web Admin chạy tại /#/login. Dùng tài khoản không tồn tại để không cộng dồn số lần sai (hệ thống khóa tài khoản 15 phút sau 5 lần sai).",
    steps: [
      "Open Browser + Navigate To Url: http://127.0.0.1:5173/#/login",
      "Set Text ô Email/SĐT: khongtontai.qa@example.com",
      "Set Text ô Mật khẩu: SaiMatKhau!123",
      "Click nút Đăng nhập; Wait thông báo lỗi (#login-error) hiển thị",
      "Verify Element Text #login-error = \"Thông tin đăng nhập hoặc mật khẩu không chính xác.\"; URL vẫn ở #/login; không có nút Đăng xuất",
      "Take Screenshot; Close Browser",
    ],
    exp: "Hệ thống từ chối đăng nhập, hiện đúng thông báo lỗi, người dùng vẫn ở trang đăng nhập.",
    act: "Đúng như mong đợi – hiện đúng câu thông báo lỗi, không vào được hệ thống.", shot: "TC_AUTO_UC02_02.png",
  },
  {
    id: "TC_AUTO_UC17_01", name: "Xem báo cáo vận hành với khoảng ngày hợp lệ", uc: "UC17 – Báo cáo vận hành", dur: "8,793 s",
    pre: "Đăng nhập được bằng tài khoản Admin; CSDL có dữ liệu thu tiền/check-in.",
    steps: [
      "Đăng nhập Admin (các bước như TC_AUTO_UC02_01)",
      "Click menu Báo cáo vận hành; Wait tiêu đề \"Báo cáo vận hành\" và nút Áp dụng",
      "Nhập Từ ngày = 01/12/2026, Đến ngày = 10/12/2026; chọn Nhóm thời gian = Ngày (DAY)",
      "Click Áp dụng; Wait mục \"Thu tiền và hoạt động theo kỳ\"",
      "Verify: có \"Đã thu\" và \"Giờ cao điểm check-in\"; không có thông báo lỗi khoảng ngày; URL ở #/reports/operations",
      "Take Screenshot; Đăng xuất; Close Browser",
    ],
    exp: "Báo cáo hiển thị số liệu theo ngày của kỳ 01/12–10/12/2026, không có lỗi.",
    act: "Đúng như mong đợi – kỳ báo cáo 01/12/2026 – 10/12/2026, hiện Đã thu và bảng theo ngày.", shot: "TC_AUTO_UC17_01.png",
  },
  {
    id: "TC_AUTO_UC17_02", name: "Khoảng ngày ngược bị báo lỗi", uc: "UC17 – Báo cáo vận hành", dur: "8,209 s",
    pre: "Đăng nhập được bằng tài khoản Admin.",
    steps: [
      "Đăng nhập Admin và mở Báo cáo vận hành (như TC_AUTO_UC17_01)",
      "Nhập Từ ngày = 10/12/2026, Đến ngày = 01/12/2026 (Từ ngày > Đến ngày)",
      "Click Áp dụng; Wait thông báo lỗi khoảng ngày (.report-filters .report-error)",
      "Verify Element Text = \"Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc.\"; tiêu đề báo cáo vẫn hiển thị",
      "Take Screenshot; Đăng xuất; Close Browser",
    ],
    exp: "Hệ thống chặn khoảng ngày ngược và hiện đúng thông báo lỗi, không đổi kỳ báo cáo.",
    act: "Đúng như mong đợi – hiện đúng câu lỗi, kỳ báo cáo không bị thay đổi.", shot: "TC_AUTO_UC17_02.png",
  },
];

const children = [
  new Paragraph({ heading: HeadingLevel.TITLE, alignment: AlignmentType.CENTER, children: [new TextRun({ text: "BÁO CÁO KIỂM THỬ TỰ ĐỘNG – PA5" })] }),
  p([t("FitHub – Hệ thống Quản lý Phòng Gym & Trợ lý Tập luyện AI · Nhóm 13", { color: "475569" })], { alignment: AlignmentType.CENTER, spacing: { after: 300 } }),

  h1("1. Thông tin chung"),
  table([
    ["Mục", "Nội dung"],
    ["Công cụ", "Katalon Studio 11.8.0 (bản dùng thử Katalon Studio Enterprise)"],
    ["Project", "Katalon-FitHub-PA5 – Test Suite TS_PA5_FitHub_Web (4 Test Cases)"],
    ["Web Admin", "http://127.0.0.1:5173 (Vite, HashRouter)"],
    ["Backend API", "http://127.0.0.1:3000 (NestJS)"],
    ["Cơ sở dữ liệu", "PostgreSQL cục bộ 127.0.0.1:55432, CSDL fithub_test (dữ liệu seed)"],
    ["Trình duyệt", "Microsoft Edge Chromium 159.0.4402.55"],
    ["Hệ điều hành", "Windows 11 64-bit"],
    ["Mã nguồn kiểm thử", "Nhánh main, commit 5d28947 (10/12/2026)"],
    ["Người thực hiện", "Nguyễn Trần Minh Trí (QA) – MSSV 24120475"],
    ["Ngày thực hiện", "14/12/2026"],
  ], [2400, W - 2400], { keyCol: true }),
  p(""),
  p([t("Lý do chọn 2 UC: ", { bold: true }), t("UC02 (Đăng nhập) và UC17 (Báo cáo vận hành) là luồng Web thuần, đầu ra tất định, không phụ thuộc dịch vụ ngoài (khóa AI, VNPay), nên chạy lặp lại ổn định. Mỗi UC có 1 luồng đúng và 1 luồng lỗi; mọi kịch bản đều có bước Verify kết quả.")]),
  p([t("Bảo mật dữ liệu thử: ", { bold: true }), t("mật khẩu demo không ghi cứng trong script hay Profile; script đọc từ biến môi trường QA_PASSWORD khi chạy. Ca đăng nhập sai dùng tài khoản không tồn tại để không làm khóa tài khoản thật.")]),

  h1("2. Bảng tổng kết"),
  table([
    ["Tổng số UC", "Tổng số kịch bản", "Passed", "Failed", "Thời gian chạy Test Suite"],
    ["2 (UC02, UC17)", "4", "4", "0", "29,884 s"],
  ], [1900, 1900, 1500, 1500, W - 6800]),
  p(""),
  p([t("Lịch sử chạy Test Suite ngày 14/12/2026:", { bold: true })]),
  table([
    ["Lần", "Bắt đầu", "Trình duyệt", "Kết quả", "Ghi chú"],
    ["1", "00:59:18", "Chrome (mặc định)", "0/4 – lỗi môi trường", "SessionNotCreatedException: Katalon không mở được phiên Chrome trên máy (lỗi trình duyệt/driver, không phải lỗi ứng dụng). Chuyển sang Edge."],
    ["2", "01:00:28", "Edge Chromium", "4/4 Passed", "Lần chạy xanh thứ nhất"],
    ["3", "01:01:49", "Edge Chromium", "4/4 Passed", "Lần chạy xanh thứ hai liên tiếp – dùng làm minh chứng trong báo cáo"],
  ], [700, 1100, 1700, 1900, W - 5400]),

  h1("3. Chi tiết từng Test Case"),
];

cases.forEach((c, k) => {
  const ref = "s" + k;
  children.push(h2(`3.${k + 1}. ${c.id} – ${c.name}`));
  children.push(table([
    ["Thuộc tính", "Nội dung"],
    ["Test Case ID & Name", `${c.id} – ${c.name}`],
    ["Use Case", c.uc],
    ["Preconditions", c.pre],
    ["Test Script Steps", c.steps.map((s) => num(ref, [t(s, { size: 20 })]))],
    ["Expected Result", c.exp],
    ["Actual Result", c.act],
    ["Status", new Paragraph({ children: [t("Passed", { bold: true, color: GREEN, size: 20 }), t(`  (thời gian ${c.dur}, lần chạy 01:01:49)`, { size: 20 })] })],
  ], [2300, W - 2300], { keyCol: true }));
  children.push(img(c.shot, 560));
  children.push(caption(`Ảnh Katalon chụp (WebUI.takeScreenshot) ở bước Verify của ${c.id}`));
});

children.push(
  h1("4. Ảnh chụp tổng thể Test Suite"),
  img("katalon-logviewer-4of4.jpg", 620),
  caption("Log Viewer: TS_PA5_FitHub_Web – 4 Passed, 0 Failed, 0 Error (lần chạy 01:01:49)"),
  img("katalon-jobprogress-4of4.jpg", 520),
  caption("Job Progress: Executed 4/4 test case(s) – Result: 4 Passed, trình duyệt Edge Chromium"),
  p([t("Kết luận: ", { bold: true }), t("bộ kiểm thử tự động gồm 4 kịch bản cho UC02 và UC17 chạy xanh 4/4 trong 2 lần liên tiếp trên Edge Chromium. Report HTML/CSV/JUnit của Katalon nằm trong thư mục Reports/ của project.")]),
);

const numbering = { config: [
  { reference: "b", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 500, hanging: 260 } } } }] },
  ...cases.map((_, k) => ({ reference: "s" + k, levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 360, hanging: 300 } } } }] })),
] };

const doc = new Document({
  creator: "Nguyễn Trần Minh Trí", title: "Automated Testing Report PA5 – FitHub",
  styles: {
    default: { document: { run: { font: FONT, size: 22 } } },
    paragraphStyles: [
      { id: "Title", name: "Title", basedOn: "Normal", next: "Normal", run: { font: FONT, size: 36, bold: true, color: DARK }, paragraph: { spacing: { before: 0, after: 120 }, keepNext: true } },
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONT, size: 30, bold: true, color: DARK }, paragraph: { spacing: { before: 320, after: 140 }, keepNext: true, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONT, size: 24, bold: true, color: GREEN }, paragraph: { spacing: { before: 240, after: 100 }, keepNext: true, outlineLevel: 1 } },
    ],
  },
  numbering,
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [
      t("FitHub · Nhóm 13 · Automated Testing Report PA5 · Trang ", { size: 16, color: "64748B" }),
      new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 16, color: "64748B" })] })] }) },
    children,
  }],
});

Packer.toBuffer(doc).then((b) => { fs.writeFileSync(OUT, b); console.log("Wrote", OUT); });
