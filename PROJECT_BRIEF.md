# Git Time Museum

## 1. Projenin vizyonu

Git Time Museum, bir Git reposunun geçmişini gezilebilir ve etkileşimli bir 3D müzeye dönüştüren açık kaynak bir uygulamadır.

Kullanıcı bir GitHub repo adresi girer veya bilgisayarındaki bir Git reposunu seçer. Uygulama repo yapısını ve commit geçmişini analiz ederek sinematik bir 3D müze oluşturur.

Müzenin salonları klasörleri, sergileri dosyaları, tarihsel değişimleri ise commit geçmişini temsil eder.

Kullanıcı müzede gezebilir, dosya sergilerini inceleyebilir, geçmişe dönebilir ve projenin yıllar içindeki gelişimini izleyebilir.

Temel hedefimiz, bir geliştiricinin kendi reposunu ilk kez gördüğünde heyecanlanacağı bir deneyim yaratmak.

Bu proje görsel olarak üst düzey, teknik olarak güvenilir ve GitHub üzerinde paylaşılabilir olmalı.

## 2. Tasarım hedefi

Görsel kaliteyi projenin temel özelliklerinden biri olarak ele al.

İstediğim deneyim profesyonel bir dijital müzeye girmiş hissi vermeli.

### 3D sahne

- Modern mimariye sahip gerçekçi bir müze oluştur.
- Geniş salonlar, koridorlar, nişler ve sergi alanları tasarla.
- Zeminde gerçekçi malzeme ve hafif yansımalar kullan.
- Duvarlarda kontrollü ışık dağılımı ve yüzey detayları oluştur.
- Tavandan gelen ışıklar ve sergi spotları kullan.
- Ortam ışığı ve gölgelerle derinlik hissi oluştur.
- Malzemelerde fiziksel tabanlı rendering kullan.
- Kamera hareketleri yumuşak olsun.
- Salonlar arasında geçişlerde rahatsız edici sıçramalar olmasın.
- Sahneyi dengeli bir mimari kompozisyonla düzenle.
- Gerektiğinde prosedürel geometri ve özgün prosedürel dokular üret.

Sıradan kutular ve rastgele renkli küplerden oluşan bir sahneyle yetinme.

3D ortamın kendine özgü bir görsel kimliği olmalı.

### Sanat yönü

Başlangıç için şu estetik yönü değerlendir.

- Çağdaş mimari müze
- Açık taş ve beton yüzeyler
- Koyu metal çerçeveler
- Sıcak beyaz sergi ışıkları
- Ölçülü turkuaz vurgu renkleri
- Geniş ve ferah mimari alanlar
- İnce tipografi
- Sinematik kamera kompozisyonları

Görsel efektler dosya ve klasör bilgilerini okumayı zorlaştırmamalı.

Mobil ve düşük performanslı cihazlarda daha hafif bir sahne sun.

## 3. Teknoloji mimarisi

Tercih edilen teknoloji yığını

Frontend
- React
- TypeScript
- Vite
- Three.js
- Gerekiyorsa React Three Fiber
- CSS veya uygun hafif bir stil sistemi

Backend
- Node.js
- TypeScript
- Hafif bir HTTP framework
- Git komut satırı entegrasyonu

Test
- Vitest
- Playwright
- Backend için uygun bir test altyapısı

Tercihleri mevcut teknik gereksinimlere göre kesinleştir.

Gereksiz bağımlılık ekleme.

3D renderer, Git veri katmanı, zaman çizelgesi ve arayüz birbirinden ayrılmış olmalı.

Renderer iş mantığını doğrudan yönetmemeli.

İleride farklı görsel temalar eklenebilecek şekilde tasarla.

## 4. İlk açılış deneyimi

Uygulama açıldığında etkileyici bir giriş ekranı göster.

Ana başlık

Git Time Museum

Alt açıklama

Explore your repository's history as a living 3D museum.

Ana eylemler

- Explore Demo Museum
- Open Local Repository
- Explore GitHub Repository

Demo seçeneği ilk kez gelen kullanıcının kurulum veya erişim anahtarı gerektirmeden deneyebileceği şekilde hazırlanmalı.

Demo verisi tamamen uygulamayla birlikte gelmeli.

Müze oluşturulurken anlamlı bir yükleme ekranı göster.

