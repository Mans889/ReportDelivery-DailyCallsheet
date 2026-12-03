
const API_TIMEOUT_MS = 25000;

export async function api(action, payload = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(),
    API_TIMEOUT_MS
  );

  try {
    const res = await fetch('/api/proxy', {
      method: 'POST',
      cache: 'no-store',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache',
        'Pragma': 'no-cache'
      },
      body: JSON.stringify({
        action,
        payload,
        _ts: Date.now()
      })
    });

    const text = await res.text();

    let json;
    try {
      json = text ? JSON.parse(text) : {};
    } catch (_) {
      throw new Error(
        `Respons proxy bukan JSON (HTTP ${res.status}): ${text.slice(0, 250)}`
      );
    }

    if (!res.ok) {
      throw new Error(
        json.message ||
        json.error ||
        `HTTP ${res.status}: Request gagal`
      );
    }

    if (json.ok === false) {
      throw new Error(
        json.message ||
        json.error ||
        `Backend menolak action: ${action}`
      );
    }

    return json;

  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error(
        `Request ${action} timeout setelah ${API_TIMEOUT_MS / 1000} detik. Periksa API proxy dan backend.`
      );
    }

    if (
      err instanceof TypeError &&
      /fetch/i.test(err.message)
    ) {
      throw new Error(
        'Tidak dapat menghubungi API proxy. Periksa koneksi dan endpoint /api/proxy.'
      );
    }

    throw err;

  } finally {
    clearTimeout(timeoutId);
  }
}
