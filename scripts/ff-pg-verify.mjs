/**
 * ff-pg-verify.mjs — end-to-end verification of the Postgres (canonical)
 * backend using the SPA's contract.
 *
 *   node scripts/ff-pg-verify.mjs   (backend must be running on :3001)
 */
import { execFileSync } from "node:child_process";

const BASE = process.env.FF_BASE || "http://localhost:3001";
const PG_CONTAINER = process.env.FF_PG_CONTAINER || "focus-forge-postgres";
const PG_DB = process.env.FF_PG_DB || "focus_forge";

// Simulate real elapsed wall-clock time so the server-authoritative completion
// rule accepts the session (a session cannot legitimately finish instantly).
function backdateSession(id, minutes) {
  execFileSync(
    "docker",
    [
      "exec",
      PG_CONTAINER,
      "psql",
      "-U",
      "postgres",
      "-d",
      PG_DB,
      "-c",
      `UPDATE focus_sessions SET started_at = now() - interval '${minutes} minutes', last_active_at = now() - interval '${minutes} minutes' WHERE id = '${id}'`,
    ],
    { stdio: "ignore" }
  );
}

const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`);
}

let cookies = {};
const cookieHeader = () => Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join("; ");

function absorb(res) {
  const list = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const raw of list) {
    const [pair] = raw.split(";");
    const i = pair.indexOf("=");
    if (i > 0) cookies[pair.slice(0, i).trim()] = pair.slice(i + 1).trim();
  }
}

async function call(path, { method = "GET", body } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const ch = cookieHeader();
  if (ch) headers.Cookie = ch;
  if (method !== "GET" && cookies["focus-forge-csrf"]) {
    headers["x-csrf-token"] = cookies["focus-forge-csrf"];
  }
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  absorb(res);
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* non-JSON */
  }
  return { status: res.status, data };
}

const email = `pg_${Date.now()}@example.com`;

const health = await call("/api/health");
check("health 200", health.status === 200, `db=${health.data?.database?.ok}`);

const me0 = await call("/api/user/me");
check("me unauthenticated 401", me0.status === 401, `status=${me0.status}`);

const reg = await call("/api/auth/register", {
  method: "POST",
  body: { email, password: "password123", username: "Verifier", displayName: "Verifier" },
});
check("register 201", reg.status === 201, `user=${reg.data?.user?.email}`);

const me = await call("/api/user/me");
check("me 200 with account balances", me.status === 200 && typeof me.data?.account?.xp === "number",
  `xp=${me.data?.account?.xp} cosmetics=${me.data?.account?.cosmeticCurrency}`);
check("new account starts at 0 XP", me.data?.account?.xp === 0, `xp=${me.data?.account?.xp}`);

const inv = await call("/api/shop/inventory");
check("inventory has catalog + balances",
  inv.status === 200 && Array.isArray(inv.data?.inventory) && inv.data.inventory.length > 10 && inv.data?.balances,
  `items=${inv.data?.inventory?.length} owned=${inv.data?.ownedSpecies?.length}`);

const start = await call("/api/session/start", { method: "POST", body: { durationMinutes: 25 } });
const sid = start.data?.session?.id;
check("session start 201", start.status === 201 && !!sid, `id=${sid?.slice(0, 8)}`);

const active = await call("/api/session/active");
check("active session recovery", active.status === 200 && active.data?.session?.id === sid,
  `remaining=${active.data?.secondsRemaining}`);

backdateSession(sid, 26);
const complete = await call("/api/session/complete", { method: "POST", body: { id: sid, activeFocusSeconds: 1500 } });
check("session complete 200", complete.status === 200, `outcome=${complete.data?.session?.outcome} xp=${complete.data?.rewards?.xp}`);
check("complete returns rewards shape", complete.data?.rewards && typeof complete.data.rewards.xp === "number");
check("complete credits XP", (complete.data?.rewards?.xp || 0) > 0, `xp=${complete.data?.rewards?.xp}`);

const forest = await call("/api/forest/trees");
check("forest lists the planted sapling", (forest.data?.trees?.length || 0) >= 1, `count=${forest.data?.trees?.length}`);

const plant = await call("/api/forest/tree", { method: "POST", body: { sessionId: sid, speciesId: "oak", outcome: "completed", focusMinutes: 25 } });
check("plant tree idempotent", plant.status === 201 && plant.data?.tree?.id, `tree=${plant.data?.tree?.id?.slice(0, 8)}`);

const summary = await call("/api/stats/summary");
check("stats summary totals", summary.status === 200 && summary.data?.totals?.sessions >= 1,
  `completed=${summary.data?.totals?.completed} minutes=${summary.data?.totals?.focusMinutes} cap=${summary.data?.totals?.dailyXpCap}`);
check("stats summary exposes streak", typeof summary.data?.currentStreak === "number",
  `streak=${summary.data?.currentStreak}`);

const daily = await call("/api/stats/daily?days=30");
check("stats daily returns rows", daily.status === 200 && Array.isArray(daily.data?.daily), `days=${daily.data?.daily?.length}`);

// CSRF enforced on a mutation without the token.
const noCsrf = await fetch(`${BASE}/api/session/start`, {
  method: "POST",
  headers: { "Content-Type": "application/json", Cookie: cookieHeader() },
  body: JSON.stringify({ durationMinutes: 5 }),
});
check("CSRF enforced without token", noCsrf.status === 403, `status=${noCsrf.status}`);

const ranked = await call("/api/ranked/leaderboard");
check("ranked leaderboard 200", ranked.status === 200, `entries=${ranked.data?.entries?.length ?? ranked.data?.leaderboard?.length ?? "?"}`);

const logout = await call("/api/auth/logout", { method: "POST" });
check("logout 200", logout.status === 200);

const afterLogout = await call("/api/user/me");
check("session revoked after logout", afterLogout.status === 401, `status=${afterLogout.status}`);

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