Mümkünse ilk sahneyi hızlı oluştur ve kalan detayları aşamalı yükle.

İlk ekranda gereksiz ayarlar veya uzun açıklamalar gösterme.

## 5. Git repo analizi

Gerçek Git verisini kullan.

### Yerel repo

Kullanıcı açıkça seçtiği veya uygulama başlatılırken belirttiği bir Git reposunu açabilmeli.

Şu bilgileri çıkar

- Repo adı
- Commit geçmişi
- Commit kimlikleri
- Commit mesajları
- Commit tarihleri
- Dosya yolları
- Klasör yapısı
- Dosya türleri
- Dosya ekleme ve silme olayları
- Değiştirilen dosyalar
- Uygun olduğunda yeniden adlandırmalar
- Branch ve merge bilgileri

Git komutlarını shell üzerinden metin birleştirerek çalıştırma.

Argüman dizileriyle güvenli süreç çağrıları kullan.

Repo içindeki scriptleri, hookları veya uygulamaları çalıştırma.

### GitHub repo

Public GitHub repo URL'lerini destekle.

Örnek format

https://github.com/owner/repository

GitHub API kullanılıyorsa

- Rate limit yönetimi yap.
- Sayfalama uygula.
- Büyük repolar için sınırlar koy.
- Erişilemeyen repolarda anlaşılır hata göster.
- Eksik veya kesilmiş ağaç yanıtlarını doğru ele al.
- İsteğe bağlı token desteğini güvenli tasarla.
- Tokenları loglama veya frontend bundle içine koyma.
- API üzerinden elde edilemeyen geçmiş bilgilerini uydurma.

GitHub API ve yerel Git veri kaynaklarını ortak bir veri modeline dönüştür.

Private repolar yalnızca kullanıcının yetkilendirdiği yöntemle erişilebilir olmalı.

Kullanıcıya hangi verilerin hangi kaynaktan alındığını açıkça göster.

## 6. Müze oluşturma sistemi

Bu projenin en önemli bileşeni.

Repo yapısını tutarlı bir mimari sisteme dönüştür.

### Klasörler

Klasörler müze salonlarına dönüşür.

Örnek

src/
tests/
docs/
assets/

Her salonun

- Kendine ait adı
- Giriş ve çıkış noktaları
- Sergi alanları
- Yönlendirme işaretleri
- Dosya kapasitesi
- Üst klasör bağlantısı

olmalı.

İç içe klasörler gezilebilir bağlantılar oluşturmalı.

Salon yerleşimleri deterministik olmalı.

Aynı repo ve aynı ayarlar aynı müze düzenini üretmeli.

### Dosyalar

Dosyalar farklı sergi objelerine dönüşür.

Dosya uzantısına göre görsel türler belirle.

Örnekler

- TypeScript dosyaları için dijital paneller
- Python dosyaları için farklı bir sergi tasarımı
- Markdown dosyaları için kitap veya belge vitrini
- Görseller için çerçeveli sergi
- JSON ve yapılandırma dosyaları için bilgi panelleri
- Test dosyaları için özel test sergileri

Objeler okunabilir ve estetik olmalı.

Her objeyi benzersiz karmaşık modelle üretmeye çalışma.

Tekrarlanabilir, iyi tasarlanmış sergi sistemleri kullan.

### Dosya özellikleri

Dosya seçildiğinde bir bilgi paneli aç.

Panelde

- Dosya adı
- Dosya yolu
- Dosya türü
- İlk görüldüğü commit
- Son değişiklik
- Seçili zamana kadar değişiklik sayısı

gösterilebilir.

Bilgiyi yalnızca mevcut veriden hesaplayabiliyorsan göster.

Eksik bilgiyi bilinmiyor olarak işaretle.

Dosya içeriğini göstermek zorunlu değil.

Kaynak kod görüntülenecekse güvenli, salt okunur ve isteğe bağlı bir panel kullan.

## 7. Zaman makinesi

Projenin en önemli deneyimlerinden biri commit geçmişinde gezmek.

Alt bölümde profesyonel bir zaman çizelgesi oluştur.

Özellikler

- İlk commit'e git
- Son commit'e git
- Önceki commit
- Sonraki commit
- Play ve Pause
- 0.5x, 1x, 2x ve 4x oynatma
- Belirli commit'e atlama
- Tarih ve commit mesajı gösterimi
- Büyük değişiklikleri işaretleme

