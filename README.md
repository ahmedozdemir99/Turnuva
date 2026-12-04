# ZekaLig

Node.js 22.12 veya üstü gerekir. Bağımlılıkları `npm ci` ile kurun.

- Geliştirme sunucusu `npm run dev` ile açılır. Normal sunucu sürümü için `npm run build` ve `npm start` kullanın. Bu sürüm turnuvaları sunucudaki `data/tournaments.json` dosyasında saklar.
- Cloudflare Workers için `npx wrangler deploy` komutunu kullanın. Wrangler, `npm run build:cloudflare` komutuyla hazırlanmış `dist` dizinini yayımlar. Git tabanlı Cloudflare Pages için derleme komutu `npm run build:cloudflare`, çıktı dizini `dist` olmalıdır.
- Cloudflare sürümü turnuvaları, maç sonuçlarını ve oyuncu arşivini uygulamanın açıldığı tarayıcıda saklar. Önceki sunucu kayıtları ve başka cihazların kayıtları otomatik taşınmaz. İlk ziyaret ve çevrimdışı dosyaların hazırlanması internet bağlantısı gerektirir.

Uygulamayı yüklemek için üst menüde **Yükle** düğmesini kullanın.

## Oyun Salonu

- Satranç, Mangala, Döner Sıra ve Yol Yarışı bilgisayara karşı veya oda koduyla iki kişi oynanabilir. Kolay, orta ve zor ayarları bilgisayar rakibini değiştirir.
- Sudoku, Kendoku, Resfebe ve Apartmanlar tek kişiliktir ve üç zorluk düzeyi sunar. İlk ziyaret sonrasında oyun salonunun istemci dosyaları çevrimdışı kullanılabilir.
- Çevrimiçi oyun için Cloudflare Workers kullanılır. Wrangler, oda durumunun saklanması için SQLite tabanlı bir Durable Object oluşturur. Odalara hesap açmadan kodla katılınır. Oyunlar en son katılım veya hamleden 48 saat sonra silinir. Turnuva kayıtları odalarla paylaşılmaz.
- Oyun salonunu çevrimiçi odalarla geliştirmek için `npx wrangler dev` kullanın. `npm test` oyun ve bulmaca kontrollerini çalıştırır.
