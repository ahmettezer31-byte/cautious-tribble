#!/usr/bin/env bash
set -Eeuo pipefail

REPO_URL="https://github.com/ahmettezer31-byte/cautious-tribble.git"
APP_DIR="${OMEGA_APP_DIR:-/opt/iki-kafadar-ai-tv-omega}"

if [[ "${EUID}" -ne 0 ]]; then
  echo "Bu kurulum komutunu root olarak çalıştır: sudo bash scripts/install-vps.sh"
  exit 1
fi
if ! command -v apt-get >/dev/null 2>&1; then
  echo "Bu otomatik kurulum Ubuntu/Debian içindir."
  exit 1
fi

. /etc/os-release
case "${ID:-}" in ubuntu|debian) ;; *) echo "Ubuntu 22.04/24.04 veya Debian 12 önerilir."; exit 1 ;; esac

echo "=== İKİ KAFADAR AI TV OMEGA / VPS KURULUMU ==="
apt-get update
apt-get install -y ca-certificates curl git openssl gnupg ufw

# Docker'ın resmî deposundan Engine ve Compose eklentisi.
install -m 0755 -d /etc/apt/keyrings
curl -fsSL "https://download.docker.com/linux/${ID}/gpg" -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc
ARCH="$(dpkg --print-architecture)"
CODENAME="${VERSION_CODENAME:-$UBUNTU_CODENAME}"
echo "deb [arch=${ARCH} signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/${ID} ${CODENAME} stable" > /etc/apt/sources.list.d/docker.list
apt-get update
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable --now docker

if [[ ! -d "$APP_DIR/.git" ]]; then
  mkdir -p "$(dirname "$APP_DIR")"
  git clone "$REPO_URL" "$APP_DIR"
else
  git -C "$APP_DIR" pull --ff-only
fi
cd "$APP_DIR"

read -rp "Stüdyo alan adı (ör. omega-studyo.duckdns.org): " OMEGA_HOST
read -rp "Medya alan adı (ör. omega-medya.duckdns.org): " MEDIAMTX_HOST
read -rp "SSL sertifikası e-posta adresi: " ACME_EMAIL
read -rp "TikTok kullanıcı adı [2kafadaralsat]: " TIKTOK_USERNAME
TIKTOK_USERNAME="${TIKTOK_USERNAME:-2kafadaralsat}"

if [[ ! "$OMEGA_HOST" =~ ^[A-Za-z0-9.-]+$ || ! "$MEDIAMTX_HOST" =~ ^[A-Za-z0-9.-]+$ || "$OMEGA_HOST" == "$MEDIAMTX_HOST" ]]; then
  echo "Alan adları geçersiz veya aynı. İki farklı alt alan adı kullan."
  exit 1
fi
if [[ ! "$ACME_EMAIL" =~ ^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$ ]]; then echo "E-posta adresi geçersiz."; exit 1; fi
if [[ ! "$TIKTOK_USERNAME" =~ ^[A-Za-z0-9._]{2,24}$ ]]; then echo "TikTok kullanıcı adı geçersiz."; exit 1; fi

OMEGA_ADMIN_TOKEN=""
if [[ -f .env ]]; then OMEGA_ADMIN_TOKEN="$(sed -n 's/^OMEGA_ADMIN_TOKEN=//p' .env | head -n 1)"; fi
if [[ ! "$OMEGA_ADMIN_TOKEN" =~ ^[a-fA-F0-9]{64}$ ]]; then OMEGA_ADMIN_TOKEN="$(openssl rand -hex 32)"; fi

echo
echo "AI diyalog API bilgileri. Anahtar yoksa boş bırakabilirsin."
read -rp "AI API URL [https://api.openai.com/v1/chat/completions]: " AI_API_URL
AI_API_URL="${AI_API_URL:-https://api.openai.com/v1/chat/completions}"
read -rp "AI model adı (anahtar giriyorsan gerekli): " AI_MODEL
read -rsp "AI API anahtarı (boş bırakılabilir): " AI_API_KEY
echo
if [[ -n "$AI_API_KEY" && -z "$AI_MODEL" ]]; then echo "AI model adı gerekli."; exit 1; fi

