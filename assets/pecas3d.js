// Unique objects for the site's 3D scenes, in one line style (glowing outlines on a dark fill):
// - buildSymbol(i): the symbol of each stop of the flow (lamp, clipboard, compass, anvil, magnifier, wagon, key, dish, radar)
// - buildModule(i): the module that each hand gives in the launch game (the part the octopus carries)
// - buildRocket(): the rocket, the pad, the service tower and the control bunker
import * as THREE from "three";

const V = THREE.Vector3, V2 = THREE.Vector2;
export const EM = 0x1fbf8f, AMB = 0xe8743b, FILL = 0x060c0a;

export function makeKit() {
  const fill = new THREE.MeshBasicMaterial({ color: FILL, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const line = (c, o = 1) => new THREE.LineBasicMaterial({ color: c, transparent: o < 1, opacity: o, depthWrite: o >= 1 });
  const wire = (geo, c, o = 1, f = true, th = 15) => { const g = new THREE.Group(); if (f) g.add(new THREE.Mesh(geo, fill)); const l = new THREE.LineSegments(new THREE.EdgesGeometry(geo, th), line(c, o)); g.add(l); g.userData.line = l; return g; };
  const glow = (geo, c, o) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, transparent: o != null, opacity: o == null ? 1 : o, depthWrite: o == null, side: THREE.DoubleSide, blending: o == null ? THREE.NormalBlending : THREE.AdditiveBlending }));
  const tube = (pts, r, c, closed = false) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), Math.max(8, pts.length * 10), r, 5, closed), new THREE.MeshBasicMaterial({ color: c }));
  const lathe = (pts, seg = 16) => new THREE.LatheGeometry(pts.map(([x, y]) => new V2(x, y)), seg);
  const rod = (a, b, r, c) => { const d = new V().subVectors(b, a), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 5), new THREE.MeshBasicMaterial({ color: c })); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(new V(0, 1, 0), d.normalize()); return m; };
  return { fill, line, wire, glow, tube, lathe, rod };
}

