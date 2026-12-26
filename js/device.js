// Telefon ve tablet: daha az piksel, daha küçük gölge ve doku. ?mobil ile bilgisayarda da denenir.
export const LITE = matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches || new URLSearchParams(location.search).has('mobil');
// Telefonda büyük fotoğrafları yarıya indirir (2048² doku mipmap ile 22 MB tutar).
export function shrink(t, max) {
  const i = t.image, k = max / Math.max(i.width, i.height); if (!LITE || k >= 1) return t;
  const c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height); t.image = c; t.needsUpdate = true; return t;
}
