import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "dotenv";

export const root = fileURLToPath(new URL("../", import.meta.url));
export function loadDemoEnv(file = resolve(root, "backend/.env"), overrides = process.env) {
  let fileEnv = {};
  try { fileEnv = parse(readFileSync(file, "utf8")); }
  catch (error) { if (error.code !== "ENOENT") throw new Error("Cannot read demo environment file."); }
  return { ...fileEnv, ...overrides };
}
export function isLocalDatabase(value) {
  try {
    const u = new URL(value);
    return ["postgresql:", "postgres:"].includes(u.protocol) &&
      ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname) &&
      ["/fithub", "/fithub_test"].includes(u.pathname);
  } catch { return false; }
}
const placeholder = value => !value || /replace[-_ ]|your[-_ ]|<[^>]+>|\[[^\]]+\]|development-only|fithub-local-dev/i.test(value);
export function checkDemoConfig(env, { profile = "local", requireAi = false } = {}) {
  if (!["local", "deploy"].includes(profile)) throw new Error("Profile must be local or deploy.");
  const checks = [];
  const add = (id, status, message) => checks.push({ id, status, message });
  for (const key of ["DATABASE_URL", "DIRECT_URL"]) {
    let valid = false;
    try {
      const u = new URL(env[key]);
      valid = ["postgresql:", "postgres:"].includes(u.protocol) && !!u.hostname && !!u.pathname.slice(1) && !placeholder(decodeURIComponent(u.password));
      if (profile === "local") valid &&= isLocalDatabase(env[key]);
      else valid &&= !["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
      if (key === "DIRECT_URL" && u.port === "6543") valid = false;
    } catch { /* Only emit fixed messages, never URLs or parse errors. */ }
    add(key, valid ? "PASS" : "FAIL", `${key}: ${valid ? "configured for selected profile" : "missing, placeholder, or incompatible with selected profile"}.`);
  }
  for (const key of ["SESSION_SECRET", "CHECKIN_SIGNING_SECRET", "PT_COMPLETION_SECRET"]) {
    const good = typeof env[key] === "string" && env[key].trim().length >= 32 && !placeholder(env[key]);
    add(key, good ? "PASS" : profile === "deploy" ? "FAIL" : "WARN", `${key}: ${good ? "explicit stable value configured" : "configure a private stable value of at least 32 characters"}.`);
  }
  const amount = env.PT_COMMISSION_PER_SESSION_VND ?? "50000";
  add("commission", /^\d+$/.test(amount) && Number(amount) <= 2147483647 ? "PASS" : "FAIL", "PT commission must be an integer from 0 to 2147483647 VND.");
  const aiMode = env.AI_PROVIDER_MODE || "GEMINI";
  const aiReady = aiMode === "GEMINI" && !placeholder(env.GEMINI_API_KEY);
  if (env.NODE_ENV === "production" && aiMode === "FAKE") add("ai-production", "FAIL", "FAKE AI cannot start in production.");
  add("ai", aiReady ? "PASS" : requireAi ? "FAIL" : "WARN", aiReady ? "Gemini key configured; a real request is still required for acceptance." : "Real AI is not configured; AI demo remains pending (not accepted as real AI).");
  const vnpay = env.VNPAY_MODE || "SIMULATED";
  const modeValid = ["SANDBOX", "SIMULATED"].includes(vnpay) && ["GEMINI", "FAKE"].includes(aiMode);
  add("provider-modes", modeValid ? "PASS" : "FAIL", "Provider modes must be explicit supported values.");
  const paymentReady = vnpay === "SANDBOX"
    ? !placeholder(env.VNPAY_TMN_CODE) && !placeholder(env.VNPAY_HASH_SECRET) && env.VNPAY_HASH_SECRET.length >= 16
    : env.NODE_ENV !== "production";
  add("vnpay", paymentReady ? "PASS" : "FAIL", vnpay === "SIMULATED" ? "Simulated VNPay requires a non-production demo environment." : "VNPay sandbox requires TMN code and a private signing secret.");
  if (profile === "deploy") {
    add("node-env", ["staging", "production"].includes(env.NODE_ENV) ? "PASS" : "FAIL", "Deploy must explicitly select staging or production.");
    for (const key of ["VITE_API_BASE_URL", "EXPO_PUBLIC_API_URL", "VNPAY_RETURN_URL"]) {
      let valid = false;
      try { const u = new URL(env[key]); valid = u.protocol === "https:" && !u.username && !u.password && !["localhost", "127.0.0.1"].includes(u.hostname) && !placeholder(env[key]); } catch {}
      add(key, valid ? "PASS" : "FAIL", `${key} must identify the actual public HTTPS demo endpoint.`);
    }
  }
  let firebase = "SIMULATED";
  if (env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim()) {
    try {
      const a = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
      if (a.type !== "service_account" || ![a.project_id, a.client_email, a.private_key].every(v => typeof v === "string" && v.trim())) throw new Error();
      firebase = "FCM";
    } catch { add("firebase-json", "FAIL", "Firebase service-account JSON is invalid; contents are redacted."); }
  } else if (env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim()) {
    try { const a = JSON.parse(readFileSync(env.FIREBASE_SERVICE_ACCOUNT_PATH, "utf8")); if (!a.private_key || !a.client_email || !a.project_id) throw new Error(); firebase = "FCM"; }
    catch { add("firebase-file", "FAIL", "Firebase service-account file is missing or invalid; path and contents are redacted."); }
  }
  for (const key of ["INCIDENT_OUTBOX_ENABLED", "REMINDER_DISPATCH_ENABLED"]) {
    if (env[key] !== undefined && !["true", "false"].includes(env[key])) add(key, "FAIL", `${key} must be true or false.`);
  }
  if (env.REMINDER_DISPATCH_ENABLED === "true" && (!/^\d+$/.test(env.REMINDER_DISPATCH_INTERVAL_MS || "60000") || Number(env.REMINDER_DISPATCH_INTERVAL_MS || 60000) < 10000))
    add("reminder-interval", "FAIL", "Reminder dispatch interval must be at least 10000 ms.");
  add("push", firebase === "FCM" ? "PASS" : "WARN", firebase === "FCM" ? "FCM credential supplied; device receipt is still unverified." : "Push is SIMULATED; do not claim handset delivery.");
  return { profile, ready: !checks.some(c => c.status === "FAIL"), checks, modes: { ai: aiMode, payment: vnpay, push: firebase } };
}
