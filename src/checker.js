const REQUEST_TIMEOUT_MS = 10000;

export async function checkUrl(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    let res = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      signal: controller.signal,
      headers: { "user-agent": "VoluumLinkMonitor/1.0" }
    });

    if ([403, 405, 501].includes(res.status)) {
      res = await fetch(url, {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
        headers: { "user-agent": "VoluumLinkMonitor/1.0" }
      });
    }

    return {
      ok: res.status >= 200 && res.status < 400,
      status: res.status,
      finalUrl: res.url || url,
      error: null
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      finalUrl: url,
      error: err.name === "AbortError" ? "timeout" : err.message
    };
  } finally {
    clearTimeout(timer);
  }
}
