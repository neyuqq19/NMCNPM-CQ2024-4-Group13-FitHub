// FitHub-Group13-TestPlan-PA5.docx — chạy: node build_testplan.js
const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType,
  HeadingLevel, AlignmentType, LevelFormat, PageBreak, Footer, PageNumber, BorderStyle, TableOfContents,
} = require("docx");

const UCS = JSON.parse(fs.readFileSync(path.join(__dirname, "uc_list.json"), "utf8"));
const PA5_UC = new Set(["UC09", "UC11", "UC12", "UC14", "UC17", "UC18", "UC19"]);
const FONT = "Arial", DARK = "0F172A", GREEN = "047857", HEAD_FILL = "0F172A", ALT = "F1F5F9";
const PAGE_W = 11906 - 2 * 1300; // A4, lề 1300 DXA

const p = (text, opts = {}) => new Paragraph({ spacing: { after: 120 }, ...opts, children: runs(text) });
function runs(text) {
  if (Array.isArray(text)) return text.map((t) => (typeof t === "string" ? new TextRun(t) : new TextRun(t)));
  return [new TextRun(text)];
}
const h1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)] });
const h2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] });
const bullet = (t) => new Paragraph({ numbering: { reference: "bul", level: 0 }, spacing: { after: 60 }, children: runs(t) });

