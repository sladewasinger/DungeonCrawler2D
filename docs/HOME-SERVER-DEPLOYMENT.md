# Home Server Self-Hosting & Security Guide

Migrates **DungeonCrawler2D** off AWS (S3 + CloudFront) and Fly.io onto a hardened Ubuntu 24.04 LTS / Debian 12+ home server using **Docker Compose**, **GHCR**, and **Cloudflare Tunnel** (zero open router ports).

## Architecture

- **Public Ingress**: `cloudflared` container opens an outbound-only QUIC/HTTPS tunnel to Cloudflare Edge. No inbound ports are opened on your home router.
- **Frontend (`client`)**: `nginxinc/nginx-unprivileged` serving `packages/client/dist` on internal port `8080`.
- **Game Server (`game-server`)**: `@dc2d/game-server` running as non-root UID `1000` on internal port `8080`, persisting SQLite world state in `/opt/dc2d/data`.
- **Auto-Updates**:
  - OS security patches: `unattended-upgrades` (auto-reboots at `04:00` if required).
  - App containers: `.github/workflows/publish-ghcr.yml` pushes images to `ghcr.io`, and `dc2d-auto-update.timer` pulls & restarts changed containers every 5 minutes without exposing `/var/run/docker.sock` to any container.
  - Backups: `dc2d-backup.timer` snapshots `/opt/dc2d/data` daily at `03:30` with 14-day retention.

---

## Checklist: What You Need to Do

### 1. Router: Put the Server on an Isolated VLAN
1. Create a dedicated **Game-Server / DMZ VLAN** (e.g., VLAN `30`, subnet `10.30.0.0/24`) and assign your home server's switch port (or static DHCP reservation) to it.
2. Add **Firewall Rules** on your router (in top-down order):
   - **Allow** `Main LAN (Admin IP)` → `Game-Server VLAN` on TCP `22` (SSH).
   - **Allow** `Established / Related` return traffic.
   - **Block** `Game-Server VLAN` → `All Private / RFC1918 LANs` (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`).
   - **Allow** `Game-Server VLAN` → `WAN / Internet` (outbound HTTPS/443, QUIC/7844 for `cloudflared`, DNS/53, NTP/123).
   - **Zero Port Forwards** on WAN.

### 2. Namecheap → Cloudflare DNS
1. Add `austinwasinger.com` to a free **Cloudflare** account.
2. Verify Cloudflare imported your existing DNS records (so nothing else on your domain breaks).
3. In **Namecheap** → Domain List → `austinwasinger.com` → **Nameservers** → switch to **Custom DNS** and enter the two Cloudflare nameservers.

### 3. Cloudflare Zero Trust Tunnel
1. In Cloudflare Dashboard → **Zero Trust** → **Networks** → **Tunnels** → **Create a tunnel** (`Cloudflared`), name it `dc2d-home`.
2. Copy the **Tunnel Token** (looks like `eyJhIjoi...`).
3. Under **Routes → Published application**, add two routes:
   - `dungeoncrawl2d.austinwasinger.com` → Service URL: `http://client:8080`
   - `ws-dungeoncrawl2d.austinwasinger.com` → Service URL: `http://game-server:8080`
   *(Note: Cloudflare automatically removes/replaces any conflicting DNS records if you delete the old CloudFront/Fly CNAMEs first.)*
4. Under **SSL/TLS** → **Overview**, set mode to **Full (strict)**.

### 4. Bootstrap & Harden the Ubuntu Server
1. Ensure your SSH public key is in `~/.ssh/authorized_keys` on the server (so password auth can be safely disabled).
2. Copy [`infra/home-server/setup-ubuntu.sh`](../infra/home-server/setup-ubuntu.sh) to the server and run it with your admin machine's IP/CIDR:
   ```bash
   sudo ADMIN_CIDR="192.168.1.50/32" bash setup-ubuntu.sh
   ```
3. Copy [`infra/home-server/docker-compose.yml`](../infra/home-server/docker-compose.yml) and [`infra/home-server/.env.example`](../infra/home-server/.env.example) into `/opt/dc2d/`:
   ```bash
   sudo cp docker-compose.yml /opt/dc2d/docker-compose.yml
   sudo cp .env.example /opt/dc2d/.env
   sudo chmod 600 /opt/dc2d/.env
   ```
4. Edit `/opt/dc2d/.env` and paste your `CLOUDFLARE_TUNNEL_TOKEN` plus a strong random `ADMIN_TOKEN` (e.g. from `openssl rand -hex 32`) to unlock `https://dungeoncrawl2d.austinwasinger.com/admin.html`.
5. If your GHCR packages are private, create a GitHub Classic PAT with `read:packages` scope and log in once on the server:
   ```bash
   echo "<GITHUB_PAT>" | sudo docker login ghcr.io -u austinwasinger --password-stdin
   ```

### 5. Trigger Initial Image Build & Migrate Fly.io World Data
1. Push to `main` (or manually run **Publish container images to GHCR** in GitHub Actions) so `dungeoncrawler2d-client:latest` and `dungeoncrawler2d-server:latest` exist in `ghcr.io`.
2. Pull the existing world data from Fly.io before cutting over DNS:
   ```bash
   fly sftp shell -a dungeoncrawler2d-server
   # Inside fly sftp:
   # ls /data
   # get /data/world-save.db ./world-save.db
   ```
   Copy the downloaded file(s) to `/opt/dc2d/data/` on your home server and ensure UID `1000` owns them:
   ```bash
   sudo chown -R 1000:1000 /opt/dc2d/data
   ```

### 6. Start & Verify
```bash
cd /opt/dc2d
sudo docker compose up -d
sudo docker compose ps
sudo docker compose logs -f cloudflared
```
Once `client` and `game-server` report `(healthy)` and `cloudflared` shows registered tunnel connections:
- Visit `https://dungeoncrawl2d.austinwasinger.com` and verify multiplayer connection.
- Check `https://ws.dungeoncrawl2d.austinwasinger.com/health` returns `200 OK`.

### 7. Decommission AWS & Fly.io (After Verification)
1. Destroy Fly.io app/volume: `fly apps destroy dungeoncrawler2d-server`
2. Destroy AWS stack: `cd infra && terraform destroy`
3. Remove `.github/workflows/deploy-production.yml` and `fly.toml` once you no longer need them.
