import { canUse3D, fit } from './support3d.js';
if (canUse3D() && window.ScrollTrigger) {
  const root = document.documentElement;
  const host = document.getElementById('growth3d');
  let renderer, trigger, onResize, torn = false;
  const teardown = (why) => {
    if (torn) return; torn = true;
    console.warn(`growth3d: falling back to the 2D curve (${why})`);
    trigger?.kill();
    if (onResize) removeEventListener('resize', onResize);
    renderer?.domElement.remove();
    try { renderer?.dispose(); } catch {}
    root.classList.remove('has-growth3d');
    window.ScrollTrigger?.refresh();
  };
  try {
    const THREE = await import('./vendor/three.module.min.js');
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); teardown('context lost'); });
    host.appendChild(renderer.domElement);
    root.classList.add('has-growth3d');
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100); camera.position.set(0, 0.6, 9);
    const gold = 0xb8893b;
    const curve = new THREE.CatmullRomCurve3([[-4, -2, 0], [-2.6, -1.8, 0.3], [-1, -1.1, 0], [0.6, -0.1, -0.3], [2.1, 1.1, 0], [3.6, 2.3, 0.2]].map((p) => new THREE.Vector3(...p)));
    const geo = new THREE.TubeGeometry(curve, 240, 0.06, 12, false);
    scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: gold })));
    const total = geo.index.count; geo.setDrawRange(0, 0);
    const loader = new THREE.TextureLoader();
    const imgs = [...document.querySelectorAll('#deck-fallback img')];
    const spot = imgs.find((i) => i.hasAttribute('data-spotlight'));
    const regular = imgs.filter((i) => i !== spot).slice(0, spot ? 2 : 3);
    const plan = regular.map((img, i) => ({ img, at: [0.3, 0.6, 0.9][i], size: 0.9, off: new THREE.Vector3(0, 0.7, 0) }));
    if (spot) plan.push({ img: spot, at: 0.9, size: 1.44, off: new THREE.Vector3(-0.9, 0.9, 0.1) });
    const cards = plan.map(({ img, at, size, off }) => {
      const tex = loader.load(img.src); tex.colorSpace = THREE.SRGBColorSpace;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0 }));
      mesh.position.copy(curve.getPoint(at)).add(off); mesh.userData.at = at;
      scene.add(mesh); return mesh;
    });
    if (spot) {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 140;
      const tagTex = new THREE.CanvasTexture(cv); tagTex.colorSpace = THREE.SRGBColorSpace;
      const label = `${Number(spot.dataset.likes).toLocaleString('en-US')}+ likes`;
      const draw = () => {
        const g = cv.getContext('2d');
        g.clearRect(0, 0, 512, 140);
        g.fillStyle = '#b8893b'; g.beginPath(); g.roundRect(4, 14, 504, 112, 56); g.fill();
        g.fillStyle = '#fffdf8'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `600 52px ${getComputedStyle(document.body).fontFamily || 'sans-serif'}, sans-serif`;
        g.fillText(label, 256, 72);
        tagTex.needsUpdate = true;
      };
      draw();
      const tag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.41), new THREE.MeshBasicMaterial({ map: tagTex, transparent: true, opacity: 0 }));
      tag.position.copy(cards[cards.length - 1].position).add(new THREE.Vector3(-1.55, 0, 0)); tag.userData.at = 0.9;
      scene.add(tag); cards.push(tag);
      document.fonts.ready.then(() => { if (!torn) { draw(); render(last); } });
    }
    // Burst: N = 2390 stands for 2.39M accounts. The curve ends on the canvas's top-right edge and the
    // spotlight card sits up-left of it, so the cloud is biased left and down into the open space under the curve.
    fit(renderer, camera, host); camera.updateMatrixWorld(); // the keep-out test below projects through this camera
    const N = 2390, origin = curve.getPoint(1), TRIES = 60;
    // Keep-out boxes: every card and the tag, projected through the camera (so z and perspective count) to canvas
    // pixels from the centre, grown by MARGIN px (12 px of clear space plus a dot's radius, about 2 px, plus slack).
    // These pixel offsets depend only on the canvas height (fixed by CSS), not its width, so they hold after a resize.
    const halfH = host.clientHeight / 2, MARGIN = 18;
    const toPx = (v) => { const p = v.clone().project(camera); return [p.x * camera.aspect * halfH, -p.y * halfH]; };
    const keepOut = cards.map((m) => {
      const b = new THREE.Box3().setFromObject(m), xs = [], ys = [];
      for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) { const [sx, sy] = toPx(new THREE.Vector3(x, y, b.max.z)); xs.push(sx); ys.push(sy); }
      return [Math.min(...xs) - MARGIN, Math.max(...xs) + MARGIN, Math.min(...ys) - MARGIN, Math.max(...ys) + MARGIN];
    });
    // Does the screen segment a-b touch box [x0, x1, y0, y1]? (Liang-Barsky clip.) A dot moves in a straight 3D line from
    // the curve end, which projects to a straight screen segment, so testing the whole segment keeps it off the cards at every burst value.
    const crosses = (a, b, [x0, x1, y0, y1]) => {
      let t0 = 0, t1 = 1; const dx = b[0] - a[0], dy = b[1] - a[1];
      for (const [p, q] of [[-dx, a[0] - x0], [dx, x1 - a[0]], [-dy, a[1] - y0], [dy, y1 - a[1]]]) {
        if (p === 0) { if (q < 0) return false; } else if (p < 0) t0 = Math.max(t0, q / p); else t1 = Math.min(t1, q / p);
      }
      return t0 <= t1;
    };
    const start = toPx(origin);
    const pos = new Float32Array(N * 3), dirs = Array.from({ length: N }, () => {
      // Spray into the quadrant left of and below the curve end (angles 198-262 degrees, away from the canvas's right edge).
      // Radius is uniform in distance, so area density is highest near the origin and thins outward. A draw whose path
      // touches a keep-out box is redrawn, at most TRIES times; then the dot stays on the curve end, clear of every card.
      for (let k = 0; k < TRIES; k++) {
        const th = (198 + Math.random() * 64) * Math.PI / 180, r = 0.25 + Math.random() * 3.0;
        const v = new THREE.Vector3(Math.cos(th) * r, Math.sin(th) * r, -1.6 + Math.random() * 2.2);
        const end = toPx(v.clone().add(origin));
        if (!keepOut.some((box) => crosses(start, end, box))) return v;
      }
      return new THREE.Vector3();
    });
    const disc = document.createElement('canvas'); disc.width = disc.height = 64;
    const dg = disc.getContext('2d'); dg.fillStyle = '#fff'; dg.beginPath(); dg.arc(32, 32, 30, 0, Math.PI * 2); dg.fill();
    const pgeo = new THREE.BufferGeometry(); pgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dots = new THREE.Points(pgeo, new THREE.PointsMaterial({ color: 0x9a6f22, size: 0.15, map: new THREE.CanvasTexture(disc), alphaTest: 0.3, transparent: true, depthWrite: false, opacity: 0 }));
    dots.frustumCulled = false; // bounding sphere is computed once from the zero-spread positions and would cull the cloud
    scene.add(dots);
    onResize = () => { fit(renderer, camera, host); render(last); };
    addEventListener('resize', onResize);
    let last = 0;
    function render(p) {
      if (torn) return;
      last = p;
      const grow = Math.min(p / 0.7, 1), burst = Math.max(0, (p - 0.7) / 0.3);
      geo.setDrawRange(0, Math.floor(total * grow));
      cards.forEach((c) => { c.material.opacity = grow >= c.userData.at ? 1 : 0; });
      for (let i = 0; i < N; i++) { pos[i * 3] = origin.x + dirs[i].x * burst; pos[i * 3 + 1] = origin.y + dirs[i].y * burst; pos[i * 3 + 2] = origin.z + dirs[i].z * burst; }
      pgeo.attributes.position.needsUpdate = true; dots.material.opacity = burst * 0.6;
      // alphaTest is compared with opacity x disc alpha, so a fixed 0.3 hid every dot until opacity reached 0.3 (progress 0.85).
      // Scaling it with opacity keeps the disc's own cut at alpha 0.5 (clean round edge, no square halo from the small mip levels)
      // at every fade level, so dots fade in from progress 0.7. The 0.001 floor keeps alphaTest above 0: no shader recompile.
      dots.material.alphaTest = Math.max(0.001, dots.material.opacity * 0.5);
      renderer.render(scene, camera);
    }
    trigger = window.ScrollTrigger.create({ trigger: host, start: 'top 80%', end: 'bottom 25%', scrub: true, onUpdate: (s) => render(s.progress) });
    render(0);
    window.ScrollTrigger.refresh();
  } catch (e) {
    teardown(e?.message || 'renderer failed');
  }
}
