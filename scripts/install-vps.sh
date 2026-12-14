#!/usr/bin/env bash
set -Eeuo pipefail

REPO_URL="https://github.com/ahmettezer31-byte/cautious-tribble.git"
APP_DIR="${OMEGA_APP_DIR:-/opt/iki-kafadar-ai-tv-omega}"

if [[ "${EUID}" -ne 0 ]]; then
  echo "Bu kurulum komutunu root olarak çalıştır: sudo bash scripts/install-vps.sh"
  exit 1
fi

if ! command -v apt-get >/dev/null 2>&1; then
  echo "Bu otomatik kurulum Ubuntu/Debian içindir. Diğer dağıtımlar için DEPLOY_STREAMING.md kılavuzunu kullan."
  exit 1
fi

echo "=== İKİ KAFADAR AI TV OMEGA / VPS KURULUMU ==="
apt-get update
apt-get install -y ca-certificates curl git openssl
if ! command -v docker >/dev/null 2>&1; then
  apt-get install -y docker.io
fi
systemctl enable --now docker
if ! docker compose version >/dev/null 2>&1; then
  apt-get install -y docker-compose-v2 || {
    echo "Docker Compose v2 kurulamadı. Docker'ın resmî Compose eklentisini yükleyip tekrar çalıştır."
    exit 1
  }
fi

if [[ ! -d "$APP_DIR/.git" ]]; then
  mkdir -p "$(dirname "$APP_DIR")"
  git clone "$REPO_URL" "$APP_DIR"
else
  git -C "$APP_DIR" pull --ff-only
fi
cd "$APP_DIR"

read -rp "Stüdyo alan adı (ör. studio.ornek.com): " OMEGA_HOST
read -rp "Medya alan adı (ör. media.ornek.com): " MEDIAMTX_HOST
read -rp "SSL sertifikası e-posta adresi: " ACME_EMAIL
read -rp "TikTok kullanıcı adı [2kafadaralsat]: " TIKTOK_USERNAME
TIKTOK_USERNAME="${TIKTOK_USERNAME:-2kafadaralsat}"

if [[ ! "$OMEGA_HOST" =~ ^[A-Za-z0-9.-]+$ || ! "$MEDIAMTX_HOST" =~ ^[A-Za-z0-9.-]+$ || "$OMEGA_HOST" == "$MEDIAMTX_HOST" ]]; then
  echo "Alan adları geçersiz veya aynı. İki farklı alt alan adı kullan."
  exit 1
fi
if [[ ! "$ACME_EMAIL" =~ ^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$ ]]; then
  echo "E-posta adresi geçersiz."
  exit 1
fi
if [[ ! "$TIKTOK_USERNAME" =~ ^[A-Za-z0-9._]{2,24}$ ]]; then
  echo "TikTok kullanıcı adı geçersiz."
  exit 1
fi

OMEGA_ADMIN_TOKEN=""
if [[ -f .env ]]; then
  OMEGA_ADMIN_TOKEN="$(sed -n 's/^OMEGA_ADMIN_TOKEN=//p' .env | head -n 1)"
fi
if [[ ! "$OMEGA_ADMIN_TOKEN" =~ ^[a-fA-F0-9]{64}$ ]]; then
  OMEGA_ADMIN_TOKEN="$(openssl rand -hex 32)"
fi
echo
echo "AI sohbeti için OpenAI uyumlu Chat Completions API bilgileri."
echo "Bu alanlar boş bırakılırsa AI diyaloğu devre dışı kalır; yerel Türkçe TTS çalışmaya devam eder."
read -rp "AI API URL [https://api.openai.com/v1/chat/completions]: " AI_API_URL
AI_API_URL="${AI_API_URL:-https://api.openai.com/v1/chat/completions}"
read -rp "AI model adı (sağlayıcının hesabında etkin model): " AI_MODEL
read -rsp "AI API anahtarı (boş bırakılabilir): " AI_API_KEY
echo
if [[ -n "$AI_API_KEY" && -z "$AI_MODEL" ]]; then
  echo "AI API anahtarı girildiğinde sağlayıcının etkin model adı da gerekli."
  exit 1
fi

read -rsp "Bulut TTS API anahtarı (boş = sunucudaki yerel Türkçe ses): " TTS_API_KEY
echo
read -rp "TTS API URL [OpenAI]: " TTS_API_URL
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

if command -v ufw >/dev/null 2>&1; then
  ufw allow 22/tcp || true
  ufw allow 80/tcp || true
  ufw allow 443/tcp || true
  ufw allow 443/udp || true
  ufw allow 8189/tcp || true
  ufw allow 8189/udp || true
fi

echo
echo "DNS kontrolü: aşağıdaki iki A kaydı bu sunucunun IP adresine yönlenmeli:"
SERVER_IP="$(curl -4 -fsS --max-time 10 https://api.ipify.org || true)"
echo "  $OMEGA_HOST -> ${SERVER_IP:-SUNUCU_IPV4}"
echo "  $MEDIAMTX_HOST -> ${SERVER_IP:-SUNUCU_IPV4}"
echo "DNS kayıtları tamam değilse Caddy TLS sertifikası alamaz."
read -rp "DNS kayıtlarını ayarladın mı? (evet/hayir): " DNS_READY
if [[ "$DNS_READY" != "evet" && "$DNS_READY" != "EVET" ]]; then
  echo "DNS kayıtlarını tamamla, sonra bu komutu yeniden çalıştır."
  exit 1
fi

docker compose config --quiet
docker compose up -d --build
sleep 5
if ! curl -fsS http://127.0.0.1:3000/api/health >/dev/null; then
  echo "Uygulama sağlık kontrolü başarısız. Günlükleri incele: docker compose logs --tail=100"
  exit 1
fi

echo
echo "=== KURULUM TAMAMLANDI ==="
echo "Stüdyo: https://$OMEGA_HOST"
echo "Medya:  https://$MEDIAMTX_HOST"
echo "Yönetici anahtarın (yalnızca şimdi gösteriliyor, güvenli yere kaydet):"
echo "$OMEGA_ADMIN_TOKEN"
echo
echo "Durum: cd $APP_DIR && docker compose ps"
echo "Günlük: cd $APP_DIR && docker compose logs -f --tail=100"
echo "Güncelle: cd $APP_DIR && git pull --ff-only && docker compose up -d --build"
echo "Not: TikTok LIVE yayınını TikTok uygulamasından sen başlatmalısın. Bu sunucu yalnızca bağlantı kurar ve gelen olayları işler."
