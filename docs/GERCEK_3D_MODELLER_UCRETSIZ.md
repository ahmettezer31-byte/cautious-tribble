# Goca Ali ve Küçük Veli: ücretsiz gerçek rigli 3D modeller

Bu proje için ücretli 3D üretim API'si kullanma. Ücretsiz ve açık kaynak yol olarak **Ara 3D Gen** kullanılır:

- Oluşturucu: https://ara3dgen.com/app/
- Hazır karakterler: https://ara3dgen.com/characters/
- Karakter ve dışa aktarma kılavuzu: https://ara3dgen.com/docs/characters/
- Rig ve iskelet: https://ara3dgen.com/docs/rigging/
- Yüz ifadeleri ve dudak senkronu: https://ara3dgen.com/docs/faces/
- Komut satırı: https://ara3dgen.com/docs/cli/
- Açık kaynak kod: https://github.com/olatunde85/3d-gen

Ara 3D Gen; MakeHuman'ın CC0 insan varlıklarını kullanır. Proje kodu MIT, karakter temel varlıkları CC0 lisanslıdır. Üretim tarayıcıda veya yerel Node.js ile çalışır; hesap, kredi veya ücretli API gerektirmez. Üretim sırasında ilk kez yaklaşık 50 MB karakter verisi indirilir. Dışa aktarılan GLB dosyaları kendi projemize alınabilir.

## Karakter tasarım hedefleri

### Goca Ali
- Yetişkin, orta yaşlı, iri/stocky vücut.
- Geniş yüz, belirgin kaşlar.
- Gür koyu sakal ve bıyık.
- Kahverengi düz kasket.
- Kırmızı-mavi kareli gömlek, koyu renk yelek.
- Sakin, kendinden emin ifade.

### Küçük Veli
- Yetişkin, orta yaşlı, daha ince vücut.
- Daha dar yüz, belirgin koyu bıyık.
- Koyu renk düz kasket.
- Mavi kareli gömlek, koyu renk yelek.
- Meraklı, canlı ifade.

İki karakter de aynı gerçekçi 3D insan estetiğinde olmalı. Karikatür veya çizgi film görünümü kullanma. İsimler ve karakter kıyafetleri farklı olmalı; üçüncü karakter ekleme.

## Ara 3D Gen'de üretim ve dışa aktarma

1. Android Chrome'da https://ara3dgen.com/app/ adresini aç.
2. Boş karakter veya uygun erkek preset'i seç; Quick Build ile yetişkin erkek, vücut yapısı, yüz, saç/sakal ve kıyafeti ayarla.
3. Goca Ali için yukarıdaki Goca Ali tasarımını oluştur. Ad alanına Goca Ali yaz.
4. Dışa aktarma panelinde **Rigged + animations** seç.
5. **GLB** formatı, **Game rig (Mixamo uyumlu)** iskeleti, **Facial blend shapes** ve **Speech mouth shapes** açık olsun. A-pose kullan.
6. Animasyonlardan en az idle, talk ve temel konuşma/gestür kliplerini seç. GLB'yi `Goca-Ali.glb` adıyla indir.
7. Aynı işlemi Küçük Veli tasarımıyla tekrarla; `Kucuk-Veli.glb` adıyla indir.

Ara'nın belgelerine göre karakterler otomatik skin-weight'li iskeletle çıkar; GLB içinde rig, animasyon klipleri ve 34 yüz blend shape'i (konuşma visemeleri dahil) bulunabilir. Bu, yalnızca kemiksiz bir model dosyası değildir.

## İki modeli İki Kafadar stüdyosuna yükleme

1. İki Kafadar AI TV stüdyosunu aç.
2. **GERÇEK 3D KARAKTER YÜKLEME** bölümünde Goca Ali alanına `Goca-Ali.glb`, Küçük Veli alanına `Kucuk-Veli.glb` seç.
3. Durum alanında GLB modellerinin yüklendiğini doğrula. Genel plan, Goca Ali ve Küçük Veli kamera seçeneklerini ayrı ayrı dene.
4. Konuşma sırasında ağız hareketi, göz kırpma, baş ve kol animasyonlarını kontrol et.

## Önemli teknik sınır

Stüdyo şu anda GLB/GLTF dosyalarını yükleyip kullanabiliyor; bu belge dış üreticinin dosyalarını stüdyoya bağlama yolunu tanımlar. Üretici hesabı/kredi istemez, fakat iki karakterin görsel tasarımını ve indirme adımlarını Android tarayıcıda tamamlamak gerekir. Bu sohbet ortamında dış web uygulamasında kullanıcı adına dokunup dosya indiremiyorum. GLB dosyaları yüklendikten sonra proje onları tarayıcı deposunda saklayabilir.

Lisans ve kaynak: Ara 3D Gen kodu MIT; MakeHuman taban karakter varlıkları CC0 1.0. Kaynak lisans dosyası: https://github.com/olatunde85/3d-gen/blob/main/scripts/ASSETS_LICENSE.txt