Zaman çizelgesi hareket ettirildiğinde müze seçilen commit'in durumuna geçmeli.

Örnek

İlk commit
- Küçük bir başlangıç salonu

Sonraki commit
- Yeni dosya sergileri

Büyük refactor
- Değişen sergiler ve salon düzeni

Dosya silinmesi
- İlgili serginin kaldırılması

Merge
- Gerçek Git geçmişiyle uyumlu geçiş

Commit sıralamasını ve merge davranışını açıkça tanımla.

Tarih damgaları tek başına güvenilir bir geçmiş sırası kabul edilmemeli.

İlk sürümde seçili branch'in ana geçmişini kullanmak uygunsa bu kararı dokümante et.

Gerçek commit ağaçlarını temel al.

Animasyonlar veride olmayan olaylar üretmemeli.

## 8. Sinematik tur

Cinematic Tour adlı bir mod geliştir.

Bu mod müzenin görsel tanıtımı için kullanılacak.

Tur sırasında

- Kamera giriş salonundan başlar.
- Önemli salonlar arasında geçiş yapar.
- Seçilen commit'ler gösterilir.
- Dosya değişiklikleri görselleştirilir.
- Kısa açıklama kartları görünür.
- Son durumda genel müze görüntüsü sunulur.

Kullanıcı turu durdurabilmeli ve normal gezintiye dönebilmeli.

Kamera hareketleri kontrollü ve yumuşak olmalı.

Hareket azaltma tercihi olan kullanıcılar için sabit veya kısa geçişli alternatif sun.

## 9. Project Evolution

Bir repo gelişim özeti üret.

Müzenin yanında isteğe bağlı bir gelişim paneli olsun.

Gösterilebilecek bilgiler

- Commit sayısı
- Dosya sayısı
- Klasör sayısı
- Seçilen branch
- Dosya türü dağılımı
- En çok değişen dosyalar
- Zaman içindeki dosya sayısı

Ölçümleri seçili geçmiş kapsamına göre hesapla.

Dosya değişim sayısını kod kalitesi veya geliştirici başarısı gibi yorumlama.

Grafikler okunabilir ve sade olsun.

## 10. Paylaşılabilir görüntüler

Müzenin GitHub üzerinde ilgi çekmesini sağlayacak bir paylaşım deneyimi oluştur.

### Screenshot

Kullanıcı seçili kamera görünümünü PNG olarak indirebilmeli.

Arayüz panellerini gizleme seçeneği olsun.

Görüntüde isteğe bağlı olarak repo adı ve commit bilgisi yer alabilsin.

### Cinematic Export

Tarayıcının desteklediği durumlarda kısa bir WebM video dışa aktarımı sun.

Hedef yaklaşık 15 saniyelik bir müze turu.

Önce güvenilir bir temel sürüm geliştir.

Codec ve tarayıcı desteğini kontrol et.

Video üretilemediğinde anlaşılır hata ve PNG alternatifi göster.

Paylaşım varsayılan olarak yalnızca yerel indirme yapmalı.

Kullanıcının repo verilerini dış servislere otomatik gönderme.

Özel repo adları ve dosya yolları için dışa aktarma öncesi gizleme seçeneği sun.

## 11. Özgün görsel özellikler

Aşağıdaki fikirleri öncelik ve performans açısından değerlendir.

### Historical Exhibits

Kullanıcı eski bir commit'e geçtiğinde o dönemdeki sergileri görür.

Yeni eklenen dosyalar kısa bir ışık animasyonuyla belirebilir.

Silinen dosyaların geçmişteki varlığı zaman çizelgesinde anlaşılır biçimde gösterilmeli.

### Architecture Growth

Repo büyüdükçe müzenin salonları gelişir.

Mimari genişleme gerçek klasör yapısına bağlı olmalı.

### Commit Highlights

Büyük değişiklikler için isteğe bağlı sergi kartları oluştur.

Örnek

42 files changed
3 new directories
12 files added

Değerleri gerçek diff üzerinden hesapla.

### Museum Map

Üstten görünüşlü küçük bir harita oluştur.

Kullanıcı hangi salonda olduğunu görebilmeli.

Haritadan salon seçilebilmeli.

Harita ve 3D kamera senkron çalışmalı.

## 12. Kullanıcı arayüzü

Profesyonel bir ürün arayüzü oluştur.

