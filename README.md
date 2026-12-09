# Oyun Kulübü

Node.js 22.13 veya üstü gerekir. Bağımlılıkları `npm ci` ile kurun.

- Geliştirme sunucusu `npm run dev` ile açılır. AI Studio/Cloud Run sunucusu için `npm run build` ve `npm start` kullanın. Mevcut sınıf turnuvaları Firestore’da (yerel geliştirmede `data/tournaments.json`), yeni fiziksel turnuva arşivi tarayıcıda saklanır.
- Cloudflare Workers için `npx wrangler deploy` komutunu kullanın. Wrangler, `npm run build:cloudflare` komutuyla hazırlanmış `dist` dizinini yayımlar.
- Cloudflare sürümü turnuvaları, maç sonuçlarını ve oyuncu arşivini uygulamanın açıldığı tarayıcıda saklar. Önceki sunucu kayıtları ve başka cihazların kayıtları otomatik taşınmaz. İlk ziyaret ve çevrimdışı dosyaların hazırlanması internet bağlantısı gerektirir.

Uygulamayı yüklemek için üst menüde **Yükle** düğmesini kullanın.

## Öğretmen paneli

- Cloudflare Workers ayarlarında `ZEKALIG_TEACHER_PASSWORD` adlı bir **Secret** tanımlayın. Yeni şifreler için en az 16 karakter kullanın. Mevcut şifreler için 8–200 karakter desteklenir. Node.js sürümünde aynı adı bir çalışma zamanı ortam değişkeni olarak tanımlayın. Bu değer tarayıcıya ve depoya girilmez.
- Öğretmen şifresi yayın ayarlarından tanımlanır. Çalışma zamanı sırrı yoksa mevcut veritabanında saklanan şifre özeti kullanılır. İkisi de yoksa öğretmen paneli kapalı kalır. Öğrenci girişi ve oyun salonu kullanılabilir.
- Öğretmen girişi `/?yonetim=1` adresinden açılır. Bu oturumla çevrimiçi odalar, öğrenci girişleri ve oyun sonuçları incelenebilir, fikstür yönetilebilir.
- Öğrenciler adlarıyla giriş yaptıktan sonra tamamladıkları Oyun Salonu oyunlarının sonuçları öğretmene iletilir. Oda kodunu oyuncular Oyun Salonu’nda oluşturur. Misafir oyunları istatistiğe eklenmez. Oyun Salonu kayıtları alıştırma takibi içindir.
- Cloudflare sürümü öğrenci hesaplarını ve sonuçlarını bir Durable Object içinde tutar. Wrangler, öğretmen şifresi tanımlanana kadar yeni Cloudflare yayınına geçmez. Yerel Node.js sürümü `data/classroom.sqlite` dosyasını kullanır.

### Google AI Studio ve Cloud Run

1. **Var olan** AI Studio Build projesinde **Settings → GitHub → Pull changes** ile `ahmedozdemir99/Turnuva` deposunun `main` dalını alın. Yeni proje açmayın veya mevcut yayının bağlantısını kesmeyin.
2. Mevcut `ZEKALIG_TEACHER_PASSWORD`, `ZEKALIG_FIRESTORE_PROJECT` ve varsa `ZEKALIG_FIRESTORE_DATABASE` ayarlarını koruyun. Firestore'da saklanan mevcut öğretmen şifresi de geçerlidir; yeni şifre ya da Vercel giriş anahtarı gerekmez.
3. Yeni çevrimiçi turnuvaları açmak için sunucu sırlarına `LIVE_DATABASE_URL` (Neon) ve rastgele bir `ROOM_RATE_SALT` ekleyin. Bunları istemciye veya GitHub'a yazmayın. Aynı Neon veritabanı bilinçli olarak seçilirse canlı odalar iki yayın arasında ortak olur. Bu sırlar yoksa yeni canlı odalar kapalıdır; fiziksel turnuva, kayıt, indirme ve yedekleme çalışır.
4. Mevcut Cloud Run hizmetinin Firestore erişimini koruyun. Önizlemeyi kontrol edip mevcut hizmete yeniden yayınlayın; ayrı bir yayın açmak gerekmez. Ana sayfa Oyun Kulübü’dür. Eski öğretmen ve öğrenci alanları `/?yonetim=1` ve `/?sinif=1` adreslerinde kalır; öğretmenlerin mevcut turnuvaları için `/?yonetim=turnuvalar` çalışmaya devam eder.
5. Yeni fiziksel turnuva arşivi aynı alan adındaki tarayıcıya kaydedilir ve **Arşiv → Geri yükle** ile JSON yedeğinden taşınabilir. Var olan Firestore kayıtları ve eski tarayıcı arşivi otomatik taşınmaz, üzerine yazılmaz veya silinmez.

