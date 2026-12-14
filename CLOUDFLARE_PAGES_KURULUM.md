# Cloudflare Pages ile ücretsiz kurulum merkezi

Bu depo iki ayrı parçadan oluşur:

1. `site/`: Kurulum ve yönlendirme sayfası. Cloudflare Pages üzerinde barındırılabilir.
2. Kök dizindeki `server.js`, Docker Compose, MediaMTX ve FFmpeg: Sürekli çalışan Node.js ve medya sunucusu. Cloudflare Pages bunları çalıştırmaz.

## Cloudflare Pages ayarları

Cloudflare hesabında Workers & Pages > Create application > Pages > Connect to Git seç:

- GitHub deposu: `ahmettezer31-byte/cautious-tribble`
- Üretim dalı: `main`
- Framework preset: None
- Build command: boş bırak
- Build output directory: `site`
- Root directory: `/`

Kaydet ve dağıtımı başlat. Pages, `site/index.html` dosyasını yayımlar. Dağıtım tamamlanınca Cloudflare bir `*.pages.dev` adresi verir.

## Önemli sınır

Bu işlem yalnızca kurulum sayfasını yayımlar. Node.js uygulamasını, Three.js sahnesini, TikTok Webcast bağlantısını, MediaMTX'i veya FFmpeg RTMP aktarımını bulutta sürekli çalıştırmaz. Bu nedenle tek başına canlı yayın altyapısı değildir ve 5 saat/7/24 yayın garantisi vermez.

Tam yayın zinciri için Docker destekli, sürekli çalışan bir sunucu gerekir. Ücretsiz statik site barındırma, bu medya sunucusunun yerine geçmez.

## Güvenlik

- GitHub deposuna API anahtarı, RTMP yayın anahtarı, parola veya oturum çerezi ekleme.
- Cloudflare Pages ortamına da yayın anahtarını koyma; bu statik sayfa bu sırları kullanmaz.
