# Android telefondan OMEGA kurulum rehberi

Ücretsiz Oracle Cloud Always Free sunucu oluşturmak için önce [Oracle Cloud ücretsiz VPS kurulum rehberini](ORACLE_CLOUD_UCRETSIZ_KURULUM.md) izle. Ardından aşağıdaki SSH kurulum adımlarına geç.

Bu rehber bilgisayar kullanmadan, Android telefon + SSH uygulaması + alan adı + Ubuntu/Debian VPS ile kurulum içindir.

## Önce bilinmesi gerekenler

- GitHub deposu kodları saklar; kendi başına Node sunucusu, MediaMTX veya FFmpeg çalıştırmaz.
- Tam yayın zinciri için Docker destekli, sürekli açık bir VPS gerekir. Ücretsiz statik web barındırma 5 saatlik yayın için uygun değildir.
- TikTok LIVE'ı TikTok uygulamasından sen başlatırsın. TikTok hesabında RTMP yayın anahtarı görünmüyorsa uygulama bunu üretemez.
- Goca Ali ve Küçük Veli için başlangıç rigli GLB modelleri artık depoda bulunur ve 3D sahne açılınca otomatik yüklenir. Bunlar özel yüz/kıyafet tasarımının son hâli değildir; istersen cihazından farklı GLB/GLTF modelleri de seçebilirsin.
- AI tarafından yeni diyalog üretimi için OpenAI uyumlu bir AI API hizmeti ve sunucu anahtarı gerekir. Yerel eSpeak NG, yazılmış cümleyi seslendirir; tek başına yeni diyalog üretmez.

## 1. VPS hazırlığı

1. Ubuntu 22.04/24.04 veya Debian 12 çalıştıran, Docker destekli bir VPS edin.
2. Bir alan adı al ve iki alt alan adı belirle. Örnek: studio.ornek.com ve media.ornek.com.
3. VPS sağlayıcısının panelinde IPv4 adresini bul.
4. DNS yönetiminde iki ayrı A kaydı oluştur:
   - studio -> VPS IPv4
   - media -> VPS IPv4
5. DNS yayılımını bekle.

VPS; sürekli çalışma, yeterli ağ trafiği ve H.264/AAC kodlama kapasitesi sağlamalıdır. 5 saatlik yayın için mobil telefonun tarayıcısını açık tutmak güvenilir bulut yayıncılığı yerine geçmez.

## 2. Android üzerinden SSH

1. Android'e güvendiğin bir SSH istemcisi yükle.
2. VPS IPv4, SSH portu (genellikle 22), kullanıcı adı ve VPS sağlayıcısının verdiği SSH anahtarı/parola ile bağlan.
3. GitHub deposundaki kurulum komutunu çalıştır:

    curl -fsSL https://raw.githubusercontent.com/ahmettezer31-byte/cautious-tribble/main/scripts/install-vps.sh -o install-omega.sh
    sudo bash install-omega.sh

Komut dosyası Ubuntu/Debian üzerinde Docker/Compose kurar, depoyu indirir, özel yönetici anahtarı üretir, .env dosyasını yalnızca sunucuda oluşturur ve servisleri başlatır.

Kurulum sorularında:
- Stüdyo alan adı: oluşturduğun studio alt alan adı.
- Medya alan adı: oluşturduğun media alt alan adı.
- E-posta: HTTPS sertifikası için kullandığın e-posta.
- TikTok kullanıcı adı: 2kafadaralsat.
- AI API URL/model/anahtar: AI hizmetin varsa gir. Yoksa AI anahtarı ve model alanını boş bırak; otomatik AI diyaloğu etkinleşmez.
- Bulut TTS anahtarı: yoksa boş bırak; sunucu yerel Türkçe eSpeak NG sesini kullanır.

Kurulum sonunda ekranda gösterilen OMEGA yönetici anahtarını güvenli parola yöneticine kaydet. Bu anahtar yalnızca bir kez ekranda gösterilir. Kimseyle paylaşma ve GitHub'a koyma.

## 3. Kurulumu doğrula

SSH oturumunda:

    cd /opt/iki-kafadar-ai-tv-omega
    sudo bash scripts/diagnose-vps.sh
    docker compose ps
    docker compose logs --tail=100

