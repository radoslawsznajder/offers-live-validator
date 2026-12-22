import { getVoluumToken, fetchActiveOffers } from "./voluum.js";
import { checkUrl } from "./checker.js";
import { sendSlackAlert } from "./alerts.js";

const CONCURRENCY = 5;

async function processOffer(env, offer) {
  const previous = await env.DB.prepare(
    `SELECT consecutive_failures, alert_state, last_ok_at
     FROM offer_link_health
     WHERE offer_id = ?`
  ).bind(offer.id).first();

  const result = await checkUrl(offer.url);
  const now = new Date().toISOString();

  const failures = result.ok ? 0 : (previous?.consecutive_failures || 0) + 1;

  const shouldAlert =
    !result.ok &&
    failures >= 2 &&
    previous?.alert_state !== "down";

  const shouldRecover =
    result.ok &&
    previous?.alert_state === "down";

  const alertState = !result.ok && failures >= 2
    ? "down"
    : result.ok
      ? "up"
      : (previous?.alert_state || "unknown");

  const lastOkAt = result.ok ? now : (previous?.last_ok_at || null);

  await env.DB.prepare(`
    INSERT INTO offer_link_health
      (offer_id, offer_name, url, is_ok, http_status, error, checked_at,
       last_ok_at, consecutive_failures, alert_state)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(offer_id) DO UPDATE SET
      offer_name = excluded.offer_name,
      url = excluded.url,
      is_ok = excluded.is_ok,
      http_status = excluded.http_status,
      error = excluded.error,
      checked_at = excluded.checked_at,
      last_ok_at = excluded.last_ok_at,
      consecutive_failures = excluded.consecutive_failures,
      alert_state = excluded.alert_state
  `).bind(
    offer.id,
    offer.name,
    offer.url,
    result.ok ? 1 : 0,
    result.status,
    result.error,
    now,
    lastOkAt,
    failures,
    alertState
  ).run();

  if (shouldAlert) {
    await sendSlackAlert(
      env,
      [
        `🔴 Link niedostępny: ${offer.name || offer.id}`,
        offer.url,
        `HTTP: ${result.status || "brak"} | błąd: ${result.error || "brak"}`,
        `Niepowodzenia z rzędu: ${failures}`
      ].join("\n")
    );
  }

  if (shouldRecover) {
    await sendSlackAlert(
      env,
      `🟢 Link wrócił do normy: ${offer.name || offer.id}\n${offer.url}`
    );
  }

  return {
    id: offer.id,
    ok: result.ok,
    status: result.status
  };
}

async function runCheck(env) {
  const token = await getVoluumToken(env);
  const offers = await fetchActiveOffers(env, token);
  const limit = Number(env.MAX_OFFERS_PER_RUN || 50);
  const selected = offers.slice(0, limit);
  const results = [];

  for (let i = 0; i < selected.length; i += CONCURRENCY) {
    const chunk = selected.slice(i, i + CONCURRENCY);
    const chunkResults = await Promise.all(
      chunk.map((offer) => processOffer(env, offer))
    );
    results.push(...chunkResults);
  }

  return {
    offersFound: offers.length,
    offersChecked: selected.length,
    healthy: results.filter((result) => result.ok).length,
    broken: results.filter((result) => !result.ok).length,
    truncated: offers.length > selected.length
  };
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runCheck(env));
  },

  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/health") {
      return Response.json({ ok: true });
    }

    if (url.pathname === "/check") {
      if (env.ADMIN_TOKEN) {
        const auth = request.headers.get("authorization");
        if (auth !== `Bearer ${env.ADMIN_TOKEN}`) {
          return new Response("Unauthorized", { status: 401 });
        }
      }

      try {
        return Response.json(await runCheck(env));
      } catch (err) {
        return Response.json({ error: err.message }, { status: 500 });
      }
    }

    return new Response("Not found", { status: 404 });
  }
};