Ana ekran düzeni

Üst çubuk
- Proje adı
- Açık repo
- Branch seçimi
- Görünüm ayarları
- Paylaşım

Merkez
- 3D müze
- Salon adı
- Seçili sergi
- Kamera kontrolleri

Yan panel
- Repo özeti
- Dosya detayları
- Müze haritası
- Gelişim bilgileri

Alt bölüm
- Zaman çizelgesi
- Oynatma kontrolleri
- Commit bilgisi

Paneller kapatılabilmeli.

Dar ekranlarda mobil uyumlu düzen kullan.

Gereksiz görsel kalabalıktan kaçın.

Kontrollerin anlaşılır isimleri ve erişilebilir açıklamaları olmalı.

## 13. Gezinti

İki gezinme biçimi sun.

### Guided Mode

Kamera salonlar arasında kontrollü hareket eder.

Yeni kullanıcılar için önerilen varsayılan mod.

### Free Explore

Kullanıcı sahnede serbestçe gezebilir.

Fare, klavye ve mümkünse dokunmatik kontroller desteklenmeli.

Kameranın duvarların içinden geçmesini önle.

Reset Camera ve Focus Exhibit kontrolleri ekle.

Klavye kısayollarını belgele.

Ekran okuyucu kullanıcıları için aynı bilgileri erişilebilir liste görünümünde sun.

## 14. Büyük repo desteği

Binlerce dosyaya sahip repolarda uygulama donmamalı.

Şunları değerlendir

- InstancedMesh
- Geometry ve material paylaşımı
- Frustum culling
- Level of detail
- Görünür salonları yükleme
- Dosya gruplama
- Commit geçmişini sayfalama
- Analiz sonuçlarını önbelleğe alma
- Gereksiz React render işlemlerini önleme

İlk sürüm için makul sınırlar belirle.

Sınırlar aşılırsa kullanıcıya neyin kısıtlandığını açıkla.

Büyük bir repoyu sessizce eksik gösterme.

Grafik kaynaklarını sahne kapatıldığında temizle.

WebGL kullanılamıyorsa erişilebilir 2D repo görünümü sun.

## 15. Güvenlik ve gizlilik

Uygulamayı yerel kullanım öncelikli tasarla.

Backend varsayılan olarak loopback adresine bağlansın.

Yerel repo erişimi yalnızca kullanıcı tarafından açıkça izin verilen dizinlerle sınırlı olsun.

Path traversal ve symlink üzerinden dizin dışına çıkma risklerini ele al.

GitHub URL doğrulaması yap.

Sunucunun rastgele URL'lere istek göndermesine izin verme.

Yerel API için uygun Origin ve Host kontrolleri uygula.

Repo içindeki dosya adlarını ve commit mesajlarını güvenilmeyen veri olarak işle.

HTML veya script olarak çalıştırma.

Gizli anahtarları loglama.

Varsayılan olarak telemetri ekleme.

Gerekli güvenlik sınırlamalarını README ve SECURITY.md içinde açıkla.

## 16. Demo repo

Projeyle birlikte özgün, küçük bir örnek repo geçmişi sun.

Örnek senaryo

Ocean Research Platform

Bu kurgusal projenin

- src
- api
- visualization
- tests
- docs

gibi klasörleri olsun.

En az birkaç aşamadan oluşan geçmiş tasarla.

- İlk kurulum
- Yeni modül
- Testlerin eklenmesi
- Refactor
- Dokümantasyon
- Yeni görselleştirme

Demo geçmişi deterministik olmalı.

Gerçek kişilerin özel bilgilerini kullanma.

Demo hızlı açılmalı ve internet bağlantısı gerektirmemeli.

İlk turda müzenin görsel kalitesini özellikle kontrol et.

## 17. Testler

Gerçek testler yaz.

### Unit test

- Git veri ayrıştırma
- Repo ağacı oluşturma
- Salon yerleşimi
- Dosya türü eşleme
- Commit sıralaması
- Snapshot oluşturma
- Zaman çizelgesi işlemleri
- Veri sınırları
- URL doğrulaması

### Integration test

- Geçici test reposu oluşturma
- Dosya ekleme
- Dosya değiştirme
- Dosya silme
- Yeniden adlandırma
- Merge geçmişi
- Geçersiz repo
- Yetkisiz dizin erişimi

