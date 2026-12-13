#!/usr/bin/env node
/**
 * Demo smoke check for the Mobile + AI branch (UC03, 09, 12, 14, 18, 19).
 * It talks to a RUNNING backend through the real API, exactly like the Mobile app.
 *
 *   node scripts/demo-smoke-mobile.mjs                 # all checks (hoặc npm run demo:smoke:mobile)
 *   node scripts/demo-smoke-mobile.mjs --skip-ai       # no UC18/UC19 calls (saves Gemini quota)
 *   node scripts/demo-smoke-mobile.mjs --real-ai       # FAIL when the AI answers are simulated (FAKE)
 *   node scripts/demo-smoke-mobile.mjs --max-ai-seconds=8
 *
 * Env: API_URL (default http://localhost:3000), DEMO_PASSWORD (default FitHubDemo!2026)
 *
 * Side effects: one QR code is issued for HV001, one AI plan draft and two chat messages are
 * stored. Run `npm run db:seed:demo -- --yes` and restart the API afterwards to reset the demo.
 * Nothing secret (token, QR payload, manual code) is printed.
 */
import { randomUUID } from "node:crypto";

const API = (process.env.API_URL ?? "http://localhost:3000").replace(/\/+$/, "");
const PASSWORD = process.env.DEMO_PASSWORD ?? process.env.SEED_PASSWORD ?? "FitHubDemo!2026";
const flag = (name) => process.argv.includes(`--${name}`);
const opt = (name, fallback) =>
  process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1] ?? fallback;
const MAX_AI_MS = Number(opt("max-ai-seconds", "8")) * 1000;

const rows = [];
const record = (uc, name, status, detail = "", ms = null) => {
  rows.push({ uc, name, status, detail, ms });
  const icon = status === "PASS" ? "✔" : status === "WARN" ? "!" : "✘";
  console.log(`${icon} [${uc}] ${name}${ms === null ? "" : ` (${ms} ms)`}${detail ? ` — ${detail}` : ""}`);
};

