/**
 * CALLSHEET - VERCEL API PROXY
 * File: api/proxy.js
 *
 * Vercel Environment Variables:
 *   CALLSHEET_GAS_URL
 *   CALLSHEET_API_TOKEN
 */

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({
      ok: false,
      message: "Method not allowed. Endpoint ini hanya menerima POST."
    });
  }

  const gasUrl = process.env.CALLSHEET_GAS_URL;
  const apiToken = process.env.CALLSHEET_API_TOKEN;

  if (!gasUrl || !apiToken) {
    return res.status(500).json({
      ok: false,
      message: "Environment Variables belum lengkap: CALLSHEET_GAS_URL dan CALLSHEET_API_TOKEN wajib diisi."
    });
  }

  let body = req.body;

  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({
        ok: false,
        message: "Body request bukan JSON yang valid."
      });
    }
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({
      ok: false,
      message: "Body request harus berupa object JSON."
    });
  }

  const action = String(body.action || "").trim();
  if (!action) {
    return res.status(400).json({
      ok: false,
      message: "Action tidak ditemukan."
    });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  try {
    const upstream = await fetch(gasUrl, {
      method: "POST",
      redirect: "follow",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        action,
        payload: body.payload || {},
        token: apiToken,
        _ts: body._ts || Date.now()
      }),
      signal: controller.signal
    });

    const raw = await upstream.text();

    let data;
    try {
      data = raw ? JSON.parse(raw) : {};
    } catch {
      return res.status(502).json({
        ok: false,
        message: "Google Apps Script mengembalikan respons yang bukan JSON.",
        upstreamStatus: upstream.status,
        detail: raw.slice(0, 400)
      });
    }

    if (!upstream.ok) {
      return res.status(502).json({
        ok: false,
        message: data.message || `Google Apps Script HTTP ${upstream.status}.`,
        upstreamStatus: upstream.status
      });
    }

    return res.status(200).json(data);
  } catch (err) {
    const timedOut = err && err.name === "AbortError";
    return res.status(timedOut ? 504 : 502).json({
      ok: false,
      message: timedOut
        ? "MasterRouter melewati batas tunggu 25 detik. Periksa Execution Log dan status Worker Area."
        : `Proxy gagal menghubungi Google Apps Script: ${String(err?.message || err)}`
    });
  } finally {
    clearTimeout(timeout);
  }
}
