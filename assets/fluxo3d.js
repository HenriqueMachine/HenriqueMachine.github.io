// The agent flow as an abstract 3D model: nine nodes joined by cables of light, the vault in the centre,
// and a card that travels the loop with a light trail. Drag to orbit; click a node and the camera flies to it.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { makeKit, buildSymbol } from "./pecas3d.js";

const V = THREE.Vector3;
const EM = 0x1fbf8f, AMB = 0xe8743b, INK = 0x050607, DIM = 0x1d5a48, FILL = 0x060c0a;
const ease = k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;

export function mountFlow3D(root, { FLOW, onStamp, onSelect, onVault, onIdle, reduce = false }) {
  const probe = document.createElement("canvas");
  if (!(probe.getContext("webgl2") || probe.getContext("webgl"))) return null;
  const pad = i => String(i).padStart(2, "0");
  root.innerHTML = `<div class="f3"><div class="f3-labels"></div><div class="f3-help">arraste para girar · clique numa parada</div><button type="button" class="f3-back" hidden>↺ visão geral</button></div>`;
  const box = root.querySelector(".f3"), labLayer = root.querySelector(".f3-labels"), back = root.querySelector(".f3-back");
  const small = matchMedia("(max-width: 820px)").matches;

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2)); renderer.setClearColor(INK, 1);
  box.prepend(renderer.domElement);
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(INK, .022);
  const camera = new THREE.PerspectiveCamera(36, 1, .1, 200);
  const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .7, .22, .3); composer.addPass(bloom); composer.addPass(new OutputPass());

  const fill = new THREE.MeshBasicMaterial({ color: FILL, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const wire = (geo, c, f = true) => { const g = new THREE.Group(); if (f) g.add(new THREE.Mesh(geo, fill)); const l = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 12), new THREE.LineBasicMaterial({ color: c })); g.add(l); g.userData.line = l; return g; };
  const glow = (geo, c, o) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, transparent: o != null, opacity: o == null ? 1 : o, depthWrite: o == null, blending: o == null ? THREE.NormalBlending : THREE.AdditiveBlending }));

  // floor: a disc of dots, so the model floats
  const dotN = 900, dp = new Float32Array(dotN * 3);
  for (let i = 0; i < dotN; i++) { const r = Math.sqrt(Math.random()) * 11, a = Math.random() * Math.PI * 2; dp[i * 3] = Math.cos(a) * r; dp[i * 3 + 1] = -.6; dp[i * 3 + 2] = Math.sin(a) * r; }
  const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.BufferAttribute(dp, 3));
  scene.add(new THREE.Points(dg, new THREE.PointsMaterial({ size: .035, color: 0x14493a, transparent: true, opacity: .55, depthWrite: false })));

  // nodes
  const RAD = 6.2, N = FLOW.length;
  const KIT = makeKit();
  const nodes = FLOW.map((f, i) => {
    const a = i / N * Math.PI * 2, col = f.h ? AMB : EM;
    const pos = new V(Math.sin(a) * RAD, 1.2 + Math.sin(a * 2 + .6) * .9, Math.cos(a) * RAD);
    const g = new THREE.Group(); g.position.copy(pos); scene.add(g);
    const shell = buildSymbol(i, KIT, col); g.add(shell);
    const core = glow(new THREE.SphereGeometry(.14, 10, 8), f.h ? 0xffb08a : 0x9affdc); g.add(core);
    const ring = glow(new THREE.TorusGeometry(.85, .02, 6, 48), col, 0); ring.rotation.x = Math.PI / 2; g.add(ring);
    const stem = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new V(0, -.6, 0), new V(0, -.6 - pos.y + -.6 + .6, 0)]), new THREE.LineBasicMaterial({ color: DIM }));
    stem.geometry.setFromPoints([new V(0, -.55, 0), new V(0, -.6 - pos.y, 0)]); g.add(stem);
    const pick = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); pick.userData.i = i; g.add(pick);
    const lab = document.createElement("div"); lab.className = "f3-lab" + (f.h ? " h" : ""); lab.innerHTML = `<b>${pad(i + 1)}</b> ${f.t}`; labLayer.appendChild(lab);
    return { i, f, col, pos, g, shell, core, ring, pick, lab, pulse: 0, spin: .3 + (i % 3) * .15 };
  });

  // vault
  const VC = new V(0, 1.3, 0);
  const vault = new THREE.Group(); vault.position.copy(VC); scene.add(vault);
  const vOut = wire(new THREE.DodecahedronGeometry(1.15, 0), EM, false); vault.add(vOut);
  const vIn = glow(new THREE.IcosahedronGeometry(.45, 0), 0x2ee6ad); vault.add(vIn);
  const vPick = new THREE.Mesh(new THREE.SphereGeometry(1.3, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); vPick.userData.vault = true; vault.add(vPick);
  const vLab = document.createElement("div"); vLab.className = "f3-lab v"; vLab.textContent = "cofre · memória"; labLayer.appendChild(vLab);

  // cables between nodes (curved, bowed out and up) and spokes to the vault
  const cables = nodes.map((n, i) => {
    const m = nodes[(i + 1) % N], mid = n.pos.clone().add(m.pos).multiplyScalar(.5);
    const out = mid.clone().setY(0).normalize().multiplyScalar(1.4); const ctrl = mid.clone().add(out).add(new V(0, .9, 0));
    const curve = new THREE.QuadraticBezierCurve3(n.pos, ctrl, m.pos);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, .035, 6, false), new THREE.MeshBasicMaterial({ color: DIM }));
    scene.add(tube);
    const dots = [0, .5].map(o => { const d = glow(new THREE.SphereGeometry(.05, 6, 4), n.f.h ? 0xffb08a : 0x7fe8c8); scene.add(d); return { d, o }; });
    return { curve, tube, dots };
  });
  const spokes = nodes.map(n => {
    const geo = new THREE.BufferGeometry().setFromPoints([n.pos, VC]);
    const l = new THREE.Line(geo, new THREE.LineDashedMaterial({ color: DIM, dashSize: .18, gapSize: .22, transparent: true, opacity: .9 })); l.computeLineDistances(); scene.add(l); return l;
  });

  // the card and its trail
  const card = new THREE.Group(); scene.add(card);
  const capIn = glow(new THREE.CapsuleGeometry(.11, .34, 6, 12), 0xd6fff1); capIn.rotation.x = Math.PI / 2; card.add(capIn);
  const capOut = wire(new THREE.CapsuleGeometry(.17, .42, 4, 10), EM, false); capOut.rotation.x = Math.PI / 2; card.add(capOut);
  const capBand = glow(new THREE.TorusGeometry(.18, .015, 4, 24), AMB); card.add(capBand);
  const TR = 60, trPos = new Float32Array(TR * 3), trCol = new Float32Array(TR * 3);
  const trGeo = new THREE.BufferGeometry(); trGeo.setAttribute("position", new THREE.BufferAttribute(trPos, 3)); trGeo.setAttribute("color", new THREE.BufferAttribute(trCol, 3));
  const trail = new THREE.Line(trGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 1 })); trail.frustumCulled = false; scene.add(trail);
  const trailPts = []; const cEM = new THREE.Color(EM), cAMB = new THREE.Color(AMB);
  function pushTrail(p, amber) {
    trailPts.unshift([p.x, p.y, p.z, amber]); if (trailPts.length > TR) trailPts.pop();
    for (let i = 0; i < TR; i++) { const q = trailPts[Math.min(i, trailPts.length - 1)] || [p.x, p.y, p.z, 0]; trPos.set(q.slice(0, 3), i * 3); const k = 1 - i / TR; const c = q[3] ? cAMB : cEM; trCol.set([c.r * k, c.g * k, c.b * k], i * 3); }
    trGeo.attributes.position.needsUpdate = true; trGeo.attributes.color.needsUpdate = true;
  }

  /* ---------- camera ---------- */
  const cam = { az: .35, el: .5, dist: small ? 19 : 14, tgt: VC.clone(), azT: .35, elT: .5, distT: small ? 19 : 14, tgtT: VC.clone() };
  let focus = -1, lastUser = -10, T = 0, raf = 0, alive = true, last = performance.now();
  function flyTo(i) {
    focus = i; lastUser = T;
    if (i < 0) { cam.tgtT.copy(VC); cam.distT = small ? 19 : 14; cam.elT = .5; back.hidden = true; onIdle && onIdle(); return; }
    const n = nodes[i]; cam.tgtT.copy(n.pos); cam.distT = small ? 8.5 : 6.5; cam.elT = .32; cam.azT = Math.atan2(n.pos.x, n.pos.z) + .25; back.hidden = false;
    n.pulse = 1; onSelect && onSelect(i);
  }
  back.addEventListener("click", () => flyTo(-1));

  const cvs = renderer.domElement; cvs.style.touchAction = "none";
  let pd = null; const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const picks = [...nodes.map(n => n.pick), vPick];
  const pickAt = e => { const r = cvs.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); const h = ray.intersectObjects(picks, false)[0]; return h ? h.object.userData : null; };
  cvs.addEventListener("pointerdown", e => { pd = { x: e.clientX, y: e.clientY, az: cam.azT, el: cam.elT, drag: false }; cvs.setPointerCapture(e.pointerId); });
  cvs.addEventListener("pointermove", e => {
    if (!pd) { const h = pickAt(e); cvs.style.cursor = h ? "pointer" : "grab"; return; }
    const dx = e.clientX - pd.x, dy = e.clientY - pd.y;
    if (!pd.drag && Math.hypot(dx, dy) > 6) pd.drag = true;
    if (pd.drag) { cam.azT = pd.az - dx * .007; cam.elT = Math.max(.08, Math.min(1.2, pd.el + dy * .004)); lastUser = T; }
  });
  cvs.addEventListener("pointerup", e => {
    if (pd && !pd.drag) { const h = pickAt(e); if (h && h.vault) { focus = -1; back.hidden = false; cam.tgtT.copy(VC); cam.distT = small ? 10 : 8; lastUser = T; onVault && onVault(); } else if (h && h.i != null) flyTo(h.i); else if (focus >= 0) flyTo(-1); }
    pd = null;
  });

  /* ---------- the travelling card ---------- */
  let seg = 0, segT = 0, dwell = 1.2, stampAt = 0;
  card.position.copy(nodes[0].pos).add(new V(0, .9, 0));
  function stamp(i) {
    const n = nodes[i]; n.pulse = 1; stampAt = T;
    spokes[i].material.color.setHex(n.f.h ? AMB : EM);
    setTimeout(() => { if (alive) spokes[i].material.color.setHex(DIM); }, 1200);
    cables[(i + N - 1) % N].tube.material.color.setHex(n.f.h ? 0x6b3a22 : 0x1a7a5d);
    if (i === 0) cables.forEach(c => c.tube.material.color.setHex(DIM));
    if (focus < 0) onStamp && onStamp(i);
  }
  stamp(0);

  const p = new V();
  function frame(now) {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now; T += dt;

    // card: dwell at a node, then travel the cable
    if (dwell > 0) { dwell -= dt; card.position.lerp(p.copy(nodes[seg].pos).add(new V(0, .95, 0)), 1 - Math.exp(-dt * 6)); if (dwell <= 0) segT = 0; }
    else {
      segT = Math.min(1, segT + dt / (reduce ? .3 : 1.25));
      const c = cables[seg].curve; c.getPoint(ease(segT), p); p.y += .95 * (1 - Math.sin(segT * Math.PI) * .4);
      card.position.copy(p);
      const ahead = new V(); c.getPoint(Math.min(1, ease(segT) + .02), ahead); ahead.y += .95; card.lookAt(ahead);
      if (segT >= 1) { seg = (seg + 1) % N; stamp(seg); dwell = seg === 0 ? 2.6 : 1.9; }
    }
    card.rotation.z = Math.sin(T * 3) * .08;
    pushTrail(card.position, nodes[seg].f.h && dwell > 0);

    nodes.forEach(n => {
      n.shell.rotation.y = Math.sin(T * .4 + n.i) * .6 + (focus === n.i ? T * .4 : 0); n.shell.userData.anim(T, n.pulse);
      n.g.position.y = n.pos.y + Math.sin(T * 1.1 + n.i) * .06;
      if (n.pulse > 0) { n.pulse = Math.max(0, n.pulse - dt * .8); const k = 1 - n.pulse; n.ring.scale.setScalar(1 + k * 1.6); n.ring.material.opacity = n.pulse * .9; n.core.scale.setScalar(1 + n.pulse * 1.4); }
      n.lab.classList.toggle("on", focus === n.i || (focus < 0 && seg === n.i));
    });
    cables.forEach(c => c.dots.forEach(d => { const k = (T * .22 + d.o) % 1; c.curve.getPoint(k, p); d.d.position.copy(p); }));
    vOut.rotation.y += dt * .25; vOut.rotation.x = Math.sin(T * .4) * .2; vIn.rotation.y -= dt * .7;
    vIn.scale.setScalar(1 + Math.max(0, 1 - (T - stampAt) * 1.5) * .5);

    // camera: auto orbit when idle
    if (focus < 0 && T - lastUser > 5 && !pd) cam.azT += dt * .08;
    const k = 1 - Math.exp(-dt * 3.2);
    cam.az += (cam.azT - cam.az) * k; cam.el += (cam.elT - cam.el) * k; cam.dist += (cam.distT - cam.dist) * k; cam.tgt.lerp(cam.tgtT, k);
    camera.position.set(cam.tgt.x + Math.sin(cam.az) * Math.cos(cam.el) * cam.dist, cam.tgt.y + Math.sin(cam.el) * cam.dist, cam.tgt.z + Math.cos(cam.az) * Math.cos(cam.el) * cam.dist);
    camera.lookAt(cam.tgt);
    composer.render();

    const W = box.clientWidth, H = box.clientHeight;
    const place = (el, pos) => { p.copy(pos).project(camera); const vis = p.z < 1 && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.05; el.style.display = vis ? "" : "none"; if (vis) el.style.transform = `translate(${((p.x * .5 + .5) * W).toFixed(1)}px, ${((-p.y * .5 + .5) * H).toFixed(1)}px) translate(-50%, -100%)`; };
    nodes.forEach(n => place(n.lab, new V(n.g.position.x, n.g.position.y + .95, n.g.position.z)));
    place(vLab, new V(0, VC.y + 1.6, 0));
  }
  const ro = new ResizeObserver(() => { const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; renderer.setSize(w, h); composer.setSize(w, h); bloom.resolution.set(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); });
  ro.observe(box);
  raf = requestAnimationFrame(frame);
  return () => { alive = false; cancelAnimationFrame(raf); ro.disconnect(); scene.traverse(o => { if (o.geometry) o.geometry.dispose(); }); composer.dispose && composer.dispose(); renderer.dispose(); renderer.domElement.remove(); };
}