/* ---------------- flow symbols (about 1.2 units tall, centred on the origin) ---------------- */
export function buildSymbol(i, K, col) {
  const g = new THREE.Group(); let anim = () => {};
  const soft = i === 0 || i === 6 ? 0xffd2a8 : 0xbfffe9;
  if (i === 0) { // lamp: the request, an idea with a why
    const bulb = K.wire(K.lathe([[0, 0], [.15, .02], [.19, .12], [.33, .33], [.4, .55], [.36, .77], [.24, .91], [0, .96]], 14), col, .9, false, 25); bulb.position.y = -.25; g.add(bulb);
    const fil = K.tube([[-.1, .2], [-.06, .34], [-.02, .22], [.02, .34], [.06, .22], [.1, .34]].map(([x, y]) => new V(x, y, 0)), .013, soft); g.add(fil);
    g.add(K.rod(new V(-.1, -.2, 0), new V(-.1, .2, 0), .008, col), K.rod(new V(.1, -.2, 0), new V(.1, .34, 0), .008, col));
    for (let k = 0; k < 4; k++) { const r = K.glow(new THREE.TorusGeometry(.16 - k * .012, .022, 5, 20), col); r.rotation.x = Math.PI / 2; r.position.y = -.3 - k * .07; g.add(r); }
    const tip = K.glow(new THREE.ConeGeometry(.06, .08, 8), col); tip.position.y = -.6; tip.rotation.x = Math.PI; g.add(tip);
    const halo = K.glow(new THREE.SphereGeometry(.3, 12, 10), col, .14); halo.position.y = .3; g.add(halo);
    anim = (t, k) => { halo.material.opacity = .1 + .07 * Math.sin(t * 3) + k * .35; halo.scale.setScalar(1 + k * .5); };
  }
  if (i === 1) { // clipboard: the card, with the acceptance checks
    g.add(K.wire(new THREE.BoxGeometry(.74, .96, .05), col));
    const clip = K.wire(new THREE.BoxGeometry(.32, .13, .1), col); clip.position.y = .49; g.add(clip);
    const cg = K.glow(new THREE.BoxGeometry(.16, .03, .11), soft); cg.position.y = .52; g.add(cg);
    const checks = [];
    for (let k = 0; k < 4; k++) {
      const y = .26 - k * .18;
      const ln = K.glow(new THREE.BoxGeometry(k % 2 ? .3 : .4, .028, .02), 0x7fe8c8); ln.position.set(.07, y, .035); ln.geometry.translate(0, 0, 0); g.add(ln);
      const ck = new THREE.Group(); const a = K.glow(new THREE.BoxGeometry(.07, .025, .02), soft); a.rotation.z = -.8; a.position.set(-.02, -.01, 0); const b = K.glow(new THREE.BoxGeometry(.13, .025, .02), soft); b.rotation.z = .9; b.position.set(.04, .02, 0); ck.add(a, b); ck.position.set(-.24, y, .04); g.add(ck); checks.push(ck);
    }
    anim = (t, k) => { const n = Math.floor((t * (1.2 + k * 4)) % 6); checks.forEach((c, j) => c.visible = j < n); };
  }
  if (i === 2) { // compass: the plan, the how
    const hinge = K.wire(new THREE.SphereGeometry(.08, 8, 6), col); hinge.position.y = .5; g.add(hinge);
    const pin = K.glow(new THREE.CylinderGeometry(.02, .02, .16, 6), soft); pin.position.y = .64; g.add(pin);
    const legs = [-1, 1].map(s => { const p = new THREE.Group(); p.position.y = .5; const leg = K.wire(new THREE.CylinderGeometry(.03, .012, .95, 5), col); leg.position.y = -.475; p.add(leg); if (s > 0) { const n = K.glow(new THREE.ConeGeometry(.02, .08, 6), soft); n.position.y = -.98; n.rotation.x = Math.PI; p.add(n); } g.add(p); return { p, s }; });
    const arc = K.glow(new THREE.TorusGeometry(.95, .012, 4, 40, .7), soft); arc.position.y = .5; arc.rotation.z = -Math.PI / 2 - .35; g.add(arc);
    anim = (t, k) => { const sp = .35 + Math.sin(t * .9) * .04 + k * .1; legs.forEach(({ p, s }) => p.rotation.z = s * sp); arc.rotation.z = -Math.PI / 2 - .35; arc.scale.setScalar(1 + (sp - .35) * .3); };
  }
  if (i === 3) { // anvil and hammer: the build
    const s = new THREE.Shape();
    s.moveTo(-.48, .45); s.lineTo(.22, .45); s.quadraticCurveTo(.58, .44, .74, .36); s.quadraticCurveTo(.46, .3, .22, .25);
    s.lineTo(.14, .13); s.lineTo(.3, 0); s.lineTo(-.4, 0); s.lineTo(-.28, .13); s.lineTo(-.4, .27); s.lineTo(-.56, .32); s.lineTo(-.56, .45); s.closePath();
    const ag = new THREE.ExtrudeGeometry(s, { depth: .32, bevelEnabled: false }); ag.translate(-.08, -.42, -.16);
    g.add(K.wire(ag, col, 1, true, 20));
    const base = K.wire(new THREE.BoxGeometry(.52, .16, .34), col); base.position.y = -.5; g.add(base);
    const ham = new THREE.Group(); const hh = K.wire(new THREE.BoxGeometry(.24, .13, .13), AMB); const hs = K.wire(new THREE.CylinderGeometry(.022, .022, .5, 5), col); hs.position.set(.0, -.25, 0); ham.add(hh, hs); ham.position.set(-.05, .5, 0); g.add(ham);
    const sp = K.glow(new THREE.OctahedronGeometry(.05, 0), 0xffd2a8, .9); sp.position.set(-.05, .05, 0); g.add(sp);
    anim = (t, k) => { const ph = (t * (1.2 + k * 3)) % 1; const hit = ph > .8; ham.rotation.z = hit ? 0 : .9 - ph * 1.1; ham.position.y = hit ? .17 : .5; sp.visible = hit; sp.scale.setScalar(1 + (ph - .8) * 8); };
  }
  if (i === 4) { // magnifier: the review of the exact commit
    const ring = K.glow(new THREE.TorusGeometry(.34, .045, 8, 36), col); ring.position.y = .14; g.add(ring);
    const rim = K.wire(new THREE.TorusGeometry(.4, .02, 4, 24), col, .6, false); rim.position.y = .14; g.add(rim);
    const lens = K.glow(new THREE.CircleGeometry(.32, 28), 0x9affdc, .14); lens.position.y = .14; g.add(lens);
    const hd = K.wire(new THREE.CylinderGeometry(.05, .065, .55, 6), col); hd.position.set(.36, -.3, 0); hd.rotation.z = .75; g.add(hd);
    const scan = K.glow(new THREE.BoxGeometry(.6, .014, .01), soft); scan.position.z = .01; g.add(scan);
    anim = (t, k) => { const y = Math.sin(t * (1.6 + k * 4)) * .28; scan.position.y = .14 + y; scan.scale.x = Math.sqrt(Math.max(0, .1 - y * y)) / .3; };
  }
  if (i === 5) { // wagon: the batch travels together
    const body = K.wire(new THREE.BoxGeometry(.95, .36, .5), col); body.position.y = .08; g.add(body);
    const ch = K.wire(new THREE.BoxGeometry(1.05, .06, .44), col); ch.position.y = -.13; g.add(ch);
    const wheels = []; for (const x of [-.3, .3]) for (const z of [-.25, .25]) { const w = K.wire(new THREE.CylinderGeometry(.12, .12, .05, 10), col); w.rotation.x = Math.PI / 2; w.position.set(x, -.22, z); g.add(w); wheels.push(w); }
    for (const x of [-.58, .58]) { const c = K.glow(new THREE.BoxGeometry(.08, .05, .05), soft); c.position.set(x, -.13, 0); g.add(c); }
    for (let k = 0; k < 3; k++) { const cd = K.glow(new THREE.BoxGeometry(.5, .025, .3), k === 2 ? soft : 0x7fe8c8); cd.position.y = .3 + k * .07; cd.rotation.y = (k - 1) * .12; g.add(cd); }
    for (const z of [-.2, .2]) { const r = K.glow(new THREE.BoxGeometry(1.5, .02, .03), 0x14634b); r.position.set(0, -.35, z); g.add(r); }
    anim = (t, k) => { wheels.forEach(w => w.rotation.y = t * (2 + k * 8)); body.position.y = .08 + Math.abs(Math.sin(t * 6)) * .01; };
  }
  if (i === 6) { // key: the human's yes
    const bow = K.glow(new THREE.TorusGeometry(.2, .045, 8, 28), col); bow.position.x = -.36; g.add(bow);
    const bow2 = K.wire(new THREE.TorusGeometry(.12, .015, 4, 20), soft, .8, false); bow2.position.x = -.36; g.add(bow2);
    const shaft = K.wire(new THREE.BoxGeometry(.66, .08, .08), col); shaft.position.x = .15; g.add(shaft);
    for (const [x, h] of [[.36, .16], [.44, .1], [.28, .08]]) { const t = K.wire(new THREE.BoxGeometry(.06, h, .08), col); t.position.set(x, -.04 - h / 2, 0); g.add(t); }
    const gem = K.glow(new THREE.OctahedronGeometry(.07, 0), soft); gem.position.x = -.36; g.add(gem);
    anim = (t, k) => { g.rotation.x = Math.sin(t * .8) * .3 + k * t * 4; gem.rotation.y = t * 2; };
  }
  if (i === 7) { // dish antenna: it is on the air
    const dish = new THREE.Group(); const pts = []; for (let r = 0; r <= .46; r += .046) pts.push([r, r * r * 1.1]);
    dish.add(K.wire(K.lathe(pts, 16), col, .9, false, 25)); dish.add(K.glow(K.lathe(pts, 16), col, .08));
    const feed = K.rod(new V(0, 0, 0), new V(0, .34, 0), .012, col); dish.add(feed);
    const fh = K.glow(new THREE.SphereGeometry(.04, 8, 6), soft); fh.position.y = .36; dish.add(fh);
    dish.position.y = .2; dish.rotation.x = -.6; g.add(dish);
    g.add(K.rod(new V(0, .18, 0), new V(0, -.4, 0), .03, col));
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2; g.add(K.rod(new V(0, -.3, 0), new V(Math.sin(a) * .3, -.6, Math.cos(a) * .3), .015, col)); }
    const waves = [0, 1, 2].map(k => { const w = K.glow(new THREE.TorusGeometry(.12, .008, 4, 28), soft, .8); dish.add(w); w.rotation.x = Math.PI / 2; return w; });
    anim = (t, k) => waves.forEach((w, j) => { const p = (t * (.5 + k) + j / 3) % 1; w.position.y = .36 + p * .5; w.scale.setScalar(1 + p * 2.2); w.material.opacity = (1 - p) * .8; });
  }
  if (i === 8) { // radar: the final check of what changed
    const disc = new THREE.Group(); disc.rotation.x = -Math.PI / 2 + .55; g.add(disc);
    for (const r of [.18, .34, .5]) disc.add(K.glow(new THREE.TorusGeometry(r, .01, 4, 40), col, .7));
    disc.add(K.glow(new THREE.BoxGeometry(1, .008, .008), col, .5)); const v = K.glow(new THREE.BoxGeometry(.008, 1, .008), col, .5); disc.add(v);
    const sweep = K.glow(new THREE.CircleGeometry(.5, 20, 0, .7), soft, .28); disc.add(sweep);
    const blips = [[.25, .2], [-.3, .1], [.1, -.38]].map(([x, y]) => { const b = K.glow(new THREE.SphereGeometry(.035, 8, 6), soft); b.position.set(x, y, .01); disc.add(b); return b; });
    const base = K.wire(new THREE.CylinderGeometry(.12, .2, .25, 6), col); base.position.y = -.42; g.add(base);
    anim = (t, k) => { sweep.rotation.z = -t * (1.4 + k * 5); blips.forEach((b, j) => b.visible = Math.sin(t * 3 + j * 2) > 0); };
  }
  g.userData.anim = anim; return g;
}

