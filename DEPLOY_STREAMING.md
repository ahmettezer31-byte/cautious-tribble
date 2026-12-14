# OMEGA RTMP ve yerel AI yayın kurulumu

Bu dağıtım MediaMTX WebRTC girişini, yerel AI diyalog motorunu, Türkçe yerel seslendirmeyi ve FFmpeg RTMP çıkışını birlikte çalıştırır.

## Mevcut mimari

1. Android/masaüstü yayın sahnesi Goca Ali ve Küçük Veli'nin GLB modellerini yükler.
2. Sahne, görüntü ve ses akışını MediaMTX üzerindeki `omega` yoluna WHIP/WebRTC ile gönderir.
3. Node sunucusu iki karakter için konuşma metinlerini yerel Ollama modelinden alır.
4. `espeak-ng` Türkçe ses üretir. Ali ve Veli farklı hız/perde ayarları kullanır.
5. Yetkili panel FFmpeg'i başlatır; FFmpeg MediaMTX RTSP kaynağını H.264/AAC olarak TikTok'un verdiği RTMP adresine aktarır.
6. TikTok yorum/hediye olayları, sunucu tarafındaki TikTok LIVE bağlantısından gelir. Bağlantı kurulamazsa sistem yorum uydurmaz.

## Android telefondan VPS kurulumu

1. Docker ve Docker Compose destekleyen bir Ubuntu VPS kullan. Ücretsiz Oracle Cloud seçeneği için `docs/ORACLE_CLOUD_UCRETSIZ_KURULUM.md` belgesini oku.
2. `.env.production.example` dosyasını `.env` olarak kopyala.
3. `OMEGA_ADMIN_TOKEN` için VPS üzerinde `openssl rand -hex 32` ile güçlü bir anahtar üret.
4. `OMEGA_HOST`, `MEDIAMTX_HOST`, `ACME_EMAIL`, `MEDIAMTX_PUBLISH_USER`, `MEDIAMTX_PUBLISH_PASSWORD` ve `MEDIAMTX_PUBLISH_PASSWORD_HASH` alanlarını doldur. Kurulum betiği bunları üretmene yardımcı olur.
5. Alan adlarının A kayıtlarını VPS genel IPv4 adresine yönlendir.
6. `docker compose config --quiet` ile doğrula.
7. `docker compose up -d --build` komutunu çalıştır.

İlk açılışta `ollama-pull` servisi `qwen2.5:1.5b` modelini indirir. Bu ilk indirme zaman alabilir ve kalıcı `ollama-data` hacminde saklanır. OMEGA, model indirme tamamlanmadan başlamaz. Model internetten indirilir; sonraki yeniden başlatmalarda tekrar indirilmez.

## AI ve ses ayarları

- Varsayılan kurulumda AI diyaloğu yerel Ollama `qwen2.5:1.5b` modeliyle çalışır. Harici AI_API_URL, AI_API_KEY veya AI_MODEL anahtarı zorunlu değildir.
- İleri düzey kullanıcılar `.env` içinde AI_API_URL, AI_API_KEY ve AI_MODEL değerlerini doldurarak OpenAI uyumlu başka bir sağlayıcı seçebilir.
- Yerel `espeak-ng` Türkçe TTS için ücretli anahtar istemez. Ses kalitesi bulut sesleri kadar doğal değildir.
- Daha doğal ses için TTS_API_URL, TTS_API_KEY, TTS_MODEL, TTS_VOICE_ALI ve TTS_VOICE_VELI isteğe bağlı olarak ayarlanabilir. Anahtarları GitHub'a veya bu sohbete yazma.
- Yerel model küçük ve kaynak dostu seçilmiştir. Türkçe diyalog kalitesi ve yanıt hızı, VPS'nin CPU/RAM gücüne göre değişir.

## İlk gerçek yayın

1. OMEGA panelini HTTPS üzerinden aç ve yönetici anahtarıyla giriş yap.
2. `Görüntü + Mikrofonu Bağla` düğmesine bas; Android mikrofon iznini ver.
3. Goca Ali ve Küçük Veli GLB modellerinin yüklendiğini, kamera ve ağız animasyonlarını kontrol et.
4. TikTok hesabında LIVE başlat. TikTok bağlantı durumu panelde bağlı görünmeden yorumların geleceğini varsayma.
5. TikTok'un sağladığı RTMP sunucu adresi ve yayın anahtarını yalnızca özel RTMP formuna gir.
6. Medya kaynağı geldikten sonra FFmpeg aktarımını başlat. TikTok LIVE önizlemesinde görüntü ve sesi ayrıca doğrula.

## Gerçekçilik ve sınırlar

- Bu yazılım TikTok hesabında LIVE başlatma izni vermez. TikTok'un hesabına sunduğu LIVE/RTMP erişimi gerekir.
- TikTok yorum/hediye alımı mevcut `tiktok-live-connector` Webcast bağlantısını kullanır. Bu resmî bir TikTok API garantisi değildir; TikTok tarafında değişiklik olursa bağlantı kesilebilir.
- GLB modelleri depoda bulunur; bunların özel yüz tasarımı ve her cihazda kusursuz dudak senkronu ayrıca görsel olarak doğrulanmalıdır.
- Bu sürümde görüntü sahnesi hâlâ Android/masaüstü tarayıcıdan MediaMTX'e gönderilir. Tarayıcı kapanır veya telefon uykuya geçerse medya kaynağı kesilebilir. Bu nedenle bu kurulum tek başına tarayıcısız 7/24 yayın değildir.
- Render ücretsiz web hizmeti yalnızca yönetim paneli/API için uygundur; uykuya geçebilir ve Docker Compose içindeki Ollama/MediaMTX servislerini çalıştırmaz. Sürekli medya aktarımı için Compose kurulumu yapılmış sürekli çalışan VPS gerekir.
- TikTok'un yayını kabul etmesi, gerçek izleyici yorumlarının gelmesi ve kesintisiz süre ancak hesapta gerçek yayın açılarak doğrulanabilir.

## Güvenlik

- `.env`, TikTok yayın anahtarı, SSH özel anahtarı ve yönetici anahtarını GitHub'a yükleme.
- RTMP anahtarı yalnızca yetkili API isteğinde kullanılır; diske yazılmaz ve tarayıcıya geri gönderilmez.
- 3000, 8554, 8889 ve 11434 portlarını internete açma. Yalnızca 22 (mümkünse kendi IP adresinle), 80, 443 ve WebRTC için 8189 TCP/UDP erişilebilir olmalıdır.
- Ollama yalnızca Docker özel ağına açıktır; 11434 için host port eşlemesi yapılmaz.

## Tanılama ve yedekleme

```bash
docker compose ps
docker compose logs --tail=100 omega ollama ollama-pull mediamtx caddy
sudo bash scripts/diagnose-vps.sh
```

Yedekleme: `sudo bash scripts/backup-vps.sh`. Ollama model hacmi `ollama-data` büyük olabileceği için yedekleme alanını buna göre planla.

Beş saatlik test: gerçek görüntü kaynağı ve TikTok RTMP aktarımı başladıktan sonra `sudo OMEGA_PUBLIC_URL=https://studio.ornek.com bash scripts/soak-test-vps.sh` komutunu çalıştır. Testin başarılı olması TikTok önizlemesini ayrıca kontrol etme gereğini ortadan kaldırmaz.
