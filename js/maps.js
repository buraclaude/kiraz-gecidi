// Haritalar. W: dünya, time: ilk açılıştaki saat, grip: zemin tutuşu, set: indirilecek paket, pet: yerdeki yaprak renkleri, gates: mini haritadaki kapılar, bot: yapay sürücünün o yola göre ayarı (yoksa BOT).
import { World } from './world.js';
import { Autumn, Snow } from './hills.js';
import { City, Harbor } from './city.js';
export const MAPS = {
  kiraz: { W: World, time: 'gunbatimi', grip: 1, gates: L => [16, L * .36, L * .69] },
  sonbahar: { bot: { see: .9686, look: .05368, line: 26.59, max: .1379, ang: 71, e: 3.211, r: .04261, g: 12.25, kmin: .0036, hb: .09856 }, W: Autumn, time: 'gunduz', grip: 1, mid: [8, 45], lake: -38, bridge: [72, 150], pet: ['.50, .07, .025', '.86, .40, .05'], fx: 'akca', y: { y_kiraz: 'y_akca' }, gates: () => [72, 150],
    times: { gunduz: { sunCol: 0xffe6c0, sun: [-.62, .50, -.40], sunI: 6.4, hemiG: 0x8a5a38 }, gunbatimi: { sunI: 8.2 } } },
  kar: { bot: { see: 1.421, look: .03353, line: 25.92, max: .1388, ang: 89.31, e: 5.734, r: .07497, g: 11.91, kmin: .0036, hb: .1394 }, W: Snow, time: 'gunduz', grip: .7, snow: 1, mid: [-14, -20], lake: -24, fx: 'kar', y: { y_kiraz: 'y_kar' }, gates: L => [14, L * .62],
    times: { gunduz: { sunI: 4.3, exp: .66, hemiG: 0xb9c8dc, sun: [-.62, .42, -.36], fog: .0011 }, gunbatimi: { sunI: 6.2, exp: .74, hemiG: 0x8f94b4 }, gece: { exp: 1.25, hemiG: 0x33405e, fog: .0016 } } },
  tokyo: { bot: { see: 1.36, look: .08622, line: 24.45, max: .1518, ang: 71.96, e: 6.844, r: .04201, g: 11.66, kmin: .0036, hb: .07154 }, W: City, set: 'sehir', time: 'gece', grip: 1, mid: [0, 25], lake: 0, fx: 'yok', lampC: 0xffd2a0, tunnel: [560, 740], tower: [-40, -60], gantry: [110, 430, 900, 1420, 1900], y: { y_dag: 'y_sehir', y_kiraz: 'y_neon' }, gates: () => [560, 740],
    times: { gece: { fog: .00065, exp: 1.45, tint: [1.0, .92, 1.25], hemiS: 0x7a7088, hemiG: 0x3a2c22, sunCol: 0xc3c4dc, sunI: 1.3, fa: [.055, .050, .068] }, gunbatimi: { fog: .0006 }, gunduz: { fog: .0006 } } },
  liman: { bot: { see: .837, look: .1294, line: 18.36, max: .09857, ang: 28.93, e: 7.375, r: .03815, g: 12.55, kmin: .0036, hb: .07398 }, W: Harbor, set: 'sehir', time: 'gunbatimi', grip: 1, mid: [0, 0], lake: -3.2, fx: 'yok', lampC: 0xffe2ba, sheds: [[130, 152, 84, 32], [22, 153, 70, 30], [-112, 152, 88, 32]], rtg: [[62, 60], [-62, -48], [140, 50], [8, -52], [-120, -30], [150, -62]], flood: [[228, -128], [-228, -128], [236, 100], [-236, 110], [0, -62], [92, 60], [-104, 30], [30, 128], [120, -66], [-30, 56], [-66, 128], [180, 30]], y: { y_dag: 'y_rihtim', y_kiraz: 'y_kont' }, gates: () => [1],
    times: { gece: { fog: .0007, exp: 1.5, sk: .036, hemiS: 0x7d84a0, hemiG: 0x4a4238, hemi: .95, sunCol: 0xffe3c0, sunI: 3.4, sun: [.38, .80, .46], fa: [.075, .078, .095] }, gunbatimi: { fog: .0006 }, gunduz: { fog: .0005 } } },
};
for (const k in MAPS) MAPS[k].id = k;
