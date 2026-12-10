# RWBZ VPS agent

The website and API use the existing Vercel hostname. No DNS record or separate `api` subdomain is needed.

## What it does

- Polls `https://krw-rwbz.vercel.app/api/v1/agent/claim` over outbound HTTPS.
- Claims one pending device registration at a time.
- Adds only the device's **public** WireGuard key to the already-running `wg0` interface.
- Persists the current peer set with `wg-quick save wg0`; it does not restart the interface or replace NAT rules.
- Reports the assigned address and server public connection details to the API.

The IP allocator reserves `10.66.0.1` for the server and starts client allocations at `10.66.0.3`, leaving the existing `.2` peer untouched. Device private keys are never sent to the API or VPS.

## Install on the VPS

From a clone of this repository, run:

```bash
sudo bash server/vps-agent/install.sh
```

The installer checks that `wg0` is already running, reads only its public key, creates a random agent token locally, and installs the systemd unit. It does not start the service yet.

1. Copy the locally printed token into Supabase Dashboard → Edge Functions → Secrets with the name `RWBZ_AGENT_TOKEN`.
2. Do not paste the token into chat, Git, or the app.
3. Start the agent:

```bash
sudo systemctl enable --now rwbz-agent
sudo systemctl status rwbz-agent
```

Logs:

```bash
sudo journalctl -u rwbz-agent -f
```

The default endpoint is `199.246.88.184:51820`. If the VPS public endpoint changes, update `RWBZ_SERVER_ENDPOINT` in `/etc/rwbz-agent.env` before restarting the service.

## API contract

- `POST /api/v1/peers/register` — authenticated user submits `deviceId`, `deviceName`, and `publicKey`.
- `GET /api/v1/peers/status?deviceId=...` — authenticated user reads their own registration.
- `POST /api/v1/agent/claim` — VPS agent claims a queued registration.
- `POST /api/v1/agent/complete` — VPS agent reports success or failure.

The API rejects private-key fields. Provisioning is not active until the agent token is configured and the VPS service is running.