Test için oluşturulan repo yalnızca izole geçici dizinde bulunmalı.

### End-to-end

- Demo açılması
- Müze sahnesinin yüklenmesi
- Salon seçimi
- Sergi seçimi
- Zaman çizelgesi kullanımı
- Play ve Pause
- Kamera sıfırlama
- Sinematik mod
- 2D fallback
- Mobil arayüz
- Reduced motion
- PNG dışa aktarımı

Sabit bekleme süreleri yerine gerçek uygulama durumlarını bekle.

Test başarısızlıklarını gizleme.

Gerçekten çalıştırmadığın testleri başarılı olarak raporlama.

## 18. GitHub sunumu

Profesyonel bir README.md oluştur.

İlk bölümde

- Proje adı
- Tek cümlelik değer önerisi
- Canlı demo bağlantısı için uygun alan
- Gerçek uygulamadan alınmış görseller
- Kısa özellik özeti

bulunsun.

Devamında

- Quick Start
- Kurulum
- Kullanım
- Demo
- Mimari
- Performans sınırları
- Gizlilik
- Geliştirme
- Testler
- Katkı rehberi
- Lisans

bölümleri olsun.

Türkçe README.tr.md oluştur.

İngilizce README varsayılan olsun.

Gerçek uygulamadan ekran görüntüsü üret.

Tanıtım görsellerini mümkünse otomatik yakalayan bir script hazırla.

Henüz oluşturulmamış görselleri varmış gibi bağlama.

Canlı demo yayımlanmamışsa yayımlanmış gibi yazma.

## 19. GitHub Pages

Statik demo için ayrı build oluştur.

GitHub Pages altında çalışabilmeli.

Statik demoda

- Örnek müze
- 3D gezinme
- Zaman çizelgesi
- Sinematik tur

çalışmalı.

Yerel backend gerektiren özelliklerde uygun açıklama göster.

GitHub Actions ile build ve test iş akışları hazırla.

Pages deployment yapılandırmasını ekle.

Gerekli izinleri minimumda tut.

Kullanıcı açıkça istemedikçe dışarıya push veya deployment yapma.

## 20. Dosya düzeni

Aşağıdaki yapı başlangıç önerisidir.

Teknik gerekçeyle uyarlayabilirsin.

```text
git-time-museum/
  frontend/
    src/
      app/
      components/
      museum/
        scene/
        materials/
        lighting/
        exhibits/
        camera/
        layout/
      timeline/
      data/
      hooks/
      styles/
    tests/
  backend/
    src/
      git/
      github/
      routes/
      security/
      services/
    tests/
  demo/
  docs/
    architecture.md
    windows.md
  scripts/
  .github/
    workflows/
  README.md
  README.tr.md
  LICENSE
  SECURITY.md
  CONTRIBUTING.md
  CHANGELOG.md
  PROJECT_BRIEF.md
```

Dosya isimleri ve modüller sorumlulukları açıkça yansıtmalı.

Monolitik dosyalardan kaçın.

Gereksiz soyutlama katmanları oluşturma.

## 21. Çalışma aşamaları

Projeyi aşamalar halinde geliştir.

### Aşama 1

- Proje iskeleti
- TypeScript yapılandırması
- Temel frontend ve backend
- Demo veri modeli
- İlk 3D sahne

### Aşama 2

- Prosedürel müze mimarisi
- Salonlar
- Sergiler
- Işık ve malzemeler
- Kamera kontrolleri

### Aşama 3

- Git repo analizi
- Gerçek commit geçmişi
- Snapshot sistemi
- Zaman çizelgesi

### Aşama 4

- GitHub public repo desteği
- Yerel repo desteği
- Güvenlik kontrolleri
- Hata durumları

### Aşama 5

- Cinematic Tour
- Museum Map
- Screenshot
- Uygun tarayıcılarda video export

### Aşama 6

- Performans
- Erişilebilirlik
- Mobil düzen
- Testler
- CI
- Dokümantasyon

Her aşama sonunda çalışan durumu doğrula.

Bir özelliği tamamlamadan çalışıyor olarak işaretleme.

## 22. Görsel kalite kontrolü

Tarayıcıda uygulamayı gerçekten aç.

Ekran görüntülerini incele.

Özellikle kontrol et

