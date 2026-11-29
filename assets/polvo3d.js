// The octopus in 3D: one model for the forge and for the site guide. It wears the gear that each hand gives.
import * as THREE from "three";

const EM = 0x1fbf8f, AMB = 0xe8743b, FILL = 0x060c0a;

// gear[i] is given by hand i (FLOW order). Hand 0 gives the raw piece, not gear.
export const GEAR = [
  null,
  { t: "crachá do produto" },
  { t: "óculos de planta" },
  { t: "martelo da forja" },
  { t: "lente da revisão" },
  { t: "mochila do trem" },
  { t: "capa âmbar do sim" },
  { t: "antena da produção" },
  { t: "coroa de luz" },
  { t: "capacete de astronauta" },
];

export const gearSaved = () => { try { return Math.min(9, Number(localStorage.getItem("hm_gear") || 0)); } catch (e) { return 0; } };
export function gearSave(n) {
  try { if (n > gearSaved()) localStorage.setItem("hm_gear", String(n)); } catch (e) {}
  dispatchEvent(new CustomEvent("hm-gear", { detail: gearSaved() }));
}

export function buildOctopus() {
  const fill = new THREE.MeshBasicMaterial({ color: FILL, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const line = (c, o = 1) => new THREE.LineBasicMaterial({ color: c, transparent: o < 1, opacity: o });
  const wire = (geo, c, o = 1, f = true) => { const g = new THREE.Group(); if (f) g.add(new THREE.Mesh(geo, fill)); g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 15), line(c, o))); return g; };
  const glow = (geo, c, o) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, transparent: o != null, opacity: o == null ? 1 : o, side: THREE.DoubleSide, depthWrite: o == null }));

  const g = new THREE.Group();
  const head = new THREE.Group(); head.position.y = .98; g.add(head);
  const headGeo = new THREE.SphereGeometry(.42, 12, 9);
  const shell = new THREE.Group(); shell.add(new THREE.Mesh(headGeo, fill), new THREE.LineSegments(new THREE.WireframeGeometry(headGeo), line(EM, .9)));
  shell.scale.set(1, 1.18, 1); head.add(shell);
  const eyeM = new THREE.MeshBasicMaterial({ color: 0xffc9a8 });
  const eyes = [-.15, .15].map(x => { const e = new THREE.Mesh(new THREE.SphereGeometry(.075, 8, 6), eyeM); e.position.set(x, -.06, .37); head.add(e); return e; });

  const tents = [], tm = new THREE.MeshBasicMaterial({ color: 0x18a57b }), sg = new THREE.SphereGeometry(1, 6, 4);
  for (let k = 0; k < 8; k++) { const s = []; for (let j = 0; j < 7; j++) { const m = new THREE.Mesh(sg, tm); m.scale.setScalar(.1 - j * .011); g.add(m); s.push(m); } tents.push(s); }

  /* ---------- gear ---------- */
  const gear = [];
  { // 1 badge
    const b = new THREE.Group(); b.add(wire(new THREE.BoxGeometry(.26, .16, .02), EM));
    const s = glow(new THREE.BoxGeometry(.17, .028, .026), 0xbfffe9); s.position.set(0, .025, .012); b.add(s);
    const s2 = glow(new THREE.BoxGeometry(.1, .02, .026), EM); s2.position.set(-.035, -.03, .012); b.add(s2);
    b.position.set(0, .7, .42); b.rotation.x = -.3; g.add(b); gear[1] = b;
  }
  { // 2 glasses (on the head)
    const gl = new THREE.Group();
    for (const x of [-.15, .15]) { const r = glow(new THREE.TorusGeometry(.105, .018, 6, 20), 0x7fe8c8); r.position.set(x, -.06, .44); gl.add(r); }
    const br = glow(new THREE.BoxGeometry(.1, .016, .016), 0x7fe8c8); br.position.set(0, -.03, .45); gl.add(br);
    head.add(gl); gear[2] = gl;
  }
  { // 3 hammer (held by one tentacle)
    const h = new THREE.Group();
    const hd = wire(new THREE.CylinderGeometry(.025, .025, .44, 5), EM); hd.position.y = .22; h.add(hd);
    const hh = wire(new THREE.BoxGeometry(.22, .12, .12), AMB); hh.position.y = .46; h.add(hh);
    g.add(h); gear[3] = h;
  }
  { // 4 review lens (orbits the head)
    const l = new THREE.Group(); l.add(glow(new THREE.TorusGeometry(.12, .02, 6, 24), EM)); l.add(glow(new THREE.CircleGeometry(.1, 20), 0x9affdc, .3));
    g.add(l); gear[4] = l;
  }
  { // 5 backpack
    const p = new THREE.Group(); p.add(wire(new THREE.BoxGeometry(.42, .38, .22), EM));
    const lamp = glow(new THREE.SphereGeometry(.045, 8, 6), 0xbfffe9); lamp.position.set(.13, .22, 0); p.add(lamp);
    for (const x of [-.12, .12]) { const st = glow(new THREE.BoxGeometry(.035, .4, .02), EM); st.position.set(x, 0, .13); p.add(st); }
    p.position.set(0, .98, -.52); g.add(p); gear[5] = p;
  }
  // 6 cape: the geometry waves, so it is a mesh with a wireframe twin
  const capeGeo = new THREE.PlaneGeometry(.95, .9, 6, 6);
  const capeBase = Float32Array.from(capeGeo.attributes.position.array);
  { const c = new THREE.Group();
    c.add(new THREE.Mesh(capeGeo, new THREE.MeshBasicMaterial({ color: AMB, transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false })));
    c.add(new THREE.Mesh(capeGeo, new THREE.MeshBasicMaterial({ color: AMB, wireframe: true, transparent: true, opacity: .85 })));
    c.position.set(0, .68, -.4); c.rotation.x = .18; g.add(c); gear[6] = c; }
  let antTip;
  { // 7 antenna (on the head)
    const a = new THREE.Group(); const s = wire(new THREE.CylinderGeometry(.015, .02, .3, 5), EM, 1, false); s.position.y = .62; a.add(s);
    antTip = glow(new THREE.SphereGeometry(.05, 8, 6), 0xbfffe9); antTip.position.y = .8; a.add(antTip);
    head.add(a); gear[7] = a; }
  { // 8 crown of light (on the head)
    const cr = new THREE.Group();
    for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; const sp = glow(new THREE.ConeGeometry(.045, .16, 4), 0xd6fff1); sp.position.set(Math.sin(a) * .24, .5, Math.cos(a) * .24); cr.add(sp); }
    const halo = glow(new THREE.TorusGeometry(.3, .012, 6, 40), 0xd6fff1); halo.rotation.x = Math.PI / 2; halo.position.y = .66; cr.add(halo);
    head.add(cr); gear[8] = cr; }
  { // 9 astronaut helmet: a glass bubble around the head
    const h = new THREE.Group();
    const bub = new THREE.SphereGeometry(.66, 18, 12);
    h.add(new THREE.Mesh(bub, new THREE.MeshBasicMaterial({ color: EM, transparent: true, opacity: .07, depthWrite: false, side: THREE.DoubleSide })));
    h.add(new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.SphereGeometry(.66, 12, 8)), line(EM, .22)));
    const rim = glow(new THREE.TorusGeometry(.5, .04, 6, 32), AMB); rim.rotation.x = Math.PI / 2; rim.position.y = -.42; h.add(rim);
    const shine = glow(new THREE.TorusGeometry(.5, .012, 4, 20, 1.1), 0xffffff, .7); shine.position.set(0, .05, .2); shine.rotation.set(.3, .4, 2.2); h.add(shine);
    head.add(h); gear[9] = h; }
  gear.forEach(x => { if (x) x.visible = false; });

  let shown = 0, blinkAt = 2 + Math.random() * 3, blinkT = -1;
  const pops = new Map(), look = { yaw: 0, pitch: 0 };
  function setOutfit(list, animate = false) {
    const want = new Set(list);
    for (let i = 1; i < gear.length; i++) {
      const on = want.has(i);
      if (on && !gear[i].visible && animate) pops.set(i, 0);
      gear[i].visible = on; if (!animate || !on) gear[i].scale.setScalar(1);
      if (on && animate && pops.has(i)) gear[i].scale.setScalar(.01);
    }
  }
  function setGear(n, animate = false) {
    for (let i = 1; i < 9; i++) {
      const on = i < n;
      if (on && !gear[i].visible && animate) pops.set(i, 0);
      gear[i].visible = on; if (!animate || !on) gear[i].scale.setScalar(1);
      if (on && animate && pops.has(i)) gear[i].scale.setScalar(.01);
    }
    shown = n;
  }
  function setLook(yaw, pitch) { look.yaw = yaw; look.pitch = pitch; }
  function anim(t, dt, speed = 0) {
    tents.forEach((s, k) => { const a = k * Math.PI / 4 + .39; s.forEach((m, j) => {
      const d = .28 + j * .1 + speed * j * .02, sw = Math.sin(t * (4 + speed * 5) + j * .7 + k * 1.3) * (.03 + j * .012);
      m.position.set(Math.sin(a) * d + Math.cos(a) * sw, .58 - j * .078 + Math.sin(t * 3 + j + k) * .02, Math.cos(a) * d - Math.sin(a) * sw); }); });
    head.position.y = .98 + Math.sin(t * 3) * .04;
    head.rotation.y += (look.yaw - head.rotation.y) * Math.min(1, dt * 6);
    head.rotation.x += (look.pitch - head.rotation.x) * Math.min(1, dt * 6);
    // blink
    if (blinkT < 0 && t > blinkAt) blinkT = 0;
    if (blinkT >= 0) { blinkT += dt; const k = blinkT < .07 ? 1 - blinkT / .07 : Math.min(1, (blinkT - .07) / .08); eyes.forEach(e => e.scale.y = Math.max(.08, k)); if (blinkT > .15) { blinkT = -1; blinkAt = t + 2 + Math.random() * 4; eyes.forEach(e => e.scale.y = 1); } }
    // hammer in tentacle 1
    if (gear[3].visible) { const tip = tents[1][4].position; gear[3].position.set(tip.x, tip.y, tip.z); gear[3].rotation.set(.4 + Math.sin(t * 2) * .15, 0, -.5); }
    if (gear[4].visible) { const a = t * .9; gear[4].position.set(Math.sin(a) * .62, 1.12 + Math.sin(t * 2) * .05, Math.cos(a) * .62); gear[4].lookAt(0, 1.1, 0); }
    if (gear[6].visible) { const p = capeGeo.attributes.position; for (let i = 0; i < p.count; i++) { const y = capeBase[i * 3 + 1], x = capeBase[i * 3], dn = (.45 - y) / .9; p.setZ(i, Math.sin(t * 3 + x * 4 + y * 3) * .06 * dn - dn * (.08 + speed * .12)); } p.needsUpdate = true; }
    if (gear[7].visible) antTip.visible = Math.sin(t * 4) > -.4;
    if (gear[8].visible) gear[8].rotation.y = t * .6;
    for (const [i, k0] of pops) { const k = Math.min(1, k0 + dt * 2.2); pops.set(i, k); const s = k < .7 ? (k / .7) * 1.35 : 1.35 - (k - .7) / .3 * .35; gear[i].scale.setScalar(Math.max(.01, s)); if (k >= 1) { gear[i].scale.setScalar(1); pops.delete(i); } }
  }
  return { group: g, head, setGear, setOutfit, setLook, anim, get gear() { return shown; } };
}
