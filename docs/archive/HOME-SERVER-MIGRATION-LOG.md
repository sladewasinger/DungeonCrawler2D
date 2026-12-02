# Home Server Migration & Hardening Log (December 2026)

Historical record of migrating **DungeonCrawler2D** from **AWS (S3 + CloudFront)** and **Fly.io (`dfw`)** to Austin's self-hosted Ubuntu home server (`austin-Precision-5820-Tower` / `home.server`).

---

## 1. Architecture Summary

- **Zero Open Router Ports**: Inbound traffic enters via an outbound-only **Cloudflare Tunnel** (`cloudflared` container), hiding the home IP.
- **Network Isolation**: Server sits on an isolated **ASUS Guest Network Pro VLAN** (`192.168.53.0/24`) with `Access Intranet = OFF`, plus an explicit one-way `iptables` rule allowing SSH (`22`) only from `192.168.50.0/24`.
- **Hardened Containers**: `client` (`nginxinc/nginx-unprivileged`), `game-server` (non-root UID `1000`), and `cloudflared` run on an isolated `dc2d-net` Docker bridge with `read_only: true`, `cap_drop: [ALL]`, `no-new-privileges: true`, and zero host ports bound.
- **Hands-Off Updates & Backups**:
  - OS security patches: `unattended-upgrades` (auto-reboots at `04:00` if needed).
  - App containers: `.github/workflows/publish-ghcr.yml` pushes images to `ghcr.io`; `dc2d-auto-update.timer` pulls & restarts changed containers every 5 minutes without mounting `/var/run/docker.sock`.
  - World saves: `dc2d-backup.timer` snapshots `/opt/dc2d/data` daily at `03:30` with 14-day retention.

---

## 2. Router Setup: ASUS RT-AX86U Pro + Asuswrt-Merlin

### Why Asuswrt-Merlin
- Downloaded from [asuswrt-merlin.net](https://www.asuswrt-merlin.net/) (`3006.102.x` branch for `RT-AX86U_PRO`, preserving **AiMesh** and **Guest Network Pro / VLAN** support).
- Stock ASUSWRT's **LAN → DHCP Server** GUI rejects `192.168.53.x` IPs (*"not a valid IP address!"*, since it only validates `192.168.50.x`) and rejects dots in hostnames (e.g. `home.server`), and stock ASUSWRT has no GUI for inter-VLAN firewall rules. Merlin unlocks **JFFS + SSH** to configure both cleanly.

### Guest Network Pro & VLAN Port
1. **Guest Network Pro**: Created `GameServer` network with:
   - **Use same subnet as main network**: `OFF` (assigned `192.168.53.0/24`)
   - **Access Intranet**: `OFF`
   - **DHCP Server**: `ON`
2. **LAN → VLAN**: Assigned the server's physical Ethernet port to the `GameServer` VLAN in **Access (Untagged)** mode (so Ubuntu needs no VLAN tagging).

### JFFS `dnsmasq` (Local DNS + Static Reservation)
Enabled **Administration → System → Enable JFFS custom scripts and configs = Yes** and **Enable SSH = LAN only**.

On the router (`ssh <router-admin>@192.168.50.1`), configured `/jffs/configs/dnsmasq.conf.add`:
```sh
address=/home.server/192.168.53.2
dhcp-host=<MAC_ADDRESS>,192.168.53.2,home.server
```
Validated and applied with:
```sh
dnsmasq --test && service restart_dnsmasq
```
*(Gotcha hit: duplicate `dhcp-host` lines for the same IP cause `dnsmasq` to fail to start and browsers to show `DNS_PROBE_FINISHED_BAD_CONFIG`. Always run `dnsmasq --test` before restarting.)*

### JFFS Inter-VLAN Firewall (One-Way SSH Only)
Created `/jffs/scripts/firewall-start` on the router so desktop/laptop (`192.168.50.0/24`) can SSH to `home.server` (`192.168.53.2:22`), while `home.server` cannot initiate connections into the main LAN:
```sh
#!/bin/sh
iptables -I FORWARD -s 192.168.50.0/24 -d 192.168.53.2 -p tcp --dport 22 -j ACCEPT
iptables -I FORWARD -s 192.168.53.2 -d 192.168.50.0/24 -m state --state ESTABLISHED,RELATED -j ACCEPT
```
Applied with:
```sh
chmod +x /jffs/scripts/firewall-start
service restart_firewall
```

---

## 3. Ubuntu Server Bootstrap (`home.server`)

Copied deployment files from Windows PowerShell (`d:\repos\dungeoncrawler2D`):
```powershell
scp infra\home-server\setup-ubuntu.sh infra\home-server\docker-compose.yml infra\home-server\.env.example austin@home.server:~/
```

Ran the bootstrap script on `home.server`:
```bash
sudo ADMIN_CIDR="192.168.50.0/24" bash ~/setup-ubuntu.sh
```
*(Gotcha hit: on the first run, `ufw --force enable` failed with `Extension addrtype not supported` because a pending kernel update hadn't been rebooted into yet. Running `sudo ufw disable && sudo reboot` from the local console loaded the new kernel, and re-running `setup-ubuntu.sh` completed cleanly.)*

Staged Compose files into `/opt/dc2d`:
```bash
sudo cp ~/docker-compose.yml /opt/dc2d/docker-compose.yml
sudo cp ~/.env.example /opt/dc2d/.env
sudo chmod 600 /opt/dc2d/.env
```

---

## 4. DNS & Cloudflare Zero Trust Tunnel

1. **Cloudflare Dashboard** ([dash.cloudflare.com](https://dash.cloudflare.com)): Added `austinwasinger.com` on the **Free ($0/mo)** plan.
2. **Namecheap** ([namecheap.com](https://www.namecheap.com)): Switched `austinwasinger.com` **Nameservers** to **Custom DNS** with Cloudflare's two nameservers.
3. **SSL/TLS → Overview**: Set to **Full (strict)**.
4. **Zero Trust → Networks → Tunnels**: Created `dc2d-home` (`Cloudflared` Docker connector), copied the `eyJ...` token into `/opt/dc2d/.env` (`CLOUDFLARE_TUNNEL_TOKEN=...`), and routed:
   - `dungeoncrawl2d.austinwasinger.com` → `HTTP` → `client:8080`
   - `ws.dungeoncrawl2d.austinwasinger.com` → `HTTP` → `game-server:8080`

---

## 5. Repo Files Added / Updated

- [`packages/client/Dockerfile`](../../packages/client/Dockerfile) & [`infra/home-server/nginx.conf`](../../infra/home-server/nginx.conf)
- [`infra/home-server/docker-compose.yml`](../../infra/home-server/docker-compose.yml) & [`infra/home-server/.env.example`](../../infra/home-server/.env.example)
- [`infra/home-server/setup-ubuntu.sh`](../../infra/home-server/setup-ubuntu.sh)
- [`.github/workflows/publish-ghcr.yml`](../../.github/workflows/publish-ghcr.yml)
- [`docs/HOME-SERVER-DEPLOYMENT.md`](../HOME-SERVER-DEPLOYMENT.md) & [`infra/README.md`](../../infra/README.md)

---

## 6. Useful Day-2 Commands (Future Reference)

```bash
# Check running containers & health
cd /opt/dc2d && sudo docker compose ps

# Tail logs
sudo docker compose logs -f cloudflared
sudo docker compose logs -f game-server

# Check auto-update & backup timers
systemctl list-timers 'dc2d-*'
journalctl -u dc2d-auto-update.service -n 50

# Manual backup
sudo /usr/local/sbin/dc2d-backup.sh
ls -lh /opt/dc2d/backups/
```
