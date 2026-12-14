# OMEGA RTMP yayın aktarımı

Bu dağıtım MediaMTX WebRTC girişini ve FFmpeg RTMP çıkışını birlikte çalıştırır.

## Akış
1. WebRTC destekli bir yayıncı MediaMTX üzerindeki `omega` yoluna görüntü ve ses gönderir.
2. Node sunucusu `rtsp://mediamtx:8554/omega` kaynağını okur.
3. Yetkili OMEGA paneli FFmpeg işlemini başlatır ve H.264/AAC akışını TikTok RTMP adresine aktarır.

MediaMTX tarayıcı yayın sayfası: `https://MEDIAMTX_HOST/omega/publish`. Üretimde HTTPS ters proxy kullan. WebRTC için TCP 8889 ve UDP 8189 erişilebilir olmalıdır.

## Sunucu kurulumu
1. Docker ve Docker Compose destekleyen, sürekli çalışan bir VPS/sunucu kullan.
2. `.env.example` dosyasını `.env` olarak kopyala.
3. `OMEGA_ADMIN_TOKEN` için uzun, tahmin edilemez bir gizli değer belirle.
4. `MEDIAMTX_PUBLIC_URL` değerine MediaMTX'in HTTPS adresini yaz.
5. `docker compose up -d --build` komutuyla servisleri başlat.
6. MediaMTX yayın sayfasından WebRTC ses/görüntü kaynağını `omega` yoluna gönder.
7. OMEGA panelindeki TikTok RTMP bölümüne TikTok'un verdiği sunucu adresini ve yayın anahtarını gir. Yönetici anahtarı ile aktarımı başlat.

## Güvenlik
- `.env`, TikTok yayın anahtarı ve yönetici anahtarını GitHub'a yükleme.
- RTMP anahtarı sadece yetkili API isteğinde sunucuya gönderilir, diske yazılmaz ve tarayıcıya geri gönderilmez.
- Üretimde OMEGA ve MediaMTX için HTTPS kullan, yayın girişini güvenlik duvarıyla sınırla.
- Anahtarın açığa çıktığından şüphelenirsen TikTok'tan yenile.

## Sınırlar
- Bu sistem TikTok LIVE oluşturmaz veya başlatmaz. TikTok'un verdiği RTMP adresine mevcut bir medya kaynağını aktarır.
- FFmpeg aktarımı başlamadan önce MediaMTX `omega` yolunda ses ve görüntü kaynağı bulunmalıdır.
- Mevcut tarayıcı konuşma sentezi telefonda yerel çalar ve bu aktarım tarafından yakalanmaz. Ali/Veli AI seslerinin yayına gitmesi için ayrıca sunucu taraflı TTS ve sahne üretimi gerekir.
- TikTok yorum/hediye alımı ayrı, resmî olmayan Webcast bağlantısıdır; garanti edilmez.
- GitHub tek başına yayın sunucusu değildir. Docker, kalıcı işlem, ağ portları ve H.264 kodlama kapasitesi olan sunucu gerekir.
