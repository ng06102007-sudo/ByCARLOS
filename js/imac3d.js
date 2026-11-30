// 3D model of the printed iMac enclosure, in "Phase 2" of the iMac 2009 page (index.html, #imac3d).
// Same viewer as the DJI rig (js/rig3d.js): it turns on its own and with the mouse, zooms (pinch, ⌘/ctrl + wheel, buttons),
// and scrolling down takes it apart: the panel comes forward, the frame opens out, the back cover, the VESA bump and the board tray go back.
// The model comes from "Boitier_iMac_V4.blend" (scene Assemblage), exported to glTF and stored as base64 in
// "media /imac/boitier/boitier 3d.glb.js" so it also loads when the site is opened as a local file.
(() => {
  const root = document.getElementById('imac3d');
  if (!root) return;
  const stage = root.querySelector('.rig3d-stage'), canvas = root.querySelector('canvas');
  const hint = root.querySelector('.rig3d-hint'), labelsEl = root.querySelector('.rig3d-labels');
  const tools = root.querySelector('.rig3d-tools');
  const CDN = 'https://cdn.jsdelivr.net/npm/three@0.147.0/';
  const MODEL = 'media/imac/boitier/boitier%203d.glb.js';
  const SCREEN = 'media/imac/boitier/ecran%20accueil.jpg.js';   // the site's home page, shown on the panel
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(pointer: coarse)').matches;

  // model space = the glTF's: metres, +y up, +z towards the viewer (the screen side), x across
  // how each part moves apart: [spread outwards in its own plane, forward (+) / back (−)]
  const group = n =>
    n.startsWith('_dalle') ? 'panel' : n.startsWith('_cartes') ? 'boards' : n.startsWith('eclisse_cadre') || n.startsWith('cadre') ? 'frame'
    : n.startsWith('eclisse_capot') || n.startsWith('capot') ? 'cover' : n.startsWith('bosse') ? 'bump' : n.startsWith('plateau') ? 'tray' : 'other';
  const MOVE = { panel: [0, 0.30], frame: [0.32, 0.12], cover: [0.22, -0.10], bump: [0, -0.22], boards: [0, -0.33], tray: [0, -0.43], other: [0, 0] };
  const LABELS = {   // numbered front to back
    _dalle_reference: [1, 'LG panel · from the iMac'], cadre_haut_milieu: [2, 'Front frame · 6 parts'], capot_haut_gauche: [3, 'Back cover · 6 parts'],
    _cartes_reference: [4, 'HDMI board · LED driver'], bosse_vesa: [5, 'VESA bump'], plateau_cartes: [6, 'Board tray'],
  };   // one name per family: the other frame / cover pieces and the splice plates (eclisse_*) move unlabelled

  const load = src => new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.append(s);
  });
  let started = false, visible = false;
  const start = async () => {
    if (started) return; started = true;
    try {
      if (!window.THREE) await load(CDN + 'build/three.min.js');
      await Promise.all(['examples/js/loaders/GLTFLoader.js', 'examples/js/controls/OrbitControls.js', 'examples/js/environments/RoomEnvironment.js']
        .filter(p => !(p.includes('GLTF') ? THREE.GLTFLoader : p.includes('Orbit') ? THREE.OrbitControls : THREE.RoomEnvironment))
        .map(p => load(CDN + p)));
      await Promise.all([window.IMAC_GLB_B64 || load(MODEL), window.IMAC_SCREEN || load(SCREEN)]);
      init();
    } catch (e) { console.warn('imac 3d', e); root.classList.add('failed'); }
  };
  new IntersectionObserver(es => {
    visible = es.some(e => e.isIntersecting);
    if (visible) start();
  }, { rootMargin: '300px 0px' }).observe(root);

  const progress = () => {
    const r = root.getBoundingClientRect(), run = root.offsetHeight - stage.offsetHeight;
    const y = Math.min(Math.max(-r.top, 0), Math.max(run, 0));
    return run > 0 ? y / run : 0;
  };

  function init() {
    const T = window.THREE;
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
    const scene = new T.Scene();
    const pm = new T.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new T.RoomEnvironment(), 0.04).texture;
    const keyL = new T.DirectionalLight(0xffffff, 0.8); keyL.position.set(3, 5, 4); scene.add(keyL);
    const rim = new T.DirectionalLight(0xbfd4ff, 0.7); rim.position.set(-5, 2, -4); scene.add(rim);

    const camera = new T.PerspectiveCamera(28, 1, 0.01, 500);
    const controls = new T.OrbitControls(camera, canvas);
    controls.enableZoom = false; controls.enablePan = true; controls.enableDamping = true;
    controls.screenSpacePanning = true; controls.keyPanSpeed = 0;
    controls.autoRotate = !reduced; controls.autoRotateSpeed = 0.6;
    canvas.style.touchAction = 'pan-y';
    if (touch) hint.textContent = 'Swipe sideways to turn · two fingers to move and zoom · scroll to take it apart ↓';

    // printed PETG: matte off-white with fine layer lines drawn in the shader (the parts have no UVs)
    const petg = new T.MeshStandardMaterial({ color: 0xe9e8e4, roughness: 0.62, metalness: 0, envMapIntensity: 0.55 });
    petg.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vObj;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vObj;')
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          float ln = smoothstep(0.25, 0.75, abs(fract(vObj.z * 5.0) - 0.5) * 2.0);
          diffuseColor.rgb *= 0.93 + 0.07 * ln;`);
    };
    const MATS = {
      _dalle: new T.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.3, metalness: 0, envMapIntensity: 0.25 }),
      _cartes: new T.MeshStandardMaterial({ color: 0x1d6b3a, roughness: 0.5, metalness: 0.1 }),
      eclisse: new T.MeshStandardMaterial({ color: 0xe0752a, roughness: 0.6, metalness: 0 }),
    };

    const bytes = Uint8Array.from(atob(window.IMAC_GLB_B64), c => c.charCodeAt(0));
    new T.GLTFLoader().parse(bytes.buffer, '', gltf => {
      const model = gltf.scene;
      model.traverse(o => {
        if (!o.isMesh) return;
        if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
        o.material = MATS[o.material && o.material.name] || petg;
      });
      model.updateMatrixWorld(true);
      // the screen: the home page on the panel's image area (476.1 × 267.8 mm, LG datasheet), just in front of its glass,
      // attached to the panel so it comes forward with it
      const panel = model.getObjectByName('_dalle_reference');
      if (panel && window.IMAC_SCREEN) {
        const pb = new T.Box3().setFromObject(panel), pc = pb.getCenter(new T.Vector3());
        const tex = new T.TextureLoader().load(window.IMAC_SCREEN);
        tex.encoding = T.sRGBEncoding; tex.anisotropy = 8;
        const screen = new T.Mesh(new T.PlaneGeometry(0.4761, 0.2678), new T.MeshBasicMaterial({ map: tex, toneMapped: false }));
        screen.position.set(pc.x, pc.y, pb.max.z + 0.0003);
        model.add(screen); panel.attach(screen);
      }
      const box = new T.Box3().setFromObject(model), c = box.getCenter(new T.Vector3());
      const s = 4 / box.getSize(new T.Vector3()).length();
      const pivot = new T.Group(); scene.add(pivot);
      model.position.sub(c); const holder = new T.Group(); holder.scale.setScalar(s); holder.add(model); pivot.add(holder);
      pivot.updateMatrixWorld(true);
      const R = 2;

      // the parts: every mesh object (each STL part is one object in the Blender scene)
      const info = [];
      [...model.children].forEach(p => {
        const b = new T.Box3().setFromObject(p); if (b.isEmpty()) return;
        const wc = b.getCenter(new T.Vector3());
        const n = p.name, m = MOVE[group(n)];
        const off = new T.Vector3(wc.x * m[0], wc.y * m[0], m[1] * s);   // world (page) units: spread in the plane, and along the depth
        const a = p.parent.worldToLocal(wc.clone()), b2 = p.parent.worldToLocal(wc.clone().add(off));
        let li = null;
        if (LABELS[n]) {
          li = document.createElement('li');
          li.innerHTML = `<b>${String(LABELS[n][0]).padStart(2, '0')}</b>${LABELS[n][1]}`; li.style.order = LABELS[n][0];
          labelsEl.append(li);
        }
        info.push({ p, base: p.position.clone(), local: b2.sub(a), wc, off, li });
      });

      const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
      let dist = 1;
      const resize = () => {
        const w = stage.clientWidth, h = stage.clientHeight;
        renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
        const fit = R / Math.sin(T.MathUtils.degToRad(camera.fov / 2));
        dist = fit * (camera.aspect < 1 ? 0.95 / camera.aspect : 0.95);   // portrait: framed on the screen's width (it is wide and flat)
      };
      resize(); addEventListener('resize', resize);
      camera.position.set(0.55, 0.25, 1).normalize().multiplyScalar(dist);
      controls.update();

      let zoom = 1;
      const setZoom = z => { zoom = Math.min(2.2, Math.max(0.22, z)); };
      canvas.addEventListener('wheel', ev => {
        if (!(ev.ctrlKey || ev.metaKey)) return;
        ev.preventDefault();
        setZoom(zoom * Math.exp(ev.deltaY * (ev.deltaMode ? 0.05 : 0.0025)));
      }, { passive: false });
      const fingers = new Map(); let pinch = 0;
      const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
      canvas.addEventListener('pointerdown', ev => { if (ev.pointerType !== 'touch') return; fingers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY }); if (fingers.size === 2) pinch = spread(); });
      canvas.addEventListener('pointermove', ev => {
        if (!fingers.has(ev.pointerId)) return;
        fingers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
        if (fingers.size === 2 && pinch) { const d = spread(); if (d > 0) { setZoom(zoom * pinch / d); pinch = d; } }
      });
      const lift = ev => { fingers.delete(ev.pointerId); pinch = fingers.size === 2 ? spread() : 0; };
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => canvas.addEventListener(t, lift));
      if (tools) tools.addEventListener('click', ev => {
        const b = ev.target.closest('button'); if (!b) return;
        const z = b.dataset.z;
        if (z === 'in') setZoom(zoom / 1.35);
        else if (z === 'out') setZoom(zoom * 1.35);
        else { controls.target.set(0, 0, 0); setZoom(1); }
      });

      const tmp = new T.Vector3(), side = new T.Vector3(), off = new T.Vector3();
      let lastE = 0, held = false;
      controls.addEventListener('start', () => { held = true; });
      controls.addEventListener('end', () => { held = false; });
      const frame = () => {
        requestAnimationFrame(frame);
        if (!visible || root.closest('[hidden]')) return;
        const e = ease((progress() - 0.08) / 0.72);
        info.forEach(it => { it.p.position.copy(it.base).addScaledVector(it.local, e); });
        controls.autoRotate = !reduced && e < 0.02;
        off.copy(camera.position).sub(controls.target);
        const de = Math.abs(e - lastE); lastE = e;
        if (e > 0.02 && de > 1e-4 && !held) {                      // while it comes apart: swing to a three-quarter side view, so the depth shows
          const len = off.length();
          side.set(1, 0.4, 0.62).normalize();
          off.normalize().lerp(side, Math.min(1, de * 5)).normalize().multiplyScalar(len);
        }
        const want = dist * (1 + 0.55 * e) * zoom;
        off.setLength(off.length() + (want - off.length()) * 0.15);
        camera.position.copy(controls.target).add(off);
        controls.update();
        renderer.render(scene, camera);
        hint.style.opacity = e > 0.04 ? 0 : 1;
        const show = ease((e - 0.6) / 0.3), w = stage.clientWidth, h = stage.clientHeight;
        info.forEach(it => {
          if (!it.li) return;
          tmp.copy(it.wc).addScaledVector(it.off, e).project(camera);
          it.li.style.transform = `translate(${((tmp.x + 1) / 2 * w).toFixed(1)}px, ${((1 - tmp.y) / 2 * h).toFixed(1)}px) translate(-50%, -50%)`;
          it.li.style.opacity = show;
        });
      };
      root.classList.add('ready');
      frame();
    }, err => { console.warn('imac 3d', err); root.classList.add('failed'); });
  }
})();