read -rsp "Bulut TTS API anahtarı (boş = yerel Türkçe ses): " TTS_API_KEY
echo
read -rp "TTS API URL [https://api.openai.com/v1/audio/speech]: " TTS_API_URL
TTS_API_URL="${TTS_API_URL:-https://api.openai.com/v1/audio/speech}"
read -rp "TTS model [gpt-4o-mini-tts]: " TTS_MODEL
TTS_MODEL="${TTS_MODEL:-gpt-4o-mini-tts}"

MEDIAMTX_PUBLISH_USER="omega-publisher"
MEDIAMTX_PUBLISH_PASSWORD="$(openssl rand -hex 32)"
MEDIAMTX_PUBLISH_PASSWORD_HASH="$(docker run --rm caddy:2 caddy hash-password --plaintext "$MEDIAMTX_PUBLISH_PASSWORD")"

umask 077
cat > .env <<EOF
OMEGA_HOST=$OMEGA_HOST
MEDIAMTX_HOST=$MEDIAMTX_HOST
ACME_EMAIL=$ACME_EMAIL
PORT=3000
TIKTOK_USERNAME=$TIKTOK_USERNAME
TIKTOK_AUTOCONNECT=true
OMEGA_ADMIN_TOKEN=$OMEGA_ADMIN_TOKEN
MEDIAMTX_PUBLIC_URL=https://$MEDIAMTX_HOST
MEDIAMTX_PUBLISH_USER=$MEDIAMTX_PUBLISH_USER
MEDIAMTX_PUBLISH_PASSWORD=$MEDIAMTX_PUBLISH_PASSWORD
MEDIAMTX_PUBLISH_PASSWORD_HASH='$MEDIAMTX_PUBLISH_PASSWORD_HASH'
AI_API_URL=$AI_API_URL
AI_API_KEY=$AI_API_KEY
AI_MODEL=$AI_MODEL
TTS_API_URL=$TTS_API_URL
TTS_API_KEY=$TTS_API_KEY
TTS_MODEL=$TTS_MODEL
TTS_VOICE_ALI=onyx
TTS_VOICE_VELI=nova
EOF
chmod 600 .env

# Host firewall. Oracle VCN ingress rules must also allow these ports.
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw allow 8189/tcp
ufw allow 8189/udp
ufw --force enable

echo
echo "DNS kontrolü: iki alan adı bu sunucunun genel IPv4 adresine yönlenmeli."
SERVER_IP="$(curl -4 -fsS --max-time 10 https://api.ipify.org || true)"
echo "  $OMEGA_HOST -> ${SERVER_IP:-SUNUCU_IPV4}"
echo "  $MEDIAMTX_HOST -> ${SERVER_IP:-SUNUCU_IPV4}"
read -rp "Oracle ağ güvenlik kuralları ve DNS A kayıtları tamam mı? (evet/hayir): " NETWORK_READY
if [[ "$NETWORK_READY" != "evet" && "$NETWORK_READY" != "EVET" ]]; then
  echo "Önce Oracle VCN ingress kurallarını ve DNS A kayıtlarını tamamla; sonra kurulumu yeniden çalıştır."
  exit 1
fi

docker compose config --quiet
docker compose up -d --build
sleep 8
if ! curl -fsS http://127.0.0.1:3000/api/health >/dev/null; then
  echo "Uygulama sağlık kontrolü başarısız. Günlükler: docker compose logs --tail=100"
  exit 1
fi

echo
echo "=== VPS KURULUMU TAMAMLANDI ==="
echo "Stüdyo: https://$OMEGA_HOST"
echo "Medya:  https://$MEDIAMTX_HOST"
echo "Yönetici anahtarın (yalnızca şimdi gösteriliyor, güvenli yere kaydet):"
echo "$OMEGA_ADMIN_TOKEN"
echo
echo "Durum: cd $APP_DIR && docker compose ps"
echo "Günlük: cd $APP_DIR && docker compose logs -f --tail=100"
echo "Not: Bu, VPS uygulamasını kurar. TikTok RTMP kabulü ve beş saatlik medya testi ayrıca yapılmalıdır."
