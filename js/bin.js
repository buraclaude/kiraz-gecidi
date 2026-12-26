// Model paketleri JSON içinde base64 durur: { bayt, veri }. İndirip ArrayBuffer'a çevirir; on(n) inen bayt sayısını bildirir.
import { t } from './lang.js';
export async function fetchBin(url, on) {
  const r = await fetch(url); if (!r.ok) throw new Error(t('h_dosya') + url + ' (' + r.status + ')');
  let J;
  if (!r.body || !on) J = await r.json();
  else {
    const rd = r.body.getReader(), td = new TextDecoder(), parts = []; let n = 0;
    for (; ;) { const { done, value } = await rd.read(); if (done) break; parts.push(td.decode(value, { stream: true })); n += value.length; on(n * .75); }
    J = JSON.parse(parts.join('') + td.decode());
  }
  const s = atob(J.veri), o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i);
  if (o.length !== J.bayt) throw new Error(t('h_eksik') + url);
  return o.buffer;
}
