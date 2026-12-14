# OMEGA: Android telefondan ilk sunucu kurulumu

Bu belge, bilgisayar kullanmadan OMEGA'yı internete açmak için gereken kullanıcı tarafı adımları açıklar. GitHub deposu tek başına yayın sunucusu değildir; Docker çalıştırabilen bir Linux VPS gerekir.

## 1. Sunucu hesabı

1. Android telefonda Docker destekli Ubuntu 24.04 VPS sağlayıcısında hesap aç.
2. Başlangıç için en az 2 vCPU, 4 GB RAM ve 40 GB SSD seç. MediaMTX ve FFmpeg aynı sunucuda çalışacağı için çok küçük/ücretsiz web hosting paketleri uygun değildir.
3. Sunucu oluştururken Ubuntu 24.04 LTS seç. Sağlayıcının verdiği IPv4 adresini not et.
4. Sağlayıcının web konsolunu veya Android SSH uygulamasını kullanarak sunucuya bağlan. Root parolasını veya SSH özel anahtarını kimseyle paylaşma.

## 2. Alan adı ve DNS

1. Bir alan adı edin ve DNS yönetiminde iki A kaydı oluştur: `studio` ve `media`.
2. İkisini de VPS IPv4 adresine yönlendir. Örnek: `studio.ornekalanadi.com` ve `media.ornekalanadi.com`.
3. Alan adı gerçek değilse örnek adresleri kullanma; TLS sertifikası alınamaz.

## 3. Sunucuya kurulum

SSH/web konsolunda aşağıdaki komutları sırayla çalıştır:

```bash
apt update && apt upgrade -y
apt install -y git curl
curl -fsSL https://get.docker.com | sh
```

Sonra:

```bash
git clone https://github.com/ahmettezer31-byte/cautious-tribble.git
cd cautious-tribble
cp .env.production.example .env
```

## 4. Gizli ayarları sunucuda oluştur

Yönetici anahtarı üret:

```bash
openssl rand -hex 32
```

Çıkan değeri yalnızca sunucudaki `.env` dosyasına `OMEGA_ADMIN_TOKEN` olarak yaz. TikTok şifresi, SMS kodu veya oturum çerezi girme.

`.env` içinde ayrıca:
- `OMEGA_HOST`: gerçek `studio` alan adın
- `MEDIAMTX_HOST`: gerçek `media` alan adın
- `ACME_EMAIL`: sertifika bildirimleri için e-posta adresin
- `TIKTOK_USERNAME`: `2kafadaralsat`
- `MEDIAMTX_PUBLISH_USER`: örneğin `omega_publisher`\n- `MEDIAMTX_PUBLISH_PASSWORD`: uzun, rastgele yayın parolası. Sunucuda `openssl rand -hex 24` ile üret.\n- `MEDIAMTX_PUBLISH_PASSWORD_HASH`: aynı parolanın Caddy bcrypt özeti. Şu komutla üret ve çıktıyı bu değişkene yaz: `docker run --rm caddy:2 caddy hash-password --plaintext 'URETTIGIN_PAROLA'`. Parolayı komut geçmişinde bırakmamaya dikkat et.

AI diyaloğu için uyumlu bir AI API sağlayıcısının adresi, model adı ve API anahtarı gerekir. Bunlar yoksa otomatik yeni AI diyaloğu çalışmaz. Anahtarları GitHub'a veya sohbet mesajına koyma.

## 5. Başlat ve kontrol et

```bash
docker compose up -d --build
docker compose ps
docker compose logs --tail=100 omega mediamtx caddy
```

Güvenlik duvarında yalnızca proje belgelerinde listelenen TCP/UDP portlarını aç. VPS sağlayıcısının ağ güvenlik duvarı ve Ubuntu güvenlik duvarı ayrı ayrı olabilir.

Android Chrome'da `https://GERCEK-STUDIO-ALAN-ADIN` adresini aç. Yönetici anahtarıyla giriş yap.

## 6. TikTok LIVE oturumu

1. TikTok uygulamasında LIVE yayınını sen başlat.
2. OMEGA panelinde `2kafadaralsat` hesabına bağlan.
3. Yorum/hediye olaylarının gerçekten geldiğini doğrula. Olay gelmiyorsa sahte veri üretme; bağlantı durumunu ve sunucu loglarını kontrol et.
4. Medya kaynağı ve mikrofon iznini bağla.
5. TikTok hesabın RTMP sunucu adresi ve yayın anahtarı sunuyorsa bunları yalnızca OMEGA'nın özel paneline gir. TikTok bu bilgileri her hesaba vermeyebilir.
6. Telefonu şarja tak ve tarayıcı sekmesini açık tut. Beş saatlik sayaç süreyi izler, kesintisiz yayın garantisi vermez.

## Önemli sınırlar

- OMEGA TikTok LIVE'ı kendi başına başlatmaz; yayını TikTok uygulamasından sen açarsın.
- Yorum/hediye dinleyicisi resmi TikTok API'si değil, üçüncü taraf Webcast bağlantısı kullanır ve platform değişikliklerinde bozulabilir.
- Şu an sahnede geçici prosedürel karakterler bulunur. Sinematik gerçekçi, rigli 3D karakter dosyaları henüz projeye eklenmiş değildir.
- Sunucu, alan adı, DNS, AI API ve TikTok RTMP erişimi hazır olmadan herkese açık çalışan bir yayın bağlantısı oluşmaz.
- Parola, OTP, API anahtarı, yönetici anahtarı ve TikTok yayın anahtarını sohbetten kimseye gönderme.
