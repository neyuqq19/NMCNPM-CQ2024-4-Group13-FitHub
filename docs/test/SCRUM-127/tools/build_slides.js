// Slide 11–14 (Trí) — Kiểm thử phần mềm PA5 FitHub. Chạy: node build_slides.js
const pptxgen = require("pptxgenjs");
const path = require("path");
const IMG = (f) => path.join(__dirname, "img", f);

const pres = new pptxgen();
pres.layout = "LAYOUT_16x9"; // 10 x 5.625
pres.title = "FitHub PA5 – Kiểm thử phần mềm (Slide 11–14)";
pres.author = "Nhóm 13";
pres.theme = { headFontFace: "Arial", bodyFontFace: "Arial" };

const G = "10B981", GD = "047857", DK = "0F172A", MUTED = "64748B", TINT = "ECFDF5", LINE = "E2E8F0", WHITE = "FFFFFF", RED = "B42318";

pres.defineSlideMaster({
  title: "CONTENT",
  background: { color: WHITE },
  objects: [
    { text: { text: "FitHub · Nhóm 13 · PA5", options: { x: 0.5, y: 5.2, w: 4, h: 0.3, fontSize: 10, color: MUTED, isTextBox: true } } },
  ],
});

function header(s, kicker, title) {
  const no = kicker.match(/SLIDE (\d+)/)[1];
  s.addText(no, { x: 8.9, y: 5.2, w: 0.6, h: 0.3, fontSize: 10, color: MUTED, align: "right", margin: 0, isTextBox: true });
  s.addText(kicker, { x: 0.5, y: 0.3, w: 9, h: 0.3, fontSize: 12, bold: true, color: GD, margin: 0, isTextBox: true, charSpacing: 1 });
  s.addText(title, { x: 0.5, y: 0.58, w: 9, h: 0.6, fontSize: 28, bold: true, color: DK, margin: 0, isTextBox: true });
}
function card(s, x, y, w, h, fill = TINT) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, fill: { color: fill }, line: { color: fill }, rectRadius: 0.12 });
}
function stat(s, x, y, w, num, label, color = DK) {
  s.addText(num, { x, y, w, h: 0.62, fontSize: 36, bold: true, color, margin: 0, isTextBox: true });
  s.addText(label, { x, y: y + 0.62, w, h: 0.35, fontSize: 12, color: MUTED, margin: 0, isTextBox: true });
}

// ---------------- Slide 11
{
  const s = pres.addSlide({ masterName: "CONTENT" });
  header(s, "SLIDE 11 · KẾ HOẠCH KIỂM THỬ", "Môi trường & kế hoạch kiểm thử");
  const stats = [["19/19", "Use Case được kiểm thử"], ["≥ 3", "ca kiểm thử mỗi UC"], ["3", "đợt chạy trên 3 build"]];
  stats.forEach(([n, l], i) => { card(s, 0.5, 1.45 + i * 1.18, 2.7, 1.02); stat(s, 0.75, 1.5 + i * 1.18, 2.3, n, l, i === 0 ? GD : DK); });

  s.addText("Quy trình grey-box: mỗi ca kiểm tra cả 3 lớp", { x: 3.6, y: 1.45, w: 5.9, h: 0.35, fontSize: 15, bold: true, color: DK, margin: 0, isTextBox: true });
  const steps = [
    ["1", "API", "Gọi REST, so mã HTTP, code lỗi, fieldErrors"],
    ["2", "DB", "Đối chiếu bản ghi qua Prisma trên fithub_test"],
    ["3", "UI", "Chụp màn hình Playwright: Web 1280×960, Mobile 390×844"],
  ];
  steps.forEach(([n, t, d], i) => {
    const y = 1.92 + i * 0.68;
    s.addShape(pres.shapes.OVAL, { x: 3.6, y, w: 0.48, h: 0.48, fill: { color: G }, line: { color: G } });
    s.addText(n, { x: 3.6, y, w: 0.48, h: 0.48, fontSize: 16, bold: true, color: WHITE, align: "center", valign: "middle", margin: 0, isTextBox: true });
    s.addText([{ text: t + "  ", options: { bold: true, color: DK } }, { text: d, options: { color: "334155" } }],
      { x: 4.25, y, w: 5.25, h: 0.48, fontSize: 14, valign: "middle", margin: 0, isTextBox: true });
  });
  card(s, 3.6, 4.0, 5.9, 0.98, "F8FAFC");
  s.addText([
    { text: "Môi trường cô lập: ", options: { bold: true } },
    { text: "PostgreSQL fithub_test, API tsx + tools/qa-clock.mjs (cố định thời gian), pushMode=SIMULATED, AI_PROVIDER_MODE=FAKE (riêng ca 503 dùng GEMINI)." },
  ], { x: 3.8, y: 4.06, w: 5.5, h: 0.86, fontSize: 13, color: "334155", valign: "middle", margin: 0, isTextBox: true });
  s.addNotes("Mục tiêu: phủ 19/19 UC, mỗi UC ít nhất 3 ca. Mọi ca chạy trên DB riêng fithub_test, không đụng dữ liệu demo. qa-clock.mjs giữ thời gian cố định để các ca phụ thuộc ngày giờ chạy lặp lại được. Mỗi ca kiểm cả API, dữ liệu trong DB và giao diện.");
}

