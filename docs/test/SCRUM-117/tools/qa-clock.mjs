// Đồng hồ kiểm thử cho API (chỉ dùng trên DB local fithub_test, SCRUM-117).
// Nạp trước khi chạy API:  node --import tsx --import <đường dẫn>/qa-clock.mjs src/main.ts
// Điều khiển qua http://127.0.0.1:3999:
//   GET  /clock                      -> { offsetMs, frozen, apiNow, wallNow }
//   POST /clock {"now":"ISO"}        -> đóng băng đồng hồ API tại thời điểm đó
//   POST /clock {"now":"ISO","frozen":false} -> dịch đồng hồ (vẫn chạy tiếp)
//   POST /clock {"reset":true}       -> về giờ thật
import http from "node:http";

const RealDate = Date;
const realNow = RealDate.now.bind(RealDate);
let offsetMs = 0;
let frozenAt = null;

const fakeNow = () => (frozenAt !== null ? frozenAt : realNow() + offsetMs);

class QaDate extends RealDate {
  constructor(...args) {
    if (args.length === 0) super(fakeNow());
    else super(...args);
  }
  static now() { return fakeNow(); }
}
globalThis.Date = QaDate;

const state = () => ({
  offsetMs: frozenAt !== null ? frozenAt - realNow() : offsetMs,
  frozen: frozenAt !== null,
  apiNow: new RealDate(fakeNow()).toISOString(),
  wallNow: new RealDate(realNow()).toISOString(),
});

http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    try {
      if (req.method === "POST") {
        const cmd = body ? JSON.parse(body) : {};
        if (cmd.reset) { offsetMs = 0; frozenAt = null; }
        else if (cmd.now) {
          const t = new RealDate(cmd.now).getTime();
          if (Number.isNaN(t)) throw new Error("now không hợp lệ");
          if (cmd.frozen === false) { frozenAt = null; offsetMs = t - realNow(); }
          else { frozenAt = t; offsetMs = t - realNow(); }
        }
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(state()));
    } catch (e) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: String(e.message || e) }));
    }
  });
}).listen(3999, "127.0.0.1");
