#!/usr/bin/env bash
set -euo pipefail

# Hardened Ubuntu 24.04 LTS / Debian 12+ bootstrap for DungeonCrawler2D home server.
# Usage:
#   sudo ADMIN_CIDR="192.168.1.50/32" bash setup-ubuntu.sh
#
# ADMIN_CIDR should be your main-LAN admin machine IP (or admin VLAN CIDR) allowed to SSH in.

if [[ "${EUID}" -ne 0 ]]; then
  echo "Error: run this script with sudo." >&2
  exit 1
fi

ADMIN_CIDR="${ADMIN_CIDR:-}"
if [[ -z "${ADMIN_CIDR}" ]]; then
  echo "Error: set ADMIN_CIDR (e.g., sudo ADMIN_CIDR=192.168.1.50/32 bash $0)" >&2
  exit 1
fi

APP_DIR="${APP_DIR:-/opt/dc2d}"
SSH_PORT="${SSH_PORT:-22}"
TARGET_USER="${SUDO_USER:-$(whoami)}"

echo "==> Installing base security & utility packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq \
  apt-listchanges \
  ca-certificates \
  curl \
  fail2ban \
  gnupg \
  sqlite3 \
  ufw \
  unattended-upgrades

echo "==> Configuring automatic security updates (unattended-upgrades)"
cat >/etc/apt/apt.conf.d/20auto-upgrades <<'EOF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Download-Upgradeable-Packages "1";
APT::Periodic::AutocleanInterval "7";
APT::Periodic::Unattended-Upgrade "1";
EOF

cat >/etc/apt/apt.conf.d/51dc2d-unattended-upgrades <<'EOF'
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "04:00";
Unattended-Upgrade::Remove-Unused-Kernel-Packages "true";
Unattended-Upgrade::Remove-Unused-Dependencies "true";
EOF

echo "==> Configuring UFW firewall (SSH restricted to ${ADMIN_CIDR})"
ufw --force reset >/dev/null
ufw default deny incoming
ufw default allow outgoing
ufw allow from "${ADMIN_CIDR}" to any port "${SSH_PORT}" proto tcp comment "Admin SSH only"
ufw --force enable

echo "==> Configuring fail2ban for SSH"
cat >/etc/fail2ban/jail.d/sshd.local <<EOF
[sshd]
enabled = true
port = ${SSH_PORT}
maxretry = 5
bantime = 1h
findtime = 10m
EOF
systemctl enable --now fail2ban

echo "==> Checking SSH key presence before disabling password auth"
USER_HOME="$(getent passwd "${TARGET_USER}" | cut -d: -f6)"
if [[ -s "${USER_HOME}/.ssh/authorized_keys" ]]; then
  cat >/etc/ssh/sshd_config.d/99-dc2d-hardening.conf <<'EOF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
X11Forwarding no
AllowAgentForwarding no
AllowTcpForwarding no
EOF
  systemctl reload ssh || systemctl reload sshd || true
  echo "    SSH password auth disabled (authorized_keys found for ${TARGET_USER})."
else
  echo "    WARNING: ${USER_HOME}/.ssh/authorized_keys not found; skipping PasswordAuthentication=no to avoid lockout."
fi

echo "==> Installing Docker Engine & Compose plugin"
if ! command -v docker >/dev/null 2>&1; then
  . /etc/os-release
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL "https://download.docker.com/linux/${ID}/gpg" -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo \
    "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/${ID} \
    ${VERSION_CODENAME} stable" >/etc/apt/sources.list.d/docker.list
  apt-get update -qq
  apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi

mkdir -p /etc/docker
cat >/etc/docker/daemon.json <<'EOF'
{
  "live-restore": true,
  "no-new-privileges": true,
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  }
}
EOF
systemctl enable --now docker
systemctl reload docker || systemctl restart docker

echo "==> Creating ${APP_DIR} directories"
mkdir -p "${APP_DIR}/data" "${APP_DIR}/backups"
chown -R 1000:1000 "${APP_DIR}/data"
chmod 750 "${APP_DIR}/data" "${APP_DIR}/backups"

echo "==> Installing systemd auto-update timer (pulls GHCR images every 5 min)"
cat >/etc/systemd/system/dc2d-auto-update.service <<EOF
[Unit]
Description=Pull and restart updated DungeonCrawler2D containers
After=docker.service network-online.target
Requires=docker.service

[Service]
Type=oneshot
WorkingDirectory=${APP_DIR}
ExecStart=/bin/sh -c 'docker compose pull -q && docker compose up -d --remove-orphans && docker image prune -f'
EOF

cat >/etc/systemd/system/dc2d-auto-update.timer <<'EOF'
[Unit]
Description=Check for DungeonCrawler2D container updates every 5 minutes

[Timer]
OnBootSec=2min
OnUnitActiveSec=5min
Persistent=true

[Install]
WantedBy=timers.target
EOF

echo "==> Installing daily world-data backup timer (03:30 AM, 14-day retention)"
cat >/usr/local/sbin/dc2d-backup.sh <<EOF
#!/usr/bin/env bash
set -euo pipefail
STAMP="\$(date +%Y%m%d-%H%M%S)"
STAGE_DIR="\$(mktemp -d)"
trap 'rm -rf "\${STAGE_DIR}"' EXIT

for db in "${APP_DIR}"/data/*.db "${APP_DIR}"/data/*.sqlite; do
  [[ -e "\$db" ]] || continue
  sqlite3 "\$db" ".backup '\${STAGE_DIR}/\$(basename "\$db")'"
done

for json in "${APP_DIR}"/data/*.json; do
  [[ -e "\$json" ]] || continue
  cp "\$json" "\${STAGE_DIR}/"
done

if [[ -n "\$(ls -A "\${STAGE_DIR}")" ]]; then
  tar -czf "${APP_DIR}/backups/dc2d-data-\${STAMP}.tar.gz" -C "\${STAGE_DIR}" .
fi

find "${APP_DIR}/backups" -type f -name 'dc2d-data-*.tar.gz' -mtime +14 -delete
EOF
chmod 700 /usr/local/sbin/dc2d-backup.sh

cat >/etc/systemd/system/dc2d-backup.service <<'EOF'
[Unit]
Description=Backup DungeonCrawler2D world data

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/dc2d-backup.sh
EOF

cat >/etc/systemd/system/dc2d-backup.timer <<'EOF'
[Unit]
Description=Daily DungeonCrawler2D world data backup

[Timer]
OnCalendar=*-*-* 03:30:00
RandomizedDelaySec=300
Persistent=true

[Install]
WantedBy=timers.target
EOF

systemctl daemon-reload
systemctl enable --now dc2d-auto-update.timer dc2d-backup.timer

echo "==> Done! Next: copy docker-compose.yml and .env into ${APP_DIR}, log in to GHCR, and run 'docker compose up -d'."