// ---------------- Slide 12
{
  const s = pres.addSlide({ masterName: "CONTENT" });
  header(s, "SLIDE 12 · MỤC b – KIỂM THỬ THỦ CÔNG", "Kết quả kiểm thử thủ công");
  const st = [["98", "ca · 19 UC", DK], ["98", "Passed (100%)", GD], ["0", "Failed", DK], ["0", "Not Run", DK]];
  st.forEach(([n, l, c], i) => {
    const x = 0.5 + (i % 2) * 1.75, y = 1.45 + Math.floor(i / 2) * 1.2;
    card(s, x, y, 1.6, 1.05, i === 1 ? TINT : "F8FAFC");
    stat(s, x + 0.18, y + 0.05, 1.35, n, l, c);
  });
  s.addText("37 ảnh UI thực tế làm minh chứng; 4/4 lỗi đã sửa và đóng.", { x: 0.5, y: 3.95, w: 3.35, h: 0.8, fontSize: 13, color: "334155", margin: 0, isTextBox: true });
  s.addImage({ path: IMG("uc17-report.png"), x: 4.1, y: 1.45, w: 3.75, h: 2.81, altText: "Màn hình Báo cáo vận hành (UC17) trên Web Admin" });
  s.addText("Web – UC17 Báo cáo vận hành", { x: 4.1, y: 4.32, w: 3.75, h: 0.25, fontSize: 10, color: MUTED, margin: 0, isTextBox: true, italic: true });
  s.addImage({ path: IMG("m-uc14-progress.png"), x: 8.1, y: 1.45, w: 1.4, h: 3.03, altText: "Màn hình Tiến độ sức mạnh (UC14) trên Mobile" });
  s.addText("Mobile – UC14 Tiến độ", { x: 7.9, y: 4.55, w: 1.8, h: 0.25, fontSize: 10, color: MUTED, margin: 0, isTextBox: true, italic: true, align: "center" });
  s.addNotes("Số liệu theo 2 file Excel nhóm chốt (PA5-FitHub-Test-Cases.xlsx, PA5-FitHub-Test-Report.xlsx): 98 ca, 98 Passed, 0 Failed, 0 Not Run. Kiểm thử qua 3 mốc: 965648d (08/12), 5cf1e8f (10/12) và retest trên 7f2ed1a (10/12). Ảnh: Web UC17 (1280×960) và Mobile UC14 (390×844).");
}

