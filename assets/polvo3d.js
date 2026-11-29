// The octopus in 3D for the launch game.
// - Tools: each hand gives a real launch-site tool (TOOLS in pecas3d.js), worn on the belt, the head or a tentacle.
// - Suit: each stage adds one piece of an astronaut suit (SUIT, levels 1 to 9); at level 9 it wears the helmet.
// - Motion: it swims in pulses like a real octopus, and it reacts (hop, shake, cower, wave).
import * as THREE from "three";
import { makeKit, buildTool, TOOLS } from "./pecas3d.js";

const V = THREE.Vector3;
const EM = 0x1fbf8f, AMB = 0xe8743b, FILL = 0x060c0a;
export const GEAR = TOOLS;
export const SUIT = ["", "botas magnéticas", "cinto de ferramentas", "faixas refletivas", "colete do traje", "mochila de oxigênio", "gola de vedação", "computador de pulso", "luzes do traje", "capacete"];

export const gearSaved = () => { try { return Math.min(9, Number(localStorage.getItem("hm_gear") || 0)); } catch (e) { return 0; } };
export function gearSave(n) { try { if (n > gearSaved()) localStorage.setItem("hm_gear", String(n)); } catch (e) {} }

export function buildOctopus() {
  const K = makeKit();
  const fill = new THREE.MeshBasicMaterial({ color: FILL, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const line = (c, o = 1) => new THREE.LineBasicMaterial({ color: c, transparent: o < 1, opacity: o });

  const g = new THREE.Group();          // placed by the game
  const body = new THREE.Group(); g.add(body);   // reactions move this one
  const head = new THREE.Group(); head.position.y = .98; body.add(head);
  const shell = new THREE.Group(); shell.add(new THREE.Mesh(new THREE.SphereGeometry(.42, 12, 9), fill));
  const wireLo = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.SphereGeometry(.42, 12, 9)), line(EM, .9));
  const wireHi = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.SphereGeometry(.421, 18, 13)), line(0x6fffd0, .75)); wireHi.visible = false;
  shell.add(wireLo, wireHi); shell.scale.set(1, 1.18, 1); head.add(shell);
  const eyeM = new THREE.MeshBasicMaterial({ color: 0xffc9a8 });
  const eyes = [-.15, .15].map(x => { const e = new THREE.Mesh(new THREE.SphereGeometry(.075, 8, 6), eyeM); e.position.set(x, -.06, .37); head.add(e); return e; });
  const tents = [], tm = new THREE.MeshBasicMaterial({ color: 0x18a57b }), sg = new THREE.SphereGeometry(1, 6, 4);
  for (let k = 0; k < 8; k++) { const s = []; for (let j = 0; j < 7; j++) { const m = new THREE.Mesh(sg, tm); m.scale.setScalar(.1 - j * .011); body.add(m); s.push(m); } tents.push(s); }

  /* ---------- tools ---------- */
  const belt = K.glow(new THREE.TorusGeometry(.45, .022, 6, 36), 0x1a8f6b); belt.rotation.x = Math.PI / 2; belt.position.y = .56; body.add(belt);
  const buckle = K.glow(new THREE.BoxGeometry(.1, .07, .03), AMB); buckle.position.set(0, .56, .46); body.add(buckle);
  const gear = [];
  const put = (i, parent, pos, rot, sc) => { const t = buildTool(i, K); t.position.set(...pos); if (rot) t.rotation.set(...rot); t.scale.setScalar(sc); t.userData.s = sc; parent.add(t); gear[i] = t; return t; };
  put(0, body, [0, .74, .44], [Math.PI / 2 - .25, 0, 0], .5);
  put(1, body, [-.47, .45, .14], [0, -1.25, 0], .55);
  put(2, body, [.47, .42, .14], [0, 1.25, 0], .6);
  put(3, body, [0, 0, 0], null, .85);
  put(4, body, [-.34, .42, -.34], [0, -2.4, 0], .7);
  { const hs = new THREE.Group();
    const band = K.glow(new THREE.TorusGeometry(.47, .022, 6, 24, Math.PI), 0x1a8f6b); band.position.y = .05; hs.add(band);
    for (const x of [-.47, .47]) { const cup = K.wire(new THREE.CylinderGeometry(.09, .09, .07, 12), EM); cup.rotation.z = Math.PI / 2; cup.position.set(x, .02, 0); hs.add(cup); }
    hs.add(K.tube([new V(-.48, -.02, .04), new V(-.4, -.2, .26), new V(-.16, -.26, .4)], .012, EM));
    const mic = K.glow(new THREE.SphereGeometry(.035, 8, 6), AMB); mic.position.set(-.14, -.26, .41); hs.add(mic);
    hs.userData.s = 1; head.add(hs); gear[5] = hs; }
  put(6, body, [.24, .66, .43], [Math.PI / 2, 0, -.5], .3);
  put(7, body, [.34, .42, -.34], [0, 2.4, 0], .7);
  put(8, head, [0, .66, 0], null, .6);
  const lanyard = K.tube([new V(-.2, .9, .3), new V(0, .78, .44), new V(.24, .7, .43)], .008, 0x1a8f6b); body.add(lanyard);

  /* ---------- suit, one piece per stage ---------- */
  const suit = [];
  suit[1] = new THREE.Group(); const boots = []; for (let k = 0; k < 8; k++) { const b = K.glow(new THREE.SphereGeometry(.05, 8, 6), AMB); suit[1].add(b); boots.push(b); } body.add(suit[1]);
  suit[2] = new THREE.Group(); body.add(suit[2]); // the belt itself (shown with the belt)
  suit[3] = new THREE.Group(); const bands = []; for (let k = 0; k < 8; k++) { const b = K.glow(new THREE.SphereGeometry(.085, 8, 6), 0xd6fff1, .35); suit[3].add(b); bands.push(b); } body.add(suit[3]);
  suit[4] = new THREE.Group(); { const plate = K.wire(new THREE.SphereGeometry(.445, 14, 6, Math.PI * 1.15, Math.PI * .7, Math.PI * .55, Math.PI * .28), EM, 1, true, 20); suit[4].add(plate);
    const lamp = K.glow(new THREE.BoxGeometry(.12, .03, .02), 0xbfffe9); lamp.position.set(0, -.26, .4); suit[4].add(lamp); } head.add(suit[4]);
  suit[5] = new THREE.Group(); { const pk = K.wire(new THREE.BoxGeometry(.4, .4, .18), EM); suit[5].add(pk);
    for (const x of [-.11, .11]) { const tk = K.wire(new THREE.CylinderGeometry(.06, .06, .42, 10), 0xbfffe9); tk.position.set(x, 0, -.13); suit[5].add(tk); }
    const vent = K.glow(new THREE.BoxGeometry(.2, .03, .02), AMB); vent.position.set(0, -.15, -.1); suit[5].add(vent); suit[5].position.set(0, -.05, -.5); } head.add(suit[5]);
  suit[6] = new THREE.Group(); { const c = K.glow(new THREE.TorusGeometry(.36, .035, 6, 32), AMB); c.rotation.x = Math.PI / 2; c.position.y = -.44; suit[6].add(c); } head.add(suit[6]);
  suit[7] = new THREE.Group(); { const w = K.wire(new THREE.BoxGeometry(.14, .05, .1), EM); suit[7].add(w); const scr = K.glow(new THREE.PlaneGeometry(.1, .07), 0x9affdc, .8); scr.rotation.x = -Math.PI / 2; scr.position.y = .027; suit[7].add(scr); } body.add(suit[7]);
  suit[8] = new THREE.Group(); { for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; const d = K.glow(new THREE.SphereGeometry(.03, 6, 4), 0xd6fff1); d.position.set(Math.sin(a) * .41, -.2 + (k % 2) * .25, Math.cos(a) * .41); suit[8].add(d); } } head.add(suit[8]);
  suit[9] = new THREE.Group(); {
    suit[9].add(new THREE.Mesh(new THREE.SphereGeometry(.68, 18, 12), new THREE.MeshBasicMaterial({ color: EM, transparent: true, opacity: .07, depthWrite: false, side: THREE.DoubleSide })));
    suit[9].add(new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.SphereGeometry(.68, 12, 8)), line(EM, .22)));
    const rim = K.glow(new THREE.TorusGeometry(.52, .04, 6, 32), AMB); rim.rotation.x = Math.PI / 2; rim.position.y = -.42; suit[9].add(rim);
    const shine = K.glow(new THREE.TorusGeometry(.5, .012, 4, 20, 1.1), 0xffffff, .7); shine.position.set(0, .05, .2); shine.rotation.set(.3, .4, 2.2); suit[9].add(shine); } head.add(suit[9]);
  suit.forEach(x => { if (x) { x.visible = false; x.userData.s = 1; } });
  gear.forEach(x => { if (x) x.visible = false; }); belt.visible = buckle.visible = lanyard.visible = false;

  let wavePh = 0, swS = 0, thS = 0;
  let level = 0, tools = 0, blinkAt = 2 + Math.random() * 3, blinkT = -1, compassAngle = null, fuel = null;
  const pops = new Map(), look = { yaw: 0, pitch: 0 }, react = { hop: 0, shake: 0, cower: 0, wave: 0 };
  const pop = obj => pops.set(obj, 0);
  function refresh(animateNew) {
    for (let i = 0; i < 9; i++) { const on = i < tools; if (on && !gear[i].visible && animateNew) pop(gear[i]); gear[i].visible = on; }
    for (let i = 1; i <= 9; i++) { const on = i <= level; if (on && !suit[i].visible && animateNew) pop(suit[i]); suit[i].visible = on; }
    belt.visible = buckle.visible = level >= 2 || [1, 2, 4, 7].some(i => i < tools);
    lanyard.visible = tools > 0;
    wireHi.visible = level >= 4; wireLo.visible = level < 4;
    tm.color.setHex(level >= 8 ? 0x2ee6ad : level >= 3 ? 0x1fbf8f : 0x18a57b);
  }
  function setGear(n, animate = false) { tools = Math.min(9, n); refresh(animate); }
  function setLevel(n, animate = false) { level = Math.max(0, Math.min(9, n)); refresh(animate); }
  function setOutfit() {}
  function setLook(yaw, pitch) { look.yaw = yaw; look.pitch = pitch; }

  // speed: 0..1.5; thrust: 0..1 (the pulse of a swim stroke)
  function anim(t, dt, speed = 0, thrust = 0) {
    // smooth the inputs and integrate the wave phase, so a change of speed never makes the tentacles jump
    swS += (Math.min(1, speed) - swS) * Math.min(1, dt * 5); thS += (thrust - thS) * Math.min(1, dt * 9);
    const sw = swS; thrust = thS;
    wavePh += dt * (3 + sw * 3);
    const close = 1 - .32 * thrust * sw - .25 * react.cower;
    tents.forEach((s, k) => { const a = k * Math.PI / 4 + .39; s.forEach((m, j) => {
      const d = (.28 + j * .1) * close, wav = Math.sin(wavePh + j * .7 + k * 1.3) * (.03 + j * .012) * (1 - .5 * thrust);
      const trail = sw * j * .05 * (1 - thrust * .6);     // tentacles stream back while it swims
      let x = Math.sin(a) * d + Math.cos(a) * wav, y = .58 - j * .078 + Math.sin(t * 3 + j + k) * .02 + sw * j * .03 * thrust, z = Math.cos(a) * d - Math.sin(a) * wav - trail;
      if (k === 0 && react.wave > 0) { const up = Math.min(1, react.wave * 2); x = x * (1 - up) + (.35 + j * .02) * up; y = y * (1 - up) + (.75 + j * .1) * up; z = z * (1 - up) + (Math.sin(t * 12) * .06 * j) * up; }
      m.position.set(x, y, z); }); });
    // the body stretches on each stroke and sinks a little between strokes
    const stretch = 1 + .14 * thrust * sw;
    shell.scale.set(1 / Math.sqrt(stretch), 1.18 * stretch, 1 / Math.sqrt(stretch));
    head.position.y = .98 + Math.sin(t * 3) * .04 * (1 - sw) + .06 * thrust * sw;
    head.rotation.y += (look.yaw - head.rotation.y) * Math.min(1, dt * 6);
    head.rotation.x += ((look.pitch + sw * .25) - head.rotation.x) * Math.min(1, dt * 6);
    body.position.y = -.07 * sw * (1 - thrust) + Math.sin(Math.min(1, react.hop) * Math.PI) * .7;
    body.rotation.y = react.shake > 0 ? Math.sin(react.shake * 30) * .35 * react.shake : 0;
    body.rotation.z = react.hop > 0 ? (1 - react.hop) * Math.PI * 2 * 0 : 0;
    const cs = 1 - .15 * react.cower; body.scale.set(cs, cs * (1 - .08 * react.cower), cs);
    react.hop = Math.max(0, react.hop - dt * 1.8); react.shake = Math.max(0, react.shake - dt * 1.6); react.wave = Math.max(0, react.wave - dt * .35);
    // blink
    if (blinkT < 0 && t > blinkAt) blinkT = 0;
    if (blinkT >= 0) { blinkT += dt; const k = blinkT < .07 ? 1 - blinkT / .07 : Math.min(1, (blinkT - .07) / .08); eyes.forEach(e => e.scale.y = Math.max(.08, k)); if (blinkT > .15) { blinkT = -1; blinkAt = t + 2 + Math.random() * 4; eyes.forEach(e => e.scale.y = 1); } }
    // things that follow the tentacles
    if (gear[3].visible) { const tip = tents[1][4].position; gear[3].position.set(tip.x, tip.y + .05, tip.z); gear[3].rotation.set(0, -.6, .5 + Math.sin(t * 2) * .12); }
    if (suit[1].visible) boots.forEach((b, k) => b.position.copy(tents[k][6].position));
    if (suit[3].visible) bands.forEach((b, k) => { b.position.copy(tents[k][2].position); b.material.opacity = .25 + .2 * Math.sin(t * 4 + k); });
    if (suit[7].visible) { const p = tents[6][3].position; suit[7].position.set(p.x, p.y + .07, p.z); suit[7].rotation.y = -2.4; }
    for (let i = 0; i < 9; i++) if (gear[i].visible && gear[i].userData.anim) gear[i].userData.anim(t, 0, i === 0 ? compassAngle : i === 7 ? fuel : undefined);
    for (const [o, k0] of pops) { const k = Math.min(1, k0 + dt * 2.2); pops.set(o, k); const base = o.userData.s || 1, s = k < .7 ? (k / .7) * 1.4 : 1.4 - (k - .7) / .3 * .4; o.scale.setScalar(Math.max(.01, s * base)); if (k >= 1) { o.scale.setScalar(base); pops.delete(o); } }
  }
  return {
    group: g, head, setGear, setLevel, setOutfit, setLook, anim,
    setCompass(a) { compassAngle = a; }, setFuel(f) { fuel = f; },
    hop() { react.hop = 1; }, shake() { react.shake = 1; }, cower(on) { react.cower = on ? 1 : 0; }, wave() { react.wave = 1; },
    get level() { return level; },
  };
}
