import { proxyRwbz } from "../../../server/vercel/rwbz-proxy.js";

export default function handler(req, res) {
  return proxyRwbz(req, res, "agent-complete");
}