// ---------------- Slide 13
{
  const s = pres.addSlide({ masterName: "CONTENT" });
  header(s, "SLIDE 13 · MỤC c – KIỂM THỬ TỰ ĐỘNG", "Kiểm thử tự động với Katalon");
  const rows = [
    ["TC_AUTO_UC02_01", "UC02", "Admin đăng nhập hợp lệ → vào khu quản trị"],
    ["TC_AUTO_UC02_02", "UC02", "Sai mật khẩu → báo lỗi, ở lại trang đăng nhập"],
    ["TC_AUTO_UC17_01", "UC17", "Khoảng ngày hợp lệ → hiện số liệu báo cáo"],
    ["TC_AUTO_UC17_02", "UC17", "Từ ngày > Đến ngày → báo lỗi kiểm tra"],
  ];
  const hdr = { bold: true, color: WHITE, fill: { color: DK }, fontSize: 12 };
  s.addTable([
    [{ text: "Kịch bản", options: hdr }, { text: "UC", options: hdr }, { text: "Bước kiểm tra chính (có Verify)", options: hdr }],
    ...rows.map((r, i) => r.map((c, j) => ({ text: c, options: { fontSize: j === 0 ? 11 : 12, color: DK, bold: j === 0, fill: { color: i % 2 ? WHITE : "F8FAFC" } } }))),
  ], { x: 0.5, y: 1.45, w: 5.2, colW: [1.75, 0.6, 2.85], rowH: 0.42, border: { type: "solid", pt: 0.5, color: LINE }, margin: 0.06 });
  s.addText([
    { text: "Selector ổn định ", options: { bold: true } },
    { text: "(#admin-identifier, #login-error, .report-error), mật khẩu đọc từ Profile hoặc biến môi trường QA_PASSWORD, không ghi trong script." },
  ], { x: 0.5, y: 4.05, w: 5.2, h: 0.7, fontSize: 13, color: "334155", margin: 0, isTextBox: true });
  // Ảnh Katalon thật: Job Progress + Log Viewer, lần chạy 14/12/2026 01:01:49 trên Edge
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 6.0, y: 1.45, w: 3.5, h: 3.0, fill: { color: "F8FAFC" }, line: { color: "E2E8F0", width: 1 }, rectRadius: 0.12, objectName: "katalon-screenshot-frame" });
  s.addImage({ path: IMG("katalon-4of4.png"), x: 6.1, y: 1.75, w: 3.3, h: 3.3 * 349 / 760, altText: "Katalon Test Suite TS_PA5_FitHub_Web: 4/4 Passed trên Edge Chromium", objectName: "katalon-screenshot" });
  s.addText("Katalon Studio 11.8 · Edge · 14/12/2026\n4/4 Passed, 2 lần chạy liên tiếp", { x: 6.0, y: 3.45, w: 3.5, h: 0.8, fontSize: 12, color: MUTED, align: "center", valign: "middle", margin: 0, isTextBox: true });
  s.addText([{ text: "2 UC · 4 kịch bản", options: { bold: true, color: GD } }], { x: 6.0, y: 4.55, w: 3.5, h: 0.4, fontSize: 16, align: "center", margin: 0, isTextBox: true });
  s.addNotes("Chọn 2 UC Web không phụ thuộc AI key hay VNPay: UC02 Đăng nhập và UC17 Báo cáo vận hành. Mỗi UC 1 luồng đúng + 1 luồng lỗi. Mỗi kịch bản đều có bước Verify kết quả, không chỉ click. Kết quả: Test Suite chạy 2 lần liên tiếp trên Edge, cả 2 lần 4/4 Passed (ngày 14/12/2026).");
}

