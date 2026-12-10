import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);
const API_URL = (process.env.RWBZ_API_URL || "https://krw-rwbz.vercel.app").replace(/\/+$/, "");
const TOKEN = process.env.RWBZ_AGENT_TOKEN || "";
const WG_INTERFACE = process.env.WG_INTERFACE || "wg0";
const SERVER_PUBLIC_KEY = process.env.RWBZ_SERVER_PUBLIC_KEY || "";
const SERVER_ENDPOINT = process.env.RWBZ_SERVER_ENDPOINT || "199.246.88.184:51820";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const keyPattern = /^[A-Za-z0-9+/]{43}=$/;

if (!TOKEN || !keyPattern.test(SERVER_PUBLIC_KEY) || !/^[A-Za-z0-9.-]+:\d{1,5}$/.test(SERVER_ENDPOINT)) {
  throw new Error("RWBZ agent configuration is incomplete.");
}

async function api(action, payload = {}) {
  const response = await fetch(`${API_URL}/api/v1/agent/${action}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || `API request failed (${response.status})`);
  return result;
}

function validJob(job) {
  if (!job || typeof job.id !== "string" || !/^[0-9a-f-]{36}$/i.test(job.id)) return false;
  if (typeof job.public_key !== "string" || !keyPattern.test(job.public_key)) return false;
  if (typeof job.assigned_ip !== "string") return false;
  const parts = job.assigned_ip.split(".");
  if (parts.length !== 4 || parts[0] !== "10" || parts[1] !== "66" || parts[2] !== "0") return false;
  const last = Number(parts[3]);
  return Number.isInteger(last) && last >= 3 && last <= 254;
}

async function processJob(job) {
  if (!validJob(job)) throw new Error("Invalid provisioning job received.");
  const address = `${job.assigned_ip}/32`;
  let peerAdded = false;

  try {
    await run("wg", ["set", WG_INTERFACE, "peer", job.public_key, "allowed-ips", address], { timeout: 15000 });
    peerAdded = true;

    // Persist the live peer set without restarting wg0; existing peers and NAT rules remain in place.
    await run("wg-quick", ["save", WG_INTERFACE], { timeout: 15000 });

    await api("complete", {
      id: job.id,
      ok: true,
      serverPublicKey: SERVER_PUBLIC_KEY,
      serverEndpoint: SERVER_ENDPOINT,
    });
    console.log(`Provisioned ${job.device_name || "device"} at ${job.assigned_ip}`);
  } catch (error) {
    if (peerAdded) {
      await run("wg", ["set", WG_INTERFACE, "peer", job.public_key, "remove"], { timeout: 15000 }).catch(() => {});
      await run("wg-quick", ["save", WG_INTERFACE], { timeout: 15000 }).catch(() => {});
    }
    await api("complete", { id: job.id, ok: false, errorCode: "wireguard_apply_failed" }).catch(() => {});
    console.error("Peer provisioning failed:", error.message);
  }
}

console.log(`RWBZ agent online for ${WG_INTERFACE}`);
while (true) {
  try {
    const { job } = await api("claim");
    if (job) await processJob(job);
    else await sleep(5000);
  } catch (error) {
    console.error("RWBZ agent poll failed:", error.message);
    await sleep(10000);
  }
}
