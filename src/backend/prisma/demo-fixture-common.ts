import { createHash } from "node:crypto";

export function fixtureUuid(namespace: string, tag: string): string {
  const hex = createHash("sha256").update(`${namespace}:${tag}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export function assertLocalFixtureDatabase(env: NodeJS.ProcessEnv) {
  if (env.NODE_ENV === "production") throw new Error("FIXTURE_PRODUCTION_FORBIDDEN");
  const urls = [env.DATABASE_URL, env.DIRECT_URL].map(value => {
    let u: URL;
    try { u = new URL(value || ""); } catch { throw new Error("FIXTURE_LOCAL_DATABASE_REQUIRED"); }
    if (!["postgres:", "postgresql:"].includes(u.protocol) ||
        !["localhost", "127.0.0.1"].includes(u.hostname) ||
        !["/fithub", "/fithub_test"].includes(u.pathname) ||
        [...u.searchParams.keys()].some(k => !["schema", "connection_limit", "pool_timeout"].includes(k)) ||
        ![null, "public"].includes(u.searchParams.get("schema")))
      throw new Error("FIXTURE_LOCAL_DATABASE_REQUIRED");
    return u;
  });
  const [a, b] = urls;
  if (a.pathname !== b.pathname || (a.port || "5432") !== (b.port || "5432") ||
      a.username !== b.username || a.password !== b.password)
    throw new Error("FIXTURE_DATABASE_URL_MISMATCH");
}