Firestore etkin olduğunda öğrenci sonuçları, turnuvalar ve çevrimiçi odalar sunucu yeniden başlatılsa da saklanır. Cloud Run örneğinin yerel diski geçicidir. Önceki öğretmen şifresi yalnızca yerel diskte saklandıysa yeni yayın öncesinde aynı şifreyi sunucu sırrı olarak girin. Cloudflare'daki mevcut kayıtlar Google yayınına otomatik taşınmaz. Firestore'da `rooms`, `sessions` ve `loginAttempts` koleksiyon grupları için `expiresAt` alanında TTL etkinleştirilebilir.

## Oyun Salonu

- Satranç, Mangala, Türk Daması, Dokuz Taş, Döner Sıra, Yol Yarışı, Nim, Reversi, Üç Taş ve Nokta ve Kutu bilgisayara karşı veya oda koduyla iki kişi oynanabilir. Kolay, orta ve zor ayarları bilgisayar rakibini değiştirir.
- Satrançtaki klasik taş seti ve kayıtlı hamle sesleri için [kaynak ve lisans bilgileri](public/games/chess/credits.txt).
- **Nasıl Oynanır?** rehberinde Oyun Salonu ve masa oyunu branşlarının kuralları, görselleri, yayımlanmış anlatımlar ve Yap Hamleni oynanış kayıtları bulunur. Yazılı rehber ve görseller çevrimdışı kullanılabilir. Videolar bağlantı gerektirir.
- Sudoku, Kendoku, Resfebe ve Apartmanlar tek kişiliktir ve üç zorluk düzeyi sunar. İlk ziyaret sonrasında oyun salonunun istemci dosyaları çevrimdışı kullanılabilir.
- Çevrimiçi oyun odalarını Cloudflare Workers bir Durable Object içinde, Firestore ile yapılandırılmış Node.js sürümü ise Firestore içinde tutar. Odalara hesap açmadan kodla katılınır. Oyunlar en son katılım veya hamleden 48 saat sonra silinir. Turnuva kayıtları odalarla paylaşılmaz.
- Oyun salonunu çevrimiçi odalarla geliştirmek için `npx wrangler dev` kullanın. `npm test` oyun ve bulmaca kontrollerini çalıştırır.

### Vercel: Oyun Kulübü

`npm run build:vercel` kurulabilir kulüp lobisini `dist/` dizinine hazırlar. Oyunu veya bulmacayı lobiden seçin; oyun alanındaki **Tam Ekran** düğmesi ayarları ve oyunu sıfırlamadan ekranı genişletir. Tam Ekran API'si kullanılamıyorsa uygulama içi odak görünümü açılır. Satranç, İmza tahtası, günlük taktik, akademi, PGN/FEN analizi ve maç geçmişiyle diğer oyunların yanında bir seçenektir. Arşiv ve tercihler tarayıcıda kalır. Cloudflare/Node sınıf hesabı ayrı bir dağıtımdır; Vercel öğrenci odaları ve öğretmen yönetimi aşağıdaki akışı kullanır.


**Turnuva Merkezi:** Vercel sürümünde yönetim verileri ve oyuncu adları kullanılan tarayıcıda kalır. Bir turnuvayı açıp **Öğrenci görünümünü paylaş** ile oyuncu kodları, fikstür, skor ve sıra bilgisi içeren bir bağlantı oluşturun. Öğrencinin ekranı salt okunurdur; yönetim kayıtlarını okumaz veya değiştirmez. Paylaşılan bağlantı güncellenmez; sonuç değiştiğinde yeni bağlantı oluşturup paylaşın. Yerel yönetim ekranı öğretmen oturumuyla açılır; tarayıcıda saklanan kayıtlar cihaz kullanıcıları arasında şifrelenmez. Ortak cihazlarda hassas kayıt saklamayın.


