# İKİ KAFADAR AI TV OMEGA - Yayın teslim ve kurulum planı

Bu belge, gerçek yayına geçişte hangi bilgilerin kullanıcı tarafından girileceğini ve hangi teknik kontrollerin zorunlu olduğunu açıkça belirtir.

## Kullanıcının stüdyo panelinde gireceği bilgiler

- TikTok RTMP sunucu adresi
- TikTok yayın anahtarı

RTMP yayın anahtarı yalnızca yayın başlatma isteği sırasında sunucuya gönderilir. GitHub'a, loglara veya kalıcı uygulama verisine yazılmamalıdır. Anahtarı sohbet mesajına veya depoya yapıştırmayın.

## Sunucuya bir defa eklenmesi gereken gizli ayarlar

Bunlar RTMP bilgisi değildir; barındırma sağlayıcısının gizli ortam değişkenleri bölümüne eklenir:

- `OMEGA_HOST`: Stüdyo alan adı
- `MEDIAMTX_HOST`: Medya sunucusu alan adı
- `OMEGA_ADMIN_TOKEN`: En az 32 karakterlik rastgele yönetici anahtarı
- `MEDIAMTX_PUBLISH_USER`, `MEDIAMTX_PUBLISH_PASSWORD`: WebRTC yayıncı kimliği
- `MEDIAMTX_PUBLISH_PASSWORD_HASH`: Caddy için aynı parolanın bcrypt özeti
- `AI_API_URL`, `AI_API_KEY`, `AI_MODEL`: Yapay zekâ diyaloğu sağlayıcısı
- Bulut TTS kullanılacaksa `TTS_API_KEY`; aksi hâlde Docker imajındaki yerel eSpeak NG kullanılır.

Gerçek değerleri GitHub'a yüklemeyin. `.env` dosyası gizli kalmalıdır.

## Yayın zinciri

1. HTTPS üzerinden özel stüdyo açılır ve yönetici oturumu başlatılır.
2. TikTok LIVE bağlantısı gerçek yayın hesabına bağlanır. Gerçek olay gelmeden yorum, hediye veya izleyici sayısı uydurulmaz.
3. Stüdyo sahnesi ve karakter animasyonları tarayıcıda çizilir.
4. WebRTC görüntü ve ses miksini MediaMTX sunucusuna taşır.
5. FFmpeg, MediaMTX RTSP kaynağını RTMP hedefine aktarır.
6. Yayın durumu ve hata bilgisi panelde izlenir.

## Canlıya çıkış öncesi zorunlu testler

- [ ] `/api/health` HTTP 200 döndürüyor.
- [ ] `/api/ready` zorunlu kontrolleri hazır gösteriyor.
- [ ] Özel yönetici oturumu olmadan yayın kontrol API'leri reddediliyor.
- [ ] TikTok LIVE bağlantısı gerçek hesaptan doğrulanıyor.
- [ ] Gerçek yorum geldiğinde panelde görünüyor; sahte/test yorum yok.
- [ ] WebRTC WHIP bağlantısı HTTPS ve doğru CORS ile kuruluyor.
- [ ] Sahne görüntüsü ve konuşma sesi MediaMTX'e ulaşıyor.
- [ ] RTMP aktarımı TikTok yayın önizlemesinde doğrulanıyor.
- [ ] Durdurma ve yeniden başlatma işlemleri doğrulanıyor.
- [ ] Mobil ekran kilidi ve uygulamanın arka plana alınması davranışı test ediliyor.

## Mevcut teknik durum

Kodda TikTok olay bağlantısı, özel oturum, WebRTC/MediaMTX yayıncı akışı ve FFmpeg RTMP çıkışı bulunuyor. Ancak gerçek sunucuda ve gerçek TikTok LIVE üzerinde uçtan uca çalıştığı henüz doğrulanmış değil.

Three.js ile çiftlik stüdyosu sahnesi ve GLB karakter yükleyicisi/iskelet-yüz animasyonu desteği mevcut. Goca Ali ve Küçük Veli'nin nihai, gerçekçi rigli GLB karakter dosyaları depoda bulunmadan karakter bölümü tamamlanmış sayılmaz.

Telefonsuz, kesintisiz bulut sahne üretimi bu sürümde tamamlanmış değildir. Tarayıcı tabanlı yayın kaynağı telefonun açık kalmasına ve bağlantısına bağlıdır. Bağımsız uzun yayın için sürekli çalışan bir sunucu işçisi ve uygun sunucu kaynağı gerekir.

## Ücretsiz barındırma uyarısı

Ücretsiz web barındırma servisleri uykuya geçebilir, UDP/WebRTC portlarını kapatabilir veya FFmpeg gibi uzun çalışan süreçleri durdurabilir. Bu nedenle 5 saatlik veya 7/24 yayın ücretsiz katmanda garanti edilemez. Docker Compose kurulumu, gerekli portları açabilen sürekli çalışan bir VPS üzerinde hedeflenmiştir.
