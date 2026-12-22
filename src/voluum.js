export async function getVoluumToken(env) {
  const base = env.VOLUUM_API_BASE || "https://api.voluum.com";

  const res = await fetch(`${base}/auth/access/session`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      accessId: env.VOLUUM_ACCESS_ID,
      accessKey: env.VOLUUM_ACCESS_KEY
    })
  });

  if (!res.ok) {
    throw new Error(`Voluum auth failed: ${res.status} ${await res.text()}`);
  }

  const data = await res.json();
  if (!data.token) {
    throw new Error("Voluum auth response has no token");
  }

  return data.token;
}

export async function fetchActiveOffers(env, token) {
  if (!env.VOLUUM_OFFERS_URL) {
    throw new Error("VOLUUM_OFFERS_URL is not configured");
  }

  const res = await fetch(env.VOLUUM_OFFERS_URL, {
    headers: {
      accept: "application/json",
      "cwauth-token": token
    }
  });

  if (!res.ok) {
    throw new Error(`Offers fetch failed: ${res.status} ${await res.text()}`);
  }

  const data = await res.json();
  const rows = Array.isArray(data) ? data : (data.offers || data.items || []);

  // Adjust these field names after the real offers endpoint is confirmed.
  return rows
    .map((offer) => ({
      id: String(offer.id ?? offer.offerId ?? ""),
      name: offer.name ?? "",
      url: offer.url ?? offer.offerUrl ?? ""
    }))
    .filter((offer) => offer.id && /^https?:\/\//i.test(offer.url));
}
