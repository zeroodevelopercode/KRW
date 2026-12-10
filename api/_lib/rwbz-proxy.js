export async function proxyRwbz(req, res, action) {
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, content-type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Cache-Control": "no-store",
  };

  for (const [key, value] of Object.entries(cors)) res.setHeader(key, value);
  if (req.method === "OPTIONS") return res.status(204).end();

  const allowed = action === "status" ? ["GET"] : ["POST"];
  if (!allowed.includes(req.method)) {
    res.setHeader("Allow", allowed.join(", "));
    return res.status(405).json({ error: "method_not_allowed" });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!supabaseUrl || !publishableKey) {
    return res.status(503).json({ error: "api_environment_not_configured" });
  }

  const target = new URL("/functions/v1/rwbz-api", supabaseUrl);
  target.searchParams.set("action", action);

  if (action === "status") {
    const incoming = new URL(req.url, "https://rwbz.invalid");
    const deviceId = incoming.searchParams.get("deviceId");
    if (deviceId) target.searchParams.set("device_id", deviceId);
  }

  const headers = {
    apikey: publishableKey,
    "Content-Type": "application/json",
  };
  if (req.headers.authorization) headers.Authorization = req.headers.authorization;

  let body;
  if (req.method !== "GET" && req.method !== "HEAD") {
    body = req.body;
    if (typeof body === "string") {
      // Preserve a caller-provided JSON body.
    } else if (body !== undefined) {
      body = JSON.stringify(body);
    }
  }

  try {
    const upstream = await fetch(target, {
      method: req.method,
      headers,
      body,
    });
    const contentType = upstream.headers.get("content-type") || "application/json";
    const payload = await upstream.text();
    res.status(upstream.status);
    res.setHeader("Content-Type", contentType);
    return res.send(payload);
  } catch {
    return res.status(502).json({ error: "upstream_unavailable" });
  }
}
