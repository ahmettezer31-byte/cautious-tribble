# Oracle Cloud Always Free üzerinde OMEGA sunucusu

Bu rehber, İKİ KAFADAR AI TV OMEGA'yı ücretsiz Oracle Linux/Ubuntu bulut sanal makinesine kurmak içindir. Oracle hesabı ve sunucu oluşturma adımlarını hesap sahibi yapmalıdır. Oracle genellikle telefon ve kredi kartı doğrulaması ister; Always Free sınırları aşılırsa ücret doğabilir. Kaynakları oluşturmadan önce konsolda her kaynağın **Always Free Eligible** olduğunu doğrula.

## 1. Ücretsiz Oracle hesabı

1. https://www.oracle.com/tr/cloud/free/ adresini aç.
2. Ücretsiz hesap oluştur. Ev bölgesi seçimini dikkatli yap; Always Free kaynaklarının kullanılabilirliği bölgeye bağlıdır.
3. Telefon ve ödeme kartı doğrulaması istenebilir. Oracle, Free Tier dokümanında kartın ücretli yükseltme yapılmadıkça tahsilat için kullanılmadığını belirtir.
4. Konsola girdikten sonra **Compute → Instances → Create instance** yolunu izle.

## 2. Sanal makine oluştur

Önerilen seçimler:

- Ad: `omega-server`
- Image: Ubuntu 22.04 veya Ubuntu 24.04, mümkünse **Always Free Eligible**
- Shape: `VM.Standard.A1.Flex` (Ampere ARM)
- Ücretsiz sınır: toplam en fazla 2 OCPU ve 12 GB RAM. Bu projeye başlangıçta 2 OCPU / 8 GB RAM ayır; toplam limitleri aşma.
- Boot volume: 50 GB (Always Free depolama sınırının içinde kal)
- Networking: Public subnet ve **Assign a public IPv4 address**
- SSH keys: Oracle'ın ürettiği özel anahtarı indir. Özel anahtarı kimseyle paylaşma.

A1 kapasitesi seçtiğin bölgede yoksa daha sonra tekrar dene veya Always Free uygun AMD mikro örneğini kullan; AMD mikro örneği 1 GB RAM olduğu için medya zinciri için çok sınırlıdır.

## 3. Oracle ağ kapılarını aç

Sanal makine oluşturulduktan sonra:

1. Instance ayrıntılarında **Primary VNIC → Subnet → Security Lists** bölümünü aç.
2. Kullanılan Security List veya Network Security Group içinde **Ingress Rules** ekle.
3. Kaynak CIDR: `0.0.0.0/0` (SSH için mümkünse yalnızca kendi IP adresin).
4. Aşağıdaki kuralları ekle:

| Kaynak port | Protokol | Amaç |
|---|---|---|
| 22 | TCP | SSH |
| 80 | TCP | HTTPS sertifikası |
| 443 | TCP | Özel stüdyo HTTPS |
| 443 | UDP | HTTP/3 |
| 8189 | UDP | WebRTC medya |
| 8189 | TCP | WebRTC medya yedek bağlantısı |

**3000, 8554 ve 8889 portlarını internete açma.** Bunlar Docker iç ağı üzerinden kullanılır.

## 4. Ücretsiz alan adı

HTTPS sertifikası için iki ayrı DNS adı gerekir. Kendi alan adın varsa iki A kaydı oluştur. Alan adın yoksa ücretsiz DuckDNS alt alan adlarını kullanabilirsin:

1. https://www.duckdns.org/ adresinde hesap aç.
2. İki farklı alt alan adı oluştur (ör. `omega-studyo` ve `omega-medya`).
3. Her ikisini Oracle VM'nin genel IPv4 adresine yönlendir.
4. DNS çözümlemesi oturduktan sonra kuruluma geç.

DuckDNS token'ını yalnızca DuckDNS hesabında kullan; bu kurulum betiği token istemez. IP değişirse DNS kayıtlarını güncellemen gerekir. Oracle panelinde rezerve edilmiş genel IP seçeneği varsa kullan.

## 5. Android telefondan sunucuya bağlan

1. Android'de güvenilir bir SSH istemcisi aç.
2. Host: Oracle VM genel IPv4 adresi.
3. Kullanıcı: Ubuntu imajında genellikle `ubuntu`.
4. Port: `22`.
5. Oracle'dan indirdiğin özel SSH anahtarını SSH uygulamasına içe aktar.
6. Bağlandıktan sonra şu komutları sırayla çalıştır:

```bash
curl -fsSL https://raw.githubusercontent.com/ahmettezer31-byte/cautious-tribble/main/scripts/install-vps.sh -o install-omega.sh
sudo bash install-omega.sh
```

Kurulum senden stüdyo alan adını, medya alan adını, e-posta adresini ve isteğe bağlı AI/TTS bilgilerini ister. AI API anahtarın yoksa boş bırakabilirsin; bu durumda otomatik yeni AI diyaloğu etkin olmaz. Anahtarları sohbete veya GitHub'a yazma.

## 6. Kurulum sonrası

Kurulum sonunda ekranda çıkan uzun OMEGA yönetici anahtarını güvenli yere kaydet. Sonra Android tarayıcısında kurduğun HTTPS stüdyo adresini aç ve bu anahtarla giriş yap.

SSH'de kontrol:

```bash
cd /opt/iki-kafadar-ai-tv-omega
docker compose ps
sudo bash scripts/diagnose-vps.sh
docker compose logs --tail=100
```

## Önemli sınırlar

- Bu adımlar Oracle VPS'ye Docker uygulamasını ve MediaMTX/Caddy servislerini kurar; burada Oracle hesabına erişimim olmadığı için sunucuyu senin adına oluşturamam.
- VPS'nin kurulması, TikTok'un RTMP anahtarı verdiği veya yayını kabul ettiği anlamına gelmez.
- Mevcut 3D sahne ve medya yakalama zincirinin tarayıcıdan gelen medya kaynağına ihtiyacı olabilir. Tarayıcı kapandığında görüntü/ses üretimi durabilir. Bu yüzden bu kurulum tek başına 5 saat veya 7/24 bulut render garantisi değildir.
- Oracle Always Free kapasitesi bölgeye göre bulunmayabilir; boş kapasite için tekrar denemek gerekebilir.
- Kaynak kullanımını Oracle Cost Analysis bölümünden takip et. Yalnızca Always Free etiketli kaynakları kullan.
