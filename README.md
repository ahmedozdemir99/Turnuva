# ZekaLig

Node.js 22.13 veya üstü gerekir. Bağımlılıkları `npm ci` ile kurun.

- Geliştirme sunucusu `npm run dev` ile açılır. Normal sunucu sürümü için `npm run build` ve `npm start` kullanın. Bu sürüm turnuvaları sunucudaki `data/tournaments.json` dosyasında saklar.
- Cloudflare Workers için `npx wrangler deploy` komutunu kullanın. Wrangler, `npm run build:cloudflare` komutuyla hazırlanmış `dist` dizinini yayımlar.
- Cloudflare sürümü turnuvaları, maç sonuçlarını ve oyuncu arşivini uygulamanın açıldığı tarayıcıda saklar. Önceki sunucu kayıtları ve başka cihazların kayıtları otomatik taşınmaz. İlk ziyaret ve çevrimdışı dosyaların hazırlanması internet bağlantısı gerektirir.

Uygulamayı yüklemek için üst menüde **Yükle** düğmesini kullanın.

## Öğretmen paneli

- Cloudflare Workers ayarlarında `ZEKALIG_TEACHER_PASSWORD` adlı bir **Secret** tanımlayın. 16–200 karakter kullanın. Node.js sürümünde aynı adı bir çalışma zamanı ortam değişkeni olarak tanımlayın. Bu değer tarayıcıya ve depoya girilmez.
- Öğretmen girişi `/?yonetim=1` adresinden açılır. Bu oturumla öğrenci kodları oluşturulabilir, sonuçlar incelenebilir ve fikstür yönetilebilir. Öğrenci kodu yenilenirse eski kod ve mevcut öğrenci oturumları geçersiz olur.
- Öğrenciler kodla giriş yaptıktan sonra tamamladıkları Oyun Salonu oyunlarının sonuçları öğretmene iletilir. Misafir oyunları istatistiğe eklenmez. Oyun Salonu kayıtları alıştırma takibi içindir.
- Cloudflare öğrenci hesapları ve sonuçlarını bir Durable Object içinde tutar. Node.js sürümü verileri `data/classroom.sqlite` dosyasında saklar. Node sunucusunda, veri dizininin yeniden başlatmalar sonrasında kalıcı olması için kalıcı depolama bağlayın.

## Oyun Salonu

- Satranç, Mangala, Döner Sıra ve Yol Yarışı bilgisayara karşı veya oda koduyla iki kişi oynanabilir. Kolay, orta ve zor ayarları bilgisayar rakibini değiştirir.
- Sudoku, Kendoku, Resfebe ve Apartmanlar tek kişiliktir ve üç zorluk düzeyi sunar. İlk ziyaret sonrasında oyun salonunun istemci dosyaları çevrimdışı kullanılabilir.
- Çevrimiçi oyun için Cloudflare Workers kullanılır. Wrangler, oda durumunun saklanması için SQLite tabanlı bir Durable Object oluşturur. Odalara hesap açmadan kodla katılınır. Oyunlar en son katılım veya hamleden 48 saat sonra silinir. Turnuva kayıtları odalarla paylaşılmaz.
- Oyun salonunu çevrimiçi odalarla geliştirmek için `npx wrangler dev` kullanın. `npm test` oyun ve bulmaca kontrollerini çalıştırır.
