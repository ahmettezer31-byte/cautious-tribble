# OMEGA RTMP yayın aktarımı

Bu dağıtım MediaMTX WebRTC girişini ve FFmpeg RTMP çıkışını birlikte çalıştırır.

## Akış
1. WebRTC destekli bir yayıncı MediaMTX üzerindeki `omega` yoluna görüntü ve ses gönderir.
2. Node sunucusu `rtsp://mediamtx:8554/omega` kaynağını okur.
3. OMEGA sunucusu Goca Ali ve Küçük Veli için ayrı tonlarda Türkçe TTS üretir. Tarayıcı bu sesi ve mikrofonu tek WebRTC ses kanalında birleştirir.
4. Yetkili OMEGA paneli FFmpeg işlemini başlatır ve H.264/AAC akışını TikTok RTMP adresine aktarır.

MediaMTX tarayıcı yayın sayfası: `https://MEDIAMTX_HOST/omega/publish`. Üretimde HTTPS ters proxy kullan. WebRTC için TCP 8889 ve UDP 8189 erişilebilir olmalıdır.

## Otomatik Ubuntu/Debian kurulumu\nDepoyu sunucuya klonladıktan sonra `sudo bash scripts/install-vps.sh` komutunu çalıştır. Betik Docker/Compose, alan adları, HTTPS, yönetici anahtarı, AI/TTS ayarları ve servisleri sırayla kurar. Betik yeniden çalıştırılırsa mevcut yönetici anahtarını korur. Android telefondan bir SSH istemcisiyle bu adımları yapabilirsin. Önce `studio` ve `media` alt alan adlarının A kayıtlarını VPS IPv4 adresine yönlendir.\n\n## Sunucu kurulumu
1. Docker ve Docker Compose destekleyen, sürekli çalışan bir VPS/sunucu kullan. Sunucu `TIKTOK_USERNAME` hesabını otomatik olarak bağlamayı dener; LIVE kapalıysa artan aralıklarla tekrar dener. Elle bağlantıyı kes düğmesi otomatik denemeyi kapatır. `TIKTOK_AUTOCONNECT=false` ile sunucu açılışındaki otomatik bağlantıyı kapatabilirsin.
2. `.env.production.example` dosyasını `.env` olarak kopyala.
3. `OMEGA_ADMIN_TOKEN` için en az 32 karakterlik, tahmin edilemez bir gizli değer belirle. Örneğin VPS üzerinde `openssl rand -hex 32` komutunu çalıştır.
4. `MEDIAMTX_PUBLIC_URL` değerine MediaMTX'in HTTPS adresini yaz. Ayrıca `MEDIAMTX_PUBLISH_USER`, `MEDIAMTX_PUBLISH_PASSWORD` ve Caddy bcrypt biçimindeki `MEDIAMTX_PUBLISH_PASSWORD_HASH` değerlerini tanımla. Otomatik kurulum betiği bu üç değeri üretir.
5. `docker compose config --quiet` ile ayarları doğrula; ardından `docker compose up -d --build` komutuyla servisleri başlat.
6. OMEGA panelini HTTPS üzerinden aç. `Görüntü + Mikrofonu Bağla` düğmesine bas ve Android mikrofon iznini ver. Uygulama seçili Ali/Veli görsellerini 720p sahneye çizerek MediaMTX WHIP (`/omega/whip`) uç noktasına WebRTC ile gönderir.
7. OMEGA panelindeki TikTok RTMP bölümüne TikTok'un verdiği sunucu adresini ve yayın anahtarını gir. Özel stüdyo oturumun açıkken TikTok RTMP bilgilerini girip aktarımı başlat. RTMP başlat/durdur istekleri HttpOnly oturum çereziyle korunur; anahtarı tekrar forma yazman gerekmez.
8. Medya kaynağı ve FFmpeg RTMP aktarımı ayrı ayrı durdurulur. Önce TikTok aktarımını, ardından medya kaynağını kapat.

## Konuşma ve ses
- Docker imajı API anahtarı gerektirmeyen yerel `espeak-ng` Türkçe ses motorunu içerir. Ali ve Veli farklı hız ve perde ayarlarıyla konuşur.
- Daha doğal bulut sesi için `.env` içinde `TTS_API_URL`, `TTS_API_KEY`, `TTS_MODEL`, `TTS_VOICE_ALI` ve `TTS_VOICE_VELI` ayarlanabilir. TTS anahtarı yalnızca sunucuda kalır.
- AI tarafından yeni, bağlama duyarlı diyalog üretimi ayrı bir özelliktir ve `AI_API_URL`, `AI_API_KEY`, `AI_MODEL` ister. Bu bilgiler olmadan sunucu TTS, yalnızca verilen metni seslendirir.
- 3D sahne, modelde bulunan viseme/ağız morph target'larını konuşma ilerlemesine göre sürer; uygun jaw/mandible kemiği bulunan modellerde çene animasyonu yedek olarak kullanılır. Sonuç modelin yüz rig kalitesine bağlıdır. 2D yayın sahnesindeki ağız göstergesi ise basit görsel animasyondur.

