# ZekaLig

Node.js 22.12 veya üstü gerekir. Bağımlılıkları `npm ci` ile kurun.

- Geliştirme sunucusu `npm run dev` ile açılır. Normal sunucu sürümü için `npm run build` ve `npm start` kullanın. Bu sürüm turnuvaları sunucudaki `data/tournaments.json` dosyasında saklar.
- Cloudflare Workers için `npx wrangler deploy` komutunu kullanın. Wrangler, `npm run build:cloudflare` komutuyla hazırlanmış `dist` dizinini yayımlar. Git tabanlı Cloudflare Pages için derleme komutu `npm run build:cloudflare`, çıktı dizini `dist` olmalıdır.
- Cloudflare sürümü turnuvaları, maç sonuçlarını ve oyuncu arşivini uygulamanın açıldığı tarayıcıda saklar. Önceki sunucu kayıtları ve başka cihazların kayıtları otomatik taşınmaz. İlk ziyaret ve çevrimdışı dosyaların hazırlanması internet bağlantısı gerektirir.

Uygulamayı yüklemek için üst menüde **Yükle** düğmesini kullanın.
