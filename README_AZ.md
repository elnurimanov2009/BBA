# Ball Battle Arena 0.3

Offline arena oyunu: 6 top, arena kiçilməsi, toqquşma zərəri, coin mükafatı və mağaza.

## İşə salmaq

1. ZIP arxivini çıxart.
2. `BallBattle` qovluğunu VS Code-da aç.
3. `index.html` faylını Live Server ilə aç. Live Server yoxdursa, həmin qovluqda terminal açıb `py -m http.server 8000` yaz və brauzerdə `http://localhost:8000` ünvanına keç.

Sadəcə `index.html` faylına iki dəfə klikləmək əvəzinə lokal serverdən istifadə et. Bu, brauzerin profil və şəkil yaddaşının daha etibarlı işləməsinə kömək edir.

## İstifadə

- **Ayarlar** bölməsində oyunçu adını dəyiş, kompüterdən şəkil seç və ya `https://` şəkil linki daxil et.
- Mağazada teksturalı top skinləri və arena skinləri coinlə alınır. Hər tamamlanan raund üçün 2500 coin verilir.
- Musiqi və effekt səsləri brauzerin Web Audio sistemi ilə yaradılır. Brauzer səsi ilk klikdən əvvəl başlatmadığı üçün oyunda ilk klikdən sonra eşidilir.
- Zəif kompüterdə **Zəif kompüter rejimi** seçimi canvas keyfiyyətini 1x-ə və animasiyanı təxminən 30 kadr/saniyəyə endirir.

## İnternet və yaddaş

- Oyunun döyüşü, coin sistemi və mağazası offline işləyir. Mağazanın şəkilləri və Google fontu HTTPS üzərindən yüklənir; internet olmadıqda şəkillər üçün naxışlı ehtiyat görünüş və sistem fontları istifadə olunur.
- URL ilə seçilən şəkil linki brauzerdə yadda saxlanır, amma şəkilin özünü göstərmək üçün internet lazımdır.
- Kompüterdən seçilən şəkil 256 px ölçüyə qədər kiçildilib WebP formatında IndexedDB-də saxlanılır. Bu yalnız həmin brauzerdə və kompüterdə işləyir; brauzer məlumatları silinsə şəkil də silinə bilər. IndexedDB işləməsə, şəkil yalnız cari açıq səhifə ərzində görünə bilər.
- 0.2-dəki coin balansı və alınmış toplar/arenalar ilk açılışda yeni yaddaşa köçürülür. Məlumatlar brauzerdə qalır və başqa brauzerə avtomatik keçmir.

## Layihə faylları

- `index.html` — menyular və ayarlar
- `style.css` — görünüş və mobil uyğunlaşma
- `game.js` — arena fizikası, mağaza, yaddaş, şəkillər və səs
- `ASSET_CREDITS.md` — uzaq şəkil mənbələri və lisenziya məlumatı