// ---------------- Slide 14
{
  const s = pres.addSlide({ masterName: "CONTENT" });
  header(s, "SLIDE 14 · LỖI & RETEST", "4 lỗi phát hiện – đã sửa và đóng 4/4");
  const hdr = { bold: true, color: WHITE, fill: { color: DK }, fontSize: 11 };
  const bugs = [
    ["BUG-PA5-UC14-001", "UC14", "Lệch múi giờ: buổi tập ngày đầu kỳ bị tính vào \"trước kỳ\", mất PR", "Ép ${from}::date ở progress.service.ts:239"],
    ["BUG-PA5-UC02-001", "UC02", "Đăng nhập thiếu trường trả 500; deviceId sai vẫn vào được", "Pipe kiểm tra DTO cho /auth/login"],
    ["BUG-UC05-002", "UC05", "Xác nhận thanh toán thiếu trường: không có fieldErrors", "createDtoValidationPipe trả fieldErrors"],
    ["BUG-PA5-UC16-001", "UC16", "Platform sai trả INVALID_PLATFORM thay vì VALIDATION_ERROR", "Chuẩn hóa lỗi ở notifications.service.ts"],
  ];
  s.addTable([
    ["Mã lỗi", "UC", "Hiện tượng", "Nguyên nhân / cách sửa", "Trạng thái"].map((t) => ({ text: t, options: hdr })),
    ...bugs.map((r, i) => [...r, "Closed"].map((c, j) => ({
      text: c,
      options: { fontSize: 11, color: j === 4 ? GD : DK, bold: j === 0 || j === 4, fill: { color: i === 0 ? TINT : i % 2 ? WHITE : "F8FAFC" } },
    }))),
  ], { x: 0.5, y: 1.4, w: 9.0, colW: [1.65, 0.6, 2.95, 2.8, 1.0], rowH: 0.5, border: { type: "solid", pt: 0.5, color: LINE }, margin: 0.06 });
  card(s, 0.5, 4.2, 4.3, 0.85);
  stat(s, 0.7, 4.17, 1.5, "22/22", "", GD);
  s.addText("ca retest Passed trên build 7f2ed1a", { x: 2.2, y: 4.2, w: 2.5, h: 0.85, fontSize: 13, color: "334155", valign: "middle", margin: 0, isTextBox: true });
  card(s, 5.2, 4.2, 4.3, 0.85, "F8FAFC");
  s.addText([{ text: "Quy trình khép kín: ", options: { bold: true } }, { text: "Test → phát hiện → báo lỗi → sửa → retest → đóng lỗi." }],
    { x: 5.4, y: 4.2, w: 3.9, h: 0.85, fontSize: 13, color: "334155", valign: "middle", margin: 0, isTextBox: true });
  s.addNotes("Nhấn mạnh lỗi UC14: truy vấn tìm kỷ lục 1RM trước kỳ so sánh performedOn (kiểu date) với mốc 00:00 UTC; Postgres đổi date sang giờ Việt Nam (+7) nên buổi tập ngày đầu kỳ bị tính là 'trước kỳ', PR của ngày đó không được ghi nhận. Sửa bằng ép kiểu ${from}::date tại progress.service.ts:239. Ba lỗi còn lại cùng gốc: kiểm tra dữ liệu đầu vào chưa trả đúng VALIDATION_ERROR + fieldErrors, sửa bằng createDtoValidationPipe. Retest 22/22 Passed trên 7f2ed1a; ngày 12/12 Trí retest lại UC02, UC05, UC16 trên 5d28947 vẫn đạt.");
}

pres.writeFile({ fileName: path.join(__dirname, "..", "Slide-11-14-Tri-Kiem-thu.pptx") }).then((f) => { require("child_process").execFileSync("python", ["-c", "import zipfile,shutil,sys\ns=sys.argv[1];t=s+\".tmp\"\nwith zipfile.ZipFile(s) as zi, zipfile.ZipFile(t,\"w\",zipfile.ZIP_DEFLATED) as zo:\n  [zo.writestr(i, zi.read(i.filename)) for i in zi.infolist() if not i.filename.endswith(\"/\")]\nshutil.move(t,s)", f]); console.log("Wrote", f); });
