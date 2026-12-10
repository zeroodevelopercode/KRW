import { supabase } from "./supabase";

async function request(path, options = {}) {
  if (!supabase) throw new Error("Supabase belum dikonfigurasi.");

  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  const accessToken = data.session?.access_token;
  if (!accessToken) throw new Error("Sesi login tidak ditemukan.");

  const response = await fetch(path, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      ...options.headers,
    },
    cache: "no-store",
  });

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
