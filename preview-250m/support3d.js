export function canUse3D() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || innerWidth < 768) return false;
  try { const c = document.createElement('canvas'); return Boolean(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}
export function fit(renderer, camera, host) {
  const w = host.clientWidth, h = host.clientHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
