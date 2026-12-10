import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Cache-Control": "no-store",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
function readServiceKey() {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    return keys.default ?? "";
  } catch {
    return "";
  }
}
const SERVICE_KEY = readServiceKey();
const admin = SUPABASE_URL && SERVICE_KEY
  ? createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  : null;

const fields = "id,device_id,device_name,public_key,status,assigned_ip,server_public_key,server_endpoint,error_code,created_at,updated_at,provisioned_at";
const keyPattern = /^[A-Za-z0-9+/]{43}=$/;
const idPattern = /^[A-Za-z0-9._:-]{8,128}$/;

function reply(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function readJson(req) {
  try {
    return await req.json();
  } catch {
    return null;
  }
}

async function authenticatedUser(req) {
  const header = req.headers.get("Authorization") ?? "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match || !admin) return null;
  const { data, error } = await admin.auth.getUser(match[1]);
  if (error || !data?.user) return null;
  return data.user;
}

async function digest(value) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}

async function safeEqual(left, right) {
  if (!left || !right) return false;
  const [a, b] = await Promise.all([digest(left), digest(right)]);
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function authorizedAgent(req) {
  const configured = Deno.env.get("RWBZ_AGENT_TOKEN") ?? "";
  const header = req.headers.get("Authorization") ?? "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  return Boolean(configured && match && await safeEqual(match[1], configured));
}

async function registerPeer(req, user) {
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });
  const body = await readJson(req);
  if (!body || typeof body !== "object" || "privateKey" in body || "private_key" in body) {
    return reply(400, { error: "invalid_request" });
  }
  const deviceId = typeof body.deviceId === "string" ? body.deviceId.trim() : "";
  const publicKey = typeof body.publicKey === "string" ? body.publicKey.trim() : "";
  const deviceName = typeof body.deviceName === "string" ? body.deviceName.trim().slice(0, 64) : "Android device";
  if (!idPattern.test(deviceId) || !keyPattern.test(publicKey) || !deviceName) {
    return reply(400, { error: "invalid_device_identity" });
  }

  const { data: existing, error: lookupError } = await admin
    .from("rwbz_peer_requests")
    .select(fields)
    .eq("user_id", user.id)
    .eq("device_id", deviceId)
    .maybeSingle();

  if (lookupError) return reply(503, { error: "database_unavailable" });
  if (existing) {
    if (existing.public_key !== publicKey) return reply(409, { error: "device_identity_conflict" });
    if (existing.status === "failed") {
      const { data: retried, error: retryError } = await admin
        .from("rwbz_peer_requests")
        .update({
          status: "pending",
          assigned_ip: null,
          error_code: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id)
        .eq("status", "failed")
        .select(fields)
        .single();
      if (retryError) return reply(503, { error: "registration_retry_unavailable" });
      return reply(200, { request: retried, reused: true, retried: true });
    }
    return reply(200, { request: existing, reused: true });
  }

  const { data, error } = await admin
    .from("rwbz_peer_requests")
    .insert({
      user_id: user.id,
      device_id: deviceId,
      device_name: deviceName,
      public_key: publicKey,
      status: "pending",
    })
    .select(fields)
    .single();

  if (error) {
    if (error.code === "23505") return reply(409, { error: "public_key_already_registered" });
    return reply(503, { error: "registration_unavailable" });
  }
  return reply(201, { request: data, reused: false });
}

async function peerStatus(req, user) {
  if (req.method !== "GET") return reply(405, { error: "method_not_allowed" });
  const url = new URL(req.url);
  const deviceId = url.searchParams.get("device_id");
  let query = admin.from("rwbz_peer_requests").select(fields).eq("user_id", user.id);
  if (deviceId) {
    if (!idPattern.test(deviceId)) return reply(400, { error: "invalid_device_id" });
    query = query.eq("device_id", deviceId);
  } else {
    query = query.order("created_at", { ascending: false }).limit(10);
  }
  const { data, error } = await query;
  if (error) return reply(503, { error: "status_unavailable" });
  return reply(200, { requests: data ?? [] });
}

async function claimPeer(req) {
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });
  if (!Deno.env.get("RWBZ_AGENT_TOKEN")) return reply(503, { error: "agent_secret_not_configured" });
  if (!await authorizedAgent(req)) return reply(401, { error: "unauthorized_agent" });
  const { data, error } = await admin.rpc("claim_rwbz_peer_request");
  if (error) return reply(503, { error: "queue_unavailable" });
  const job = Array.isArray(data) ? data[0] ?? null : data ?? null;
  if (!job) return reply(200, { job: null });
  return reply(200, {
    job: {
      id: job.id,
      public_key: job.public_key,
      assigned_ip: String(job.assigned_ip ?? "").split("/")[0],
      device_name: job.device_name,
    },
  });
}

async function completePeer(req) {
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });
  if (!Deno.env.get("RWBZ_AGENT_TOKEN")) return reply(503, { error: "agent_secret_not_configured" });
  if (!await authorizedAgent(req)) return reply(401, { error: "unauthorized_agent" });
  const body = await readJson(req);
  if (!body || typeof body !== "object" || !/^[0-9a-f-]{36}$/i.test(String(body.id ?? ""))) {
    return reply(400, { error: "invalid_request" });
  }

  if (body.ok === true) {
    const serverPublicKey = typeof body.serverPublicKey === "string" ? body.serverPublicKey.trim() : "";
    const serverEndpoint = typeof body.serverEndpoint === "string" ? body.serverEndpoint.trim() : "";
    if (!keyPattern.test(serverPublicKey) || !/^[A-Za-z0-9.-]+:\d{1,5}$/.test(serverEndpoint)) {
      return reply(400, { error: "invalid_server_configuration" });
    }
    const port = Number(serverEndpoint.split(":").at(-1));
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      return reply(400, { error: "invalid_server_endpoint" });
    }
    const { data, error } = await admin
      .from("rwbz_peer_requests")
      .update({
        status: "active",
        server_public_key: serverPublicKey,
        server_endpoint: serverEndpoint,
        error_code: null,
        provisioned_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", body.id)
      .eq("status", "provisioning")
      .select(fields)
      .maybeSingle();
    if (error) return reply(503, { error: "completion_unavailable" });
    if (!data) return reply(409, { error: "request_not_in_provisioning_state" });
    return reply(200, { request: data });
  }

  const errorCode = typeof body.errorCode === "string" && /^[a-z0-9_]{1,64}$/.test(body.errorCode)
    ? body.errorCode
    : "provisioning_failed";
  const { data, error } = await admin
    .from("rwbz_peer_requests")
    .update({
      status: "failed",
      assigned_ip: null,
      error_code: errorCode,
      updated_at: new Date().toISOString(),
    })
    .eq("id", body.id)
    .eq("status", "provisioning")
    .select(fields)
    .maybeSingle();
  if (error) return reply(503, { error: "completion_unavailable" });
  if (!data) return reply(409, { error: "request_not_in_provisioning_state" });
  return reply(200, { request: data });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (!admin) return reply(503, { error: "backend_not_configured" });

  const action = new URL(req.url).searchParams.get("action") ?? "";
  try {
    if (action === "agent-claim") return await claimPeer(req);
    if (action === "agent-complete") return await completePeer(req);

    const user = await authenticatedUser(req);
    if (!user) return reply(401, { error: "unauthorized" });
    if (action === "register") return await registerPeer(req, user);
    if (action === "status") return await peerStatus(req, user);
    return reply(404, { error: "not_found" });
  } catch {
    return reply(500, { error: "internal_error" });
  }
});
