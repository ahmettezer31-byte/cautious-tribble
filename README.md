# İKİ KAFADAR AI TV OMEGA

Goca Ali ve Küçük Veli için TikTok LIVE olaylarını izleyen mobil uyumlu stüdyo paneli.

## Yerel çalıştırma
- Node.js 22 veya üstü gerekir.
- `npm install`
- `npm start`
- Tarayıcıdan `http://localhost:3000`

## TikTok
Varsayılan hesap `@2kafadaralsat`. Bağlantı yalnızca hesabın o anda herkese açık LIVE yayınına bağlanmayı dener. TikTok uygulamasından yayını kullanıcının başlatması gerekir. Kullanıcı adı dışında parola, OTP veya oturum çerezi istenmez.

Bu proje resmî TikTok LIVE API'sini kullanmaz. `tiktok-live-connector` resmî olmayan bir Webcast istemcisidir; TikTok protokol değişikliklerinde bozulabilir. Gerçek olay yoksa panel sahte yorum veya hediye üretmez. İzleyici sayısı yalnızca bağlantıdan gelen ROOM_USER verisi varsa gösterilir.

## Karakter görselleri
Stüdyo ekranındaki Goca Ali ve Küçük Veli görsel seçicilerini kullanarak telefondan iki ayrı fotoğraf yükleyebilirsin. Görseller yalnızca o tarayıcının yerel depolamasında saklanır; sunucuya yüklenmez.

## AI sohbeti
Sunucu ortam değişkenleri:
- `AI_API_URL`: OpenAI uyumlu sohbet tamamlama endpoint'i
- `AI_API_KEY`: sunucu tarafında gizli API anahtarı
- `AI_MODEL`: sağlayıcı model adı

Anahtarı GitHub'a, HTML'e veya tarayıcı koduna yazma. Bu alanlar olmadan otomatik AI replikleri çalışmaz.

## Yayın sesi ve görüntüsü
Tarayıcı TTS sesi yalnızca stüdyo cihazında duyulur. Yayın sahnesi WebRTC ile MediaMTX'e ses/görüntü gönderebilir; sunucu FFmpeg ile TikTok RTMP adresine aktarım yapabilir. 3D modellerde viseme morph target'ları veya uygun çene kemiği varsa temel konuşma animasyonu desteklenir. Kaliteli yüz sonucu model rig'ine bağlıdır. TikTok'un genel erişime açık API'si bu uygulamaya LIVE başlatma yetkisi sağlamaz.

## Dağıtım
`render.yaml` Render için ücretli Starter servis ve kalıcı disk tanımı içerir. Render hesabında Blueprint oluşturup AI ortam değişkenlerini kendi panelinde gizli olarak girmek gerekir. Bu işlem ChatGPT/GitHub deposundan kullanıcının hesabı adına tamamlanamaz. Ücretsiz servisler uykuya geçebilir ve 7/24 yayın için uygun değildir.

## Kontroller
- `npm run check`: JavaScript sözdizimi kontrolü.
- `npm test`: smoke testleri.
- `/api/health`: servis sağlık kontrolü.

Bu proje tek başına 7/24 yayın garantisi vermez. Sürekli çalışan VPS, MediaMTX/FFmpeg, geçerli TikTok RTMP erişimi, AI sağlayıcı ayarları ve telefonun tarayıcı oturumunun/medya kaynağının çalışır durumda olması gerekir.

## TikTok RTMP aktarım altyapısı
Docker/MediaMTX/FFmpeg aktarım tasarımı ve sunucu kurulum şartları için [DEPLOY_STREAMING.md](DEPLOY_STREAMING.md) dosyasına bak. Bu yapı henüz bu depodan canlı bir sunucuya dağıtılmadı. RTMP aktarımı için Docker destekli harici sunucu, MediaMTX ses/görüntü kaynağı ve TikTok'un verdiği RTMP bilgileri gerekir.

## Operatör kılavuzu
Gerçek yayın başlatma sırası, sunucu ortam değişkenleri, güvenlik ve 7/24 çalışma sınırları için [OMEGA operatör kılavuzunu](docs/OMEGA_OPERATOR_RUNBOOK.md) oku.
