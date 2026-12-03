import { canUse3D, fit } from './support3d.js';
if (canUse3D()) {
  const root = document.documentElement;
  const host = document.getElementById('deck3d');
  let renderer, observer, onResize, torn = false;
  const teardown = (why) => {
    if (torn) return; torn = true;
    console.warn(`hero3d: falling back to 2D cards (${why})`);
    try { renderer?.setAnimationLoop(null); } catch {}
    if (onResize) removeEventListener('resize', onResize);
    observer?.disconnect();
    renderer?.domElement.remove();
    try { renderer?.dispose(); } catch {}
    root.classList.remove('has-3d');
    window.ScrollTrigger?.refresh();
  };
  try {
    const THREE = await import('./vendor/three.module.min.js');
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); teardown('context lost'); });
    host.appendChild(renderer.domElement);
    root.classList.add('has-3d');
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100); camera.position.set(0, 0, 9);
    const group = new THREE.Group(); scene.add(group);
    const loader = new THREE.TextureLoader();
    const imgs = [...document.querySelectorAll('#deck-fallback img')];
    imgs.forEach((img, i) => {
      const tex = loader.load(img.src); tex.colorSpace = THREE.SRGBColorSpace;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
      const a = i - (imgs.length - 1) / 2;
      mesh.position.set(a * 1.15, -Math.abs(a) * 0.12, -Math.abs(a) * 0.4);
      mesh.rotation.set(0, a * 0.2, -a * 0.08);
      group.add(mesh);
    });
    fit(renderer, camera, host);
    onResize = () => fit(renderer, camera, host);
    addEventListener('resize', onResize);
    let tx = 0, ty = 0, visible = true;
    host.addEventListener('pointermove', (e) => { const r = host.getBoundingClientRect(); tx = ((e.clientX - r.left) / r.width - 0.5) * 0.6; ty = ((e.clientY - r.top) / r.height - 0.5) * 0.35; });
    observer = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    observer.observe(host);
    const clock = new THREE.Clock();
    renderer.setAnimationLoop(() => {
      if (!visible) return;
      const t = clock.getElapsedTime();
      group.rotation.y += (tx + Math.sin(t * 0.35) * 0.22 - group.rotation.y) * 0.05;
      group.rotation.x += (ty - group.rotation.x) * 0.05;
      renderer.render(scene, camera);
    });
    window.ScrollTrigger?.refresh();
  } catch (e) {
    teardown(e?.message || 'renderer failed');
  }
}
