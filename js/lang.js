// Dil: Türkçe, İngilizce, Japonca. Her satır [tr, en, ja]. index.html'deki data-t metni, data-ta erişilebilir adı bağlar.
export const LANGS = { tr: 'Türkçe', en: 'English', ja: '日本語' };
const CODE = Object.keys(LANGS), LOC = { tr: 'tr-TR', en: 'en-US', ja: 'ja-JP' };
const D = {
  ad: ['Kiraz Geçidi', 'Sakura Pass', '桜峠'],
  slogan: ['Dağ yolunda, çiçekler dökülürken, yan yan.', 'Sideways down a mountain road while the blossoms fall.', '桜舞う峠道を、横向きで。'],
  dil: ['Dil', 'Language', '言語'], goruntu: ['Oyun görüntüsü', 'Game view', 'ゲーム画面'],
  // açılış
  yukleniyor: ['Yükleniyor', 'Loading', '読み込み中'], y_foto: ['Dağ, ağaç ve gökyüzü fotoğrafları iniyor', 'Downloading mountain, tree and sky photos', '山と木と空の写真をダウンロード中'], y_dag: ['Dağ yükseliyor', 'Raising the mountain', '山をつくっています'], y_yol: ['Asfalt seriliyor', 'Laying the asphalt', '路面を舗装しています'],
  y_kiraz: ['Kiraz ağaçları açıyor', 'Bringing the cherry trees into bloom', '桜を咲かせています'], y_tabela: ['Yol tabelaları', 'Putting up road signs', '標識を立てています'], y_motor: ['Motor ısınıyor', 'Warming up the engine', 'エンジンを暖めています'], y_araba: ['Araba geliyor', 'Bringing the car round', '車を用意しています'], hazir: ['Hazır', 'Ready', '準備完了'],
  acilamadi: ['Açılamadı: ', 'Could not start: ', '起動できませんでした: '], h_gok: ['Gökyüzü indirilemedi', 'The sky could not be downloaded', '空のデータをダウンロードできませんでした'], h_dosya: ['Dosya açılamadı: ', 'Could not open file: ', 'ファイルを開けませんでした: '], h_eksik: ['Dosya eksik indi: ', 'File is incomplete: ', 'ファイルが不完全です: '], h_bozuk: ['Bozuk model dosyası', 'Damaged model file', 'モデルファイルが壊れています'],
  h_araba: ['Araba yüklenemedi. Bağlantını kontrol edip yeniden dene.', 'The car could not be loaded. Check your connection and try again.', '車を読み込めませんでした。接続を確認して、もう一度お試しください。'],
  // menü
  arabalar: ['Araba seçimi', 'Choose a car', '車の選択'], onceki: ['Önceki araba', 'Previous car', '前の車'], sonraki: ['Sonraki araba', 'Next car', '次の車'], ayarlar: ['Sürüş ayarları', 'Drive settings', '走行設定'],
  boya: ['Boya', 'Paint', 'ボディカラー'], saat: ['Saat', 'Time of day', '時間帯'], hava: ['Hava', 'Weather', '天気'], surus: ['Sürüş', 'Handling', '運転アシスト'], mod: ['Mod', 'Mode', 'モード'], sur: ['Sür', 'Drive', '走る'],
  'time.gunduz': ['Gündüz', 'Day', '昼'], 'time.gunbatimi': ['Gün batımı', 'Sunset', '夕暮れ'], 'time.gece': ['Gece', 'Night', '夜'], 'rain.acik': ['Açık', 'Clear', '晴れ'], 'rain.yagmur': ['Yağmur', 'Rain', '雨'],
  'assist.rahat': ['Rahat', 'Relaxed', 'かんたん'], 'assist.rahat.i': ['Direksiyonu bas-tut, araba kayar; bırak, toparlar. Savrulma koruması açık.', 'Hold the steering and the car slides; let go and it straightens. Spin protection is on.', 'ハンドルを切り続けると滑り、離すと立て直します。スピン防止あり。'],
  'assist.dengeli': ['Dengeli', 'Balanced', 'ふつう'], 'assist.dengeli.i': ['Yardım yarı yarıya. Açıyı gazla ve karşı direksiyonla sen ayarlarsın.', 'Half the help. You hold the angle with throttle and countersteer.', 'アシストは半分。角度はアクセルとカウンターで調整します。'],
  'assist.gercek': ['Gerçekçi', 'Realistic', 'リアル'], 'assist.gercek.i': ['Koruma yok. Gamepad önerilir; spin atmak an meselesi.', 'No protection. A gamepad is recommended; a spin is never far away.', 'スピン防止なし。ゲームパッド推奨。油断するとすぐスピンします。'],
  'mode.serbest': ['Serbest', 'Free', 'フリー'], 'mode.serbest.i': ['Süre yok. Zinciri uzat, puanı kasaya at.', 'No clock. Stretch the chain, then bank the points.', '時間制限なし。コンボをつないで得点を稼ごう。'], 'mode.sure': ['2 dakika', '2 minutes', '2分間'], 'mode.sure.i': ['İki dakikada toplayabildiğin kadar puan.', 'Score as much as you can in two minutes.', '2分間でどれだけ稼げるか。'], 'mode.izle': ['İzle', 'Watch', '観賞'], 'mode.izle.i': ['Yapay sürücü kayar, sen kameraların keyfini çıkar.', 'The computer drifts while you enjoy the cameras.', 'コンピューターの走りをいろいろなカメラで楽しめます。'],
  'paint.orijinal': ['Kendi rengi', 'Original', '純正色'], 'paint.inci': ['İnci beyazı', 'Pearl white', 'パールホワイト'], 'paint.siyah': ['Siyah', 'Black', 'ブラック'], 'paint.torii': ['Torii kırmızısı', 'Torii red', '鳥居レッド'], 'paint.sari': ['Sarı', 'Yellow', 'イエロー'], 'paint.cimen': ['Matcha', 'Matcha', '抹茶'], 'paint.gece': ['Gece mavisi', 'Midnight blue', 'ミッドナイトブルー'], 'paint.sakura': ['Sakura', 'Sakura', '桜'],
  bosluk: ['Boşluk', 'Space', 'スペース'], t_surus: ['sürüş', 'drive', '運転'], t_el: ['el freni', 'handbrake', 'サイドブレーキ'], t_deb: ['debriyaj atma', 'clutch kick', 'クラッチ蹴り'], t_kam: ['kamera', 'camera', 'カメラ'], t_har: ['harita', 'map', 'マップ'], t_don: ['yola dön', 'back to road', 'コースに戻る'], t_tek: ['tekrar', 'replay', 'リプレイ'], t_menu: ['menü', 'menu', 'メニュー'],
  // arabalar
  'say.ae86': ['Hafif, çevik, affedici. Dağ yolunun efsanesi.', 'Light, nimble, forgiving. The legend of the mountain road.', '軽くて俊敏、扱いやすい。峠の伝説。'], 'say.sx180': ['Tam drift kurulumu: kafes, geniş jant, hazır açı.', 'Full drift build: cage, wide wheels, plenty of angle.', 'ロールケージにワイドホイール。本格ドリフト仕様。'],
  'say.s14': ['Uzun dingil, sakin kuyruk. Büyük açıları rahat taşır.', 'Long wheelbase, calm tail. Carries big angles with ease.', 'ロングホイールベースで安定。深い角度も余裕。'], 'say.fd': ['Çift rotor, keskin burun, yüksek devir.', 'Twin rotors, sharp nose, high revs.', '2ローター、鋭いノーズ、高回転。'], 'say.fc': ['Dengeli ağırlık, yumuşak geçiş. İlk drift için birebir.', 'Even weight, smooth transitions. Ideal for a first drift.', '重量バランスがよく、挙動は素直。初めてのドリフトに最適。'],
  'say.r34': ['Ağır ve çok güçlü. Dumanı da ona göre.', 'Heavy and very powerful, with the smoke to match.', '重く、とてもパワフル。白煙も豪快。'], 'say.z350': ['Geniş iz, büyük kanat, bitmeyen tork.', 'Wide track, big wing, endless torque.', 'ワイドトレッドに大型ウイング、尽きないトルク。'], 'say.na': ['Üstü açık, minicik. Yapraklar yüzüne konar.', 'Tiny and open-topped. Petals land on your face.', '小さなオープンカー。花びらが顔に舞い降ります。'],
  // sürüş
  kamera: ['Kamera', 'Camera', 'カメラ'], tekrar: ['Tekrar', 'Replay', 'リプレイ'], ses: ['Ses', 'Sound', '音'], menu: ['Menü', 'Menu', 'メニュー'], sola: ['Sola', 'Left', '左'], saga: ['Sağa', 'Right', '右'], debriyaj: ['Debriyaj', 'Clutch', 'クラッチ'], elfreni: ['El freni', 'E-brake', 'サイド'], fren: ['Fren', 'Brake', 'ブレーキ'], gaz: ['Gaz', 'Gas', 'アクセル'],
  cam0: ['Yakın takip', 'Close chase', '追従(近)'], cam1: ['Uzak takip', 'Far chase', '追従(遠)'], cam2: ['Kokpit', 'Cockpit', 'コックピット'], cam3: ['Kaput', 'Hood', 'ボンネット'], ses1: ['Ses açık', 'Sound on', '音オン'], ses0: ['Ses kapalı', 'Sound off', '音オフ'],
  harita: ['Mini harita: yakın ya da bütün yol', 'Mini map: close or whole road', 'ミニマップ: 拡大 / 全体'], map0: ['Yakın harita', 'Close map', '拡大マップ'], map1: ['Bütün yol', 'Whole road', '全体マップ'], map2: ['Harita kapalı', 'Map off', 'マップオフ'],
  koptu: ['Zincir koptu', 'Chain broken', 'コンボ終了'], gecis: ['Geçiş', 'Transition', '振り返し'], duvar: ['Duvar öpücüğü', 'Wall kiss', '壁ギリギリ'], dikkat: ['Dikkatli ol', 'Take care', '気をつけて'], bastut: ['Virajda direksiyonu bas-tut', 'Hold the steering through the corner', 'コーナーではハンドルを切り続けよう'], oncekay: ['Önce biraz kay', 'Drift a little first', 'まずは少し走ろう'], eniyi: ['En iyi', 'Best', 'ベスト'],
  gosteri: ['Gösteri sürüşü', 'Demo drive', 'デモ走行'], suruse: ['Sürüşe dön', 'Back to driving', '走行に戻る'], sonuca: ['Sonuca dön', 'Back to results', '結果に戻る'],
  // sonuç
  bitti: ['Süre doldu', "Time's up", 'タイムアップ'], yenirekor: ['Yeni rekor', 'New record', '新記録'], rekorun: ['Rekorun', 'Your record', '自己ベスト'], e_zincir: ['En uzun zincir', 'Best chain', '最高コンボ'], e_aci: ['En büyük açı', 'Biggest angle', '最大角度'], e_carpan: ['En yüksek çarpan', 'Top multiplier', '最高倍率'], tekrariizle: ['Tekrarı izle', 'Watch replay', 'リプレイを見る'], birdaha: ['Bir daha', 'Again', 'もう一度'],
  // yapımcılar
  c_ac: ['Model ve seslerin yapımcıları', 'Model and sound credits', 'モデルと音のクレジット'], yapimcilar: ['Yapımcılar', 'Credits', 'クレジット'], kapat: ['Kapat', 'Close', '閉じる'], c_ses: ['Ses kayıtları', 'Sound recordings', '録音素材'], c_doku: ['Doku ve gökyüzü', 'Textures and sky', 'テクスチャと空'], c_lis: ['Lisans metinleri:', 'License texts:', 'ライセンス:'],
  c_m: ["3B modeller Sketchfab'dan, CC BY 4.0 lisansıyla. Oyun için sadeleştirildi ve renkleri düzenlendi; arabaların tekerlekleri ayrıldı, boyaları yeniden yapıldı.", '3D models from Sketchfab, licensed under CC BY 4.0. They were simplified and recolored for the game; the cars had their wheels separated and their paint redone.', '3DモデルはSketchfabより、CC BY 4.0ライセンスで使用。ゲーム用に簡略化し、色を調整しました。車はホイールを分離し、塗装をやり直しています。'],
  c_s: ['Motor, lastik, egzoz, çarpma, yol ve yağmur sesleri gerçek kayıtlardan. Kısa döngülere bölündü, devirleri sabitlendi, tınıları ve yükseklikleri eşitlendi. Bazı arabalar yakın bir motorun kaydını kullanır.', 'Engine, tire, exhaust, crash, road and rain sounds come from real recordings. They were cut into short loops, held at a constant engine speed and matched in tone and loudness. Some cars use a recording of a similar engine.', 'エンジン、タイヤ、排気、衝突、路面、雨の音は実際の録音です。短いループに切り分け、回転数を一定にし、音色と音量をそろえました。一部の車には近いエンジンの録音を使っています。'],
  c_d: ['Gökyüzü ve yüzey fotoğrafları, ot, çalı, eğrelti ve kaya taramaları: Poly Haven, CC0.', 'Sky and surface photos, and grass, shrub, fern and rock scans: Poly Haven, CC0.', '空と地面の写真、草・低木・シダ・岩のスキャン: Poly Haven、CC0。'],
};
// Japonya'daki adları: [uzun, kısa]
const JA = { ae86: ['トヨタ AE86', 'AE86'], sx180: ['日産 180SX', '180SX'], s14: ['日産 シルビア S14', 'S14'], fd: ['マツダ RX-7 FD', 'RX-7 FD'], fc: ['マツダ RX-7 FC', 'RX-7 FC'], r34: ['日産 スカイライン R34', 'R34'], z350: ['日産 フェアレディZ Z33', 'Z33'], na: ['ユーノス ロードスター', 'ロードスター'] };
const mem = { get(k) { try { return localStorage.getItem('kiraz:' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('kiraz:' + k, v); } catch { } } };
// Seçilen dil; yoksa eski oyuncu Türkçe kalır, yeni gelen tarayıcısının dilini görür.
const first = () => { const s = mem.get('lang'); if (CODE.includes(s)) return s; if (mem.get('cfg')) return 'tr'; for (const l of navigator.languages || []) { const c = l.slice(0, 2).toLowerCase(); if (CODE.includes(c)) return c; } return 'en'; };
export let lang = 'tr'; let nf;
export const t = k => { const r = D[k]; if (!r) { console.error('Çeviri yok: ' + k); return k; } return r[CODE.indexOf(lang)]; };
export const num = n => nf.format(n);
export const carName = (c, short) => lang === 'ja' ? JA[c.id][short ? 1 : 0] : short ? c.kisa : c.ad;
export const carSpec = (c, bg) => { const kg = num(c.phys.m) + ' kg'; return (lang === 'ja' ? [c.yil + '年', kg, bg + ' PS'] : lang === 'en' ? [c.yil, kg, Math.round(bg * .9863 / 5) * 5 + ' hp'] : [c.yil, kg, bg + ' bg']).join('  ·  '); };
export function setLang(l) {
  lang = CODE.includes(l) ? l : 'en'; mem.set('lang', lang); nf = new Intl.NumberFormat(LOC[lang]); document.documentElement.lang = lang; document.title = t('ad');
  if (lang === 'ja' && !document.getElementById('jafont')) { const f = document.createElement('link'); f.id = 'jafont'; f.rel = 'stylesheet'; f.href = 'https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@500;700;900&display=swap'; document.head.append(f); }
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); }); document.querySelectorAll('[data-ta]').forEach(e => { e.setAttribute('aria-label', t(e.dataset.ta)); });
}
setLang(first());