Stüdyo adresini HTTPS ile aç. Yönetici anahtarıyla giriş yap. Paneldeki hazırlık kontrolünde başarısız olan her satırı çözmeden canlı yayına geçme.

## 4. İki karakter ve ses

- Goca Ali için kendi karakter görselini, Küçük Veli için ayrı görselini yükle.
- Goca Ali ve Küçük Veli'nin depodaki rigli GLB modelleri otomatik yüklenir. İstersen kendi GLB/GLTF dosyalarını ilgili karakter alanlarından seçerek değiştirebilirsin. Yalnızca fotoğraf yüklemek fotoğrafı otomatik olarak rig'li 3D insana dönüştürmez.
- AI diyalog üretimi ve TTS farklı hizmetlerdir. AI_API_URL, AI_API_KEY ve AI_MODEL diyalog üretir. TTS_API_URL/TTS_API_KEY/TTS_MODEL ise üretilen metni sese çevirir.
- API anahtarlarını yalnızca VPS'nin gizli .env dosyasına veya güvenli sunucu değişkenlerine yaz. Sohbete, GitHub'a ya da web sayfası koduna yazma.

## 5. TikTok'a aktarım

1. TikTok hesabında LIVE başlatma hakkın varsa TikTok uygulamasından yayını başlat.
2. OMEGA panelinde TikTok kullanıcı adı bağlantısını kontrol et. Yorum/hediye bağlantısı resmî olmayan Webcast istemcisidir ve TikTok değişikliklerinden etkilenebilir. Gerçek olay yoksa panel olay göstermemelidir.
3. Panelde önce Görüntü + Mikrofonu Bağla düğmesine bas ve mikrofon iznini ver.
4. TikTok hesabın RTMP sunucusu ve yayın anahtarı veriyorsa bunları yalnızca özel OMEGA panelindeki RTMP alanlarına gir.
5. TikTok'a Aktarımı Başlat düğmesine bas.
6. Yayının gerçekten göründüğünü TikTok uygulamasından/başka bir cihazdan doğrula. FFmpeg işleminin çalışması tek başına TikTok'un yayını kabul ettiğini kanıtlamaz.

TikTok hesabın RTMP bilgisi sunmuyorsa bu adım tamamlanamaz. OMEGA TikTok'un RTMP erişim kısıtlamasını aşamaz ve TikTok LIVE'ı API üzerinden kendiliğinden başlatamaz.

## 6. 5 saatlik yayın ve süreklilik

- VPS uygulamayı ve TikTok olay dinleyicisini tarayıcı kapalıyken de çalıştırabilir.
- Bu sürümde görüntü/ses kaynağı tarayıcıda üretilir. Telefon tarayıcısı kapanır, uykuya alınır veya mikrofon erişimi kesilirse medya kaynağı durabilir.
- Bu nedenle bu sürüm 5 saatlik kesintisiz yayını garanti etmez.
- Gerçek 5 saat/7-24 otonom yayın için sonraki geliştirme, Three.js sahnesini, karakter animasyonlarını, AI diyalog ve TTS sesini VPS üzerinde çalışan bulut render/FFmpeg işçisine taşımaktır. Bu, mevcut tarayıcı yayıncısından ayrı bir geliştirmedir.

## 7. Güvenlik

- Yönetici anahtarını ve TikTok RTMP anahtarını asla GitHub'a yükleme.
- TikTok RTMP anahtarı yalnızca özel panelden sunucuya gönderilmelidir.
- Yönetici anahtarı açığa çıkarsa VPS'deki .env dosyasını güvenli şekilde yenile ve servisleri yeniden başlat.
- VPS yedeği: sudo bash scripts/backup-vps.sh
- Tanılama: sudo bash scripts/diagnose-vps.sh

## Sonuç

Bu depo, özel stüdyo panelini ve tarayıcı tabanlı medya aktarım zincirini içerir. Canlı sistemin gerçekten çalışması için VPS, iki DNS kaydı, sunucu gizli ayarları, TikTok LIVE/RTMP erişimi ve tarayıcı medya kaynağı gerekir. İki başlangıç rigli GLB karakter modeli depoda hazırdır. Tam bulut render işçisi ise bu sürümde hazır değildir.
