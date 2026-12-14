# Oracle Cloud Always Free üzerinde OMEGA sunucusu

Bu rehber, İKİ KAFADAR AI TV OMEGA'yı ücretsiz Oracle Linux/Ubuntu bulut sanal makinesine kurmak içindir. Oracle hesabı ve sunucu oluşturma adımlarını hesap sahibi yapmalıdır. Oracle telefon/kart doğrulaması isteyebilir; Always Free sınırları aşılırsa ücret doğabilir. Kaynakları oluşturmadan önce her kaynağın **Always Free Eligible** olduğunu doğrula.

## 1. Ücretsiz Oracle hesabı

1. https://www.oracle.com/tr/cloud/free/ adresini aç.
2. Ücretsiz hesap oluştur. Ev bölgesi seçimini dikkatli yap; Always Free kaynaklarının kullanılabilirliği bölgeye bağlıdır.
3. Telefon ve ödeme kartı doğrulaması istenebilir.
4. Konsolda **Compute → Instances → Create instance** yolunu izle.

## 2. Sanal makine

- Ad: `omega-server`
- Image: Ubuntu 22.04 veya 24.04, **Always Free Eligible**
- Shape: `VM.Standard.A1.Flex` (Ampere ARM)
- Başlangıç: 2 OCPU / 8 GB RAM; toplam ücretsiz limitleri aşma.
- Boot volume: ücretsiz depolama sınırları içinde kal.
- Networking: Public subnet ve public IPv4.
- SSH keys: özel anahtarı indir ve güvenli sakla; kimseyle paylaşma.

A1 kapasitesi bölgede yoksa tekrar dene. 1 GB RAM'li mikro VM medya ve yerel AI için önerilmez.

## 3. Ağ kuralları

Oracle **Primary VNIC → Subnet → Security Lists → Ingress Rules** bölümünde:

| Port | Protokol | Amaç |
|---|---|---|
| 22 | TCP | SSH, mümkünse yalnızca kendi IP adresin |
| 80 | TCP | HTTPS sertifikası |
| 443 | TCP | HTTPS stüdyo |
| 443 | UDP | HTTP/3 |
| 8189 | UDP/TCP | WebRTC medya |

3000, 8554, 8889 ve 11434 portlarını internete açma.

## 4. Ücretsiz alan adı

1. https://www.duckdns.org/ adresinde hesap aç.
2. İki alt alan adı oluştur (ör. `omega-studyo` ve `omega-medya`).
3. İkisini de Oracle VM genel IPv4 adresine yönlendir.
4. DNS oturduktan sonra kuruluma geç.

DuckDNS token'ını yalnızca DuckDNS hesabında kullan. IP değişirse DNS kayıtlarını güncelle.

## 5. Android telefondan sunucuya bağlan

1. Android'de SSH istemcisi aç.
2. Host: Oracle VM genel IPv4; kullanıcı: Ubuntu imajında genellikle `ubuntu`; port: `22`.
3. Oracle'dan indirdiğin özel SSH anahtarını SSH istemcisine içe aktar.
4. Bağlandıktan sonra:

```bash
curl -fsSL https://raw.githubusercontent.com/ahmettezer31-byte/cautious-tribble/main/scripts/install-vps.sh -o install-omega.sh
sudo bash install-omega.sh
```

Kurulum betiği Docker/Compose, HTTPS, yönetici anahtarı ve servisleri hazırlar. Stüdyo ve medya alan adlarını, e-posta adresini ve istenen güvenli değerleri sorar.

## 6. Yerel AI ve ilk açılış

Bu sürümde VPS kurulumu yerel Ollama servisini de başlatır. İlk açılışta `qwen2.5:1.5b` modeli indirilir; internet hızına göre beklemek gerekebilir. Model `ollama-data` kalıcı hacminde tutulur. Varsayılan AI diyaloğu için ücretli API anahtarı gerekmez.

Yerel Türkçe ses `espeak-ng` ile üretilir. Bu ses ücretsizdir ancak bulut sesleri kadar doğal değildir. İsteğe bağlı bulut TTS veya harici AI kullanmak istersen sağlayıcı anahtarlarını yalnızca sunucunun `.env` dosyasına gir.

Kurulum sonunda verilen OMEGA yönetici anahtarını güvenli yere kaydet. Android tarayıcısında HTTPS stüdyo adresini aç ve bu anahtarla giriş yap.

Kontrol komutları:

```bash
cd /opt/iki-kafadar-ai-tv-omega
docker compose ps
docker compose logs --tail=100 omega ollama ollama-pull
sudo bash scripts/diagnose-vps.sh
```

## Önemli sınırlar

- Bu rehber Oracle hesabını veya sanal makineyi senin adına oluşturmaz; hesap sahibi oluşturmalıdır.
- Always Free kapasitesi her bölgede bulunmayabilir. Ücretsiz etiketli kaynakları seç ve Oracle Cost Analysis bölümünü izle.
- TikTok LIVE/RTMP erişimi TikTok hesabına bağlıdır. Bu yazılım TikTok hesabında LIVE başlatamaz.
- TikTok yorum/hediye alımı mevcut Webcast bağlantısına dayanır; resmî API garantisi değildir.
- 3D görüntü ve sesin MediaMTX'e gönderimi hâlâ tarayıcıda başlatılır. Tarayıcı kapanırsa kaynak kesilebilir. Bu sürüm tarayıcısız 7/24 otomatik render değildir.