- İlk açılış kompozisyonu
- Müze ışıklandırması
- Malzeme kalitesi
- Gölge kalitesi
- Kamera geçişleri
- Sergi okunabilirliği
- Panellerin sahneyi kapatması
- Mobil ekranlar
- Zaman çizelgesi animasyonları

Görsel sorunları düzelt.

Yalnızca kodun derlenmesiyle görsel kaliteyi tamamlanmış sayma.

Performans ölçümlerini gerçek cihaz ve koşullarla birlikte raporla.

Ölçülmemiş FPS değerleri yazma.

## 23. Git ve commit kuralları

Çalışmaya başlamadan git status kontrol et.

Mevcut kullanıcı dosyalarını silme veya değiştirmeden önce incele.

Anlamlı ve küçük commitler oluştur.

Conventional Commits biçimini kullan.

Örnek mesajlar

- feat: initialize museum application
- feat: add procedural gallery layout
- feat: render file exhibits in 3D
- feat: implement cinematic camera tour
- feat: parse repository commit history
- feat: add historical museum snapshots
- feat: support public GitHub repositories
- fix: handle renamed files in history
- test: cover repository tree generation
- test: add timeline navigation scenarios
- perf: reduce exhibit draw calls
- docs: add installation guide

Her bağımsız ve doğrulanmış geliştirme için uygun commit oluştur.

Commit sayısını yapay olarak artırma.

Boş commit oluşturma.

Commit mesajlarında ve dosyalarda Claude, Anthropic veya AI tarafından üretildi imzası bulunmasın.

Co-authored-by veya benzeri yapay zekâ imzaları ekleme.

Mevcut Git kullanıcı kimliğini değiştirme.

Kullanıcı açıkça istemedikçe push yapma.

Force push veya geçmişi yeniden yazma işlemi yapma.

## 24. Kalite kuralları

- Çalışmayan düğmeler bırakma.
- Sahte API yanıtlarını gerçek veri gibi sunma.
- Yarım bırakılmış özellikleri tamamlanmış gösterme.
- Gereksiz TODO bırakma.
- Gizli anahtarları repoya ekleme.
- Kullanıcı dosyalarını izinsiz değiştirme.
- Hataları sessizce yutma.
- Tüm kritik işlemlerde kullanıcıya anlaşılır geri bildirim ver.
- Modülleri test edilebilir tasarla.
- TypeScript strict modunu etkinleştir.
- Gereksiz any kullanımından kaçın.

Ek özellikler geliştirmeden önce temel deneyimin çalıştığını doğrula.

## 25. Başarı kriterleri

Proje tamamlandığında kullanıcı

1. Uygulamayı açabilmeli.
2. Demo müzesini çalıştırabilmeli.
3. Yerel Git reposunu seçebilmeli.
4. Desteklenen bir GitHub reposunu açabilmeli.
5. Repo klasörlerini müze salonları olarak görebilmeli.
6. Dosya sergilerini seçebilmeli.
7. Commit geçmişinde gezebilmeli.
8. Sinematik tur başlatabilmeli.
9. Bir görüntüyü dışa aktarabilmeli.
10. Anlaşılır hata mesajları görebilmeli.

En önemli başarı ölçütü 3D müzenin hem estetik hem de gerçek repo bilgisine sadık olması.

## 26. Son doğrulama

Projeyi tamamlamadan önce

- Frontend testlerini çalıştır.
- Backend testlerini çalıştır.
- Typecheck yap.
- Lint çalıştır.
- Production build al.
- Uygun Playwright testlerini çalıştır.
- Tarayıcıda demo müzesini kontrol et.
- Git diff incele.
- Git status kontrol et.
- README komutlarını doğrula.

Başarısız kontrolleri düzeltmeye çalış.

Ortam nedeniyle doğrulanamayan işleri açıkça belirt.

## 27. Final raporu

Çalışma sonunda Türkçe bir rapor hazırla.

Raporda

- Tamamlanan özellikler
- Mimari kararlar
- Kurulum komutları
- Demo çalıştırma komutu
- Test sonuçları
- Oluşturulan commitler
- Bilinen sınırlamalar
- Sonraki sürüm için öneriler

bulunsun.

Özellikle görsel olarak nelerin doğrulandığını belirt.

Çalışmaya başlarken mevcut repo durumunu incele ve kısa bir plan oluştur.

Ardından uygulanabilir aşamaları sırayla tamamla.