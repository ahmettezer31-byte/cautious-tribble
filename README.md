# İKİ KAFADAR AI TV OMEGA

İki sunuculu TikTok LIVE izleme ve stüdyo paneli.

## Çalıştırma

- Node.js 20 veya üstü gerekir.
- `npm install`
- `npm start`
- Tarayıcıdan `http://localhost:3000`

## TikTok bağlantısı

Panel varsayılan olarak `@2kafadaralsat` hesabını arar. İstersen kullanıcı adını değiştirip BAĞLAN'a bas. Bağlantı, hesabın o anda açık olan LIVE yayınına bağlanmayı dener. Kullanıcı adı dışında parola veya oturum çerezi istemez. Sayfa ilk açıldığında bu kullanıcı adıyla otomatik bağlantı denenir; panelde KES düğmesine basarsan otomatik bağlanma o tarayıcıda kapatılır.

**Önemli sınırlar**
- Bu proje TikTok'un resmî LIVE yorum/hediye API'sini kullanmaz. `tiktok-live-connector` adlı resmî olmayan Webcast istemcisini kullanır. TikTok protokol değişikliklerinde çalışmayabilir veya bağlantı reddedilebilir.
- TikTok hesabında canlı yayın açma işlemini bu uygulama otomatik yapamaz. Kullanıcı canlı yayını TikTok uygulamasından başlatmalıdır. Herkese açık, garantili bir otomatik yayın başlatma yetkisi yoktur.
- Gerçek yorum, hediye, beğeni, takip, paylaşım ve izleyici sayısı olayları yalnızca bağlantı başarılıysa gösterilir. Sahte yorum/hediye eklenmez. TikTok connector 2.6 modern payload alanları kullanılır.
- Karakterler şu an basit sahne temsilleridir. Mevcut karakter görselleri, gerçek 3D rig ve dudak senkronizasyonu henüz projeye eklenmemiştir.
- Tarayıcı konuşması cihazın Türkçe seslerine bağlıdır ve şu an yalnızca stüdyo cihazında duyulur; TikTok yayınına ses/görüntü aktarımı yapılmaz. İki ayrı profesyonel ses ve gerçek 3D dudak senkronizasyonu henüz eklenmemiştir.

## Gerçek AI sohbeti

Sunucu ortamına `AI_API_URL`, `AI_API_KEY` ve `AI_MODEL` değişkenleri eklenmeden AI sohbet uç noktası çalışmaz. Anahtarı asla tarayıcı koduna veya GitHub deposuna yazmayın.

## Güvenlik ve dağıtım

Bu başlangıç sürümünde yönetici girişi henüz eklenmemiştir. Herkese açık sunucuya parola koruması, HTTPS, oran sınırlama ve güvenli oturum eklemeden yayınlamayın. `data/history.json` yorumları ve konuşma geçmişini sunucuda saklar; dağıtımdan önce saklama politikasını gözden geçirin.
