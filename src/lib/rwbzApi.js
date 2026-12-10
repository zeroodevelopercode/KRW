import { supabase } from "./supabase";

const RWBZ_API_BASE = "https://krw-rwbz.vercel.app";

async function request(path, options = {}) {
  if (!supabase) throw new Error("Supabase belum dikonfigurasi.");

  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  const accessToken = data.session?.access_token;
  if (!accessToken) throw new Error("Sesi login tidak ditemukan.");

  const response = await fetch(`${RWBZ_API_BASE}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      ...options.headers,
    },
    cache: "no-store",
  });

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw new Error("Server RWBZ mengirim respons yang tidak valid. Periksa koneksi API.");
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error || "Permintaan RWBZ gagal.");
    error.status = response.status;
    throw error;
  }
  return payload;
}

export function registerRwbzDevice({ deviceId, deviceName, publicKey }) {
  return request("/api/v1/peers/register", {
    method: "POST",
    body: JSON.stringify({ deviceId, deviceName, publicKey }),
  });
}

export function getRwbzPeerStatus(deviceId) {
  const query = deviceId ? `?deviceId=${encodeURIComponent(deviceId)}` : "";
  return request(`/api/v1/peers/status${query}`, { method: "GET" });
}
