/* QW 3D kitchen studio: catalog.

   Everything a salesperson would change lives in this file: cabinets, door styles,
   finishes, hardware, countertops, add-ons, prices and the on-screen copy
   (English and Turkish).

   ALL PRICES ARE SAMPLE NUMBERS IN USD. Replace them with your own price book.

   How a price is built:
     cabinet  = price x door style "mult" x finish "mult" (rounded to $5)
     hardware = number of handles x hardware "price"
     counter  = square feet x countertop "price"
     extras   = see "rates" and the "org" / "roll" amounts on each cabinet            */

window.QW = {
  locales: { en: 'en-US', tr: 'tr-TR' },
  currency: 'USD',

  styles: [
    { id: 'shaker', mult: 1.00, name: { en: 'Shaker', tr: 'Shaker' } },
    { id: 'slim',   mult: 1.08, name: { en: 'Slim shaker', tr: 'İnce shaker' } },
    { id: 'slab',   mult: 0.94, name: { en: 'Flat panel', tr: 'Düz kapak' } },
    { id: 'raised', mult: 1.14, name: { en: 'Raised panel', tr: 'Kabartma panel' } }
  ],

  finishes: [
    { id: 'linen',    hex: '#E9E5DC', mult: 1.00, kind: 'paint', name: { en: 'Linen white', tr: 'Keten beyazı' } },
    { id: 'fog',      hex: '#AEB4B1', mult: 1.00, kind: 'paint', name: { en: 'Fog gray', tr: 'Sis grisi' } },
    { id: 'sage',     hex: '#8A9A83', mult: 1.05, kind: 'paint', name: { en: 'Sage', tr: 'Adaçayı yeşili' } },
    { id: 'navy',     hex: '#263A52', mult: 1.05, kind: 'paint', name: { en: 'Harbor navy', tr: 'Lacivert' } },
    { id: 'graphite', hex: '#3A3D40', mult: 1.05, kind: 'paint', name: { en: 'Graphite', tr: 'Grafit' } },
    { id: 'oak',      hex: '#C9A678', mult: 1.14, kind: 'wood',  name: { en: 'Natural oak', tr: 'Doğal meşe' } },
    { id: 'walnut',   hex: '#6F4C34', mult: 1.22, kind: 'wood',  name: { en: 'Walnut', tr: 'Ceviz' } }
  ],

  /* kind "knob": knobs on doors, bar pulls on drawers. kind "bar": bar pulls everywhere. */
  hardware: [
    { id: 'brass', price: 12, kind: 'knob', color: '#B08D4C', metal: 1,  rough: .32, name: { en: 'Satin brass knobs and pulls', tr: 'Saten pirinç düğme ve kulp' } },
    { id: 'steel', price: 7,  kind: 'bar',  color: '#C4C7C9', metal: 1,  rough: .34, name: { en: 'Stainless bar pulls', tr: 'Paslanmaz çubuk kulp' } },
    { id: 'black', price: 8,  kind: 'bar',  color: '#1B1C1E', metal: .6, rough: .5,  name: { en: 'Matte black bar pulls', tr: 'Mat siyah çubuk kulp' } }
  ],

  counters: [
    { id: 'quartz',  price: 78, rough: .22, name: { en: 'White quartz', tr: 'Beyaz kuvars' } },
    { id: 'butcher', price: 52, rough: .55, name: { en: 'Maple butcher block', tr: 'Akçaağaç masif tezgah' } },
    { id: 'soap',    price: 92, rough: .42, name: { en: 'Honed soapstone', tr: 'Mat sabuntaşı' } }
  ],

  extras: [
    { id: 'organizers', name: { en: 'Drawer and cabinet organizers', tr: 'Çekmece ve dolap içi düzenleyiciler' },
      note: { en: 'Cutlery tray, spice insert, peg system, corner pull-out', tr: 'Kaşıklık, baharatlık, tabak düzenleyici, kör köşe mekanizması' } },
    { id: 'rollouts', name: { en: 'Roll-out trays', tr: 'Sürgülü raflar' },
      note: { en: 'Pantry and island', tr: 'Kiler dolabı ve ada' } },
    { id: 'led', name: { en: 'Under-cabinet LED lighting', tr: 'Dolap altı LED aydınlatma' },
      note: { en: 'Priced per wall cabinet', tr: 'Üst dolap başına fiyatlanır' } },
    { id: 'crown', name: { en: 'Crown molding', tr: 'Taç profili' },
      note: { en: 'Priced per linear foot', tr: 'Metretül (ft) başına fiyatlanır' } },
    { id: 'glass', name: { en: 'Glass doors on W3636', tr: 'W3636 için cam kapak' },
      note: { en: 'Clear glass in a matching frame', tr: 'Aynı renkte çerçeve, şeffaf cam' } }
  ],

  /* led: per lit wall cabinet. crown: per linear foot. glass: flat add for the glass-door cabinet. */
  rates: { led: 85, crown: 16, glass: 240 },

  /* Countertop over the dishwasher (always there), in square feet. */
  fixedTop: 4.2,

  /* dim = [width, height, depth] in inches, as shown to the client.
     at  = where the cabinet starts along its wall, in inches from the corner.
     top = countertop area over the cabinet in square feet.
     org / roll = what the organizer / roll-out extras add for this cabinet. */
  cabinets: [
    { id: 'bbc', code: 'BBC42', kind: 'blind', run: 'back', at: 0, dim: [42, 34.5, 24], price: 640, handles: 1, top: 7.8, org: 480,
      name: { en: 'Blind corner base', tr: 'Kör köşe alt dolap' },
      inside: { en: 'Corner pull-out with two baskets', tr: 'İki sepetli kör köşe mekanizması' } },
    { id: 'bsp', code: 'BSP09', kind: 'spice', run: 'back', at: 42, dim: [9, 34.5, 24], price: 520, handles: 1, top: 1.6,
      name: { en: 'Spice pull-out', tr: 'Baharat çekmecesi' },
      inside: { en: 'Three-shelf pull-out for oils and spices', tr: 'Yağ ve baharatlar için üç raflı sürgülü ünite' } },
    { id: 'b3d', code: 'B3D36', kind: 'drawers', run: 'back', at: 81, dim: [36, 34.5, 24], price: 890, handles: 3, top: 6.3, org: 320,
      name: { en: '3-drawer base', tr: '3 çekmeceli alt dolap' },
      inside: { en: 'Cutlery tray, spice insert, peg system for dishes', tr: 'Kaşıklık, baharatlık ve tabak düzenleyici' } },
    { id: 'ref', code: 'W361824', kind: 'fridge', run: 'back', at: 117, dim: [39, 90, 25], price: 780, handles: 2, crown: true,
      name: { en: 'Refrigerator cabinet with end panels', tr: 'Buzdolabı üstü dolap ve yan paneller' },
      inside: { en: 'Deep cabinet over the refrigerator, two tall end panels', tr: 'Buzdolabı üstünde derin dolap, iki boy paneli' } },
    { id: 'w21', code: 'W2136', kind: 'wall', run: 'back', at: 0, dim: [21, 36, 12], doors: 1, price: 360, handles: 1, led: true, crown: true,
      name: { en: 'Wall cabinet, one door', tr: 'Tek kapaklı üst dolap' },
      inside: { en: 'Two adjustable shelves', tr: 'İki ayarlanabilir raf' } },
    { id: 'w30', code: 'W3036', kind: 'wall', run: 'back', at: 21, dim: [30, 36, 12], doors: 2, price: 470, handles: 2, led: true, crown: true,
      name: { en: 'Wall cabinet, two doors', tr: 'Çift kapaklı üst dolap' },
      inside: { en: 'Two adjustable shelves', tr: 'İki ayarlanabilir raf' } },
    { id: 'w36', code: 'W3636', kind: 'wall', run: 'back', at: 81, dim: [36, 36, 12], doors: 2, price: 540, handles: 2, led: true, crown: true, glassable: true,
      name: { en: 'Wall cabinet, two doors', tr: 'Çift kapaklı üst dolap' },
      inside: { en: 'Two adjustable shelves', tr: 'İki ayarlanabilir raf' } },
    { id: 'bwb', code: 'BWB18', kind: 'waste', run: 'left', at: 27, dim: [18, 34.5, 24], price: 610, handles: 1, top: 3.1,
      name: { en: 'Waste pull-out', tr: 'Çöp kovası çekmecesi' },
      inside: { en: 'Two bins for waste and recycling', tr: 'Çöp ve geri dönüşüm için iki kova' } },
    { id: 'sb', code: 'SB36', kind: 'sink', run: 'left', at: 45, dim: [36, 34.5, 24], price: 560, handles: 2, top: 6.3, org: 110,
      name: { en: 'Sink base', tr: 'Evye dolabı' },
      inside: { en: 'Slide-out caddy under the sink', tr: 'Evye altında sürgülü temizlik sepeti' } },
    { id: 'pt', code: 'PT1890', kind: 'pantry', run: 'left', at: 105, dim: [18, 90, 24], price: 1180, handles: 2, roll: 380, crown: true,
      name: { en: 'Pantry', tr: 'Kiler dolabı' },
      inside: { en: 'Four roll-out trays, two fixed shelves', tr: 'Dört sürgülü raf, iki sabit raf' } },
    { id: 'isl', code: 'ISL72', kind: 'island', run: 'island', at: 0, dim: [72, 34.5, 25], price: 2150, handles: 5, top: 19.5, org: 160, roll: 190,
      name: { en: 'Island with seating', tr: 'Oturma alanlı ada' },
      inside: { en: 'Three drawers, two roll-out trays, seating for three', tr: 'Üç çekmece, iki sürgülü raf, üç kişilik oturma' } }
  ],

  text: {
    en: {
      title: '3D kitchen studio',
      scene: '10×10 L-shaped kitchen with island',
      estimate: 'Estimate',
      sample: 'Sample prices for demonstration, not a quote.',
      summary: '{n} cabinets, {h} handles, {a} sq ft of countertop',
      lCabs: 'Cabinets', lHw: 'Hardware', lCt: 'Countertop', lEx: 'Extras',
      style: 'Door style', finish: 'Finish', hardware: 'Hardware', counter: 'Countertop', extras: 'Extras', cabinets: 'Cabinets',
      each: '{p} each', sqft: '{p} per sq ft', onCabs: '{p} on cabinets', basePrice: 'base price',
      remove: 'Remove', addBack: 'Add back', removed: 'Removed', close: 'Close',
      tour: 'Play tour', stop: 'Stop tour', openAll: 'Open all', closeAll: 'Close all',
      orbit: 'Orbit', walk: 'Walk', reset: 'Reset view', full: 'Full screen',
      hintOrbit: 'Drag to rotate, scroll to zoom, right-drag to pan. Hover a cabinet to open it, click to keep it open.',
      hintWalk: 'Drag to look around. Walk with W A S D or the arrow keys.',
      hintTouch: 'Drag to rotate, pinch to zoom, tap a cabinet to open it.',
      inside: 'Inside', dims: '{w} W × {h} H × {d} D',
      withOrg: 'organizers {p}', withRoll: 'roll-outs {p}', notIn: 'Not in the design',
      copy: 'Copy estimate', copied: 'Estimate copied', copyFail: 'Copying is blocked here',
      copyTitle: 'Kitchen estimate (sample pricing)', total: 'Total',
      canvas: 'Interactive 3D kitchen. Use the cabinet list to select cabinets with the keyboard.',
      noGl: 'This browser cannot show the 3D view. Options and pricing still work.',
      tour1: 'A 10×10 L-shaped kitchen with an island. Eleven cabinets, priced live.',
      tour2: 'Full-extension drawers with a cutlery tray, a spice insert and a peg system for dishes.',
      tour3: 'A 9-inch spice pull-out beside the range.',
      tour4: 'Waste and recycling bins pull out from under the counter.',
      tour5: 'The pantry opens to four roll-out trays.',
      tour6: 'Wall cabinets with under-cabinet lighting.',
      tour7: 'The island adds pot drawers, roll-out trays and seating for three.',
      tour8: 'Change the finish or the door style and the estimate follows.'
    },
    tr: {
      title: '3D mutfak stüdyosu',
      scene: 'Adalı 10×10 L mutfak',
      estimate: 'Tahmini fiyat',
      sample: 'Örnek fiyatlardır, teklif yerine geçmez.',
      summary: '{n} dolap, {h} kulp, {a} sq ft tezgah',
      lCabs: 'Dolaplar', lHw: 'Kulplar', lCt: 'Tezgah', lEx: 'Ekstralar',
      style: 'Kapak modeli', finish: 'Renk', hardware: 'Kulp', counter: 'Tezgah', extras: 'Ekstralar', cabinets: 'Dolaplar',
      each: 'adedi {p}', sqft: 'sq ft başına {p}', onCabs: 'dolaplarda {p}', basePrice: 'baz fiyat',
      remove: 'Çıkar', addBack: 'Geri ekle', removed: 'Çıkarıldı', close: 'Kapat',
      tour: 'Turu başlat', stop: 'Turu durdur', openAll: 'Hepsini aç', closeAll: 'Hepsini kapat',
      orbit: 'Çevir', walk: 'Yürü', reset: 'Görünümü sıfırla', full: 'Tam ekran',
      hintOrbit: 'Sürükleyerek döndürün, tekerlekle yakınlaşın, sağ tuşla kaydırın. Dolabın üstüne gelince açılır, tıklayınca açık kalır.',
      hintWalk: 'Sürükleyerek etrafa bakın. W A S D veya ok tuşlarıyla yürüyün.',
      hintTouch: 'Sürükleyerek döndürün, iki parmakla yakınlaşın, dolaba dokununca açılır.',
      inside: 'İçinde', dims: '{w} G × {h} Y × {d} D',
      withOrg: 'düzenleyiciler {p}', withRoll: 'sürgülü raflar {p}', notIn: 'Tasarımda yok',
      copy: 'Fiyat dökümünü kopyala', copied: 'Kopyalandı', copyFail: 'Burada kopyalama engelli',
      copyTitle: 'Mutfak fiyat dökümü (örnek fiyatlar)', total: 'Toplam',
      canvas: 'Etkileşimli 3D mutfak. Klavyeyle dolap seçmek için dolap listesini kullanın.',
      noGl: 'Bu tarayıcı 3D görünümü gösteremiyor. Seçenekler ve fiyatlar çalışmaya devam eder.',
      tour1: 'Adalı, 10×10 L mutfak. On bir dolap, fiyat anında güncellenir.',
      tour2: 'Tam açılır çekmeceler: kaşıklık, baharatlık ve tabak düzenleyici.',
      tour3: 'Ocağın yanında 9 inçlik baharat çekmecesi.',
      tour4: 'Çöp ve geri dönüşüm kovaları tezgahın altından çıkar.',
      tour5: 'Kiler dolabında dört sürgülü raf.',
      tour6: 'Üst dolaplar ve dolap altı aydınlatma.',
      tour7: 'Ada: tencere çekmeceleri, sürgülü raflar ve üç kişilik oturma alanı.',
      tour8: 'Rengi ya da kapak modelini değiştirin, fiyat hemen güncellenir.'
    }
  }
};