/* ---------------- launch modules (what each hand gives; about .6 units) ---------------- */
export const MODULES = ["missão", "planta", "estrutura", "motores e tanques", "escudo térmico", "acoplamento", "chave de ignição", "abastecimento", "check final"];
export function buildModule(i, K) {
  const g = new THREE.Group();
  if (i === 0) { // mission patch
    g.add(K.wire(new THREE.CylinderGeometry(.3, .3, .05, 24), AMB));
    const r = K.glow(new THREE.TorusGeometry(.24, .015, 4, 32), 0xffd2a8); r.rotation.x = Math.PI / 2; r.position.y = .03; g.add(r);
    const s = new THREE.Shape(); s.moveTo(0, .17); s.quadraticCurveTo(.07, .05, .06, -.08); s.lineTo(.1, -.14); s.lineTo(-.1, -.14); s.lineTo(-.06, -.08); s.quadraticCurveTo(-.07, .05, 0, .17);
    const rk = K.glow(new THREE.ShapeGeometry(s), 0xffd2a8); rk.rotation.x = -Math.PI / 2; rk.position.y = .035; g.add(rk);
    g.rotation.x = Math.PI / 2.4;
  }
  if (i === 1) { // holographic blueprint tablet
    g.add(K.wire(new THREE.BoxGeometry(.56, .38, .03), EM));
    const grid = new THREE.GridHelper(.5, 8, 0x1a7a5d, 0x1a7a5d); grid.rotation.x = Math.PI / 2; grid.position.z = .02; grid.scale.y = .66; g.add(grid);
    const holo = K.wire(K.lathe([[0, 0], [.05, 0], [.07, .05], [.07, .26], [.05, .3], [0, .38]], 8), 0xbfffe9, .9, false, 25); holo.position.set(0, .22, .05); g.add(holo);
  }
  if (i === 2) { // truss segment
    for (const y of [-.2, .2]) { const r = K.glow(new THREE.TorusGeometry(.24, .015, 4, 24), EM); r.rotation.x = Math.PI / 2; r.position.y = y; g.add(r); }
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2, b = (k + 1) / 6 * Math.PI * 2; g.add(K.rod(new V(Math.sin(a) * .24, -.2, Math.cos(a) * .24), new V(Math.sin(a) * .24, .2, Math.cos(a) * .24), .012, EM)); g.add(K.rod(new V(Math.sin(a) * .24, -.2, Math.cos(a) * .24), new V(Math.sin(b) * .24, .2, Math.cos(b) * .24), .007, 0x1a7a5d)); }
  }
  if (i === 3) { // engine bell with turbopump
    const bell = K.wire(K.lathe([[.06, .3], [.08, .22], [.1, .12], [.16, .02], [.24, -.12], [.3, -.26]], 14), EM, 1, true, 25); g.add(bell);
    const pump = K.wire(new THREE.CylinderGeometry(.09, .09, .14, 8), EM); pump.position.y = .36; g.add(pump);
    const pipe = K.tube([new V(.09, .36, 0), new V(.18, .3, 0), new V(.12, .16, 0)], .015, 0xbfffe9); g.add(pipe);
    const throat = K.glow(new THREE.TorusGeometry(.08, .012, 4, 16), AMB); throat.rotation.x = Math.PI / 2; throat.position.y = .22; g.add(throat);
  }
  if (i === 4) { // hexagonal heat-shield tiles
    g.add(K.wire(new THREE.CylinderGeometry(.32, .32, .06, 6), EM));
    for (let k = 0; k < 7; k++) { const a = k / 6 * Math.PI * 2, r = k === 6 ? 0 : .17; const h = K.glow(new THREE.CylinderGeometry(.075, .075, .02, 6), k % 2 ? 0x14634b : 0x1a8f6b); h.position.set(Math.sin(a) * r, .045, Math.cos(a) * r); g.add(h); }
    g.rotation.x = Math.PI / 2.6;
  }
  if (i === 5) { // coupling ring with clamps
    const r = K.wire(new THREE.CylinderGeometry(.3, .3, .1, 24, 1, true), EM, 1, false, 30); g.add(r);
    for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2; const c = K.wire(new THREE.BoxGeometry(.08, .18, .08), 0xbfffe9); c.position.set(Math.sin(a) * .31, 0, Math.cos(a) * .31); c.rotation.y = a; g.add(c); }
    const lock = K.glow(new THREE.TorusGeometry(.3, .01, 4, 32), 0xbfffe9); lock.rotation.x = Math.PI / 2; g.add(lock);
  }
  if (i === 6) { const key = buildSymbol(6, K, AMB); key.scale.setScalar(.6); g.add(key); g.userData.anim = key.userData.anim; }
  if (i === 7) { // fuel canister
    g.add(K.wire(new THREE.CylinderGeometry(.17, .17, .5, 12), EM));
    for (const y of [-.15, .15]) { const b = K.glow(new THREE.TorusGeometry(.175, .012, 4, 24), EM); b.rotation.x = Math.PI / 2; b.position.y = y; g.add(b); }
    const liq = K.glow(new THREE.CylinderGeometry(.14, .14, .36, 12), 0x2ee6ad, .45); liq.position.y = -.04; g.add(liq);
    const valve = K.wire(new THREE.CylinderGeometry(.05, .05, .1, 6), 0xbfffe9); valve.position.y = .3; g.add(valve);
    g.userData.anim = t => { liq.scale.y = .75 + Math.sin(t * 2) * .2; };
  }
  if (i === 8) { // scanner drone
    g.add(K.wire(new THREE.SphereGeometry(.14, 10, 8), EM));
    const eye = K.glow(new THREE.SphereGeometry(.05, 8, 6), 0xbfffe9); eye.position.z = .13; g.add(eye);
    const ring = K.glow(new THREE.TorusGeometry(.26, .012, 4, 32), EM); g.add(ring);
    for (const x of [-.24, .24]) { const p = K.wire(new THREE.CylinderGeometry(.08, .08, .02, 10), EM, .8, false); p.position.set(x, .12, 0); g.add(p); }
    g.userData.anim = t => { ring.rotation.x = t * 2; ring.rotation.y = t * 1.3; };
  }
  return g;
}