function table(headers, rows, widthsPct) {
  const widths = widthsPct.map((w) => Math.round((PAGE_W * w) / 100));
  widths[widths.length - 1] = PAGE_W - widths.slice(0, -1).reduce((a, b) => a + b, 0);
  const border = { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" };
  const borders = { top: border, bottom: border, left: border, right: border };
  const cell = (text, i, header, alt) => new TableCell({
    width: { size: widths[i], type: WidthType.DXA },
    borders,
    shading: header ? { type: ShadingType.CLEAR, fill: HEAD_FILL, color: "auto" } : alt ? { type: ShadingType.CLEAR, fill: ALT, color: "auto" } : undefined,
    margins: { top: 60, bottom: 60, left: 90, right: 90 },
    children: String(text).split("\n").map((line) => new Paragraph({ children: [new TextRun({ text: line, bold: header, color: header ? "FFFFFF" : DARK, size: 19 })] })),
  });
  return new Table({
    width: { size: PAGE_W, type: WidthType.DXA },
    columnWidths: widths,
    rows: [
      new TableRow({ tableHeader: true, children: headers.map((h, i) => cell(h, i, true)) }),
      ...rows.map((r, ri) => new TableRow({ children: r.map((c, i) => cell(c, i, false, ri % 2 === 1)) })),
    ],
  });
}
const gap = () => new Paragraph({ spacing: { after: 120 }, children: [] });

// ---------------- Nội dung
const cover = [
  new Paragraph({ spacing: { before: 2400, after: 200 }, children: [new TextRun({ text: "KẾ HOẠCH KIỂM THỬ PHẦN MỀM", bold: true, size: 44, color: DARK })] }),
  new Paragraph({ spacing: { after: 600 }, children: [new TextRun({ text: "FitHub – Hệ thống quản lý phòng gym · Giai đoạn PA5", size: 28, color: GREEN })] }),
  p([{ text: "Môn: ", bold: true }, "Nhập môn Công nghệ phần mềm – lớp CQ2024/4"]),
  p([{ text: "Nhóm: ", bold: true }, "13"]),
  p([{ text: "Người lập: ", bold: true }, "Nguyễn Trần Minh Trí (24120475) – QA"]),
  p([{ text: "Phiên bản: ", bold: true }, "1.0 – 12/12/2026"]),
  gap(),
  table(["Phiên bản", "Ngày", "Người thực hiện", "Nội dung"], [
    ["1.0", "12/12/2026", "Nguyễn Trần Minh Trí", "Lập kế hoạch kiểm thử PA5: 19 UC, 98 ca, 3 đợt chạy, 4 lỗi, kiểm thử tự động Katalon"],
  ], [14, 16, 26, 44]),
  new Paragraph({ children: [new PageBreak()] }),
  new Paragraph({ spacing: { after: 200 }, children: [new TextRun({ text: "Mục lục", bold: true, size: 32, color: DARK })] }),
  new TableOfContents("Mục lục", { hyperlink: true, headingStyleRange: "1-2" }),
  new Paragraph({ children: [new PageBreak()] }),
];

const body = [
  h1("1. Giới thiệu"),
  h2("1.1. Mục đích"),
  p("Tài liệu mô tả phạm vi, chiến lược, môi trường, lịch trình, nhân sự, tiêu chí đạt và cách quản lý lỗi cho hoạt động kiểm thử hệ thống FitHub ở giai đoạn PA5, bao gồm cả kiểm thử thủ công (mục b) và kiểm thử tự động (mục c)."),
  h2("1.2. Tài liệu tham chiếu"),
  bullet("Đặc tả use case FitHub (19 UC) và hợp đồng API (api-contracts/) của nhóm."),
  bullet("PA5-FitHub-Test-Cases.xlsx – danh sách 98 ca kiểm thử và kết quả thực thi."),
  bullet("PA5-FitHub-Test-Report.xlsx – tổng kết theo UC và danh sách lỗi."),
  bullet("SCRUM-117-TEST-REPORT.md – tóm tắt kỹ thuật các đợt chạy và minh chứng (evidence/)."),
  bullet("Automated-Testing-Report-PA5.docx – báo cáo kiểm thử tự động."),

  h1("2. Phạm vi kiểm thử"),
  h2("2.1. Trong phạm vi"),
  p("Toàn bộ 19 use case của hệ thống: 12 UC hoàn thành ở PA4 (kiểm thử hồi quy) và 7 UC mới của PA5. Mỗi UC có ít nhất 3 ca, tổng cộng 98 ca."),
  table(["UC", "Tên use case", "Giai đoạn", "Số ca"],
    UCS.map(([id, name, n]) => [id, name, PA5_UC.has(id) ? "PA5 (mới)" : "PA4 (hồi quy)", String(n)])
      .concat([["", "Tổng cộng", "19 UC", String(UCS.reduce((a, u) => a + u[2], 0))]]),
    [10, 56, 20, 14]),
  gap(),
  h2("2.2. Ngoài phạm vi"),
  bullet("Kiểm thử hiệu năng, tải và bảo mật chuyên sâu (penetration test)."),
  bullet("Giao dịch VNPay thật trên môi trường production – chỉ kiểm luồng ở chế độ sandbox/mô phỏng."),
  bullet("Gọi Gemini thật cho toàn bộ ca AI – dùng chế độ FAKE, trừ ca kiểm lỗi 503 AI_UNAVAILABLE."),
  bullet("Gửi thông báo đẩy thật tới thiết bị – dùng pushMode=SIMULATED."),
  bullet("Ứng dụng di động bản build native (APK/IPA) – kiểm qua Mobile Expo Web."),

  h1("3. Chiến lược kiểm thử"),
  h2("3.1. Phương pháp grey-box"),
  p("Mỗi ca kiểm thử kiểm tra đồng thời 3 lớp, nhờ đó phát hiện được cả lỗi mà giao diện không thể hiện (ví dụ phản hồi lỗi thiếu fieldErrors):"),
  table(["Lớp", "Cách kiểm", "Kết quả cần khớp"], [
    ["API", "Gọi REST endpoint theo hợp đồng API", "Mã HTTP, code lỗi, fieldErrors, dữ liệu trả về"],
    ["Cơ sở dữ liệu", "Truy vấn qua Prisma trên fithub_test sau thao tác", "Bản ghi được tạo/sửa đúng, không sinh dữ liệu thừa"],
    ["Giao diện", "Chụp màn hình bằng Playwright", "Hiển thị đúng dữ liệu, thông báo lỗi tiếng Việt"],
  ], [18, 42, 40]),
  gap(),
  h2("3.2. Loại kiểm thử"),
  bullet([{ text: "Chức năng: ", bold: true }, "luồng chính của từng UC theo đặc tả."]),
  bullet([{ text: "Kiểm tra dữ liệu đầu vào (negative): ", bold: true }, "thiếu trường, sai định dạng, giá trị biên; mong đợi 400 VALIDATION_ERROR kèm fieldErrors."]),
  bullet([{ text: "Phân quyền: ", bold: true }, "vai trò ADMIN/TRAINER/MEMBER, nền tảng WEB/MOBILE (ví dụ hội viên đăng nhập Web nhận 403 PLATFORM_FORBIDDEN)."]),
  bullet([{ text: "Hồi quy: ", bold: true }, "chạy lại 12 UC PA4 trên build tích hợp PA5."]),
  bullet([{ text: "Retest: ", bold: true }, "chạy lại đúng bước tái hiện của lỗi trên build đã sửa trước khi đóng lỗi."]),
  bullet([{ text: "Kiểm thử tự động giao diện: ", bold: true }, "4 kịch bản Katalon cho UC02 và UC17 (mục 9)."]),
  h2("3.3. Dữ liệu kiểm thử"),
  bullet("Dùng 7 tài khoản seed (Admin, PT, hội viên) với mật khẩu demo lấy từ biến môi trường, không ghi vào tài liệu hay script."),
  bullet("Dữ liệu phát sinh khi test đặt tiền tố qa-pa5-<uc>- để nhận biết và dọn dẹp, không làm hỏng tài khoản seed."),
  bullet("Minh chứng che mật khẩu, OTP, token và mã QR bằng ***."),

  h1("4. Môi trường kiểm thử"),
  table(["Thành phần", "Cấu hình"], [
    ["Mã nguồn", "Nhánh main của repo nhóm, ghi rõ commit của từng đợt chạy"],
    ["Backend API", "NestJS chạy bằng tsx (npm run dev:api), cổng 3000"],
    ["Đồng hồ", "tools/qa-clock.mjs cố định thời gian để ca phụ thuộc ngày giờ chạy lặp lại được"],
    ["Cơ sở dữ liệu", "PostgreSQL riêng fithub_test (cô lập với dữ liệu demo), migrate bằng Prisma"],
    ["Web Admin/PT", "Vite React (HashRouter) tại http://127.0.0.1:5173, ảnh chụp 1280×960"],
    ["Mobile", "Expo Web, ảnh chụp 390×844"],
    ["Thông báo đẩy", "pushMode=SIMULATED"],
    ["AI", "AI_PROVIDER_MODE=FAKE; riêng ca 503 AI_UNAVAILABLE dùng mode GEMINI"],
    ["Trình duyệt", "Microsoft Edge (Chromium)"],
    ["Công cụ", "Playwright (chụp UI), Node.js script (API/DB), Katalon (tự động hóa), Excel (quản lý ca và lỗi)"],
  ], [24, 76]),

  h1("5. Tiêu chí kiểm thử"),
  h2("5.1. Tiêu chí bắt đầu"),
  bullet("Build tích hợp đã merge vào main, API khởi động thành công và /api/health trả 200."),
  bullet("Database fithub_test đã chạy đủ migration và seed."),
  bullet("Ca kiểm thử đã được viết, có bước thực hiện và kết quả mong đợi rõ ràng."),
  h2("5.2. Tiêu chí tạm dừng / tiếp tục"),
  bullet("Tạm dừng khi API không khởi động được hoặc lỗi chặn làm hơn 30% ca của một UC không chạy được."),
  bullet("Tiếp tục khi lỗi chặn đã được sửa và build mới vượt qua tiêu chí bắt đầu."),
  h2("5.3. Tiêu chí kết thúc"),
  bullet("100% ca trong phạm vi đã được thực thi (không còn ca Not Run)."),
  bullet("Không còn lỗi mức High/Critical ở trạng thái Open; mọi lỗi đã sửa đều retest đạt và chuyển Closed."),
  bullet("4/4 kịch bản tự động Passed, chạy Test Suite 2 lần liên tiếp đều xanh."),

  h1("6. Lịch trình và mốc kiểm thử"),
  table(["Đợt / mốc", "Build", "Thời gian", "Nội dung"], [
    ["Đợt 1", "965648d", "08/12/2026", "Hồi quy 60 ca 12 UC PA4, retest BUG-UC05-002, dựng 38 ca cho 7 UC PA5; phát hiện BUG-PA5-UC02-001, BUG-PA5-UC16-001"],
    ["Đợt 2", "5cf1e8f", "10/12/2026", "Chạy đủ 38 ca 7 UC PA5, bổ sung 37 ảnh UI cho 19/19 UC"],
    ["Retest", "7f2ed1a", "10/12/2026", "Retest 22 ca liên quan 4 lỗi sau khi sửa: 22/22 Passed, đóng 4/4 lỗi"],
    ["Kiểm tra lại", "5d28947", "12/12/2026", "Kiểm lại BUG-PA5-UC02-001, BUG-UC05-002, BUG-PA5-UC16-001 trên main mới nhất: vẫn đạt"],
    ["Tự động hóa", "main", "12/12 – 14/12/2026", "Dựng và chạy 4 kịch bản Katalon, viết Automated-Testing-Report-PA5.docx"],
  ], [15, 13, 18, 54]),

  h1("7. Nhân sự và trách nhiệm"),
  table(["Thành viên", "MSSV", "Vai trò trong kiểm thử"], [
    ["Nguyễn Trần Minh Trí", "24120475", "QA chính: lập kế hoạch, viết và chạy ca kiểm thử, báo lỗi, retest, kiểm thử tự động Katalon, báo cáo"],
    ["Nguyễn Hữu Quyền", "24120424", "PM: điều phối, chạy bổ sung đợt 2, sửa 4 lỗi QA, đóng gói bài nộp"],
    ["Trương Minh Quang", "24120464", "Implementer: hỗ trợ sửa lỗi backend (UC12, UC14, UC18, UC19)"],
    ["Trịnh Văn Hợp", "24120443", "Designer/BE: chuẩn bị môi trường demo, hỗ trợ sửa lỗi UC09, UC11, UC17"],
    ["Võ Nhật Liệu", "24120448", "BA/FE: xác nhận yêu cầu, hỗ trợ sửa lỗi giao diện UC09, UC11, UC18"],
  ], [28, 14, 58]),

  h1("8. Quản lý lỗi"),
  h2("8.1. Vòng đời lỗi"),
  p("Open → Fixed (dev sửa, ghi commit) → Retest (QA chạy lại đúng bước tái hiện) → Closed nếu đạt, hoặc Reopen nếu chưa đạt. Lỗi chỉ được đóng khi retest đạt trên build đã sửa."),
  h2("8.2. Mức độ nghiêm trọng"),
  table(["Mức", "Ý nghĩa"], [
    ["Critical", "Sập hệ thống, mất dữ liệu, lộ thông tin nhạy cảm"],
    ["High", "Sai nghiệp vụ chính hoặc trả lỗi 500 ở luồng phổ biến"],
    ["Medium", "Sai mã lỗi/thông báo so với hợp đồng API, luồng phụ sai"],
    ["Low", "Lỗi hiển thị, chính tả, không ảnh hưởng nghiệp vụ"],
  ], [20, 80]),
  gap(),
  h2("8.3. Lỗi phát hiện ở PA5"),
  table(["Mã lỗi", "UC", "Hiện tượng", "Cách sửa (build 7f2ed1a)", "Trạng thái"], [
    ["BUG-UC05-002", "UC05", "Xác nhận thanh toán thiếu trường trả 400 nhưng không có fieldErrors", "createDtoValidationPipe chuẩn hóa VALIDATION_ERROR + fieldErrors", "Closed"],
    ["BUG-PA5-UC02-001", "UC02", "Khi API chạy bằng tsx: đăng nhập thiếu trường trả 500, deviceId sai định dạng vẫn đăng nhập được", "Áp createDtoValidationPipe cho POST /api/auth/login", "Closed"],
    ["BUG-PA5-UC16-001", "UC16", "Đăng ký thiết bị với platform sai trả INVALID_PLATFORM thay vì VALIDATION_ERROR", "notifications.service.ts trả VALIDATION_ERROR + fieldErrors.platform", "Closed"],
    ["BUG-PA5-UC14-001", "UC14", "Lệch múi giờ: buổi tập ngày đầu kỳ bị tính vào kỷ lục trước kỳ nên PR ngày đó không được ghi nhận", "Ép ${from}::date tại progress.service.ts:239", "Closed"],
  ], [23, 8, 29, 28, 12]),

  h1("9. Kiểm thử tự động"),
  p("Chọn 2 UC Web không phụ thuộc dịch vụ ngoài (AI key, VNPay) để kịch bản chạy lặp lại ổn định. Mỗi UC gồm 1 luồng đúng và 1 luồng lỗi; mọi kịch bản đều có bước Verify kết quả."),
  table(["Mã", "UC", "Kịch bản", "Kết quả mong đợi (Verify)"], [
    ["TC_AUTO_UC02_01", "UC02", "Admin đăng nhập hợp lệ", "Có nút Đăng xuất, tên Admin, menu Báo cáo vận hành; rời #/login"],
    ["TC_AUTO_UC02_02", "UC02", "Đăng nhập sai mật khẩu (tài khoản không tồn tại, tránh khóa tài khoản thật)", "Hiện \"Thông tin đăng nhập hoặc mật khẩu không chính xác.\", vẫn ở #/login"],
    ["TC_AUTO_UC17_01", "UC17", "Báo cáo 01/12–10/12/2026, nhóm theo Ngày", "Hiện Đã thu, Thu tiền và hoạt động theo kỳ, Giờ cao điểm check-in; không báo lỗi"],
    ["TC_AUTO_UC17_02", "UC17", "Từ ngày 10/12 lớn hơn Đến ngày 01/12", "Hiện \"Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc.\"; trang giữ số liệu"],
  ], [20, 9, 33, 38]),
  gap(),
  bullet("Project Katalon-FitHub-PA5, Test Suite TS_PA5_FitHub_Web; selector ổn định theo id/class; mật khẩu demo đọc từ biến môi trường QA_PASSWORD, không ghi trong script hay profile."),
  bullet("Tiêu chí đạt: 4/4 Passed, chạy suite 2 lần liên tiếp đều xanh."),
  bullet("Kết quả thực tế 14/12/2026: Katalon Studio 11.8.0 trên Edge Chromium, 2 lần chạy liên tiếp (01:00:28 và 01:01:49) đều 4/4 Passed. Chi tiết và ảnh Log Viewer ở Automated-Testing-Report-PA5.docx."),

  h1("10. Rủi ro và biện pháp giảm thiểu"),
  table(["Rủi ro", "Ảnh hưởng", "Biện pháp"], [
    ["Ca phụ thuộc ngày giờ cho kết quả khác nhau mỗi lần chạy", "Kết quả không lặp lại", "Cố định đồng hồ bằng qa-clock.mjs; kiểm múi giờ Asia/Ho_Chi_Minh"],
    ["Dịch vụ ngoài (Gemini, VNPay, push) không ổn định", "Ca fail không do lỗi hệ thống", "Dùng chế độ FAKE/SIMULATED/sandbox; chỉ ca 503 gọi Gemini"],
    ["Chạy test làm hỏng dữ liệu demo", "Demo 19/12 sai dữ liệu", "Database riêng fithub_test, fixture có tiền tố qa-pa5-, dọn sau khi chạy"],
    ["Kịch bản sai mật khẩu khóa tài khoản Admin (5 lần sai khóa 15 phút)", "Kịch bản đăng nhập đúng tự fail", "Ca sai mật khẩu dùng tài khoản không tồn tại"],
    ["Katalon Studio bắt đăng nhập bằng email công việc", "Không chạy được kịch bản trên Studio", "Đã xử lý: đăng nhập được Katalon Studio ngày 14/12; dự phòng Katalon Recorder với cùng 4 kịch bản"],
    ["Katalon không mở được phiên Chrome (SessionNotCreated)", "Suite báo lỗi môi trường, không phải lỗi ứng dụng", "Chạy bằng Edge Chromium"],
    ["Code thay đổi sau khi đã test", "Kết quả cũ không còn đúng", "Ghi commit cho từng đợt; kiểm lại trên main mới nhất trước khi nộp"],
  ], [34, 24, 42]),

  h1("11. Sản phẩm bàn giao"),
  table(["Sản phẩm", "Mô tả"], [
    ["FitHub-Group13-TestPlan-PA5.docx", "Tài liệu này"],
    ["PA5-FitHub-Test-Cases.xlsx", "98 ca kiểm thử, bước thực hiện, kết quả thực tế, trạng thái"],
    ["PA5-FitHub-Test-Report.xlsx", "Tổng kết 19 UC và danh sách lỗi"],
    ["evidence/", "Phản hồi API/DB đã che thông tin nhạy cảm và 37 ảnh UI"],
    ["Katalon-FitHub-PA5/", "Project kiểm thử tự động 4 kịch bản"],
    ["Automated-Testing-Report-PA5.docx", "Báo cáo kiểm thử tự động"],
  ], [40, 60]),

  h1("12. Tổng hợp kết quả"),
  table(["Chỉ số", "Giá trị"], [
    ["Số use case kiểm thử", "19/19"],
    ["Số ca kiểm thử", "98"],
    ["Passed", "98 (100%)"],
    ["Failed", "0"],
    ["Not Run", "0"],
    ["Lỗi phát hiện / đã đóng", "4 / 4"],
    ["Retest sau sửa lỗi", "22/22 Passed (build 7f2ed1a)"],
  ], [50, 50]),
];

const doc = new Document({
  creator: "Nguyễn Trần Minh Trí",
  title: "FitHub Group 13 – Test Plan PA5",
  features: { updateFields: true },
  styles: {
    default: { document: { run: { font: FONT, size: 22, color: DARK } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 30, bold: true, color: DARK }, paragraph: { spacing: { before: 320, after: 140 }, keepNext: true, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 24, bold: true, color: GREEN }, paragraph: { spacing: { before: 200, after: 100 }, keepNext: true, outlineLevel: 1 } },
    ],
  },
  numbering: { config: [{ reference: "bul", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } }] }] },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1300, bottom: 1300, left: 1300, right: 1300 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [
      new TextRun({ text: "FitHub · Nhóm 13 · Test Plan PA5 · Trang ", size: 18, color: "64748B" }),
      new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "64748B" }),
    ] })] }) },
    children: [...cover, ...body],
  }],
});

const out = path.join(__dirname, "..", "FitHub-Group13-TestPlan-PA5.docx");
Packer.toBuffer(doc).then((buf) => { fs.writeFileSync(out, buf); console.log("Wrote", out); });