**Öğrenci odaları:** Oyun Kulübü’nde **Öğrenci Odaları → Oda oluştur** ile oyun ve 2–16 kişilik kapasite seçilir. Oda sahibi de oyuncudur. Arkadaşları 30 dakika geçerli ortak 4 haneli davet koduyla katılır; öğrenciler ad ve sınıf/şube yazar, hesap açmaz. Oda sahibi en az 2 kişiyle maçı başlatabilir. Eşleşme, hamle doğrulaması ve sonuçlar sunucuda yapılır. Başlamış ve dolu odalara yeni oyuncu girmez. İzleme bağlantısı salt okunurdur. Bağlantılar 24 saat geçerlidir. Vercel için bu uygulamaya ayrılmış `LIVE_DATABASE_URL` ve süreli ağ sınırları için gizli `ROOM_RATE_SALT` gerekir. Önceki anahtarlı çevrimiçi sistem devre dışıdır; yerel turnuvalar korunur.


**Öğretmen çevrimiçi turnuvası:** Özel öğretmen girişinden açıldığında düzenleyici oyuncu listesine eklenmez. Öğrenciler 4 haneli kodla katılır. Düzenleyici fikstürü oluşturduğunda katılım kapanır; başlatmadan önce geri açabilir. Maç sonuçları sunucuda doğrulanır ve sıralama güncellenir. Öğretmen düzenleme yetkisi hem geçerli öğretmen oturumu hem de o turnuvanın özel yönetim bağlantısını gerektirir. Ad ve sınıf yalnızca düzenleyiciye ve fikstür açılınca katılmış oyunculara görünür; izleyici bağlantısı oyuncu kodlarını gösterir. Öğrenci odaları bu moddan bağımsız çalışır.

**Vercel öğretmen girişi:** Üretim ortamında yalnızca sunucuda tanımlanan hassas `TEACHER_PANEL_SECRET` (iki parçalı: 10–64 karakterli öğretmen şifresi, iki nokta, ayrı 32 baytlık Base64url oturum anahtarı) gerekir. Giriş: `/?turnuva=canli&kip=ogretmen`; yerel panel de aynı oturumu kullanır. Öğretmen şifresi öğrenci davet kodundan ayrıdır. Oturum 8 saat sürer; gizli değerin değiştirilip yeniden dağıtılması önceki oturumları geçersiz kılar.

**Öğretmen yönetim araçları:** Ad yalnızca öğretmen panelinde görünür. Oyun ve kapasite turnuva başlamadan, katılım açıkken düzenlenir. Hazırlanan fikstür yeniden eşleştirilebilir. Öğretmen katılımcının ad ve sınıf bilgisini, ayrıca başlamış veya tamamlanmış maçın sonucunu düzeltebilir. Öğretmen kararı işaretlenir; fikstür, puan durumu, kürsü ve turnuva grafikleri aynı sonucu kullanır.

**Oyun Arşivi (Vercel):** Tamamlanan masa oyunları, bulmaca sonuçları ve oyuncunun katıldığı canlı maçlar kullanılan tarayıcıya kaydedilir. Öğretmenin yönettiği turnuvanın maçları öğretmen oturumuyla açılan yönetim sayfasında aynı tarayıcı arşivine eklenir. Satranç notasyonu PGN olarak açılabilir veya indirilebilir. Sunucudaki nota yalnızca maçın oyuncuları ve ilgili öğretmen düzenleyici ulaşabilir; herkese açık fikstür hamleleri, adları veya sınıfları içermez. Arşiv cihazlar arasında eşitlenmez.

**Sonuç Yayınları:** Öğretmen oturumu ile tamamlanmış öğretmen turnuvalarının herkese açık yayını kaldırılabilir veya yeniden açılabilir. Yayından kaldırılan sonuç hem kodsuz listeden hem eski izleyici bağlantısından gizlenir. Bu işlem turnuva kaydını, yetkili oyuncuların özel erişimini veya tarayıcı arşivlerini silmez. Öğrenci odalarının yayın durumu bu ekrandan değiştirilemez.