/* ---------------- the rocket, the pad, the tower and the bunker ---------------- */
export function buildRocket(K) {
  const site = new THREE.Group();
  const P = {}; // parts shown by each module
  // pad
  const pad = K.wire(new THREE.CylinderGeometry(2.2, 2.4, .35, 12), EM, .8); pad.position.y = .175; site.add(pad);
  const hazard = K.glow(new THREE.RingGeometry(1.5, 1.6, 48), AMB, .5); hazard.rotation.x = -Math.PI / 2; hazard.position.y = .36; site.add(hazard);
  const flameTrench = K.glow(new THREE.CircleGeometry(.8, 24), 0x0b2c22); flameTrench.rotation.x = -Math.PI / 2; flameTrench.position.y = .361; site.add(flameTrench);

  // tower with 9 status lights
  const tower = new THREE.Group(); tower.position.set(1.75, .35, -.55); site.add(tower);
  const TH = 7.9;
  for (const [x, z] of [[-.22, -.22], [.22, -.22], [-.22, .22], [.22, .22]]) tower.add(K.rod(new V(x, 0, z), new V(x, TH, z), .025, 0x1a7a5d));
  for (let y = .5; y < TH; y += .75) { for (const [a, b] of [[[-.22, -.22], [.22, .22]], [[.22, -.22], [-.22, .22]]]) tower.add(K.rod(new V(a[0], y, a[1]), new V(b[0], y + .7, b[1]), .008, 0x14493a)); const sq = K.glow(new THREE.TorusGeometry(.31, .008, 4, 4), 0x1a7a5d); sq.rotation.x = Math.PI / 2; sq.rotation.z = Math.PI / 4; sq.position.y = y; tower.add(sq); }
  const lights = []; for (let k = 0; k < 9; k++) { const l = K.glow(new THREE.SphereGeometry(.06, 8, 6), 0x2a3a35); l.position.set(-.3, .7 + k * .78, .3); tower.add(l); lights.push(l); }
  const arms = [3.0, 5.3].map(y => { const p = new THREE.Group(); p.position.set(-.22, y, 0); const a = K.wire(new THREE.BoxGeometry(1.1, .1, .14), EM, .8); a.position.x = -.55; p.add(a); tower.add(p); return p; });
  P.patch = buildModule(0, K); P.patch.scale.setScalar(1.6); P.patch.position.set(0, TH + .6, 0); P.patch.rotation.set(0, 0, 0); tower.add(P.patch);

  // rocket (origin at the pad top)
  const rocket = new THREE.Group(); rocket.position.y = .35; site.add(rocket);
  const prof = [[0, 0], [.3, 0], [.55, .6], [.55, 3.6], [.5, 3.6], [.5, 4.0], [.5, 5.6], [.52, 5.6], [.5, 6.1], [.42, 6.5], [.28, 6.85], [0, 7.1]];
  P.ghost = K.wire(K.lathe(prof, 18), 0x7fe8c8, .22, false, 1); rocket.add(P.ghost);
  // frame: ring frames and longerons
  P.frame = new THREE.Group(); rocket.add(P.frame);
  for (const y of [.6, 1.4, 2.2, 3.0, 3.6, 4.4, 5.0, 5.6]) { const r = K.glow(new THREE.TorusGeometry(y > 3.7 ? .5 : .55, .014, 4, 36), EM); r.rotation.x = Math.PI / 2; r.position.y = y; P.frame.add(r); }
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; P.frame.add(K.rod(new V(Math.sin(a) * .55, .6, Math.cos(a) * .55), new V(Math.sin(a) * .55, 3.6, Math.cos(a) * .55), .01, 0x1a8f6b)); P.frame.add(K.rod(new V(Math.sin(a) * .5, 4.0, Math.cos(a) * .5), new V(Math.sin(a) * .5, 5.6, Math.cos(a) * .5), .01, 0x1a8f6b)); }
  // stage 1: a modern reusable first stage (light body, dark interstage band), 9 engines, grid fins and folded landing legs
  const BODY = 0xd6fff1;
  P.stage1 = new THREE.Group(); rocket.add(P.stage1);
  const s1 = K.wire(new THREE.CylinderGeometry(.52, .52, 3.0, 28, 8, true), BODY, .85, true, 1); s1.position.y = 2.1; P.stage1.add(s1);
  const band = K.glow(new THREE.CylinderGeometry(.525, .525, .34, 28, 1, true), 0x0b2c22); band.position.y = 3.43; P.stage1.add(band);
  const stripe = K.glow(new THREE.CylinderGeometry(.53, .53, .05, 28, 1, true), EM); stripe.position.y = 1.1; P.stage1.add(stripe);
  const octaweb = K.wire(new THREE.CylinderGeometry(.5, .52, .18, 8), BODY, .9); octaweb.position.y = .56; P.stage1.add(octaweb);
  P.engines = [];
  const bell = () => K.wire(K.lathe([[.04, .46], [.055, .38], [.07, .3], [.11, .18], [.14, .06], [.16, 0]], 10), BODY, 1, true, 25);
  for (let k = 0; k < 9; k++) { const e = bell(); if (k === 8) e.position.set(0, 0, 0); else { const a = k / 8 * Math.PI * 2; e.position.set(Math.sin(a) * .3, 0, Math.cos(a) * .3); } P.stage1.add(e); P.engines.push(e); }
  P.fins = [];
  for (let k = 0; k < 4; k++) {
    const a = k / 4 * Math.PI * 2 + Math.PI / 4, pv = new THREE.Group(); pv.position.set(Math.sin(a) * .52, 3.3, Math.cos(a) * .52); pv.rotation.y = a; P.stage1.add(pv);
    const fin = new THREE.Group(); const gr = new THREE.GridHelper(.34, 4, BODY, BODY); gr.material.transparent = true; gr.material.opacity = .9; gr.rotation.x = Math.PI / 2; fin.add(gr);
    const fr = K.wire(new THREE.BoxGeometry(.36, .36, .02), BODY, 1, false); fin.add(fr); fin.position.set(0, .18, .03); pv.add(fin);
    pv.userData.fin = fin; pv.rotation.x = 0; P.fins.push(pv);
  }
  P.legs = [];
  for (let k = 0; k < 4; k++) {
    const a = k / 4 * Math.PI * 2, pv = new THREE.Group(); pv.position.set(Math.sin(a) * .5, .72, Math.cos(a) * .5); pv.rotation.y = a; P.stage1.add(pv);
    const leg = K.wire(new THREE.BoxGeometry(.09, 1.5, .06), BODY, 1); leg.position.y = .75; pv.add(leg);
    const foot = K.glow(new THREE.BoxGeometry(.16, .04, .12), EM); foot.position.y = 1.5; pv.add(foot);
    pv.rotation.x = -.06; P.legs.push(pv);   // folded against the body, pointing up; it opens down to land
  }
  // stage 2 (hangs above until the coupling)
  P.stage2 = new THREE.Group(); rocket.add(P.stage2);
  const s2 = K.wire(new THREE.CylinderGeometry(.5, .5, 1.6, 24, 4, true), EM, .9, true, 1); s2.position.y = 4.8; P.stage2.add(s2);
  const win = K.glow(new THREE.BoxGeometry(.2, .3, .02), 0xbfffe9); win.position.set(0, 5.1, .5); P.stage2.add(win);
  // shield: fairing nose with tile rings (rides on stage 2)
  P.shield = new THREE.Group(); P.stage2.add(P.shield);
  P.shield.add(K.wire(K.lathe([[.52, 5.6], [.5, 6.1], [.42, 6.5], [.28, 6.85], [0, 7.1]], 18), 0xbfffe9, .95, true, 1));
  for (const [y, r] of [[5.85, .51], [6.3, .46], [6.68, .36]]) { const t = K.glow(new THREE.TorusGeometry(r, .012, 4, 32), 0x7fe8c8); t.rotation.x = Math.PI / 2; t.position.y = y; P.shield.add(t); }
  const tip = K.glow(new THREE.SphereGeometry(.05, 8, 6), 0xbfffe9); tip.position.y = 7.12; P.shield.add(tip);
  // coupling: interstage ring and clamps
  P.coupler = new THREE.Group(); rocket.add(P.coupler);
  P.coupler.add(K.wire(new THREE.CylinderGeometry(.5, .55, .4, 24, 1, true), 0xbfffe9, .95, true, 1)); P.coupler.children[0].position.y = 3.8;
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; const c = K.glow(new THREE.BoxGeometry(.07, .26, .07), 0xbfffe9); c.position.set(Math.sin(a) * .54, 3.8, Math.cos(a) * .54); P.coupler.add(c); }
  // fuel: glowing level inside the tanks + lines from the tower
  P.fuel = new THREE.Group(); rocket.add(P.fuel);
  P.fuel1 = K.glow(new THREE.CylinderGeometry(.48, .48, 2.9, 20), 0x2ee6ad, .16); P.fuel1.geometry.translate(0, 1.45, 0); P.fuel1.position.y = .65; P.fuel.add(P.fuel1);
  P.fuel2 = K.glow(new THREE.CylinderGeometry(.43, .43, 1.5, 20), 0x2ee6ad, .16); P.fuel2.geometry.translate(0, .75, 0); P.fuel2.position.y = 4.05; P.fuel.add(P.fuel2);
  P.lines = new THREE.Group(); site.add(P.lines);
  for (const y of [1.8, 4.6]) P.lines.add(K.tube([new V(1.53, y + .35, -.55), new V(1.0, y + .1, -.35), new V(.56, y + .35, -.1)], .03, 0x2ee6ad));
  // check: a scanner ring that climbs the rocket
  P.scan = K.glow(new THREE.TorusGeometry(.8, .02, 4, 48), 0xbfffe9); P.scan.rotation.x = Math.PI / 2; rocket.add(P.scan);
  // flames (ignition)
  P.flames = new THREE.Group(); rocket.add(P.flames);
  const outer = K.glow(new THREE.ConeGeometry(.42, 2.2, 20, 1, true), AMB, .55); outer.rotation.x = Math.PI; outer.position.y = -1.1;
  const inner = K.glow(new THREE.ConeGeometry(.22, 1.3, 16, 1, true), 0xfff1d6, .85); inner.rotation.x = Math.PI; inner.position.y = -.65;
  P.flames.add(outer, inner); P.flames.userData = { outer, inner };

  // bunker (the vault): a dome with a console where the key goes
  const bunker = new THREE.Group(); bunker.position.set(-3.3, 0, 1.7); site.add(bunker);
  P.dome = K.wire(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), EM, .9); bunker.add(P.dome);
  const door = K.glow(new THREE.PlaneGeometry(.4, .5), 0x1a8f6b, .6); door.position.set(0, .25, 1.0); bunker.add(door);
  const consoleBox = K.wire(new THREE.BoxGeometry(.5, .3, .3), EM); consoleBox.position.set(.75, .15, .75); bunker.add(consoleBox);
  P.keyslot = new V(.75 - 3.3, .45, .75 + 1.7);
  P.keyIn = buildModule(6, K); P.keyIn.position.set(.75, .42, .75); P.keyIn.scale.setScalar(.8); bunker.add(P.keyIn);
  P.bunkerGlow = K.glow(new THREE.SphereGeometry(.6, 12, 8), EM, .1); P.bunkerGlow.position.y = .3; bunker.add(P.bunkerGlow);

  const API = {
    site, rocket, tower, arms, lights, bunker, P, TH,
    bunkerPos: new V(-3.3, 0, 1.7),
    installAt(i) { return [new V(1.75, TH + .9, -.55), new V(0, 4, 0), new V(0, 3, 0), new V(0, 1.2, 0), new V(0, 7, 0), new V(0, 4.1, 0), P.keyslot.clone(), new V(1.5, 3, -.5), new V(0, .7, 0)][i]; },
    reset() {
      P.patch.visible = false; P.ghost.visible = false; P.frame.visible = false; P.stage1.visible = false; P.stage2.visible = false; P.shield.visible = false;
      P.coupler.visible = false; P.fuel.visible = false; P.lines.visible = false; P.scan.visible = false; P.flames.visible = false; P.keyIn.visible = false;
      P.stage2.position.y = 1.6; P.fuel1.scale.y = .01; P.fuel2.scale.y = .01; rocket.position.y = .35; rocket.rotation.set(0, 0, 0);
      P.fins.forEach(f => f.rotation.x = 0); P.legs.forEach(l => l.rotation.x = -.06);
      P.dome.userData.line.material.color.setHex(EM); P.bunkerGlow.material.color.setHex(EM); P.bunkerGlow.material.opacity = .1;
      lights.forEach(l => l.material.color.setHex(0x2a3a35)); arms.forEach(a => a.rotation.y = 0);
    },
  };
  API.reset();
  return API;
}

