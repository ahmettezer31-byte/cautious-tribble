# İKİ KAFADAR AI TV OMEGA — 3D ve Seyirci Geliştirme Planı

Bu belge ürün hedefini, uygulanabilir teknik sınırları ve geliştirme sırasını sabitler. Bu belge tek başına özelliklerin çalışır durumda olduğu anlamına gelmez.

## Değişmez ürün kuralları
- Ekranda ve programda yalnızca iki ana sunucu bulunur: Goca Ali ve Küçük Veli.
- İki karakterin kimliği ve görünüşü mevcut kullanıcı referans görselleriyle tutarlı kalır.
- Standart Türkiye Türkçesi kullanılır; Ege şivesi kullanılmaz.
- Gerçek TikTok olayları dışında yorum, hediye, takipçi veya izleyici sayısı üretilmez.
- Veri kaynağı bağlı değilse panel açıkça bağlantısız/boş durum gösterir.
- TikTok hesap şifresi, OTP, oturum çerezi ve yayın anahtarı kaynak koda, GitHub'a veya tarayıcı kalıcı depolamasına yazılmaz.
- Yayın anahtarı yalnızca HTTPS üzerinden sunucuya gönderilir ve sunucuda kısa ömürlü/şifreli biçimde tutulur.
- Otopilot her zaman kullanıcı tarafından durdurulabilir.

## Hedef 3D stüdyo
### Karakter varlıkları
Her sunucu için ayrı rig'li 3D model gerekir:
- İnsan anatomisine uygun gövde, kafa, çene, göz ve el kemikleri.
- Ağız şekilleri (viseme), göz kırpma ve yüz ifadeleri için blendshape/morph target seti.
- Oturma, konuşma, dinleme, gülme, şaşırma, el hareketi ve birbirine dönme animasyonları.
- İki karakter için ayrı materyal, kıyafet ve ses profili.
- Mobil cihazlarda çalışacak optimize edilmiş GLB/GLTF varlıkları ve LOD seviyeleri.

### Gerçek zamanlı sahne
- Three.js tabanlı WebGL sahnesi; çiftlik stüdyosu, masa, mikrofon, iki sunucu koltuğu ve konuk koltuğu.
- Kamera yakın plan, ikili plan ve konuk planı arasında kontrollü geçiş yapar.
- Ses analizinden yalnızca yaklaşık ağız açıklığı üretmek yerine, TTS zamanlaması/viseme verisi varsa fonem eşlemeli dudak senkronu kullanılır.
- Mobil performans için hedef 720p/30 FPS; cihaz zayıfsa kalite düşürülür.
- Sahne görüntüsü WebRTC medya kaynağına aktarılır.

### Seyirci konuğu
- Konuk koltuğu varsayılan olarak boş kalır.
- Konuk yalnızca TikTok'un hesapta sunduğu resmî LIVE konuk/çoklu konuk akışı üzerinden kabul edilir.
- TikTok tarafından sağlanan konuk medya akışı ve izinli olaylar olmadan konuk görüntüsü/sesi varmış gibi gösterilmez.
- Konuk için kabul, reddetme, çıkarma, mikrofon susturma ve ses seviyesi kontrolleri hedeflenir.
- Platformun izin vermediği otomatik davet/kabul işlemleri vaat edilmez.

## Canlı seyirci sistemi
Gerçek bağlantı ve olay desteği mevcutsa:
- Yorumları kullanıcı adıyla sıraya alıp sunuculara yöneltme.
- Tekrarlanan spam yorumları sınırlama; uygunsuz içerik için moderasyon filtresi.
- Hediyeleri, hediye göndereni ve doğrulanmış elmas bilgisini gösterme.
- Takip ve paylaşım olaylarına kısa teşekkür tepkileri.
- Günlük destekçi listesi; yalnızca gerçekten alınan hediye olaylarından hesaplanır.
- İzleyici sayısı yalnızca kaynağın güvenilir güncel alanı varsa gösterilir; aksi durumda “—”.
- Yorum kuyruğu, öncelik ve konuşma süresi sınırı; tek seferde tek sunucu konuşur.

## Program yönetmeni / autopilot
- Program bölümleri: Açılış, çiftlik gündemi, pazarlık meydanı, seyirci soruyor, bilmece, konuklu sohbet, kapanış.
- Ali: olgun, tok, kendinden emin, pratik zekâlı ve zaman zaman inatçı.
- Veli: enerjik, meraklı, hazırcevap ve esprili.
- Her karakterin ayrı konuşma sırası ve TTS profili.
- Konuşma geçmişinde yalnızca kelime benzerliği değil, konu/şaka/niyet tekrarını da azaltan hafıza.
- Sessizlikte yeni konu açma; gerçek yorum geldiğinde sohbet akışını kontrollü kesip cevap verme.
- Bağlantı veya AI sağlayıcısı yoksa otomatik konuşma varmış gibi davranmama.

## Yayın öncesi kontrol listesi
1. Sunucu sağlığı ve yönetici yetkisi doğrulanır.
2. 3D sahne ve iki karakter varlığı yüklenir.
3. TTS ses üretimi test edilir.
4. WebRTC görüntü/ses kaynağı MediaMTX'e bağlanır.
5. TikTok RTMP bilgileri kullanıcı tarafından özel panelde girilir.
6. FFmpeg çıkışının gerçekten bağlandığı ve veri gönderdiği doğrulanır.
7. TikTok LIVE Center üzerinden yayın durumu ayrıca doğrulanır.

## Mevcut uygulamanın dürüst durumu
Mevcut kodda TikTok LIVE olaylarını okumak için resmî olmayan bir bağlantı kütüphanesi, yorum/hediye akışı, temel autopilot, sunucu TTS ve WebRTC/MediaMTX yayın yolu bulunur. Bunlar dağıtılmış üretim ortamında uçtan uca doğrulanmış değildir.

Henüz tamamlanmış sayılmayanlar:
- Rig'li, gerçek 3D Goca Ali ve Küçük Veli modelleri.
- Fonem/viseme tabanlı gerçek dudak senkronu.
- TikTok'un resmî konuk medya akışına entegrasyon.
- TikTok hesabından programatik LIVE başlatma için onaylı erişim.
- Sürekli çalışan, dışarıdan erişilebilir üretim sunucusu.
- Uçtan uca gerçek TikTok yayını testi.

## Geliştirme sırası
1. Gerçek 3D karakter varlıklarını üretmek/temin etmek ve lisanslarını doğrulamak.
2. Three.js sahnesi, karakter rig'i, animasyon ve viseme sürücüsünü eklemek.
3. WebRTC sahnesini mobil cihazlarda test etmek.
4. Seyirci yorum/hediye akışını olay doğrulama ve moderasyonla sertleştirmek.
5. Konuk katılımını yalnızca platformun izin verdiği entegrasyonla eklemek.
6. Sürekli barındırma, gizli anahtar yönetimi, sağlık kontrolleri ve uçtan uca yayın testi.

## Kabul ölçütleri
- İki sunucu aynı anda konuşmaz.
- Gerçek yorum/hediye olmayan durumda sahte etkileşim gösterilmez.
- 3D karakter ağız hareketi konuşmayla anlamlı biçimde eşleşir.
- Konuk yokken konuk koltuğu boş görünür.
- Bağlantı kesildiğinde kullanıcıya açık uyarı verilir.
- Yayın durdurma komutu hem autopilotu hem medya aktarımını güvenli biçimde durdurur.
