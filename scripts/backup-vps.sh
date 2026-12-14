#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="${OMEGA_APP_DIR:-/opt/iki-kafadar-ai-tv-omega}"
BACKUP_DIR="${OMEGA_BACKUP_DIR:-/root/omega-backups}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"

if [[ "${EUID}" -ne 0 ]]; then
  echo "Yedekleme için root olarak çalıştır: sudo bash scripts/backup-vps.sh"
  exit 1
fi
if [[ ! -f "$APP_DIR/.env" ]]; then
  echo "Kurulum bulunamadı: $APP_DIR/.env"
  exit 1
fi
cd "$APP_DIR"
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"
umask 077

docker compose exec -T omega tar -czf - -C /app/data . > "$BACKUP_DIR/omega-data-$STAMP.tar.gz"
tar -czf "$BACKUP_DIR/omega-config-$STAMP.tar.gz" .env docker-compose.yml Caddyfile mediamtx.yml
chmod 600 "$BACKUP_DIR/omega-data-$STAMP.tar.gz" "$BACKUP_DIR/omega-config-$STAMP.tar.gz"

echo "Yedek tamamlandı:"
echo "$BACKUP_DIR/omega-data-$STAMP.tar.gz"
echo "$BACKUP_DIR/omega-config-$STAMP.tar.gz"
echo "UYARI: Yapılandırma yedeği gizli anahtarlar içerir. Dosyaları herkese açık paylaşma."
