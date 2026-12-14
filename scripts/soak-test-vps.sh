#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="${OMEGA_APP_DIR:-/opt/iki-kafadar-ai-tv-omega}"
PUBLIC_URL="${OMEGA_PUBLIC_URL:-}"
DURATION_SECONDS="${SOAK_DURATION_SECONDS:-18000}"
INTERVAL_SECONDS="${SOAK_INTERVAL_SECONDS:-30}"
REQUIRE_RTMP="${SOAK_REQUIRE_RTMP:-true}"
LOG_FILE="${SOAK_LOG_FILE:-/var/log/omega-five-hour-soak.log}"

if [[ "${EUID}" -ne 0 ]]; then
  echo "Testi root olarak çalıştır: sudo OMEGA_PUBLIC_URL=https://studio.ornek.com bash scripts/soak-test-vps.sh"
  exit 1
fi
if [[ -z "$PUBLIC_URL" || ! "$PUBLIC_URL" =~ ^https:// ]]; then
  echo "OMEGA_PUBLIC_URL geçerli bir HTTPS stüdyo adresi olmalı."
  exit 1
fi
if ! [[ "$DURATION_SECONDS" =~ ^[0-9]+$ && "$INTERVAL_SECONDS" =~ ^[0-9]+$ ]] || (( DURATION_SECONDS < 60 || INTERVAL_SECONDS < 10 )); then
  echo "Test süresi en az 60 saniye, kontrol aralığı en az 10 saniye olmalı."
  exit 1
fi
cd "$APP_DIR"
for bin in curl docker; do command -v "$bin" >/dev/null || { echo "$bin bulunamadı."; exit 1; }; done
mkdir -p "$(dirname "$LOG_FILE")"
touch "$LOG_FILE"
chmod 600 "$LOG_FILE"

services=(omega mediamtx caddy)
declare -A restart_baseline
for service in "${services[@]}"; do
  id="$(docker compose ps -q "$service")"
  [[ -n "$id" ]] || { echo "$service konteyneri çalışmıyor."; exit 1; }
  restart_baseline[$service]="$(docker inspect -f '{{.RestartCount}}' "$id")"
done

start_epoch="$(date +%s)"
end_epoch=$((start_epoch + DURATION_SECONDS))
failures=0
checks=0
echo "BAŞLANGIÇ $(date -Is) | hedef=${DURATION_SECONDS}s | adres=$PUBLIC_URL" | tee -a "$LOG_FILE"
while (( $(date +%s) < end_epoch )); do
  checks=$((checks + 1))
  now="$(date -Is)"
  if ! curl --silent --show-error --fail --max-time 10 "$PUBLIC_URL/api/health" >/dev/null; then
    echo "HATA $now | API sağlık kontrolü başarısız." | tee -a "$LOG_FILE"
    failures=$((failures + 1))
  fi

  for service in "${services[@]}"; do
    id="$(docker compose ps -q "$service")"
    if [[ -z "$id" ]]; then
      echo "HATA $now | $service konteyneri kayboldu." | tee -a "$LOG_FILE"
      failures=$((failures + 1)); continue
    fi
    restarts="$(docker inspect -f '{{.RestartCount}}' "$id")"
    if [[ "$restarts" != "${restart_baseline[$service]}" ]]; then
      echo "HATA $now | $service yeniden başladı (önce=${restart_baseline[$service]}, şimdi=$restarts)." | tee -a "$LOG_FILE"
      failures=$((failures + 1))
      restart_baseline[$service]="$restarts"
    fi
  done

  if [[ "$REQUIRE_RTMP" == "true" ]]; then
    if ! docker compose exec -T omega sh -lc "ps -ef | grep '[f]fmpeg.*rtmp' >/dev/null"; then
      echo "HATA $now | TikTok RTMP FFmpeg işlemi görünmüyor." | tee -a "$LOG_FILE"
      failures=$((failures + 1))
    fi
    probe="$(docker compose exec -T omega ffprobe -v error -show_entries stream=codec_type -of csv=p=0 -rtsp_transport tcp -i rtsp://mediamtx:8554/omega 2>/dev/null || true)"
    if [[ "$probe" != *video* ]]; then
      echo "HATA $now | Sunucu tarafındaki 3D medya kaynağında görüntü akışı yok." | tee -a "$LOG_FILE"
      failures=$((failures + 1))
    fi
    if [[ "$probe" != *audio* ]]; then
      echo "UYARI $now | Medya kaynağında ses akışı algılanmadı." | tee -a "$LOG_FILE"
    fi
  fi

  elapsed=$(( $(date +%s) - start_epoch ))
  echo "KONTROL $now | geçen=${elapsed}s | kontrol=$checks | hata=$failures" | tee -a "$LOG_FILE"
  sleep "$INTERVAL_SECONDS"
done

elapsed=$(( $(date +%s) - start_epoch ))
if (( failures > 0 )); then
  echo "BAŞARISIZ | geçen=${elapsed}s | kontrol=$checks | hata=$failures | günlük=$LOG_FILE" | tee -a "$LOG_FILE"
  exit 1
fi
echo "TAMAMLANDI | geçen=${elapsed}s | kontrol=$checks | hata=0 | günlük=$LOG_FILE" | tee -a "$LOG_FILE"
echo "Not: Bu test sunucu, medya kaynağı ve FFmpeg süreçlerinin sürekliliğini kontrol eder. TikTok'un yayını kabul ettiğini doğrulamak için TikTok LIVE ekranı ayrıca gözlenmelidir." | tee -a "$LOG_FILE"