## Güvenlik
- `.env`, TikTok yayın anahtarı ve yönetici anahtarını GitHub'a yükleme.
- RTMP anahtarı sadece yetkili API isteğinde sunucuya gönderilir, diske yazılmaz ve tarayıcıya geri gönderilmez.\n- MediaMTX WHIP yayın ve kaynak silme uçları Caddy Basic Auth arkasındadır. Yayıncı parolası yalnızca giriş yapmış sahibin özel API oturumuna verilir; tarayıcı belleğinde kullanılır ve kalıcı tarayıcı depolamasına yazılmaz.
- Üretimde OMEGA ve MediaMTX için HTTPS kullan, yayın girişini güvenlik duvarıyla sınırla.
- Anahtarın açığa çıktığından şüphelenirsen TikTok'tan yenile.

## Yedekleme\nVPS üzerinde `sudo bash scripts/backup-vps.sh` komutu veri hacmini ve `.env`/medya yapılandırmasını `/root/omega-backups` altına alır. Yapılandırma arşivi yönetici ve yayıncı parolalarını içerdiği için güvenli saklanmalıdır.\n\n## Sürekli yayın sınırı\nTikTok olay bağlantısı Node sunucusunda kalıcıdır; ancak görüntü ve sesin WHIP yayıncısı şu an Android/masaüstü tarayıcısında çalışır. Telefon tarayıcısı kapanırsa, uykuya alınırsa veya mikrofon izni düşerse MediaMTX kaynağı kesilir ve FFmpeg aktarımı sona erebilir. Gerçek 7/24 kullanım için sahne render'ı, karakter animasyonu ve TTS'nin VPS üzerinde çalışan ayrı bir yayın işçisine taşınması gerekir.\n\n## Sınırlar
- Bu sistem TikTok LIVE oluşturmaz veya başlatmaz. TikTok'un verdiği RTMP adresine mevcut bir medya kaynağını aktarır.
- FFmpeg aktarımı başlamadan önce MediaMTX `omega` yolunda ses ve görüntü kaynağı bulunmalıdır.
- WebRTC sahnesi seçilen Ali/Veli görsellerini, telefon mikrofonunu ve sunucu TTS konuşmalarını gönderir. Gerçek yüz takibi yapan 3D dudak senkronizasyonu henüz yoktur.
- TikTok yorum/hediye alımı ayrı, resmî olmayan Webcast bağlantısıdır; garanti edilmez.
- GitHub tek başına yayın sunucusu değildir. Docker, kalıcı işlem, ağ portları ve H.264 kodlama kapasitesi olan sunucu gerekir.


## GitHub üzerinden VPS otomatik dağıtımı

`.github/workflows/deploy-vps.yml` mevcut VPS kurulumunu yeni `main` commitlerinden sonra günceller. GitHub deposunda **Settings → Secrets and variables → Actions** bölümüne şu Actions secrets değerlerini ekle:

- `OMEGA_SSH_HOST`: VPS IPv4 adresi veya SSH ana bilgisayar adı.
- `OMEGA_SSH_USER`: SSH kullanıcı adı.
- `OMEGA_SSH_PRIVATE_KEY`: VPS'ye erişen özel SSH anahtarı. Bu anahtarı sohbete veya depoya yazma.
- `OMEGA_SSH_KNOWN_HOSTS`: VPS ana bilgisayarının önceden doğrulanmış SSH host-key satırı. `ssh-keyscan` çıktısını güvenilir başka bir kanaldan doğrulamadan kullanma.

İsteğe bağlı Actions variable: `OMEGA_APP_DIR` (varsayılan `/opt/iki-kafadar-ai-tv-omega`). Bu iş akışı sunucu oluşturmaz; daha önce kurulmuş VPS'ye SSH ile bağlanıp kodu günceller. Gerekli sırlar yoksa dağıtımı atlar.

## Beş saatlik kesintisiz yayın dayanıklılık testi

VPS kurulumu, gerçek medya kaynağı ve TikTok RTMP aktarımı başlatıldıktan sonra ikinci bir SSH oturumunda çalıştır:

```bash
sudo OMEGA_PUBLIC_URL=https://studio.ornek.com bash scripts/soak-test-vps.sh
```

Varsayılan test 18.000 saniye (5 saat), 30 saniyede bir kontrol yapar. Uygulama sağlık yanıtını, omega/mediamtx/caddy konteynerlerinin yeniden başlama sayısını, FFmpeg RTMP sürecini ve MediaMTX RTSP görüntü kaynağını izler. Günlük `/var/log/omega-five-hour-soak.log` dosyasına yazılır. Kısa test için `SOAK_DURATION_SECONDS=300`, kontrol aralığı için `SOAK_INTERVAL_SECONDS=15` verilebilir.

Bu testin başarılı olması TikTok'un yayını kabul ettiğini tek başına kanıtlamaz; TikTok LIVE tarafındaki yayın önizlemesi/bağlantı durumu da beş saat boyunca gözlenmelidir. Gerçek kaynak yoksa test başarısız olur; boş veya sahte görüntüyle başarılı sayılmaz.
