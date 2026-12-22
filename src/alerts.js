export async function sendSlackAlert(env, text) {
  if (!env.SLACK_WEBHOOK_URL) return;

  try {
    const res = await fetch(env.SLACK_WEBHOOK_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text })
    });

    if (!res.ok) {
      console.error(`Slack alert failed: ${res.status} ${await res.text()}`);
    }
  } catch (err) {
    console.error("Slack alert failed", err);
  }
}
