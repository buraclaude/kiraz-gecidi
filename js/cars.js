// Araç listesi: model dosyası, sürüş karakteri, ses ve yapımcı bilgisi.
// phys: physics.js içindeki CAR değerlerini değiştirir (m kg, tq tork çarpanı). ex: egzoz ucu. drv: sürücü kayması.
export const CARS = {
  ae86: { id: 'ae86', ad: 'Toyota AE86', kisa: 'AE86', yil: 1983, paint: '#e9e8e3', flat: 1, snd: 'ae86', phys: { m: 1060, tq: .82, Iz: 1560, muF: 1.24, muR: 1.17, final: 4.1 }, ex: [.47, .22, -2.12], drv: [0, -.03, 0] },
  sx180: { id: 'sx180', ad: 'Nissan 180SX', kisa: '180SX', yil: 1994, livery: 1, snd: 'sr20', phys: { m: 1230, tq: 1, Iz: 1880, muF: 1.26, muR: 1.17 }, ex: [.46, .23, -2.2], drv: [.72, -.05, -.05] },
  s14: { id: 's14', ad: 'Nissan Silvia S14', kisa: 'S14', yil: 1996, paint: '#5a2a96', solidGlass: 1, snd: 'sr20', phys: { m: 1260, tq: 1.03, Iz: 2000, muF: 1.25, muR: 1.17 }, ex: [-.42, .22, -2.2] },
  fd: { id: 'fd', ad: 'Mazda RX-7 FD', kisa: 'RX-7 FD', yil: 1995, paint: '#c01a12', snd: '13b', phys: { m: 1240, tq: 1.06, Iz: 1800, muF: 1.27, muR: 1.18, final: 4.05 }, ex: [-.42, .24, -2.2], drv: [.02, -.06, -.06] },
  fc: { id: 'fc', ad: 'Mazda RX-7 FC', kisa: 'RX-7 FC', yil: 1987, paint: '#e6e4dc', flat: 1, solidGlass: 1, snd: '13b', phys: { m: 1230, tq: .95, Iz: 1860, muF: 1.24, muR: 1.16 }, ex: [.5, .22, -2.12] },
  r34: { id: 'r34', ad: 'Nissan Skyline R34', kisa: 'R34', yil: 1999, paint: '#1b3c9e', solidGlass: 1, snd: 'rb26', phys: { m: 1470, tq: 1.24, Iz: 2380, muF: 1.27, muR: 1.17 }, ex: [.42, .24, -2.3] },
  z350: { id: 'z350', ad: 'Nissan 350Z', kisa: '350Z', yil: 2003, paint: '#e2600f', solidGlass: 1, snd: 'vq35', phys: { m: 1430, tq: 1.17, Iz: 2240, muF: 1.27, muR: 1.18 }, ex: [-.5, .2, -2.2] },
  na: { id: 'na', ad: 'Mazda MX-5', kisa: 'MX-5', yil: 1990, paint: '#c4170f', snd: 'na', phys: { m: 1010, tq: .76, Iz: 1440, muF: 1.24, muR: 1.17, final: 4.2 }, ex: [-.4, .22, -1.95], drv: [.0, -.13, -.09] },
};
export const PAINTS = {
  orijinal: {}, inci: { a: '#e9e7e0', flat: 1 }, siyah: { a: '#08080b' }, torii: { a: '#c22412' },
  sari: { a: '#f0ae0c', flat: 1 }, cimen: { a: '#6f9f34' }, gece: { a: '#15307a' }, sakura: { a: '#ef9ab2' },
};
const S = 'https://sketchfab.com/3d-models/';
export const CREDITS = [
  ['Toyota AE86 Sprinter Trueno Zenki', 'Martin Trafas', S + 'none-a5737bf3cc9b4179a6e5ebe173ff70d9'], ['Nissan 180sx', 'autoNgraphic', S + 'none-b37cea6e8a864a2aa602934ddb0e6ff0'], ['Silvia TOKYO', 'SDC PERFORMANCE', S + 'none-dfd2d5191b444f8789df3df18c6134c5'], ['Mazda RX-7', 'wallon', S + 'none-45cb02e634ed477a9a04bb19813443f2'],
  ['Mazda RX-7 FC', 'Lexyc16', S + 'none-8ac0df459f514950ab83ac37109a06ab'], ['GTR-r34', 'Arjun.JS', S + 'none-f040d64eefbb41fc9766aef2fd1f0f0a'], ['Nissan 350z tuned', 'SDC PERFORMANCE', S + 'none-cb58159c4e3f430aa34cd2757b577110'], ['Mazda Miata MX-5 NA', 'Lexyc16', S + 'none-d51fcd44b74f4daf8012c41e0400c041'],
  ['Cherry Tree Variations', 'RBG_illustrations', S + 'none-131af6dfd9974096ba58cc1f89ac2bed'], ['Tree Sakura', 'RosticOstafi', S + 'none-4a201fe7f1a548fa9a0b32388be75499'], ['Pine Tree', 'Wenedi', S + 'none-dc3fbd9205cf4027a4455d1f415e0478'], ['Fir tree', 'evolveduk', S + 'none-3f39aa5485e94477a36b435f7a1a8b54'],
  ['Japanese Torii Gate', 'Bazylonator', S + 'none-e12d2fa1b2b94928b8b87cb7787e2462'], ['Japanese Vending Machine', 'filadog', S + 'none-4768555100004c75b5167d1aa02c683b'],
];
export const bg = c => Math.round(c.phys.tq * 355 / 5) * 5;

