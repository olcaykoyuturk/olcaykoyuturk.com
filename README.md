# Olcay Koyutürk

Türkçe ve İngilizce kişisel site, teknik yazılar, gömülü sistem araçları, OK+ ve iki dilde tek sayfalık CV.

## Yerel önizleme

Hazır çıktıyı açmak için proje klasöründe `npm start` çalıştırıp [127.0.0.1:4173](http://127.0.0.1:4173) adresine git. Sunucu yalnızca yerel makineden gelen bağlantıları kabul eder. Durdurmak için Ctrl+C kullan. HTML dosyasını doğrudan açarsan tarayıcı modül ve WebAssembly yüklemelerini engelleyebilir.

| Komut | İşlev |
| --- | --- |
| `npm ci` | Başka bir makinede kilit dosyasındaki bağımlılıkları kurar. |
| `npm run build` | Blood ile HTML ve WASM üretir. Her dilin CV’sini Chrome ile PDF olarak kaydeder. |
| `npm start` | Mevcut `dist` klasörünü sunar. |
| `npm run dev` | Bir kez derler ve sunucuyu başlatır. Dosyaları değiştirdiğinde yeniden derle. |
| `npm test` | Blood kontrollerini, derlemeyi, PDF ve tarayıcı testlerini çalıştırır. |

Windows’ta PowerShell çalıştırma ilkesi `npm` komutuna izin vermezse `npm.cmd` kullan. Testler ayrı, geçici bir port açar. Önizleme açık kalabilir.

## Kaynaklar

| Dosya | İçerik |
| --- | --- |
| `portfolio/main.blood` | Sayfa, başlık, menü, profil, iletişim ve dil seçimi |
| `portfolio/work.blood` | CubeFleet, stajlar, eğitim ve iki PDF için ortak metinler |
| `portfolio/notes.blood`, `guides.blood`, `public/lesson.js` | Teknik yazılar, blog listesi ve ayrı yazı sayfaları. Çıktı sırası `main.blood` ve `scripts/build.mjs` dosyalarında tanımlı. |
| `portfolio/particles.blood`, `model/field.js` | Parçacık konumlarını, hızını, ışık şiddetini ve hareketlere tepkisini hesaplayan WebAssembly işlevi ve WebGL çizimi |
| `portfolio/tools.blood`, `public/bench.js`, `model/inspector.js` | Ayrı araç sayfası, etkileşimli 3B modeller ve WebGL olmayan cihazlar için 2B çizimler |
| `portfolio/lab.blood` | UART 8 veri biti, eşlik ve dur bitleri, 16 bit yazmaç, BCD ve ideal doğrusal ADC modeli |
| `portfolio/cube.blood`, `model/carrier.js`, `public/cube.js` | [CubeFleet](/portfolio/cube.blood) için ayrı proje sayfası. Fotoğraflar, parça çizimi ve 12 kavşaklı saha [proje deposundaki sürümden](https://github.com/olcaykoyuturk/CubeFleet/tree/8d446294f3f7d55808c84c421ff97d5df545506c) alınmıştır. 3B araç temsili, FreeRTOS zamanlaması eğitim amaçlı bir simülasyondur. |
| `portfolio/fleet.blood` | CubeFleet Mini hareket, geçit, çarpışma ve teslimat kuralları |
| `model/quadruped.js`, `vehicles.js` | Three.js sahnesi, dört bacaklı robotun ters kinematiği, insansı robot, UGV ve dron |
| `public/board.js`, `carousel.js`, `transit.js`, `gestures.js` | Robot seçimi, ayakların yere basacağı noktalar, geçişler ve dokunmatik denetimler |
| `public/particles.js`, `flow.js`, `ripple.js` | Giriş ekranının arka planı, bölümleri birbirine bağlayan devre izi ve iletişim bölümündeki OK imzası |
| `portfolio/resonance.blood`, `public/resonance.js`, `cosmos.js`, `soundscape.js` | OK+ ortam ve oyun efektlerinin ses düzeylerini tarayıcıda ayrı ayrı hatırlar. Ses simgesinin üzerine gelerek veya dokunarak iki ayarı da açabilirsin. Ana sessize alma düğmesi kayıtlı seviyeleri korur. Tarayıcı otomatik oynatmayı engellerse ses ilk etkileşimde başlar. Yedi açık sahnenin ortam sesleri geçişlerde birbirine karışır. Sekiz atışlık oyunda üst üste üç isabet Nova’yı açar. Çarpan beşinci isabette 2× olur. Yörüngeler ve temel puan Blood ile hesaplanır. |
| `public/prefs.js`, `site.js`, `tools.js` | Ortak menü, sayfa geçişleri, temalar, ana sayfa ve araç ekranları |
| `public/frequency.js` | `/ok/#frequency` sahnesinde yalnızca ortam sesini 4096 örnekli FFT ile analiz eder. 88 logaritmik bant, çift yay üzerinde gösterilir. Mikrofon kullanmaz. |
| `public/retreat.js` | `/ok/#zen` ekranında yıldızlı sahneler ve 5, 10, 15 veya 30 dakikalık seanslar. `/ok/#goals` ekranında günlük hedef, başarımlar ve parçacık görünümleri. İlerleme yerel saat ve tarayıcı depolaması kullanır. |
| `public/terminal.js` | Alt + K ile veya logoya basılı tutunca yüklenen küçük konsol. `help` ile komutları, `trace` ile ilk ipucunu gösterir. |
| `public/fleet.js`, `model/fleet.js`, `public/yard.js` | CubeFleet taşıma döngüsü, eklemli 3B araçlar ve WebGL bulunmadığında izometrik çizim |
| `public/missions.js`, `game.js` | Görevler, en kısa yol araması ve oyun denetimleri |
| `public/style.css`, `fleet.css`, `cv.css` | Ekran temaları, simülasyon ve A4 baskı düzeni |
| `scripts/` | Derleme, önizleme ve Chrome testleri |

Metinleri `tr(en, "Türkçe", "English")` sırasıyla düzenle. Deneyim ve PDF içerikleri için `work.blood` içindeki `experience` ve `resume` bölümlerini güncelle.

## Derleme ortamı

Bu bilgisayarda [Blood 0.0.28](https://github.com/anomalyco/blood/releases/tag/v0.0.28), LLVM 22.1.8, Node.js 26 ve Chrome ile sınandı. [Blood Windows kılavuzu](https://github.com/anomalyco/blood/blob/v0.0.28/docs/windows-bootstrap.md) yerel kurulum seçeneklerini açıklar. Derleme betiği Windows’ta önce `%LOCALAPPDATA%\Programs\Blood\bin` ve `%LOCALAPPDATA%\Programs\LLVM-Blood\bin` dizinlerine bakar. Başka bir makinede `blood`, WebAssembly hedefli `clang` ve `wasm-ld` PATH üzerinde olmalı. Yerel Windows EXE derlemesi bu projenin parçası değil.

- `wasm32-wasip1` hedefi derleme sırasında Node.js WASI ortamında HTML üretir. Node’un WASI deneysel özellik uyarısı görülebilir.
- `wasm32-unknown-unknown` hedefi tarayıcıda çalışan `lab.wasm` dosyasını üretir. Hesaplamalar sunucuya gönderilmez.
- Tema ve animasyon tercihi tarayıcıda saklanır. Sistem hareket azaltma ayarı açılışta önceliklidir.
- Üç boyutlu modeller esbuild ile paketlenir. WebGL 2 kullanılamadığında her robotun WebP görseli gösterilir.
- Ana sayfada dört robot sırayla sahneye çıkar. Her robot sahnede sekiz saniye kalır. Simgeler, yatay kaydırma veya robot alanına odaklandıktan sonra yön tuşlarıyla seçim yapabilirsin. Halka düğmesi otomatik geçişi duraklatır. Hareket azaltma açıkken seçim elle yapılır.
- Robotlar tıklamaya, basılı tutup bırakmaya ve art arda üç tıklamaya farklı tepkiler verir. Hareket sürerken yapılan seçimler arasından sonuncusu sıraya alınır. Sekme veya sahne görünmez olduğunda sahne saati durur.
- Aşağı kaydırdıkça devre izindeki ışık bölüm başlıklarını takip eder. İletişim bölümünde dalga OK imzasına dönüşür. Fareyle parçacıkları dağıt, dalga oluşturmak için dokun veya imzayı aydınlatmak için basılı tut.
- CubeFleet sahnesini sürükleyerek döndür. Fare tekerleğiyle veya iki parmakla yakınlaştır. Yakından bakarken Shift ile sürükleyerek ya da iki parmakla kaydır. Ok tuşları, +, − ve Home da kamerayı kontrol eder.
- Sahnenin altındaki “Mini oyunu aç” düğmesiyle CubeFleet Mini’yi başlat. Yön tuşları veya WASD ile ilerle. Q robot değiştirir, Z son adımı geri alır, R görevi baştan başlatır ve Esc oyunu kapatır. İpucu seçeneği o anki durumdan hedefe giden en kısa rotanın ilk hamlesini gösterir.
- CubeFleet’te öncelik düğmesi kavşaktan ilk geçecek aracı belirler. Araçlar hareket halindeyse seçim sonraki yöne uygulanır. Zaman çubuğuyla durdurup aynı anda iki farklı önceliği karşılaştırabilirsin.
- `model/contact.js` ayağın yere değdiği anda halka, tekerin aldığı yola göre lastik izi ve pervane ekseninden hava akımı üretir.
- Blog listesi Türkçede `/blog/`, İngilizcede `/blog/en/` adresinde. Yazılar aynı sekmede açılır. Yayındaki adresler `/blog/kol`, `/blog/uart`, `/blog/adc`, `/blog/kavsak`, `/blog/bcd` ve `/blog/fft`. Yazıdaki çizimi zaman çubuğuyla ileri geri sarabilirsin.
- `/tools` sayfasında `#arm`, `#uart`, `#adc`, `#bits` bağlantılarıyla bir araç seçebilirsin. 3B modeli sürükleyerek ya da ok tuşlarıyla döndür. İngilizce sürümlerin sonuna `-en` gelir. Eski bağlantılar geçerlidir. `#bcd-42` bit editöründeki örneği açar.

## Yayın

[olcaykoyuturk.com](https://olcaykoyuturk.com/) için Netlify yayın klasörü `dist/`. `npm test` sonrasında kaynaklarla birlikte güncel `dist/` dosyalarını da Git'e ekle. Netlify bu paketi denetler ve yalnızca yayın klasörünü sunar. Fontlar ve lisansları pakete dahildir. Test görüntüleri ve ara dosyalar `output/` altında kalır.
