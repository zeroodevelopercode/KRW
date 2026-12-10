#!/usr/bin/env bash
set -euo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  echo "Run this installer as root: sudo bash server/vps-agent/install.sh"
  exit 1
fi

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
WG_INTERFACE="${WG_INTERFACE:-wg0}"
NODE_BIN="$(command -v node || true)"

if [[ -z "$NODE_BIN" ]]; then
  echo "Node.js is not installed or not available in PATH."
  exit 1
fi
if ! command -v wg >/dev/null 2>&1 || ! command -v wg-quick >/dev/null 2>&1; then
  echo "WireGuard tools were not found."
  exit 1
fi
if ! wg show "$WG_INTERFACE" >/dev/null 2>&1; then
  echo "WireGuard interface $WG_INTERFACE is not running. No server configuration was changed."
  exit 1
fi

SERVER_PUBLIC_KEY="$(wg show "$WG_INTERFACE" public-key)"
if [[ -z "$SERVER_PUBLIC_KEY" ]]; then
  echo "Could not read the public key for $WG_INTERFACE."
  exit 1
fi

install -d -m 0750 /opt/rwbz-agent
install -m 0640 "$SCRIPT_DIR/agent.mjs" /opt/rwbz-agent/agent.mjs

if [[ ! -f /etc/rwbz-agent.env ]]; then
  if ! command -v openssl >/dev/null 2>&1; then
    echo "OpenSSL is required to create the agent token."
    exit 1
  fi
  AGENT_TOKEN="$(openssl rand -hex 32)"
  cat > /etc/rwbz-agent.env <<EOF
RWBZ_API_URL=https://krw-rwbz.vercel.app
RWBZ_AGENT_TOKEN=$AGENT_TOKEN
RWBZ_SERVER_PUBLIC_KEY=$SERVER_PUBLIC_KEY
RWBZ_SERVER_ENDPOINT=199.246.88.184:51820
WG_INTERFACE=$WG_INTERFACE
EOF
  chmod 0600 /etc/rwbz-agent.env
  echo
  echo "Agent token created locally. Add this value in Supabase Dashboard > Edge Functions > Secrets:"
  echo "Name: RWBZ_AGENT_TOKEN"
  echo "Value:"
  echo "$AGENT_TOKEN"
  echo
  echo "Keep this token private. Do not send it in chat or commit it to Git."
else
  echo "Existing /etc/rwbz-agent.env found; it was not overwritten."
  echo "If the server public key or endpoint changed, edit that file manually."
fi

cat > /etc/systemd/system/rwbz-agent.service <<EOF
[Unit]
Description=RWBZ WireGuard provisioning agent
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=root
WorkingDirectory=/opt/rwbz-agent
EnvironmentFile=/etc/rwbz-agent.env
ExecStart=$NODE_BIN /opt/rwbz-agent/agent.mjs
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
echo
echo "Agent files installed. The service has NOT been started yet."
echo "After setting RWBZ_AGENT_TOKEN in Supabase Function Secrets, run:"
echo "  systemctl enable --now rwbz-agent"
