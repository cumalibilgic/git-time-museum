# Git Time Museum

**Reponuzun geçmişini yaşayan bir 3D müze olarak gezin.**

[![CI](https://github.com/cumalibilgic/git-time-museum/actions/workflows/ci.yml/badge.svg)](https://github.com/cumalibilgic/git-time-museum/actions/workflows/ci.yml)

[English](README.md)

**[Canlı demoyu açın](https://cumalibilgic.github.io/git-time-museum/)**. Hazır örneği gösterir; kendi
repolarınızı gezmek için müzeyi bilgisayarınızda çalıştırın.

![Demonun ilk commit'inden tamamlanmış binaya uzanan tur](docs/images/tour.webp)

![Atriyum: gün ışığı, sergiler, müze haritası ve zaman çizelgesi](docs/images/atrium.jpg)

Klasörler salonlara, dosyalar sergilere dönüşür. Zaman çizelgesi bütün binayı
istediğiniz commit'e geri götürür.

- **Gerçek geçmiş.** Her salon, sergi ve işaret Git veya GitHub verisinden gelir.
- **Zaman makinesi.** Geçmişi oynatın ya da bir commit'e atlayın. Yeni sergiler
  zeminden yükselir, silinenler zemine iner, taşınanlar havadan gidip gelir.
- **Her dosyayı bulun.** Bütün geçmişteki dosya adlarında ve yollarında arayın;
  çok önce taşınan veya silinen dosyalar da çıkar. Sonuçtan doğrudan sergiye gidin.
- **Kendi repolarınız.** İzin verdiğiniz yerel klasörleri veya herkese açık bir
  GitHub adresini açın.
- **Sinematik tur.** En büyük değişiklikler arasında bir kamera yolculuğu; 15
  saniyelik WebM ya da MP4 videosu olarak da kaydedilir. Görüntüler, bir
  commit'in öncesi ve sonrası da dahil, PNG olarak indirilir.
- **Erişilebilir.** Klavye, dokunmatik ekran, azaltılmış hareket ve WebGL
  olmayan tarayıcılar için eksiksiz liste görünümü.
- **Gizli.** Bilgisayarınızda çalışır. Telemetri ve yükleme yoktur.

| | |
| --- | --- |
| ![Görsel dosyaları için çerçeveli tablolar bulunan salon](docs/images/hall.jpg) | ![Cam silindir içinde çift sarmal olarak bir Python dosyası](docs/images/exhibit.jpg) |
| ![Arama, silinmiş bir dosyayı buluyor](docs/images/search.jpg) | ![Binanın yeniden düzenleme öncesi ve sonrası](docs/images/before-after.jpg) |
| ![Büyük bir yeniden düzenleme: taşınan ve silinen dosyaların yerleri](docs/images/time-machine.jpg) | ![Binanın üstten görünümü](docs/images/building.jpg) |

## Hızlı başlangıç

[Node.js](https://nodejs.org) 22.12 veya üstü ve [Git](https://git-scm.com) gerekir.

```sh
git clone https://github.com/cumalibilgic/git-time-museum.git
cd git-time-museum
npm ci
npm start -- --open
```

İlk başlatma müzeyi derler, ardından tarayıcınızda <http://127.0.0.1:4310> açılır.
**Explore Demo Museum** düğmesine basın. Sunucuyu `Ctrl+C` ile durdurun. Güncelleme
sonrasında `npm ci` ve `npm run build` çalıştırın. Uygulamanın arayüzü İngilizcedir.

## Kurulum

Kurulum yukarıdaki adımlardan ibarettir; genel bir paket kurulmaz. Windows,
PowerShell ve WSL için [docs/windows.md](docs/windows.md) (İngilizce) dosyasına bakın.

| `npm start -- …` seçeneği | Etkisi |
| --- | --- |
| `--repo <yol>` | Tek bir repoya izin verir ve onu seçili getirir |
| `--allow <yol>` | Klasörün altındaki tüm repolara izin verir, tekrarlanabilir |
| `--port <sayı>` | 4310 yerine başka bir port kullanır |
| `--open` | Müzeyi tarayıcıda açar |

| Değişken | Etkisi |
| --- | --- |
| `GTM_ALLOWED_ROOTS` | Klasörlerin JSON dizisi, `--allow` ile aynı |
| `GTM_PORT` | `--port` ile aynı |
| `GITHUB_TOKEN` | GitHub istek sınırını yükseltir. Sunucudan çıkmaz. |

## Kullanım

**Yerel repo.** Siz izin vermeden hiçbir klasör okunmaz:

```powershell
npm start -- --allow "C:\Users\ben\kod"
```

**Open Local Repository** düğmesine basın ve listeden bir repo seçin.

**GitHub reposu.** **Explore GitHub Repository** düğmesine basın ve
`https://github.com/owner/repository` ya da yalnızca `owner/repository` girin. Müzeye
<http://127.0.0.1:4310/?github=owner/repository> biçiminde bağlantı verilebilir.

İlk ziyarette 30 saniyelik bir tanıtım zaman çizelgesini, bir salonu ve bir
sergiyi gösterir. **Help** penceresinden yeniden başlatabilirsiniz.

**Dosya bulma.** Arama, yüklenen geçmişteki bütün dosyaları kapsar. Silinmiş bir
dosya, bulunduğu son commit'te açılır. **Exhibit** sekmesi dosyaya dokunan bütün
commit'leri listeler.

**Gezinme.** Bir kapıya, sergiye, zemine veya haritadaki bir salona tıklayın. Ya
da kendiniz yürüyün:

| Tuş | İşlev | Tuş | İşlev |
| --- | --- | --- | --- |
| `W A S D`, oklar | Yürü | `Space` | Geçmişi oynat veya duraklat |
| `Q` `E`, sürükleme | Etrafa bak | `,` `.` | Önceki veya sonraki commit |
| `Shift` | Hızlı yürü | `Home` `End` | İlk veya son commit |
| `R` | Kamerayı sıfırla | `T` | Sinematik tur |
| `F` | Sergiye odaklan | `L` | Liste görünümü |
| `O` | Bütün bina | `H` | Arayüzü gizle |
| `/`, `Ctrl K` | Dosya veya commit bul | `Page Up` `Page Down` | Önceki veya sonraki büyük değişiklik |

**Paylaşım.** Share penceresi o anki görünümü, atriyumu, seçili sergiyi veya
binayı PNG olarak kaydeder, iki commit'i yan yana karşılaştırır veya tur videosu çeker. **Hide all
names** seçeneği önce repo, klasör, dosya ve commit adlarını gizler.

Ekranlar, tablolar ve kitaplar dosya türünün simgesidir. Müze dosya içeriklerini
okumaz ve göstermez.

## Demo

Paketle gelen *Ocean Research Platform*, gerçek bir Git reposunda kaydedilmiş 22
commit'lik kurgusal bir projedir ve internetsiz çalışır. Doğrudan açmak için
<http://127.0.0.1:4310/?demo> adresini kullanın. Grafik kalitesi için
`&quality=low`, `medium` veya `high`, liste görünümü için `&view=list` ekleyin.

`npm run build:pages`, GitHub Pages için `frontend/dist-pages` klasöründe statik
bir sürüm üretir. Bu sürümde demo, zaman makinesi ve tur çalışır; yerel repo ve
GitHub açma özellikleri sunucu gerektirdiğini belirtir. **Pages** iş akışı, `main`
dalında CI geçtikten sonra yayımlar.

## Mimari

| Klasör | İçerik |
| --- | --- |
| `shared/` | Veri modeli ve zaman çizelgesi, bağımlılıksız |
| `backend/` | Git ve GitHub okuyan, `127.0.0.1` üzerindeki Fastify sunucusu |
| `frontend/` | React arayüzü ve Three.js müzesi |
| `demo/` | Demonun senaryosu ve kaydedilmiş geçmişi |

Commit'lerin nasıl salonlara dönüştüğü [docs/architecture.md](docs/architecture.md)
(İngilizce) dosyasında anlatılır.

## Performans sınırları

| Sınır | Değer |
| --- | --- |
| Yerel commit | Başta 1.000, **Source > Load Older Commits** ile en çok 10.000 |
| GitHub commit | Token olmadan 30, token ile 200, en çok 1.000 |
| Bir salondaki sergi | 40; diğer dosyalar salonun arşivinde ve liste görünümündedir |
| Salon | 160; daha derin klasörler üst klasörleriyle birleştirilir |

Kısaltılan her şey Source panelinde yazar. GitHub her commit için en az bir istek
gerektirir ve token olmadan saatte 60 isteğe izin verir. Tüm geçmiş için repoyu
klonlayıp yerelden açın.

`npm run measure` ile Intel Core i7-14700HX, NVIDIA RTX 4070 Laptop GPU, Windows
11, Chrome 159 ve 1920 × 1080 çözünürlükte, müzede yürürken ölçüldü:

| Müze | Kalite | Saniyedeki kare | Karelerin %95'i |
| --- | --- | --- | --- |
| Demo | High | 88 | 21,6 ms içinde |
| Demo | Medium | 113 | 14,1 ms içinde |
| Demo | Low | 139 | 7,1 ms içinde |
| Üretilmiş, 5.000 dosya, 1.000 commit | High | 129 | 13,9 ms içinde |

Sunucu üretilmiş repoyu 1,9 saniyede okudu, zamanda bir adım 32 ms sürdü. Bunlar
tek bir hızlı bilgisayarın sonuçlarıdır. Ekran kartı olmayan makinelerde 3D
görünüm yavaştır; orada liste görünümünü kullanın.

## Gizlilik

- Sunucu yalnızca kendi bilgisayarınızdan gelen bağlantıları kabul eder.
- Yalnızca izin verdiğiniz klasörleri okur ve hiçbir repoyu değiştirmez.
- Yalnızca bir GitHub reposu açtığınızda ve yalnızca `api.github.com` ile iletişim kurar.
- Görüntüler ve videolar tarayıcınızda üretilir ve yerel olarak kaydedilir.

Korumalar ve sınırları [SECURITY.md](SECURITY.md) (İngilizce) dosyasındadır.

## Geliştirme

```sh
npm run dev
```

Sunucuyu ve Vite'ı <http://127.0.0.1:5173> adresinde başlatır. Diğer komutlar:

| Komut | Amaç |
| --- | --- |
| `npm run check` | Tip denetimi, lint, testler ve production build |
| `npm run demo:build` | Demo geçmişini yeniden kaydeder |
| `npm run screenshots` | Bu sayfanın görsellerini çeker, `-- --tour` ile animasyonu da |
| `npm run measure` | Yükleme ve çizim hızını ölçer |

## Testler

```sh
npm test
npx playwright install chromium
npm run test:e2e
```

Birim testleri zaman çizelgesini, yerleşimi, rotaları, turu ve kamerayı kapsar.
Entegrasyon testleri geçici klasörlerdeki gerçek Git repolarını ve benzetilmiş bir
GitHub API'sini okur. Uçtan uca testler production build'i masaüstü ve telefon
boyutunda, WebGL olmadan, azaltılmış hareketle ve GitHub Pages'teki gibi bir alt
yol altında dener. CI bu testleri Chromium, Firefox ve Safari'nin motoru WebKit'te
çalıştırır.

## Katkı

Fikirler ve düzeltmeler memnuniyetle karşılanır. Önce
[CONTRIBUTING.md](CONTRIBUTING.md) (İngilizce) dosyasını okuyun.

## Lisans

[MIT](LICENSE). Paketteki Jost ve Hanken Grotesk yazı tipleri SIL Open Font
License ile dağıtılır.
