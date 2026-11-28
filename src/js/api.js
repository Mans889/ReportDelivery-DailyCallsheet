export async function api(action, payload = {}) {
  const res = await fetch('/api/proxy', {
    method: 'POST',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache'
    },
    body: JSON.stringify({
      action,
      payload,
      _ts: Date.now()
    })
  });

  const text = await res.text();
  let json = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch (_) {
    throw new Error(`Respons proxy tidak valid (${res.status}): ${text.slice(0, 180)}`);
  }

  if (!res.ok || json.ok === false) {
    throw new Error(json.message || json.error || `Request gagal (${res.status})`);
  }

  return json;
}
