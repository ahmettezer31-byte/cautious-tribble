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
`render.yaml` yalnızca Node panelini ve kalıcı diski tanımlar; MediaMTX/FFmpeg yayın zincirini kurmaz. Tam RTMP yayını için `docker-compose.yml` ile Docker destekli, sürekli çalışan VPS gerekir. Render Blueprint kullanılırsa medya sunucusu ayrıca kurulmalıdır. Ücretsiz servisler uykuya geçebilir ve 7/24 yayın için uygun değildir.

## Tek komutla VPS kurulumu\nUbuntu/Debian VPS üzerinde aşağıdaki komut Docker, HTTPS, kalıcı veri, gizli anahtar ve uygulama ayarlarını adım adım kurar. Android telefondan SSH uygulamasıyla VPS'ye bağlanıp çalıştırabilirsin: `curl -fsSL https://raw.githubusercontent.com/ahmettezer31-byte/cautious-tribble/main/scripts/install-vps.sh | sudo bash`. Önce iki DNS A kaydını sunucunun IPv4 adresine yönlendir.\n\n## 7/24 yayın sınırı\nTikTok Webcast olay bağlantısı sunucuda çalışır ve tarayıcı kapalıyken yeniden bağlanmayı sürdürebilir. Ancak mevcut görüntü/ses yayıncısı Android tarayıcısındaki WebRTC oturumudur. Bu nedenle telefon tarayıcısı kapatılır veya işletim sistemi askıya alırsa medya kaynağı kesilir. Kesintisiz 7/24 yayın için sonraki aşamada karakter sahnesinin ve ses üretiminin tamamen VPS üzerinde çalışan bir bulut render sürecine taşınması gerekir; bu sürüm henüz bunu yapmaz.\n\n## TikTok bağlantı sürekliliği
- Sunucu, `TIKTOK_USERNAME` için başlangıçta bağlantı kurmayı dener ve bağlantı kesilirse artan bekleme aralıklarıyla yeniden bağlanır. Bu işlem telefon tarayıcısı kapalıyken de sunucuda sürer. `TIKTOK_AUTOCONNECT=false` ile kapatılabilir. TikTok LIVE yayınının kullanıcı tarafından başlatılması gerekir.

## Yedekleme\nSunucu verisini ve gizli yapılandırmayı güvenli biçimde yedeklemek için `sudo bash scripts/backup-vps.sh` çalıştır. Yedekler `/root/omega-backups` altında yalnızca root erişimiyle saklanır.\n\n## Medya yayın güvenliği\n- MediaMTX WHIP yayın uç noktası Caddy Basic Auth ile korunur. Yayıncı kimliği yalnızca özel oturum açmış sahibine `/api/media/credentials` üzerinden, `no-store` yanıtıyla verilir.\n- VPS kurulum betiği ayrı bir MediaMTX yayıncı parolası ve Caddy bcrypt özeti üretir. Bu bilgiler `.env` dosyasında kalır; GitHub'a yüklenmez.\n\n## Güvenlik ve hazırlık\n- `OMEGA_ADMIN_TOKEN` en az 32 karakter olmalıdır.\n- Veri dosyası geçici dosyaya yazılıp atomik olarak taşınır; `OMEGA_DATA_DIR` ile kalıcı disk yolu seçilebilir.\n- `/api/ready` güvenlik, depolama, TikTok, AI, TTS, MediaMTX ve RTMP durumlarını ayrı ayrı gösterir. Yeşil uygulama sağlığı TikTok yayın kabulü anlamına gelmez.\n\n## Kontroller
- `npm run check`: JavaScript sözdizimi kontrolü.
- `npm test`: gerçek HTTP smoke testleri (sağlık, özel oturum, erişim engeli ve hazırlık durumu).
- `/api/health`: servis sağlık kontrolü.

Bu proje tek başına 7/24 yayın garantisi vermez. Sürekli çalışan VPS, MediaMTX/FFmpeg, geçerli TikTok RTMP erişimi, AI sağlayıcı ayarları ve telefonun tarayıcı oturumunun/medya kaynağının çalışır durumda olması gerekir.

## VPS tanılama\nKurulumdan sonra sunucu servislerini, Docker yapılandırmasını, DNS/HTTPS erişimini ve gerçek `/api/ready` kontrollerini tek komutla incele: `sudo bash scripts/diagnose-vps.sh`. Komut gizli RTMP veya yönetici anahtarlarını yazdırmaz. Eksik yapılandırmaları Türkçe olarak listeler.\n\n## TikTok RTMP aktarım altyapısı
Docker/MediaMTX/FFmpeg aktarım tasarımı ve sunucu kurulum şartları için [DEPLOY_STREAMING.md](DEPLOY_STREAMING.md) dosyasına bak. Bu yapı henüz bu depodan canlı bir sunucuya dağıtılmadı. RTMP aktarımı için Docker destekli harici sunucu, MediaMTX ses/görüntü kaynağı ve TikTok'un verdiği RTMP bilgileri gerekir.

## Operatör kılavuzu
Gerçek yayın başlatma sırası, sunucu ortam değişkenleri, güvenlik ve 7/24 çalışma sınırları için [OMEGA operatör kılavuzunu](docs/OMEGA_OPERATOR_RUNBOOK.md) oku.


## Android telefondan kurulum
Bilgisayar kullanmadan VPS kurulumunu Android telefondan yapmak için [Türkçe telefon kurulum rehberini](docs/ANDROID_TELEFONDAN_KURULUM.md) izle. Bu rehber ücretsiz statik hostingin neden yeterli olmadığını, VPS/DNS/SSH adımlarını, gerçek TikTok RTMP sınırlarını ve 3D/AI eksiklerini açıklar.