// Ses kayıtları: [ad, yapımcı, adres, lisans]
const K = 'https://commons.wikimedia.org/wiki/', F = 'https://freesound.org/people/';
export const SOUNDS = [
  ["Toyota Corolla AE86, Jyväskylä 2023", "Antti Leppänen", K + "File:Zero_car_Toyota_Corolla_1600_GT_2_Door_AE86_Jyv%C3%A4skyl%C3%A4n_Talviralli_2023_Kuohu.opus", "CC BY 4.0"],
  ["Mazda MX-5 Miata", "Ride in Japan", K + "File:Mazda_MX-5_Miata_-_engine_and_exhaust_sound_(YouTube_wKeTXxwpkS0).opus", "CC BY 3.0"],
  ["Nissan 200SX (S13) with modified exhaust", "Adam Vrtílka", K + "File:Nissan_200SX_(S13)_with_modified_exhaust_-_engine_and_exhaust_sound_(YouTube_QF3N_McYdwk).opus", "CC BY 3.0"],
  ["Nissan Skyline GT-R R34", "Matteo Torrisi Officina Del Pilota", K + "File:Nissan_Skyline_GT-R_R34_-_engine_and_exhaust_sound_(YouTube_GWgYGT9IM4E).opus", "CC BY 3.0"],
  ["Nissan Skyline GT-R with HKS exhaust", "GALAXY GOLD FILMS", K + "File:Nissan_Skyline_GT-R_with_HKS_exhaust_-_engine_and_exhaust_sound_(YouTube_3mz7fase9pk).opus", "CC BY 3.0"],
  ["Nissan 350Z", "KG's Garage", K + "File:Nissan_350Z_-_engine_and_exhaust_sound_(YouTube_zNpHriHrNl0).opus", "CC BY 3.0"],
  ["Mazda RX-7", "Taz Ringer", K + "File:Mazda_RX-7_-_engine_and_exhaust_sound_(YouTube_4z0y1H2REvE).opus", "CC BY 3.0"],
  ["Peugeot 406 Turbo, HKS blow-off valve", "nick7100", K + "File:Peugeot_406_Turbo_(turbocharged,_HKS_blow-off_valve)_-_engine_and_exhaust_sound_(YouTube_kx0Tvu4_K04).opus", "CC BY 3.0"],
  ["Sports Car Accelerating, 3.2L V6", "EvanBoyerman", F + "EvanBoyerman/sounds/754775/", "CC BY 4.0"],
  ["Import car revs on dyno (Toyota Supra)", "editboy23", F + "editboy23/sounds/496171/", "CC0"],
  ["Chrysler LHS tire squeal 04", "audible-edge", F + "audible-edge/sounds/71739/", "CC0"],
  ["palenie_opon", "monosfera", F + "monosfera/sounds/628044/", "CC0"],
  ["Car Antilag", "modusmogulus", F + "modusmogulus/sounds/797835/", "CC0"],
  ["Car Crash (with Glass)", "magnuswaker", F + "magnuswaker/sounds/592388/", "CC0"],
  ["Hood Impact", "LPA134", F + "LPA134/sounds/329516/", "CC0"],
  ["Collision", "qubodup", F + "qubodup/sounds/332058/", "CC0"],
  ["Rain heavy 2 (rural)", "jmbphilmes", F + "jmbphilmes/sounds/200272/", "CC0"],
  ["over the bridge Highway drive interior", "gecop", F + "gecop/sounds/521767/", "CC0"],
];
