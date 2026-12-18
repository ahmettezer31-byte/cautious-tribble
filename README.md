# İKİ KAFADAR AI TV OMEGA

Goca Ali ve Küçük Veli için Android ve masaüstü tarayıcılarla kullanılabilen özel yayın stüdyosu.

## Mevcut özellikler

- İki sunuculu Three.js 3D stüdyo sahnesi ve kamera seçenekleri.
- Depoda bulunan Goca Ali ve Küçük Veli rigli GLB modellerini 3D sahneye otomatik yükleme; ayrıca telefondan özel GLB/GLTF yükleme.
- Modelde uygun yüz rig'i varsa temel ağız, göz, baş ve kol animasyonu.
- Gerçek TikTok LIVE Webcast olaylarını izleme. Gerçek olay yoksa sahte yorum veya hediye üretilmez.
- Sunucu tarafı AI diyalog ve TTS bağlantı noktaları.
- WebRTC ile MediaMTX'e görüntü/ses gönderme ve sunucu tarafında FFmpeg ile RTMP aktarım altyapısı.
- Özel stüdyo oturumu, sağlık ve hazırlık kontrolleri.

Bu maddeler yazılımda bulunan bileşenleri açıklar; harici sunucuya dağıtım, TikTok kabulü veya kesintisiz yayın testi yapıldığı anlamına gelmez.

## Android telefondan kurulum

Bilgisayar kullanmadan VPS kurulumu için [Türkçe Android kurulum rehberini](docs/ANDROID_TELEFONDAN_KURULUM.md) izle. Tam yayın zinciri için Docker destekli, sürekli çalışan bir Ubuntu/Debian VPS ve iki DNS alt alan adı gerekir.

## Yerel çalıştırma

- Node.js 22 veya üstü gerekir.
- `npm install`
- `npm start`
- Tarayıcıdan `http://localhost:3000`

## Özel stüdyo güvenliği

- `OMEGA_ADMIN_TOKEN` en az 32 karakterlik rastgele gizli anahtar olmalıdır.
- Gerçek anahtarları GitHub'a, HTML'e veya tarayıcı koduna yazma.
- Stüdyo anahtarı sunucuda saklanır ve kısa ömürlü HttpOnly oturum çerezine dönüştürülür.
- TikTok parolası, OTP veya oturum çerezi istenmez.
- RTMP yayın anahtarı yalnızca yetkili sunucu uç noktasına gönderilmelidir.

## TikTok bağlantısı

Varsayılan izlenecek hesap `@2kafadaralsat`. Önce TikTok uygulamasından herkese açık LIVE yayını kendin başlatmalısın. Bu proje TikTok LIVE başlatma yetkisi veren resmî bir API kullanmaz.

Yorum, hediye, takip ve paylaşım olayları resmî olmayan `tiktok-live-connector` Webcast istemcisinden gelir. TikTok protokol değişiklikleri bağlantıyı bozabilir. Gerçek olay gelmezse panelde olay gösterilmez. İzleyici sayısı yalnızca sağlayıcıdan gerçek veri geldiğinde gösterilir.

## AI diyalog ve ses

Otomatik AI replikleri için sunucuda şu ortam değişkenlerinin üçü de tanımlanmalıdır:

- `AI_API_URL`: OpenAI uyumlu Chat Completions adresi.
- `AI_API_KEY`: Sağlayıcı anahtarı.
- `AI_MODEL`: Sağlayıcının hesabında etkin model adı.

Sunucu TTS için `TTS_API_URL`, `TTS_API_KEY` ve `TTS_MODEL` ayarlanabilir. Bunlar yoksa Docker imajındaki yerel eSpeak NG sesi denenir. Tarayıcı konuşma sentezi yalnızca cihazda duyulur; yayın sesine aktarılmaz.

## 3D karakterler

Depoda Goca Ali ve Küçük Veli için rigli GLB başlangıç modelleri bulunur ve 3D sahne açıldığında otomatik yüklenir. Modelde uygun iskelet, animasyon klipleri ve yüz morph target'ları varsa baş, kol ve ağız hareketleri uygulanır; modelde bulunmayan yüz ayrıntıları yazılımla varmış gibi gösterilmez. Bu başlangıç modelleri kullanıcının tarif ettiği özel yüz ve kıyafet tasarımının son hâli değildir. Kullanıcı görselleri tek başına otomatik olarak rigli 3D modele dönüşmez.

## RTMP aktarımı ve yayın sınırları

- TikTok'un hesabına RTMP sunucu adresi ve yayın anahtarı sağlaması gerekir. Her hesapta bu erişim bulunmayabilir.
- TikTok LIVE'ı TikTok uygulamasından kullanıcı başlatır.
- `docker-compose.yml` ile MediaMTX, Caddy ve uygulama servisleri kurulur; yayın görüntüsü/sesi WebRTC ile MediaMTX'e ulaşır ve FFmpeg aktarımı için gerekli sunucu altyapısı kullanılır.
- Android tarayıcısındaki medya oturumu telefon kapanır, sekme askıya alınır veya tarayıcı kapanırsa kesilebilir.
- Beş saatlik sayaç yayın garantisi değildir. 7/24 çalışma için bulutta sürekli çalışan bir render/medya işçisi, kalıcı depolama, izleme ve yeniden başlatma mekanizması gerekir. Bu sürüm tek başına bulut render işçisi sağlamaz.

## Dağıtım

`render.yaml` yalnızca Node paneli için tanımdır; MediaMTX/FFmpeg yayın zincirini tek başına kurmaz. Tam yayın kurulumu için Docker destekli VPS üzerinde:

```bash
curl -fsSL https://raw.githubusercontent.com/ahmettezer31-byte/cautious-tribble/main/scripts/install-vps.sh | sudo bash
```

Kurulumdan önce iki DNS A kaydını VPS IPv4 adresine yönlendir. Kurulum betiği alan adı, e-posta ve TikTok kullanıcı adını sorar. AI anahtarı isteğe bağlıdır; anahtarı yalnızca kendi sunucunun gizli yapılandırmasına gir.

Kurulumdan sonra:

- Durum: `cd /opt/iki-kafadar-ai-tv-omega && docker compose ps`
- Günlükler: `cd /opt/iki-kafadar-ai-tv-omega && docker compose logs -f --tail=100`
- Tanılama: `sudo bash scripts/diagnose-vps.sh`
- Yedekleme: `sudo bash scripts/backup-vps.sh`

Kurulum betiği yönetici anahtarını yalnızca kurulum sonunda gösterir. Güvenli bir yere kaydet; sohbet veya GitHub üzerinden paylaşma.

## Kontroller

- `npm run check`: JavaScript sözdizimi kontrolü.
- `npm test`: otomatik testler.
- `/api/health`: servis sağlık kontrolü.
- `/api/ready`: güvenlik, depolama, TikTok, AI, TTS, MediaMTX ve RTMP hazırlık durumlarını ayrı ayrı gösterir.

Yeşil uygulama sağlık kontrolü, TikTok'un yayını kabul ettiği veya gerçek yorum akışının çalıştığı anlamına gelmez. Gerçek yayın, yorum ve ses/video kabulü TikTok üzerinde ayrıca doğrulanmalıdır.

## Operatör kılavuzu

Yayın başlatma sırası, ortam değişkenleri, güvenlik ve beş saatlik kullanım sınırları için [OMEGA operatör kılavuzunu](docs/OMEGA_OPERATOR_RUNBOOK.md) oku.


## Ücretsiz gerçekçi rigli Goca Ali ve Küçük Veli modelleri

Gerçek insan anatomisi, rig, animasyon ve konuşma yüz şekilleri için ücretsiz açık kaynak **Ara 3D Gen** hattı eklendi. Türkçe adım adım kılavuz: [Ücretsiz gerçek 3D modeller](https://github.com/ahmettezer31-byte/cautious-tribble/blob/main/docs/GERCEK_3D_MODELLER_UCRETSIZ.md).

- [Ara 3D Gen oluşturucu](https://ara3dgen.com/app/) ücretsiz ve hesapsız tarayıcı tabanlı üretim sunar.
- GLB dışa aktarımında Mixamo uyumlu Game Rig, yüz blend shape'leri ve konuşma ağız şekilleri seçilir.
- Stüdyodaki Goca Ali ve Küçük Veli GLB yükleme alanları Ara'nın Oculus viseme adlarıyla uyumlu olacak şekilde güncellendi.
- Kaynak proje MIT, MakeHuman taban karakter varlıkları CC0 1.0 lisanslıdır.

Not: İlk GLB modelleri GitHub Actions tarafından üretilmiş ve `public/models/` dizinine otomatik eklenmiştir. Özel görünüm için modeller daha sonra ayrıca özelleştirilebilir.

## Jotform OMEGA yönetim entegrasyonu

Jotform uygulaması içerik talepleri, görev kayıtları, ajan yönetimi, maliyet ve kalite kayıtları için yönetim katmanıdır. OMEGA Render servisi medya/oturum API'sini, GitHub ise kaynak kodu ve sürüm geçmişini barındırır.

### Şu anki gerçek durum

- Jotform OMEGA portalı ve Mert, Vildan, Hande ajan bağlantıları mevcuttur.
- Jotform ile Render arasında doğrulanmış, çalışan bir webhook/API köprüsü henüz yapılandırılmış değildir.
- Jotform ajanlarının birbirini otomatik çağırdığı veya 3D üretim, TTS, FFmpeg ve TikTok yayını başlattığı varsayılmaz.
- Jotform destek sayfası uygulamaya eklenmiştir. ChatGPT üzerinden kaydedilen ürün geri bildirimi, Jotform insan destek talebi değildir.
- TikTok'un resmî ve yetkili yorum/hediye API bağlantısı doğrulanmadığı için üçüncü taraf Webcast bağlantısı devre dışıdır; /api/tiktok/connect güvenli biçimde 503 döndürür. Gerçek yorumlar taklit edilmez.

### Köprü kurulurken zorunlu güvenlik şartları

1. Jotform webhook/API özelliğinin hesap ve plan üzerinde gerçekten kullanılabildiği doğrulanmalı.
2. Gelen istekler sağlayıcının desteklediği imza doğrulaması veya güçlü, döndürülebilir sunucu sırrı ile doğrulanmalı. Doğrulanamayan istekler reddedilmeli.
3. Tekrarlanan olaylar idempotency anahtarıyla tekilleştirilmeli; başarısız işler sınırlı tekrar denemeli ve hata kuyruğuna alınmalı.
4. Jotform form alanları, tablolar, URL parametreleri, GitHub ve sohbet içine API anahtarı veya yayın anahtarı konulmamalı. Sırlar yalnızca Render Environment/Secret alanlarında tutulmalı.
5. Bağlantı, gerçek test olayı ve sunucu yanıtı kayda alınana kadar durum "TEST EDİLMEDİ" kalmalı.

Bu bölüm mimari ve güvenlik gereksinimlerini açıklar; çalışan entegrasyonun kurulduğu anlamına gelmez.
