// Pilih penyedia foto stok dari Environment Variables.
/** Penyedia foto aktif. PHOTO_PROVIDER memaksa pilihan bila kedua kunci diisi. */
export function photoProvider() {
  const want = String(process.env.PHOTO_PROVIDER || '').toLowerCase();
  const has = { pexels: !!process.env.PEXELS_API_KEY, unsplash: !!process.env.UNSPLASH_ACCESS_KEY };
  if (has[want]) return want;
  return has.pexels ? 'pexels' : has.unsplash ? 'unsplash' : null;
}