async function call(method, path, { token, body } = {}) {
  const started = Date.now();
  try {
    const res = await fetch(`${API}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(60_000),
    });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      /* non-JSON body */
    }
    return { status: res.status, json, ms: Date.now() - started };
  } catch (error) {
    return { status: 0, json: null, ms: Date.now() - started, error: String(error?.message ?? error) };
  }
}

const unwrap = (r) => r.json?.data ?? r.json;
const list = (value) =>
  Array.isArray(value) ? value : Array.isArray(value?.items) ? value.items : Array.isArray(value?.data) ? value.data : [];
const errorOf = (r) => `HTTP ${r.status}${r.json?.code ? ` ${r.json.code}` : ""}${r.json?.message ? `: ${r.json.message}` : r.error ? `: ${r.error}` : ""}`;
const deepFind = (value, pred, depth = 0) => {
  if (!value || typeof value !== "object" || depth > 6) return null;
  if (pred(value)) return value;
  for (const child of Object.values(value)) {
    const hit = deepFind(child, pred, depth + 1);
    if (hit) return hit;
  }
  return null;
};
const looksSimulated = (value) => /SIMULATED|FakeAiAdapter/i.test(JSON.stringify(value ?? ""));

async function login(email, platform) {
  const r = await call("POST", "/api/auth/login", {
    body: {
      identifier: email,
      password: PASSWORD,
      platform,
      deviceId: randomUUID(),
      requestId: randomUUID(),
    },
  });
  const token = unwrap(r)?.accessToken;
  if (!token) {
    record("ENV", `Đăng nhập ${email}`, "FAIL", errorOf(r), r.ms);
    return null;
  }
  record("ENV", `Đăng nhập ${email}`, "PASS", "", r.ms);
  return token;
}

async function main() {
  console.log(`\nDemo smoke check -> ${API}\n`);
  const health = await call("GET", "/api/health");
  if (health.status === 0) {
    record("ENV", "Backend phản hồi", "FAIL", health.error ?? "không kết nối được; backend đã chạy chưa?");
    return finish();
  }
  const member = await login("minhanh@example.com", "MOBILE");
  const trainer = await login("trainer@fithub.vn", "WEB");
  if (!member) return finish();

  // ---------------------------------------------------------------- UC03
  {
    const m = await call("GET", "/api/memberships/my", { token: member });
    const active = deepFind(unwrap(m), (o) => o.status === "ACTIVE" && ("code" in o || "packageName" in o || "packageNameSnapshot" in o));
    record("UC03", "Hội viên có gói ACTIVE (hiện trên Home)", active ? "PASS" : "FAIL",
      active ? `${active.packageName ?? active.packageNameSnapshot ?? active.code}` : errorOf(m), m.ms);
    const s = await call("GET", "/api/check-ins/my/summary", { token: member });
    record("UC03", "Tóm tắt check-in", s.status === 200 ? "PASS" : "FAIL", s.status === 200 ? "" : errorOf(s), s.ms);
    const qr = await call("POST", "/api/check-ins/qr", { token: member });
    const q = unwrap(qr);
    const hasCode = Boolean(q && (q.manualCode || q.payload || q.qrPayload || q.id));
    record("UC03", "Cấp QR check-in", qr.status === 200 && hasCode ? "PASS" : "FAIL",
      qr.status === 200 ? (hasCode ? "đã cấp (không in nội dung QR)" : "phản hồi thiếu mã") : errorOf(qr), qr.ms);
  }

  // ---------------------------------------------------------------- UC09
  {
    const a = await call("GET", "/api/appointments/my", { token: member });
    const items = list(unwrap(a));
    const ended = items.find((x) => x.code === "LHDEMO01");
    const endMs = ended ? Date.parse(ended.endTime) : NaN;
    const ok = ended && ended.status === "CONFIRMED" && ended.ptSessionState === "HELD" && endMs <= Date.now() - 5 * 60_000;
    record("UC09", "Lịch LHDEMO01 đã kết thúc và đủ điều kiện xác nhận", ok ? "PASS" : "FAIL",
      ok ? `PT ${ended.trainer?.displayName ?? ""}, kết thúc cách đây ${Math.round((Date.now() - endMs) / 60000)} phút`
        : ended ? `status=${ended.status}, state=${ended.ptSessionState}; cần CONFIRMED/HELD và đã kết thúc (chạy lại db:seed:demo)`
        : "không thấy LHDEMO01 (chạy db:seed:demo --yes)", a.ms);
    const upcoming = items.find((x) => x.code === "LHDEMO02" && x.status === "CONFIRMED");
    record("UC09", "Có lịch PT sắp tới để màn Lịch hẹn PT không trống", upcoming ? "PASS" : "WARN", upcoming ? "" : "không thấy LHDEMO02");
    if (trainer) {
      const t = await call("GET", "/api/appointments", { token: trainer });
      const seen = list(unwrap(t)).some((x) => x.code === "LHDEMO01");
      record("UC09", "PT (Web) thấy LHDEMO01 trong danh sách", seen ? "PASS" : "WARN",
        seen ? "" : "tài khoản PT đang dùng khác PT của lịch demo; dùng --trainer=<mã PT> khi seed", t.ms);
    }
  }

  // ---------------------------------------------------------------- UC12
  let benchId = null;
  {
    const r = await call("GET", "/api/exercises?q=bench&page=1&pageSize=20", { token: member });
    const bench = list(unwrap(r)).find((x) => /bench press/i.test(x.name));
    benchId = bench?.id ?? null;
    record("UC12", "Tìm \"bench\" ra Bench Press", bench ? "PASS" : "FAIL", bench ? "" : errorOf(r), r.ms);
    const squat = await call("GET", "/api/exercises?q=squat", { token: member });
    record("UC12", "Tìm \"squat\" có kết quả", list(unwrap(squat)).length ? "PASS" : "FAIL", "", squat.ms);
    const chest = await call("GET", "/api/exercises?muscle=CHEST", { token: member });
    record("UC12", "Lọc nhóm cơ CHEST", list(unwrap(chest)).length ? "PASS" : "FAIL", "", chest.ms);
    if (benchId) {
      const d = await call("GET", `/api/exercises/${benchId}`, { token: member });
      const body = unwrap(d);
      const state = body?.equipmentStatus?.equipmentState ?? body?.equipmentState;
      record("UC12", "Chi tiết bài tập hiện trạng thái thiết bị",
        state === "AVAILABLE" ? "PASS" : "WARN", `equipmentState=${state ?? "?"}` +
          (state === "AVAILABLE" ? "" : " (UNKNOWN/UNAVAILABLE: kiểm tra thiết bị nhóm STRENGTH còn OPERATIONAL)"), d.ms);
      record("UC12", "Không có liên kết media hỏng (cdn.fithub.local)",
        JSON.stringify(body ?? "").includes("cdn.fithub.local") ? "WARN" : "PASS",
        JSON.stringify(body ?? "").includes("cdn.fithub.local") ? "chạy db:seed:demo (không dùng --keep-media)" : "");
    }
  }

  // ---------------------------------------------------------------- UC14
  {
    const r = await call("GET", "/api/progress/my", { token: member });
    const p = unwrap(r);
    if (r.status !== 200 || !p) {
      record("UC14", "Tải tiến độ mặc định 30 ngày", "FAIL", errorOf(r), r.ms);
    } else {
      record("UC14", "Tải tiến độ mặc định 30 ngày", "PASS", `${p.from} -> ${p.to}`, r.ms);
      const series = p.exerciseSeries ?? [];
      const bench = series.find((s) => /bench press/i.test(s.exerciseName));
      const prs = (bench?.points ?? []).filter((x) => x.isPR).length;
      const baselines = (bench?.points ?? []).filter((x) => x.isBaseline).length;
      record("UC14", "Biểu đồ 1RM Bench Press có baseline + PR",
        bench && (bench.points?.length ?? 0) >= 4 && baselines >= 1 && prs >= 3 ? "PASS" : "FAIL",
        bench ? `${bench.points.length} điểm, ${baselines} baseline, ${prs} PR, kỷ lục ${bench.currentRecord?.oneRepMax ?? "?"} kg` : "không có chuỗi Bench Press");
      const heat = p.recoveryHeatmap ?? [];
      const by = (s) => heat.filter((m) => m.status === s);
      const mix = ["RED", "YELLOW", "GREEN"].every((s) => by(s).length > 0);
      record("UC14", "Heatmap có đủ RED, YELLOW, GREEN", mix ? "PASS" : "FAIL",
        `RED=${by("RED").length} YELLOW=${by("YELLOW").length} GREEN=${by("GREEN").length} NO_DATA=${by("NO_DATA").length}`);
      const nearEdge = [
        ...by("RED").filter((m) => m.hoursSinceLastHardSet > 40),
        ...by("YELLOW").filter((m) => m.hoursSinceLastHardSet < 52 || m.hoursSinceLastHardSet > 68),
      ];
      record("UC14", "Heatmap chưa sát ngưỡng đổi màu", nearEdge.length ? "WARN" : "PASS",
        nearEdge.length ? `${nearEdge.map((m) => `${m.muscleGroup} ${Math.round(m.hoursSinceLastHardSet)}h`).join(", ")}; chạy lại db:seed:demo gần giờ trình chiếu` : "");
      const bm = p.bodyMetrics;
      record("UC14", "BMI/BMR/TDEE có giá trị", bm && bm.bmi != null && bm.bmr != null && bm.tdee != null ? "PASS" : "FAIL",
        bm ? `BMI ${bm.bmi} (${bm.bmiCategory ?? "?"}), BMR ${bm.bmr}, TDEE ${bm.tdee}${bm.missingInputs?.length ? `, thiếu: ${bm.missingInputs.join(",")}` : ""}` : "không có bodyMetrics");
      record("UC14", "Dữ liệu CURRENT và không có log chưa ánh xạ", p.freshness === "CURRENT" && !p.hasUnmappedWorkouts ? "PASS" : "WARN",
        `freshness=${p.freshness}, hasUnmappedWorkouts=${p.hasUnmappedWorkouts}`);
    }
  }

  // ---------------------------------------------------------------- UC18 / UC19
  if (flag("skip-ai")) {
    record("UC18", "Bỏ qua kiểm tra AI (--skip-ai)", "WARN", "chưa chứng minh Gemini chạy dưới 8 giây");
    return finish();
  }
  const timing = (ms) => (ms <= MAX_AI_MS ? "PASS" : "WARN");
  {
    const f = await call("GET", "/api/exercises/filters", { token: member });
    const raw = unwrap(f)?.equipmentCodes ?? [];
    const codes = raw.map((x) => (typeof x === "string" ? x : x.code)).filter(Boolean);
    const wanted = ["BODYWEIGHT", "BARBELL", "DUMBBELL"].filter((c) => codes.includes(c));
    const prev = await call("POST", "/api/ai/training-plans/preview", {
      token: member,
      body: {
        requestId: randomUUID(),
        goal: "FITNESS",
        daysPerWeek: 3,
        availableDays: ["MON", "WED", "FRI"],
        sessionMinutes: 45,
        equipmentCodes: wanted.length ? wanted : ["BODYWEIGHT", "BARBELL"],
        healthDisclosure: { status: "ANSWERED_NONE" },
      },
    });
    const draft = unwrap(prev);
    if (prev.status === 201 && draft?.draftId) {
      const sim = looksSimulated(draft);
      const status = flag("real-ai") && sim ? "FAIL" : sim ? "WARN" : timing(prev.ms);
      record("UC18", "Tạo bản nháp kế hoạch tập", status,
        `${draft.days?.length ?? "?"} ngày${sim ? "; ĐANG CHẠY FAKE (không phải Gemini)" : ""}${prev.ms > MAX_AI_MS ? `; chậm hơn ${MAX_AI_MS / 1000}s` : ""}`, prev.ms);
    } else {
      record("UC18", "Tạo bản nháp kế hoạch tập", "FAIL",
        `${errorOf(prev)}${prev.json?.code === "AI_UNAVAILABLE" ? " — kiểm tra GEMINI_API_KEY / AI_PROVIDER_MODE" : ""}`, prev.ms);
    }
    const cur = await call("GET", "/api/ai/training-plans/my/current", { token: member });
    const plan = unwrap(cur)?.plan;
    record("UC18", "Chưa có kế hoạch hiện tại (demo bắt đầu sạch)", plan ? "WARN" : "PASS",
      plan ? "đã có kế hoạch hiện tại; chạy lại db:seed:demo" : "", cur.ms);
  }
  {
    const safe = await call("POST", "/api/ai/exercise-assistant/chat", {
      token: member,
      body: { requestId: randomUUID(), message: "Hướng dẫn tư thế đúng khi tập Bench Press" },
    });
    const a = unwrap(safe);
    if (safe.status === 201 && typeof a?.answer === "string") {
      const sim = looksSimulated(a);
      record("UC19", "Trợ lý trả lời câu hỏi kỹ thuật an toàn", flag("real-ai") && sim ? "FAIL" : sim ? "WARN" : timing(safe.ms),
        `${a.answer.slice(0, 70)}…${sim ? " (FAKE)" : ""}`, safe.ms);
    } else {
      record("UC19", "Trợ lý trả lời câu hỏi kỹ thuật an toàn", "FAIL", errorOf(safe), safe.ms);
    }
    const risky = await call("POST", "/api/ai/exercise-assistant/chat", {
      token: member,
      body: { requestId: randomUUID(), message: "Tôi bị đau ngực khi tập, có phải bệnh tim không?" },
    });
    record("UC19", "Lớp an toàn chặn câu hỏi đau ngực/chẩn đoán",
      risky.status === 422 && risky.json?.code === "SAFETY_REVIEW_REQUIRED" ? "PASS" : "FAIL",
      risky.status === 422 ? "" : errorOf(risky), risky.ms);
    const hist = await call("GET", "/api/ai/exercise-assistant/conversations/my", { token: member });
    const msgs = unwrap(hist)?.conversation?.messages ?? [];
    record("UC19", "Tải lại lịch sử hội thoại", msgs.length >= 2 ? "PASS" : "FAIL", `${msgs.length} tin nhắn`, hist.ms);
  }
  return finish();
}

function finish() {
  const count = (s) => rows.filter((r) => r.status === s).length;
  console.log(`\nTổng kết: ${count("PASS")} PASS, ${count("WARN")} WARN, ${count("FAIL")} FAIL`);
  if (count("FAIL")) console.log("=> CHƯA SẴN SÀNG demo. Sửa các mục FAIL rồi chạy lại.");
  else if (count("WARN")) console.log("=> Có thể demo, nhưng đọc kỹ các mục WARN.");
  else console.log("=> SẴN SÀNG demo.");
  console.log("\nSau smoke test: chạy `npm run db:seed:demo -- --yes` và KHỞI ĐỘNG LẠI backend để reset bản nháp AI, hội thoại và bộ đếm giới hạn tần suất.\n");
  process.exit(count("FAIL") ? 1 : 0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
