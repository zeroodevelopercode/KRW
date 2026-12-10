export default function handler(_req, res) {
  res.setHeader("Cache-Control", "no-store");
  return res.status(200).json({
    service: "rwbz-api",
    status: "ok",
    supabaseConfigured: Boolean(
      process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY
    ),
    routes: [
      "/api/v1/peers/register",
      "/api/v1/peers/status",
      "/api/v1/agent/claim",
      "/api/v1/agent/complete"
    ]
  });
}