/* ---------------- real launch-site tools (what each hand gives the octopus; about .5 units) ---------------- */
export const TOOLS = [
  { t: "bússola", power: "liga as setas do caminho até o próximo alvo" },
  { t: "prancheta de checklist", power: "abre o checklist das 9 etapas" },
  { t: "paquímetro", power: "o encaixe na plataforma fica exato: pega de mais longe e instala mais rápido" },
  { t: "chave de torque", power: "você carrega o módulo sem perder velocidade" },
  { t: "boroscópio", power: "mostra no holograma onde o próximo módulo encaixa" },
  { t: "rádio do comboio", power: "o comboio abre caminho: você anda 30% mais rápido" },
  { t: "chave de lançamento", power: "libera a ignição no fim" },
  { t: "medidor de combustível", power: "mostra o tanque no painel" },
  { t: "radar de rastreio", power: "liga o mini-mapa e a telemetria do voo" },
];
export function buildTool(i, K) {
  const g = new THREE.Group(); let anim = () => {};
  if (i === 0) { // compass: the direction
    g.add(K.wire(new THREE.CylinderGeometry(.22, .22, .06, 24), AMB));
    const rim = K.glow(new THREE.TorusGeometry(.22, .014, 4, 32), 0xffd2a8); rim.rotation.x = Math.PI / 2; rim.position.y = .035; g.add(rim);
    for (let k = 0; k < 4; k++) { const m = K.glow(new THREE.BoxGeometry(.02, .01, .07), 0xffd2a8); const a = k * Math.PI / 2; m.position.set(Math.sin(a) * .16, .04, Math.cos(a) * .16); m.rotation.y = a; g.add(m); }
    const needle = new THREE.Group(); needle.position.y = .05; g.add(needle);
    const n1 = K.glow(new THREE.ConeGeometry(.03, .16, 4), AMB); n1.rotation.x = Math.PI / 2; n1.position.z = .08; needle.add(n1);
    const n2 = K.glow(new THREE.ConeGeometry(.03, .14, 4), 0xd6fff1); n2.rotation.x = -Math.PI / 2; n2.position.z = -.07; needle.add(n2);
    const ring = K.glow(new THREE.TorusGeometry(.05, .012, 4, 16), 0xffd2a8); ring.position.set(0, .03, -.24); g.add(ring);
    g.userData.needle = needle;
    anim = (t, k, ang) => { needle.rotation.y = ang != null ? ang : Math.sin(t * .7) * .6; };
  }
  if (i === 1) { const c = buildSymbol(1, K, EM); c.scale.setScalar(.5); g.add(c); anim = c.userData.anim; }
  if (i === 2) { // caliper: the measure of the plan
    const beam = K.wire(new THREE.BoxGeometry(.62, .05, .02), EM); g.add(beam);
    const fixed = K.wire(new THREE.BoxGeometry(.035, .2, .02), EM); fixed.position.set(-.29, -.1, 0); g.add(fixed);
    const slide = new THREE.Group(); const sj = K.wire(new THREE.BoxGeometry(.035, .18, .022), 0xbfffe9); sj.position.y = -.09; const sb = K.wire(new THREE.BoxGeometry(.1, .07, .03), 0xbfffe9); slide.add(sj, sb); g.add(slide);
    for (let k = 0; k < 12; k++) { const tk = K.glow(new THREE.BoxGeometry(.004, k % 4 ? .018 : .03, .022), 0x7fe8c8); tk.position.set(-.25 + k * .045, .02, .006); g.add(tk); }
    const rod = K.rod(new V(.31, 0, 0), new V(.42, 0, 0), .006, EM); g.add(rod);
    anim = (t, k) => { slide.position.x = -.18 + (Math.sin(t * (1 + k * 4)) * .5 + .5) * .3; };
  }
  if (i === 3) { // torque wrench: to the spec
    g.add(K.rod(new V(-.32, 0, 0), new V(.22, 0, 0), .02, EM));
    const grip = K.wire(new THREE.CylinderGeometry(.035, .035, .16, 8), EM); grip.rotation.z = Math.PI / 2; grip.position.x = -.27; g.add(grip);
    const head = K.wire(new THREE.CylinderGeometry(.06, .06, .05, 12), EM); head.position.x = .26; g.add(head);
    const drive = K.glow(new THREE.BoxGeometry(.04, .07, .04), 0xbfffe9); drive.position.set(.26, -.05, 0); g.add(drive);
    const dial = K.glow(new THREE.TorusGeometry(.045, .01, 4, 20), AMB); dial.position.set(-.05, .045, 0); dial.rotation.x = Math.PI / 2; g.add(dial);
    const mark = K.glow(new THREE.BoxGeometry(.04, .006, .006), 0xffd2a8); mark.position.set(-.05, .05, 0); g.add(mark);
    anim = (t, k) => { mark.rotation.y = Math.sin(t * (1 + k * 5)) * 1.2; };
  }
  if (i === 4) { // borescope: the inspection camera
    const body = K.wire(new THREE.BoxGeometry(.16, .22, .05), EM); body.position.y = .05; g.add(body);
    const scr = K.glow(new THREE.PlaneGeometry(.12, .1), 0x9affdc, .5); scr.position.set(0, .08, .027); g.add(scr);
    const pts = []; for (let k = 0; k <= 24; k++) { const a = k / 24 * Math.PI * 3; pts.push(new V(Math.cos(a) * .12 + .1, -.06 - k * .008, Math.sin(a) * .12)); }
    g.add(K.tube(pts, .01, 0x1a8f6b));
    const tip = K.glow(new THREE.SphereGeometry(.022, 8, 6), 0xd6fff1); tip.position.copy(pts[pts.length - 1]); g.add(tip);
    anim = (t, k) => { scr.material.opacity = .35 + Math.abs(Math.sin(t * 3)) * .3 + k * .3; tip.scale.setScalar(1 + Math.sin(t * 6) * .3); };
  }
  if (i === 5) { // convoy radio
    g.add(K.wire(new THREE.BoxGeometry(.1, .24, .055), EM));
    const ant = K.rod(new V(.03, .12, 0), new V(.03, .3, 0), .008, EM); g.add(ant);
    const led = K.glow(new THREE.SphereGeometry(.014, 6, 4), AMB); led.position.set(-.03, .1, .03); g.add(led);
    for (let k = 0; k < 4; k++) { const s = K.glow(new THREE.BoxGeometry(.06, .006, .006), 0x7fe8c8); s.position.set(0, -.04 - k * .022, .03); g.add(s); }
    anim = (t, k) => { led.visible = Math.sin(t * (4 + k * 8)) > 0; };
  }
  if (i === 6) { const kk = buildSymbol(6, K, AMB); kk.scale.setScalar(.55); g.add(kk); anim = kk.userData.anim; }
  if (i === 7) { // fuel gauge
    g.add(K.wire(new THREE.CylinderGeometry(.15, .15, .04, 20), EM));
    const face = new THREE.Group(); face.rotation.x = Math.PI / 2; face.position.y = .025; g.add(face);
    const arcG = K.glow(new THREE.TorusGeometry(.11, .012, 4, 20, Math.PI * .9), EM); arcG.rotation.z = Math.PI * .55; face.add(arcG);
    const arcA = K.glow(new THREE.TorusGeometry(.11, .012, 4, 10, Math.PI * .35), AMB); arcA.rotation.z = Math.PI * .2; face.add(arcA);
    const needle = K.glow(new THREE.BoxGeometry(.1, .01, .01), 0xd6fff1); needle.geometry.translate(.05, 0, 0); face.add(needle);
    const stub = K.rod(new V(0, -.02, -.15), new V(0, -.02, -.24), .02, EM); g.add(stub);
    anim = (t, k, level) => { needle.rotation.z = Math.PI * (1.45 - (level != null ? level : .6 + Math.sin(t) * .2) * 1.25); };
  }
  if (i === 8) { // tracking radar
    const base = K.wire(new THREE.CylinderGeometry(.08, .12, .08, 8), EM); base.position.y = -.12; g.add(base);
    const turn = new THREE.Group(); g.add(turn);
    for (const x of [-.09, .09]) turn.add(K.rod(new V(x, -.08, 0), new V(x, .06, 0), .012, EM));
    const pts = []; for (let r = 0; r <= .22; r += .022) pts.push([r, r * r * 1.6]);
    const dish = new THREE.Group(); dish.add(K.wire(K.lathe(pts, 14), 0xbfffe9, .9, false, 25)); dish.add(K.glow(K.lathe(pts, 14), EM, .1));
    dish.add(K.rod(new V(0, 0, 0), new V(0, .16, 0), .006, EM)); const f = K.glow(new THREE.SphereGeometry(.02, 6, 4), 0xd6fff1); f.position.y = .17; dish.add(f);
    dish.position.y = .06; dish.rotation.x = -.7; turn.add(dish);
    anim = (t, k) => { turn.rotation.y = t * (.6 + k * 3); };
  }
  g.userData.anim = anim; return g;
}
