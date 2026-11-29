// The octopus in 3D for the launch game. Each hand gives it a real launch-site tool (see TOOLS in pecas3d.js),
// worn on a tool belt, on the head or held by a tentacle. After the launch it gets the astronaut helmet.
import * as THREE from "three";
import { makeKit, buildTool, TOOLS } from "./pecas3d.js";

const V = THREE.Vector3;
const EM = 0x1fbf8f, AMB = 0xe8743b, FILL = 0x060c0a;
export const GEAR = TOOLS; // GEAR[i] is the tool of hand i

export const gearSaved = () => { try { return Math.min(9, Number(localStorage.getItem("hm_gear") || 0)); } catch (e) { return 0; } };
export function gearSave(n) { try { if (n > gearSaved()) localStorage.setItem("hm_gear", String(n)); } catch (e) {} }

export function buildOctopus() {
  const K = makeKit();
  const fill = new THREE.MeshBasicMaterial({ color: FILL, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const line = (c, o = 1) => new THREE.LineBasicMaterial({ color: c, transparent: o < 1, opacity: o });

  const g = new THREE.Group();
  const head = new THREE.Group(); head.position.y = .98; g.add(head);
  const headGeo = new THREE.SphereGeometry(.42, 12, 9);
  const shell = new THREE.Group(); shell.add(new THREE.Mesh(headGeo, fill), new THREE.LineSegments(new THREE.WireframeGeometry(headGeo), line(EM, .9)));
  shell.scale.set(1, 1.18, 1); head.add(shell);
  const eyeM = new THREE.MeshBasicMaterial({ color: 0xffc9a8 });
  const eyes = [-.15, .15].map(x => { const e = new THREE.Mesh(new THREE.SphereGeometry(.075, 8, 6), eyeM); e.position.set(x, -.06, .37); head.add(e); return e; });
  const tents = [], tm = new THREE.MeshBasicMaterial({ color: 0x18a57b }), sg = new THREE.SphereGeometry(1, 6, 4);
  for (let k = 0; k < 8; k++) { const s = []; for (let j = 0; j < 7; j++) { const m = new THREE.Mesh(sg, tm); m.scale.setScalar(.1 - j * .011); g.add(m); s.push(m); } tents.push(s); }

  /* ---------- the tools ---------- */
  const belt = K.glow(new THREE.TorusGeometry(.45, .022, 6, 36), 0x1a8f6b); belt.rotation.x = Math.PI / 2; belt.position.y = .56; g.add(belt);
  const buckle = K.glow(new THREE.BoxGeometry(.1, .07, .03), AMB); buckle.position.set(0, .56, .46); g.add(buckle);
  const gear = [];
  const put = (i, parent, pos, rot, sc) => { const t = buildTool(i, K); t.position.set(...pos); if (rot) t.rotation.set(...rot); t.scale.setScalar(sc); parent.add(t); gear[i] = t; return t; };
  put(0, g, [0, .74, .44], [Math.PI / 2 - .25, 0, 0], .5);              // compass, as a pendant
  put(1, g, [-.47, .45, .14], [0, -1.25, 0], .55);                       // clipboard, on the belt
  put(2, g, [.47, .42, .14], [0, 1.25, 0], .6);                          // caliper, on the belt
  put(3, g, [0, 0, 0], null, .85);                                       // torque wrench, held by a tentacle
  put(4, g, [-.34, .42, -.34], [0, -2.4, 0], .7);                        // borescope, on the belt
  // 5: convoy radio as a headset on the head (the bench shows the handheld radio)
  { const hs = new THREE.Group();
    const band = K.glow(new THREE.TorusGeometry(.47, .022, 6, 24, Math.PI), 0x1a8f6b); band.position.y = .05; hs.add(band);
    for (const x of [-.47, .47]) { const cup = K.wire(new THREE.CylinderGeometry(.09, .09, .07, 12), EM); cup.rotation.z = Math.PI / 2; cup.position.set(x, .02, 0); hs.add(cup); }
    hs.add(K.tube([new V(-.48, -.02, .04), new V(-.4, -.2, .26), new V(-.16, -.26, .4)], .012, EM));
    const mic = K.glow(new THREE.SphereGeometry(.035, 8, 6), AMB); mic.position.set(-.14, -.26, .41); hs.add(mic);
    head.add(hs); gear[5] = hs; }
  put(6, g, [.24, .66, .43], [Math.PI / 2, 0, -.5], .3);                // launch key, on a lanyard
  put(7, g, [.34, .42, -.34], [0, 2.4, 0], .7);                          // fuel gauge, on the belt
  put(8, head, [0, .66, 0], null, .6);                                   // tracking radar, on the head
  { // 9: astronaut helmet, after the launch
    const h = new THREE.Group();
    h.add(new THREE.Mesh(new THREE.SphereGeometry(.68, 18, 12), new THREE.MeshBasicMaterial({ color: EM, transparent: true, opacity: .07, depthWrite: false, side: THREE.DoubleSide })));
    h.add(new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.SphereGeometry(.68, 12, 8)), line(EM, .22)));
    const rim = K.glow(new THREE.TorusGeometry(.52, .04, 6, 32), AMB); rim.rotation.x = Math.PI / 2; rim.position.y = -.42; h.add(rim);
    head.add(h); gear[9] = h; }
  const lanyard = K.tube([new V(-.2, .9, .3), new V(0, .78, .44), new V(.24, .7, .43)], .008, 0x1a8f6b); g.add(lanyard);
  gear.forEach(x => { if (x) x.visible = false; }); belt.visible = buckle.visible = lanyard.visible = false;

  let shown = 0, blinkAt = 2 + Math.random() * 3, blinkT = -1, compassAngle = null, fuel = null;
  const pops = new Map(), look = { yaw: 0, pitch: 0 };
  function setOutfit(list, animate = false) {
    const want = new Set(list);
    for (let i = 0; i < gear.length; i++) {
      const on = want.has(i);
      if (on && !gear[i].visible && animate) pops.set(i, 0);
      gear[i].visible = on; if (!animate || !on) gear[i].scale.setScalar(gear[i].userData.s || gear[i].scale.x);
    }
    belt.visible = buckle.visible = [1, 2, 4, 7].some(i => want.has(i));
    lanyard.visible = want.has(0) || want.has(6);
  }
  gear.forEach(x => { if (x) x.userData.s = x.scale.x; });
  function setGear(n, animate = false) { const l = []; for (let i = 0; i < Math.min(9, n); i++) l.push(i); if (gear[9].visible) l.push(9); setOutfit(l, animate); shown = n; }
  function setLook(yaw, pitch) { look.yaw = yaw; look.pitch = pitch; }
  function anim(t, dt, speed = 0) {
    tents.forEach((s, k) => { const a = k * Math.PI / 4 + .39; s.forEach((m, j) => {
      const d = .28 + j * .1 + speed * j * .02, sw = Math.sin(t * (4 + speed * 5) + j * .7 + k * 1.3) * (.03 + j * .012);
      m.position.set(Math.sin(a) * d + Math.cos(a) * sw, .58 - j * .078 + Math.sin(t * 3 + j + k) * .02, Math.cos(a) * d - Math.sin(a) * sw); }); });
    head.position.y = .98 + Math.sin(t * 3) * .04;
    head.rotation.y += (look.yaw - head.rotation.y) * Math.min(1, dt * 6);
    head.rotation.x += (look.pitch - head.rotation.x) * Math.min(1, dt * 6);
    if (blinkT < 0 && t > blinkAt) blinkT = 0;
    if (blinkT >= 0) { blinkT += dt; const k = blinkT < .07 ? 1 - blinkT / .07 : Math.min(1, (blinkT - .07) / .08); eyes.forEach(e => e.scale.y = Math.max(.08, k)); if (blinkT > .15) { blinkT = -1; blinkAt = t + 2 + Math.random() * 4; eyes.forEach(e => e.scale.y = 1); } }
    if (gear[3].visible) { const tip = tents[1][4].position; gear[3].position.set(tip.x, tip.y + .05, tip.z); gear[3].rotation.set(0, -.6, .5 + Math.sin(t * 2) * .12); }
    for (let i = 0; i < 9; i++) if (gear[i].visible && gear[i].userData.anim) gear[i].userData.anim(t, 0, i === 0 ? compassAngle : i === 7 ? fuel : undefined);
    for (const [i, k0] of pops) { const k = Math.min(1, k0 + dt * 2.2); pops.set(i, k); const base = gear[i].userData.s, s = k < .7 ? (k / .7) * 1.4 : 1.4 - (k - .7) / .3 * .4; gear[i].scale.setScalar(Math.max(.01, s * base)); if (k >= 1) { gear[i].scale.setScalar(base); pops.delete(i); } }
  }
  return { group: g, head, setGear, setOutfit, setLook, anim, setCompass(a) { compassAngle = a; }, setFuel(f) { fuel = f; }, get gear() { return shown; } };
}

