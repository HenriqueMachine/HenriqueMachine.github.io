// The launch: the octopus takes each hand's module to the pad, the rocket grows in layers, the human holds the
// ignition, and at lift-off the rocket breaks out of the scene and flies over the whole site.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { buildOctopus, GEAR, gearSave, SUIT } from "./polvo3d.js";
import { makeKit, buildTool, buildModule, buildRocket, MODULES, TOOLS } from "./pecas3d.js";

const V = THREE.Vector3;
const EM = 0x1fbf8f, AMB = 0xe8743b, INK = 0x050607, DIM = 0x123d31, MID = 0x1a7a5d;
const R = 8.5, N = 9, SPEED = 4.6;

// each hand: what it does in the real team, and what its module is in the rocket (the tool is TOOLS[i])
const CARD = [
  { time: "Você decide o quê e por quê. É uma das duas vezes em que a atenção humana entra.", rocket: "A missão: o emblema que diz o que vai subir, e por quê." },
  { time: "Transforma o pedido num card: o problema com o dado que prova, o aceite, os testes e um dono.", rocket: "A planta: o holograma do foguete inteiro, antes da primeira peça." },
  { time: "Decide o como: quebra o card em tickets e diz o que bloqueia o quê.", rocket: "A estrutura: o esqueleto onde cada peça vai encaixar." },
  { time: "Escrevem o código, teste primeiro, cada um na sua cópia isolada do repositório.", rocket: "Motores e tanques: o corpo que vai subir." },
  { time: "Aprova o commit exato. Ninguém aprova o próprio código.", rocket: "O escudo térmico: só sobe o que foi inspecionado." },
  { time: "O que foi aprovado viaja junto, com uma verificação inteira por lote.", rocket: "O acoplamento: os estágios sobem juntos, travados." },
  { time: "Você lê o que pode quebrar e dá o sim. Uma janela por dia para subir.", rocket: "A chave de ignição. Ela fica no bunker, com o cofre." },
  { time: "Sobe para produção com a novidade desligada até estar pronta.", rocket: "O abastecimento: tudo no lugar, motor ainda desligado." },
  { time: "Alguém confere em produção só o que mudou.", rocket: "O check final: as 9 luzes da torre acesas." },
];
const ease = k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
const lerpAngle = (a, b, k) => { const d = ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return a + d * k; };

function softTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d");
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(.4, "rgba(255,255,255,.45)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t;
}

export function mountLaunch(root, { FLOW, VAULT, LINKEDIN, reduce = false, onOrbit }) {
  const probe = document.createElement("canvas");
  if (!(probe.getContext("webgl2") || probe.getContext("webgl"))) {
    root.innerHTML = `<p class="muted">Este navegador não tem WebGL, então o lançamento em 3D não roda aqui. O fluxo animado conta a mesma história: digite <b>/fluxo</b>.</p>`;
    return () => {};
  }
  const pad = i => String(i).padStart(2, "0");
  root.innerHTML = `<div class="fg-wrap"><div class="fg" id="fg"></div>
    <div class="fg-top"><span class="fg-dots" id="fgdots"></span><span class="fg-lv" id="fglv">nv 0</span><span class="fg-step" id="fghud"></span><button type="button" class="fg-auto" id="fgauto" title="assistir: o polvo joga sozinho (P)">▶ assistir</button><span class="fg-fuel" id="fgfuel"></span><span class="fg-timer" id="fgtimer"></span><button type="button" class="fg-fs" title="tela cheia (F)" aria-label="tela cheia">⛶</button></div>
    <div class="fg-check" id="fgcheck"></div><div class="fg-help" id="fghelp">wasd/setas: andar · clique ou toque: ir · arraste: girar · R: recomeça · F: tela cheia</div>
    <div class="fg-labels" id="fglab"></div><div class="fg-count" id="fgcount"></div><div class="fg-edge" id="fgedge"></div><canvas class="fg-mini" id="fgmini" width="300" height="300"></canvas>
    <div class="fg-ret" id="fgret"><i></i><i></i><span></span></div><div class="fg-track" id="fgtrack"><i></i><span></span></div><div class="fg-read" id="fgread"></div>
    <div class="fg-panel open" id="fgpanel"><button type="button" class="fg-ph" id="fgph"><span id="fgpt"></span><span class="chev">▾</span></button><div class="fg-pb" id="fgpb"></div></div></div>`;
  const wrap = root.querySelector("#fg"), hud = root.querySelector("#fghud"), panelEl = root.querySelector("#fgpanel"), labLayer = root.querySelector("#fglab"), countEl = root.querySelector("#fgcount");
  const wrapBox = root.querySelector(".fg-wrap"), timerEl = root.querySelector("#fgtimer"), edgeEl = root.querySelector("#fgedge"), mini = root.querySelector("#fgmini");
  const retEl = root.querySelector("#fgret"), trackEl = root.querySelector("#fgtrack"), readEl = root.querySelector("#fgread"), lvEl = root.querySelector("#fglv"), autoBtn = root.querySelector("#fgauto"), dotsEl = root.querySelector("#fgdots"), fuelEl = root.querySelector("#fgfuel"), checkEl = root.querySelector("#fgcheck"), helpEl = root.querySelector("#fghelp"), pbEl = root.querySelector("#fgpb"), ptEl = root.querySelector("#fgpt");
  root.querySelector("#fgph").addEventListener("click", () => panelEl.classList.toggle("open"));
  let helpSeen = false; try { helpSeen = localStorage.getItem("hm_help") === "1"; } catch (e) {}
  if (helpSeen) helpEl.hidden = true;
  const hideHelp = () => { if (helpEl.hidden) return; helpEl.classList.add("out"); setTimeout(() => { helpEl.hidden = true; }, 600); try { localStorage.setItem("hm_help", "1"); } catch (e) {} };
  setTimeout(hideHelp, 9000);
  const fmtT = s => `${String(Math.floor(s / 60)).padStart(2, "0")}:${(s % 60).toFixed(1).padStart(4, "0")}`;
  const bestGet = () => { try { return Number(localStorage.getItem("hm_best") || 0); } catch (e) { return 0; } };
  const small = matchMedia("(max-width: 820px)").matches;

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2)); renderer.setClearColor(INK, 1);
  wrap.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(INK, .036);
  const camera = new THREE.PerspectiveCamera(38, 1, .1, 400);
  const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .7, .22, .25); composer.addPass(bloom); composer.addPass(new OutputPass());
  const K = makeKit(), soft = softTexture();

  /* ---------- world ---------- */
  const grid = new THREE.GridHelper(80, 80, 0x0f3a2e, 0x0a1f19); grid.material.transparent = true; grid.material.opacity = .16; scene.add(grid);
  const starN = 700, sp = new Float32Array(starN * 3);
  for (let i = 0; i < starN; i++) { const u = Math.random() * .9 + .1, a = Math.random() * Math.PI * 2, r = 120; sp[i * 3] = Math.cos(a) * Math.sqrt(1 - u * u) * r; sp[i * 3 + 1] = u * r; sp[i * 3 + 2] = Math.sin(a) * Math.sqrt(1 - u * u) * r; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: .7, color: 0xd6fff1, map: soft, transparent: true, depthWrite: false, fog: false, opacity: 0 })); scene.add(stars);

  const RK = buildRocket(K); scene.add(RK.site);
  const P = RK.P;

  // path between the hands
  const angle = i => i * Math.PI * 2 / N;
  const segs = [];
  for (let i = 0; i < N; i++) { const pts = []; for (let k = 0; k <= 20; k++) { const a = angle(i) + angle(1) * k / 20; pts.push(new V(Math.sin(a) * R, .03, Math.cos(a) * R)); } const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: DIM })); scene.add(l); segs.push(l); }

  /* ---------- hands ---------- */
  function buildHand(i) {
    const f = FLOW[i], col = f.h ? AMB : EM, th = angle(i);
    const pos = new V(Math.sin(th) * R, 0, Math.cos(th) * R);
    const g = new THREE.Group(); g.position.copy(pos); g.rotation.y = Math.atan2(-pos.x, -pos.z); scene.add(g);
    const ped = K.wire(new THREE.CylinderGeometry(.7, .82, .3, 8), col, .8); ped.position.y = .15; g.add(ped);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.36, 48), new THREE.MeshBasicMaterial({ color: DIM, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = .02; g.add(ring);
    const agent = new THREE.Group(); agent.position.y = .3; g.add(agent);
    const body = K.wire(f.h ? new THREE.CylinderGeometry(.24, .38, .95, 6) : new THREE.CylinderGeometry(.3, .4, .95, 8), col); body.position.y = .5; agent.add(body);
    const head = new THREE.Group(); head.position.y = 1.25; agent.add(head);
    if (f.h) { head.add(K.wire(new THREE.SphereGeometry(.27, 8, 6), col)); for (const x of [-.1, .1]) { const e = K.glow(new THREE.SphereGeometry(.045, 6, 4), 0xffd2b8); e.position.set(x, .03, .24); head.add(e); } }
    else { head.add(K.wire(new THREE.BoxGeometry(.48, .38, .44), col)); const v = K.glow(new THREE.BoxGeometry(.36, .07, .02), 0xbfffe9); v.position.set(0, .02, .23); head.add(v); const tip = K.glow(new THREE.SphereGeometry(.04, 6, 4), col); tip.position.y = .42; head.add(tip, K.rod(new V(0, .19, 0), new V(0, .4, 0), .012, col)); }
    const armGeo = new THREE.BoxGeometry(.1, .55, .1);
    const armL = new THREE.Group(); armL.position.set(-.42, .92, 0); const al = K.wire(armGeo, col); al.position.y = -.27; armL.add(al);
    const armR = new THREE.Group(); armR.position.set(.42, .92, 0); const ar = K.wire(armGeo, col); ar.position.y = -.27; armR.add(ar);
    if (i === 3) { const h1 = K.wire(new THREE.CylinderGeometry(.025, .025, .45, 5), col); h1.position.set(0, -.55, .18); h1.rotation.x = Math.PI / 2; const h2 = K.wire(new THREE.BoxGeometry(.16, .14, .24), AMB); h2.position.set(0, -.55, .42); armR.add(h1, h2); }
    agent.add(armL, armR);
    const sym = buildTool(i, K); sym.scale.setScalar(1.25); sym.position.set(1.25, 1.2, 0); g.add(sym);
    const toC = pos.clone().multiplyScalar(-1).normalize();
    const lab = document.createElement("div"); lab.className = "fg-lab" + (f.h ? " h" : ""); labLayer.appendChild(lab);
    return { i, f, col, pos, g, agent, head, armR, ring, sym, lab, active: 0,
      work: pos.clone().addScaledVector(toC, 1.05).setY(1.4), stand: pos.clone().addScaledVector(toC, 1.1) };
  }
  const hands = FLOW.map((_, i) => buildHand(i));
  const padLab = document.createElement("div"); padLab.className = "fg-lab v"; padLab.textContent = "plataforma"; labLayer.appendChild(padLab);
  const bunLab = document.createElement("div"); bunLab.className = "fg-lab v"; bunLab.textContent = "bunker · cofre"; labLayer.appendChild(bunLab);

  /* ---------- octopus ---------- */
  const O = buildOctopus(); const oct = O.group; oct.scale.setScalar(1.3); scene.add(oct);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.MeshBasicMaterial({ map: soft, color: EM, transparent: true, opacity: .22, depthWrite: false, blending: THREE.AdditiveBlending }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = .04; scene.add(shadow);
  const BN = 48, bPos = new Float32Array(BN * 3); for (let i = 0; i < BN; i++) bPos[i * 3 + 1] = -9999;
  const bGeo = new THREE.BufferGeometry(); bGeo.setAttribute("position", new THREE.BufferAttribute(bPos, 3));
  const bubbles = new THREE.Points(bGeo, new THREE.PointsMaterial({ size: .13, map: soft, color: 0x9affdc, transparent: true, opacity: .75, depthWrite: false, blending: THREE.AdditiveBlending })); bubbles.frustumCulled = false; scene.add(bubbles);
  let bHead = 0, bAcc = 0;
  const chevShape = new THREE.Shape(); chevShape.moveTo(-.3, -.05); chevShape.lineTo(0, .25); chevShape.lineTo(.3, -.05); chevShape.lineTo(.17, -.05); chevShape.lineTo(0, .12); chevShape.lineTo(-.17, -.05); chevShape.closePath();
  const chevGeo = new THREE.ShapeGeometry(chevShape);
  const chevrons = [0, 1, 2, 3].map(() => { const g = new THREE.Group(); const m = new THREE.Mesh(chevGeo, new THREE.MeshBasicMaterial({ color: EM, transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; g.add(m); g.userData.m = m; scene.add(g); return g; });

  /* ---------- the assembly crew: a tower crane and two welding drones ---------- */
  const crane = new THREE.Group(); crane.position.set(1.75, RK.TH + .5, -.55); scene.add(crane);
  const jib = K.wire(new THREE.BoxGeometry(3.6, .12, .14), EM, .8); jib.position.x = -1.55; crane.add(jib);
  const cw = K.wire(new THREE.BoxGeometry(.5, .3, .3), EM, .8); cw.position.x = .45; crane.add(cw);
  const cabin = K.glow(new THREE.BoxGeometry(.16, .12, .16), AMB); cabin.position.set(0, -.12, .12); crane.add(cabin);
  const trolley = K.wire(new THREE.BoxGeometry(.22, .1, .22), 0xbfffe9); trolley.position.y = -.1; crane.add(trolley);
  const cableGeo = new THREE.BufferGeometry().setFromPoints([new V(), new V(0, -1, 0)]);
  const cable = new THREE.Line(cableGeo, new THREE.LineBasicMaterial({ color: 0x7fe8c8 })); scene.add(cable);
  const hook = new THREE.Group(); hook.add(K.glow(new THREE.TorusGeometry(.09, .022, 6, 16, Math.PI * 1.4), AMB)); hook.add(K.wire(new THREE.BoxGeometry(.12, .1, .08), EM)); hook.children[1].position.y = .12; scene.add(hook);
  const cranePark = new V(.2, 6.5, .9);
  const craneT = cranePark.clone(); // where the hook goes
  function craneUpdate(dt) {
    const p = crane.position, dx = craneT.x - p.x, dz = craneT.z - p.z, hd = Math.min(3.3, Math.hypot(dx, dz));
    crane.rotation.y = lerpAngle(crane.rotation.y, Math.atan2(dz, -dx), 1 - Math.exp(-dt * 3));
    trolley.position.x += (-hd - trolley.position.x) * (1 - Math.exp(-dt * 3));
    const tw = trolley.getWorldPosition(new V()); hook.position.set(tw.x, hook.position.y + (craneT.y + .32 - hook.position.y) * (1 - Math.exp(-dt * 3)), tw.z);
    cableGeo.setFromPoints([tw, hook.position.clone().add(new V(0, .17, 0))]);
  }
  hook.position.copy(cranePark);
  function buildDrone() {
    const d = new THREE.Group(); d.add(K.wire(new THREE.BoxGeometry(.26, .08, .26), EM));
    const rotors = []; for (const [x, z] of [[-.17, -.17], [.17, -.17], [-.17, .17], [.17, .17]]) { const r = K.glow(new THREE.CircleGeometry(.1, 16), 0x7fe8c8, .35); r.rotation.x = -Math.PI / 2; r.position.set(x, .06, z); d.add(r); rotors.push(r); const arm = K.rod(new V(0, 0, 0), new V(x, .05, z), .01, EM); d.add(arm); }
    const eye = K.glow(new THREE.SphereGeometry(.04, 8, 6), AMB); eye.position.set(0, -.06, .12); d.add(eye);
    const torch = K.rod(new V(0, -.04, .1), new V(0, -.2, .26), .012, 0xbfffe9); d.add(torch);
    scene.add(d); d.userData.rotors = rotors; return d;
  }
  const drones = [buildDrone(), buildDrone()];
  const dronePark = [new V(2.6, 1.4, -1.4), new V(.9, 1.4, -1.6)];
  const droneT = dronePark.map(v => v.clone());
  drones.forEach((d, k) => d.position.copy(dronePark[k]));
  const weld = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0xfff1d6, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); weld.scale.setScalar(1.1); scene.add(weld);
  const bolts = new THREE.Group(); for (let k = 0; k < 6; k++) { const b = K.wire(new THREE.CylinderGeometry(.05, .05, .1, 6), 0xbfffe9, 1, true, 1); b.userData.a = k / 6 * Math.PI * 2; bolts.add(b); } bolts.visible = false; scene.add(bolts);
  const sweep = K.glow(new THREE.TorusGeometry(.75, .025, 4, 40), 0xd6fff1); sweep.rotation.x = Math.PI / 2; sweep.visible = false; scene.add(sweep);
  // ink trail on the ground
  const inks = []; for (let k = 0; k < 28; k++) { const m = new THREE.Mesh(new THREE.CircleGeometry(.5, 18), new THREE.MeshBasicMaterial({ map: soft, color: 0x0f6b50, transparent: true, opacity: 0, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .03; m.userData.life = 0; scene.add(m); inks.push(m); }
  let inkHead = 0, inkAcc = 0;

  /* ---------- open (CC0) set dressing: Quaternius, Ultimate Space Kit — solar panels and a radar, in our line style ---------- */
  const lineGlb = (root, color) => { root.traverse(o => { if (o.isMesh) { const l = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 25), new THREE.LineBasicMaterial({ color, transparent: true, opacity: .8 })); o.add(l); o.material = K.fill; } }); return root; };
  const dress = (url, places, h) => new GLTFLoader().load(url, gl => {
    const base = lineGlb(gl.scene, 0x1a7a5d); const box = new THREE.Box3().setFromObject(base), size = box.getSize(new V()), sc = h / Math.max(.001, size.y);
    places.forEach(([x, z, ry]) => { const c = places.length > 1 ? base.clone() : base; c.scale.setScalar(sc); c.position.set(x, -box.min.y * sc, z); c.rotation.y = ry; scene.add(c); });
  }, undefined, () => {});
  dress("assets/cc0/solar-panel.glb", [[-11.5, -4, .6], [-11, 4.5, -.4], [10.5, 7, 2.2]], 1.6);
  dress("assets/cc0/radar.glb", [[11.5, -3.5, -1]], 2.2);

  /* ---------- the plan as an exploded hologram: each part floats out of place until its module arrives ---------- */
  const holo = [];
  function holoOf(src, i, off, name) {
    const g = src.clone(true), line = new THREE.LineBasicMaterial({ color: 0x7fe8c8, transparent: true, opacity: .45, depthWrite: false }), mesh = new THREE.MeshBasicMaterial({ color: 0x7fe8c8, transparent: true, opacity: .06, depthWrite: false, blending: THREE.AdditiveBlending });
    g.traverse(o => { if (o.isLineSegments || o.isLine) o.material = line; else if (o.isMesh) { if (o.material === K.fill) o.visible = false; else o.material = mesh; } });
    g.position.copy(off); g.visible = false; RK.rocket.add(g);
    const lab = document.createElement("div"); lab.className = "fg-lab holo"; lab.innerHTML = `▸ ${name}`; labLayer.appendChild(lab);
    holo.push({ i, g, off: off.clone(), line, mesh, lab, cy: { 2: 3.1, 3: 2.1, 4: 6.3, 5: 3.8 }[i] });
  }
  holoOf(P.frame, 2, new V(-2.4, .2, .9), "estrutura"); holoOf(P.stage1, 3, new V(2.3, 0, 1.5), "motores e tanques");
  holoOf(P.shield, 4, new V(-1.7, 1.2, 1.4), "escudo térmico"); holoOf(P.coupler, 5, new V(1.9, 1.5, 1.9), "acoplamento");
  const ringFx = new THREE.Mesh(new THREE.TorusGeometry(1, .03, 6, 48), new THREE.MeshBasicMaterial({ color: 0xbfffe9, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); ringFx.rotation.x = Math.PI / 2; scene.add(ringFx);
  let retToken = 0;

  const slot = new THREE.Mesh(new THREE.RingGeometry(.45, .55, 32), new THREE.MeshBasicMaterial({ color: 0xbfffe9, transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); slot.visible = false; scene.add(slot);

  /* ---------- effects ---------- */
  const SPN = 90, spPos = new Float32Array(SPN * 3), spVel = new Float32Array(SPN * 3);
  const spGeo = new THREE.BufferGeometry(); spGeo.setAttribute("position", new THREE.BufferAttribute(spPos, 3));
  const spMat = new THREE.PointsMaterial({ size: .16, map: soft, color: EM, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const sparks = new THREE.Points(spGeo, spMat); sparks.frustumCulled = false; scene.add(sparks); let spLife = 0;
  function burst(at, color) {
    spMat.color.setHex(color);
    for (let i = 0; i < SPN; i++) { spPos[i * 3] = at.x; spPos[i * 3 + 1] = at.y; spPos[i * 3 + 2] = at.z; const a = Math.random() * Math.PI * 2, u = Math.random(), s = 1.4 + Math.random() * 2.6, h = Math.sqrt(1 - u * u); spVel[i * 3] = Math.cos(a) * h * s; spVel[i * 3 + 1] = u * s + 1.2; spVel[i * 3 + 2] = Math.sin(a) * h * s; }
    spGeo.attributes.position.needsUpdate = true; spLife = 1;
  }
  const SMN = 220, smPos = new Float32Array(SMN * 3), smVel = new Float32Array(SMN * 3); let smHead = 0;
  for (let i = 0; i < SMN; i++) smPos[i * 3 + 1] = -9999;
  const smGeo = new THREE.BufferGeometry(); smGeo.setAttribute("position", new THREE.BufferAttribute(smPos, 3));
  const smoke = new THREE.Points(smGeo, new THREE.PointsMaterial({ size: 2.2, map: soft, color: 0x8fa39c, transparent: true, opacity: .32, depthWrite: false })); smoke.frustumCulled = false; scene.add(smoke);
  function puff(at, n, spread = 1) { for (let k = 0; k < n; k++) { const i = smHead++ % SMN, a = Math.random() * Math.PI * 2, s = (1 + Math.random() * 2.5) * spread; smPos.set([at.x + (Math.random() - .5) * .4, at.y, at.z + (Math.random() - .5) * .4], i * 3); smVel.set([Math.cos(a) * s, .4 + Math.random() * 1.2, Math.sin(a) * s], i * 3); } }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 1, 6, 1, true), new THREE.MeshBasicMaterial({ color: EM, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(beam); let beamLife = 0;
  function fireBeam(a, b, c) { const d = b.clone().sub(a); beam.position.copy(a).addScaledVector(d, .5); beam.scale.set(1, d.length(), 1); beam.quaternion.setFromUnitVectors(new V(0, 1, 0), d.normalize()); beam.material.color.setHex(c); beamLife = 1; }
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, 7, 24, 1, true), new THREE.MeshBasicMaterial({ color: AMB, transparent: true, opacity: .05, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); scene.add(beacon);
  const nozzleGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0xffb08a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); nozzleGlow.scale.setScalar(3.5); RK.rocket.add(nozzleGlow); nozzleGlow.position.y = -.4;

  /* ---------- state ---------- */
  const st = { pos: new V(0, 0, 5.2), face: 0, target: null, next: 0, carry: -1, mod: null, busy: false, inside: -1, inZone: false, phase: "build", hold: 0, holding: false, count: 10, ry: 0, rv: 0, t0: null, vel: new V(), shot: null, t0r: 0, tEndR: 0, tools: 0, level: 0, pulse: 0, auto: false, broke: false, launchT: 0 };
  const keys = new Set(); const tweens = [];
  let az = 0, azT = 0, T = 0, raf = 0, last = performance.now(), alive = true, countTimer = 0, titleBase = document.title;
  const favLink = document.querySelector('link[rel="icon"]'), favBase = favLink ? favLink.href : "";
  const tween = (dur, fn) => new Promise(res => tweens.push({ t: 0, dur: reduce ? Math.min(dur, .15) : dur, fn, res }));
  const carryPos = () => new V(st.pos.x, 2.5 + Math.sin(T * 2.2) * .06, st.pos.z);
  const has = i => st.tools > i;
  const zoneOf = i => i === 6 ? { c: RK.bunkerPos, r: has(2) ? 2.6 : 2.1, name: "bunker" } : { c: new V(0, 0, 0), r: has(2) ? 4.3 : 3.3, name: "plataforma" };
  const fit = d => d * (has(2) ? .6 : 1);

  function ui() {
    let msg;
    if (st.phase === "build") msg = st.carry >= 0 ? `<b>${MODULES[st.carry]}</b> → ${zoneOf(st.carry).name}` : `próxima mão: <b class="${FLOW[st.next].h ? "h" : ""}">${FLOW[st.next].t}</b>`;
    else if (st.phase === "ready") msg = `<b class="h">segure espaço</b> para ignitar`;
    else if (st.phase === "count") msg = `<b class="h">T-${st.count}</b>`;
    else if (st.phase === "launch") msg = `<b>decolou</b>`;
    else if (st.phase === "return") msg = `<b>volta do 1º estágio</b> · pouso e desmontagem`;
    else msg = `<b>em órbita</b> · task em produção`;
    hud.innerHTML = `<span class="n">${Math.min(st.next + (st.phase === "build" ? 1 : 0), 9)}/9</span> ${msg}`;
    dotsEl.innerHTML = FLOW.map((f, k) => `<i class="${k < st.next ? (f.h ? "on h" : "on") : k === st.next && st.phase === "build" ? "nx" : ""}"></i>`).join("");
    checkEl.hidden = !has(1);
    if (has(1)) checkEl.innerHTML = `<div class="ct">checklist</div>` + FLOW.map((f, k) => `<div class="${k < st.next ? "ok" : k === st.next && st.phase === "build" ? "nx" : ""}">${k < st.next ? "✓" : k === st.next && st.phase === "build" ? "▸" : "·"} ${MODULES[k]}</div>`).join("");
    wrapBox.classList.toggle("radar", has(8));
    hands.forEach(h => {
      const state = h.i < st.next ? "done" : h.i === st.next && st.phase === "build" && st.carry < 0 ? "next" : "todo";
      h.lab.innerHTML = `<b>${pad(h.i + 1)}</b> ${h.f.t}${state === "done" ? ' <span class="ok">✓</span>' : state === "next" ? ' <span class="nx">▸</span>' : ""}`;
      h.lab.classList.toggle("dim", state === "todo");
      h.ring.material.color.setHex(state === "done" ? MID : state === "next" ? (h.f.h ? AMB : EM) : DIM);
    });
    segs.forEach((l, k) => l.material.color.setHex(k < st.next - 1 ? EM : DIM));
    beacon.visible = st.phase === "build";
    if (st.phase === "build") {
      if (st.carry >= 0) { const z = zoneOf(st.carry).c; beacon.position.set(z.x, 3.5, z.z); beacon.material.color.setHex(st.carry === 6 ? AMB : EM); }
      else { const n = hands[st.next]; beacon.position.set(n.pos.x, 3.5, n.pos.z); beacon.material.color.setHex(n.f.h ? AMB : EM); }
    }
  }
  const panel = html => {
    pbEl.innerHTML = html; const tt = pbEl.querySelector(".tt");
    ptEl.textContent = tt ? tt.textContent : ""; ptEl.className = tt && tt.classList.contains("h") ? "h" : ""; if (tt) tt.remove();
    panelEl.classList.add("open"); panelAt = T;
  };
  let panelAt = 0;
  const intro = () => panel(`<div class="tt">MONTAGEM DO FOGUETE</div><p>Você é o polvo. Cada mão do time entrega um módulo; você leva até a <b>plataforma</b> no centro, na ordem. Comece pelo <b class="h">humano</b> (o farol âmbar), que entrega a missão.</p><p class="muted">Cada mão também te dá uma <b>ferramenta real</b> de base de lançamento, e cada uma tem um efeito no jogo.</p>`);

  /* ---------- building ---------- */
  async function give(h) {
    st.busy = true; st.target = null; if (st.t0 == null) { st.t0 = T; st.t0r = performance.now(); }
    panel(`<div class="tt${h.f.h ? " h" : ""}">${pad(h.i + 1)} · ${h.f.t}</div><p class="muted">preparando: ${MODULES[h.i]}…</p>`);
    h.active = 1;
    if (h.i === 3) { for (let n = 0; n < 3; n++) { await tween(.22, k => { h.armR.rotation.x = -ease(k) * 2; }); await tween(.1, k => { h.armR.rotation.x = -2 + k * 2; }); burst(h.work, n === 2 ? AMB : EM); } }
    else { await tween(.7, k => { h.agent.position.y = .3 + Math.sin(k * Math.PI) * .28; h.agent.rotation.y = k * Math.PI * 2; }); h.agent.rotation.y = 0; burst(h.work, h.col); }
    const m = buildModule(h.i, K); m.position.copy(h.work); m.scale.setScalar(.01); scene.add(m); st.mod = m;
    await tween(.45, k => m.scale.setScalar(Math.max(.01, ease(k) * 1.4)));
    h.active = 0;
    h.sym.visible = false; st.tools = Math.max(st.tools, h.i + 1);
    O.setGear(st.tools, true); gearSave(st.tools); burst(new V(st.pos.x, 2, st.pos.z), h.col); O.hop();
    const a = m.position.clone(); await tween(.5, k => m.position.lerpVectors(a, carryPos(), ease(k)));
    st.carry = h.i; st.busy = false; ui();
    const z = zoneOf(h.i);
    panel(`<div class="tt${h.f.h ? " h" : ""}">${pad(h.i + 1)} · ${h.f.t}</div><p><span class="k">no time</span>${CARD[h.i].time}</p><p><span class="k">no foguete</span>${CARD[h.i].rocket} Leve até ${z.name === "bunker" ? "o <b>bunker</b>" : "a <b>plataforma</b>"}.</p><p><span class="k">ferramenta</span><b>${TOOLS[h.i].t}</b>: ${TOOLS[h.i].power}.</p>`);
  }
  async function install(i) {
    st.busy = true; st.target = null;
    const m = st.mod, a = m.position.clone(), to = RK.installAt(i);
    st.shot = { tgt: i === 6 ? new V(RK.bunkerPos.x, .8, RK.bunkerPos.z) : new V(0, Math.min(5.5, Math.max(1.6, to.y)), 0), dist: i === 6 ? (small ? 8 : 6) : (small ? 12 : 9.5), el: .3 };
    if (i !== 6) {
      // 1. the crane hook comes down to the edge of the pad and takes the module
      const pick = new V(st.pos.x, 0, st.pos.z).normalize().multiplyScalar(2.4).setY(1.1);
      craneT.copy(pick);
      await tween(fit(.6), k => m.position.lerpVectors(a, pick, ease(k)));
      await tween(fit(.45), () => {});
      // 2. it lifts the module to its place on the rocket
      const lift0 = m.position.clone();
      craneT.copy(to);
      await tween(fit(1.1), k => { m.position.lerpVectors(lift0, to, ease(k)); m.rotation.y += .05; m.position.y += Math.sin(k * Math.PI) * .25; });
      // 2b. the hologram of the part flies in from the exploded view and becomes solid
      const hp = holo.find(h => h.i === i);
      if (hp) { const o0 = hp.g.position.clone(); await tween(fit(.8), k => { hp.g.position.lerpVectors(o0, new V(0, 0, 0), ease(k)); hp.line.opacity = .45 + k * .55; hp.line.color.setHex(k > .6 ? 0xffffff : 0x7fe8c8); hp.mesh.opacity = .06 + k * .2; }); hp.g.visible = false; }
      // 3. two drones weld the joints
      droneT[0].copy(to).add(new V(-.95, .25, .55)); droneT[1].copy(to).add(new V(.95, -.15, .55));
      await tween(fit(.45), () => {});
      for (let n = 0; n < 4; n++) { const side = n % 2, at = droneT[side].clone().lerp(to, .78); weld.position.copy(at); burst(at, n === 3 ? AMB : 0xfff1d6); await tween(fit(.22), k => { weld.material.opacity = (1 - k) * (.7 + Math.random() * .3); }); }
      weld.material.opacity = 0;
      // 4. the bolts turn in
      bolts.visible = true; bolts.position.copy(to);
      await tween(fit(.45), k => bolts.children.forEach(b => { const r = .75 - k * .2; b.position.set(Math.sin(b.userData.a) * r, 0, Math.cos(b.userData.a) * r); b.rotation.y = k * 12; b.scale.setScalar(1 - k * .6); }));
      bolts.visible = false;
      droneT.forEach((v, k) => v.copy(dronePark[k])); craneT.copy(cranePark);
    } else {
      await tween(fit(.8), k => { m.position.lerpVectors(a, to, ease(k)); m.rotation.y += .1; });
    }
    // 5. a test light sweeps the module, and it lights up
    sweep.visible = true; sweep.position.copy(to).add(new V(0, -.6, 0));
    await tween(fit(.45), k => { sweep.position.y = to.y - .6 + k * 1.2; sweep.material.opacity = 1 - k * .5; m.scale.setScalar(1 + Math.sin(k * Math.PI) * .25); });
    sweep.visible = false;
    scene.remove(m); st.mod = null; burst(to, i === 0 || i === 6 ? AMB : EM);
    const showPop = async (obj, dur = .5) => { obj.visible = true; obj.scale.setScalar(.01); await tween(dur, k => obj.scale.setScalar(Math.max(.01, k < .7 ? k / .7 * 1.15 : 1.15 - (k - .7) / .3 * .15))); obj.scale.setScalar(1); };
    const grow = async (obj, dur = .9) => { obj.visible = true; obj.scale.set(1, .01, 1); await tween(dur, k => obj.scale.set(1, Math.max(.01, ease(k)), 1)); };
    if (i === 0) await showPop(P.patch);
    if (i === 1) { P.ghost.visible = true; const l = P.ghost.userData.line.material; await tween(.9, k => { l.opacity = (Math.random() > .3 ? 1 : .3) * .22 * k; }); l.opacity = .22; }
    if (i === 2) await grow(P.frame);
    if (i === 3) { await grow(P.stage1, 1.1); P.stage2.visible = true; P.stage2.position.y = 1.6; P.shield.visible = false; await showPop(P.stage2, .4); }
    if (i === 4) { P.shield.visible = true; P.shield.position.y = 2; await tween(.8, k => P.shield.position.y = 2 * (1 - ease(k))); burst(new V(0, 7, 0), EM); }
    if (i === 5) { await showPop(P.coupler, .4); await tween(1.2, k => P.stage2.position.y = 1.6 * (1 - ease(k))); burst(new V(0, 4.1, 0), 0xbfffe9); }
    if (i === 6) { await showPop(P.keyIn, .4); P.dome.userData.line.material.color.setHex(AMB); P.bunkerGlow.material.color.setHex(AMB); P.bunkerGlow.material.opacity = .25; }
    if (i === 7) { P.lines.visible = true; P.fuel.visible = true; await tween(2, k => { P.fuel1.scale.y = Math.max(.01, k); P.fuel2.scale.y = Math.max(.01, Math.max(0, k * 1.3 - .3)); if (Math.random() < .3) puff(new V(.6, 3.8, 0), 1, .2); }); }
    if (i === 8) { P.scan.visible = true; await tween(1.8, k => { P.scan.position.y = k * 7.2; P.scan.scale.setScalar(1 + Math.sin(k * Math.PI) * .15); }); P.scan.visible = false; }
    RK.lights[i].material.color.setHex(FLOW[i].h ? AMB : EM);
    setTimeout(() => { if (alive) st.shot = null; }, 650);
    fireBeam(to, new V(RK.bunkerPos.x, 1, RK.bunkerPos.z), FLOW[i].h ? AMB : EM);
    st.carry = -1; st.next++;
    { const piece = K.glow(new THREE.OctahedronGeometry(.2, 0), 0xd6fff1); scene.add(piece); const from = to.clone();
      await tween(.65, k => { const dest = new V(st.pos.x, 1.7, st.pos.z); piece.position.lerpVectors(from, dest, ease(k)); piece.position.y += Math.sin(k * Math.PI) * 1.6; piece.rotation.y += .35; piece.scale.setScalar(1 - k * .5); });
      scene.remove(piece); ringFx.position.set(st.pos.x, .06, st.pos.z); tween(.7, k => { ringFx.scale.setScalar(.3 + k * 2.2); ringFx.material.opacity = 1 - k; }); }
    st.level = st.next; O.setLevel(st.level, true); O.hop(); lvEl.textContent = `nv ${st.level}`; lvEl.classList.remove("up"); void lvEl.offsetWidth; lvEl.classList.add("up");
    burst(new V(st.pos.x, 2.2, st.pos.z), 0xbfffe9);
    if (st.next === N) { st.phase = "ready"; st.busy = false; ui(); readyPanel(); return; }
    st.busy = false; ui();
    const nx = FLOW[st.next];
    panel(`<div class="tt">${MODULES[i]} instalado</div><p class="ok">✓ luz ${i + 1} de 9 acesa na torre.</p><p><span class="k">traje</span>o polvo subiu para o <b>nível ${st.level}</b>: ${SUIT[st.level]}.</p><p class="muted">próxima mão: <b class="${nx.h ? "h" : ""}">${nx.t}</b></p>`);
  }
  async function refuse(h, why) {
    panel(`<div class="tt${h.f.h ? " h" : ""}">${pad(h.i + 1)} · ${h.f.t}</div><p class="no">✗ ${why}</p>`);
    h.ring.material.color.setHex(AMB);
    O.shake();
    await tween(.7, k => { h.head.rotation.y = Math.sin(k * Math.PI * 6) * .55 * (1 - k); });
    h.head.rotation.y = 0; ui();
  }
  function visit(h) {
    if (st.phase !== "build") return;
    if (st.carry >= 0) return refuse(h, `Primeiro leve ${MODULES[st.carry]} até ${zoneOf(st.carry).name === "bunker" ? "o bunker" : "a plataforma"}. Uma peça por vez.`);
    if (h.i === st.next) return give(h);
    if (h.i < st.next) return panel(`<div class="tt${h.f.h ? " h" : ""}">${pad(h.i + 1)} · ${h.f.t}</div><p><span class="k">no time</span>${CARD[h.i].time}</p><p class="muted">Esta mão já entregou o módulo. Próxima: <b>${FLOW[st.next].t}</b>.</p>`);
    refuse(h, `Ainda não. Antes vem: ${FLOW[st.next].t}. Aqui ninguém pula etapa.`);
  }

  /* ---------- ignition, countdown, lift-off ---------- */
  let holdTimer = 0, holdStart = 0;
  function setHold(b) {
    if (st.phase !== "ready" || b === st.holding) return;
    st.holding = b;
    if (b) { holdStart = performance.now(); clearTimeout(holdTimer); holdTimer = setTimeout(() => { if (alive && st.holding && st.phase === "ready") { st.holding = false; st.hold = 1; startCount(); } }, 1600); const hm = panelEl.querySelector("#holdmsg"); if (hm) hm.textContent = ""; }
    else { clearTimeout(holdTimer); if (st.hold < 1) { const hm = panelEl.querySelector("#holdmsg"); if (hm) hm.textContent = "abortado: soltou antes"; } }
  }
  function readyPanel() {
    panel(`<div class="tt">Tudo verde</div><p>As 9 luzes da torre estão acesas e a <b class="h">chave de lançamento</b> está com você. Falta o gesto do humano: <b class="h">segure ESPAÇO</b> para ignitar. Soltou antes, aborta.</p><div class="fg-hold"><span id="holdbar">[░░░░░░░░░░░░░░░░░░░░]</span> <span class="no" id="holdmsg"></span></div><p><button type="button" class="holdbtn" id="holdbtn">segure aqui para ignitar</button></p>`);
    const b = panelEl.querySelector("#holdbtn");
    const on = e => { e.preventDefault(); setHold(true); }, off = () => setHold(false);
    b.addEventListener("pointerdown", on); b.addEventListener("pointerup", off); b.addEventListener("pointerleave", off); b.addEventListener("pointercancel", off);
  }
  function setFavicon(draw) {
    if (!favLink) return;
    const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"); draw(x); favLink.href = c.toDataURL("image/png");
  }
  const favCount = n => setFavicon(x => { x.fillStyle = "#050607"; x.fillRect(0, 0, 64, 64); x.fillStyle = n <= 3 ? "#e8743b" : "#1fbf8f"; x.font = "bold 44px monospace"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(String(n), 32, 35); });
  const favRocket = y => setFavicon(x => { x.fillStyle = "#050607"; x.fillRect(0, 0, 64, 64); x.font = "44px serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("🚀", 32, 34 + y); });
  function startCount() {
    st.phase = "count"; st.count = 10; ui();
    panel(`<div class="tt h">CONTAGEM</div><p>Ignição autorizada pelo humano. A janela de lançamento está aberta.</p><p class="muted">olhe o título da aba.</p>`);
    const tick = () => {
      if (!alive) return;
      countEl.textContent = st.count > 0 ? `T-${st.count}` : ""; countEl.classList.remove("pop"); void countEl.offsetWidth; countEl.classList.add("pop");
      document.title = st.count > 0 ? `T-${st.count} · lançamento` : "🚀 decolou!"; st.count > 0 ? favCount(st.count) : favRocket(0);
      ui();
      if (st.count === 5) RK.arms.forEach(a => tween(1.2, k => a.rotation.y = -ease(k) * 1.4));
      if (st.count === 3) { P.flames.visible = true; P.flames.scale.setScalar(.3); O.cower(true); }
      if (st.count === 0) { clearInterval(countTimer); liftoff(); return; }
      st.count--;
    };
    tick(); countTimer = setInterval(tick, 1000);
  }
  function liftoff() {
    O.cower(false); O.wave();
    st.phase = "launch"; st.ry = 0; st.rv = 0; st.tEndR = performance.now(); countEl.textContent = ""; ui();
    P.flames.scale.setScalar(1);
    let f = 0; const favTimer = setInterval(() => { if (!alive || f > 14) { clearInterval(favTimer); return; } favRocket(-f * 3); f++; }, 120);
    st.broke = false; st.launchT = T;
  }

  /* the rocket leaves the scene and flies over the page */
  function breakout() {
    const host = wrapBox.classList.contains("fs") ? wrapBox : document.body;
    const hr = host === document.body ? { left: 0, top: 0, width: innerWidth, height: innerHeight } : wrapBox.getBoundingClientRect(), r = wrap.getBoundingClientRect();
    const toPx = q => [r.left - hr.left + (q.x * .5 + .5) * r.width, r.top - hr.top + (-q.y * .5 + .5) * r.height];
    const [tx, ty] = toPx(new V(0, RK.rocket.position.y + 7.1, 0).project(camera)), [bx, by] = toPx(new V(0, RK.rocket.position.y, 0).project(camera));
    const sx = (tx + bx) / 2, sy = (ty + by) / 2, scale0 = Math.max(6, Math.hypot(tx - bx, ty - by) / 7.1);
    const ov = document.createElement("canvas"); ov.className = "ov3d"; host.appendChild(ov);
    if (host !== document.body) Object.assign(ov.style, { position: "absolute", left: "0", top: "0", width: "100%", height: "100%", zIndex: "6" });
    const W = hr.width, H = hr.height;
    const r2 = new THREE.WebGLRenderer({ canvas: ov, alpha: true, antialias: true }); r2.setPixelRatio(Math.min(devicePixelRatio, 2)); r2.setSize(W, H, host === document.body); r2.setClearColor(0, 0);
    const sc = new THREE.Scene();
    const cam = new THREE.OrthographicCamera(0, W, 0, -H, -2000, 2000);
    const rk = RK.rocket.clone(); rk.visible = true; rk.position.set(0, 0, 0); rk.traverse(o => { if (o === rk) return; });
    const holder = new THREE.Group(); holder.add(rk); sc.add(holder);
    rk.position.y = -3.5;
    const trailN = 160, tp = new Float32Array(trailN * 3); for (let i = 0; i < trailN; i++) tp[i * 3 + 1] = 99999;
    const tg = new THREE.BufferGeometry(); tg.setAttribute("position", new THREE.BufferAttribute(tp, 3));
    const tm = new THREE.PointsMaterial({ size: 46, sizeAttenuation: false, map: soft, color: 0x9fb5ad, transparent: true, opacity: .4, depthWrite: false }); const trail = new THREE.Points(tg, tm); trail.frustumCulled = false; sc.add(trail);
    const fire = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(3), 3)), new THREE.PointsMaterial({ size: 90, sizeAttenuation: false, map: soft, color: 0xffb08a, transparent: true, opacity: .9, depthWrite: false, blending: THREE.AdditiveBlending })); fire.frustumCulled = false; sc.add(fire);
    let t = 0, th = 0, lastB = performance.now(), live = true, hid = false;
    const step = now => {
      if (!live) return;
      const dt = Math.min(.05, (now - lastB) / 1000); lastB = now; t += dt;
      const k = Math.min(1, t / 3.2), e = k * k;
      const x = sx + Math.sin(k * 2.4) * W * .12, y = sy - e * (sy + H * .35);
      const s = scale0 * (1 + e * 1.6);
      holder.position.set(x, -y, 0); holder.scale.setScalar(s); rk.rotation.y = t * .8; holder.rotation.z = -Math.cos(k * 2.4) * .12;
      const nozzle = new V(x, -(y + s * 3.6), 0);
      fire.geometry.attributes.position.array.set([nozzle.x, nozzle.y, 1]); fire.geometry.attributes.position.needsUpdate = true; fire.material.size = 70 + Math.random() * 40;
      if (k < 1) { const i = th++ % trailN; tp.set([nozzle.x + (Math.random() - .5) * 14, nozzle.y - Math.random() * 10, 0], i * 3); }
      for (let i = 0; i < trailN; i++) tp[i * 3 + 1] -= dt * 8;
      tg.attributes.position.needsUpdate = true;
      if (k >= 1) { tm.opacity = Math.max(0, tm.opacity - dt * .25); fire.visible = false; }
      r2.render(sc, cam);
      if (!hid) { hid = true; RK.rocket.visible = false; }   // once, only after the copy is on screen, so there is no gap
      if (k >= 1 && tm.opacity <= 0) { live = false; r2.dispose(); ov.remove(); return; }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    setTimeout(() => alive && orbit(), 3400);
    cleanupOverlay = () => { live = false; r2.dispose(); ov.remove(); };
  }
  let cleanupOverlay = null;
  function orbit() {
    if (st.auto) { st.auto = false; autoBtn.textContent = "▶ assistir de novo"; autoBtn.classList.remove("on"); wrapBox.classList.remove("auto"); }
    st.phase = "orbit"; ui();
    try { if (!localStorage.getItem("hm_orbit")) localStorage.setItem("hm_orbit", String(Date.now())); } catch (e) {}
    onOrbit && onOrbit();
    O.setOutfit([1, 2, 3, 4, 5, 6, 7, 8, 9], true);
    setTimeout(() => { if (favLink) favLink.href = favBase; document.title = titleBase; }, 4000);
    const secs = st.t0r && st.tEndR ? (st.tEndR - st.t0r) / 1000 : 0, best = bestGet(), isBest = secs > 0 && (!best || secs < best);
    if (isBest) { try { localStorage.setItem("hm_best", secs.toFixed(1)); } catch (e) {} }
    const rec = secs ? `<p class="${isBest ? "ok" : "muted"}">${isBest ? "★ novo recorde: " + fmtT(secs) : "tempo: " + fmtT(secs) + " · seu recorde: " + fmtT(best)}</p>` : "";
    panel(`<div class="tt">EM ÓRBITA · TASK EM PRODUÇÃO</div><p class="ok">✓ 9 mãos, nenhuma etapa pulada.</p>${rec}<p>É assim todo dia aqui: o humano dá a missão e o sim; o resto, o time. A partir de agora o site sabe que você lançou: olhe a barra de baixo e o topo da tela.</p><p class="gear">+ o polvo ganhou o capacete de astronauta.</p><p><a href="${LINKEDIN}" rel="noopener">↗ falar com o Henrique</a> &nbsp; <button type="button" class="again">↻ lançar outro</button></p>`);
    const again = panelEl.querySelector(".again"); if (again) again.addEventListener("click", reset);
    const my = retToken; setTimeout(() => { if (alive && my === retToken && st.phase === "orbit") returnFlight(my); }, 2600);
  }
  /* the first stage comes back: flip, grid fins, landing burn, legs, touchdown; then the rocket gives each module back */
  async function returnFlight(my) {
    st.phase = "return"; ui();
    panel(`<div class="tt">O primeiro estágio volta</div><p>A carga (a task) segue em órbita. O primeiro estágio vira, abre as aletas, acende o motor de ré e pousa na plataforma, para ser usado de novo.</p>`);
    [P.stage2, P.coupler, P.ghost, P.frame, P.lines, P.scan].forEach(o => o.visible = false); P.fuel2.visible = false; P.fuel1.visible = true;
    P.stage1.visible = true; P.stage1.scale.set(1, 1, 1); P.flames.visible = false; RK.rocket.visible = true;
    RK.rocket.position.set(0, 32, 0); RK.rocket.rotation.set(0, 0, Math.PI * .5);
    await tween(1.7, k => { RK.rocket.rotation.z = Math.PI * .5 * (1 - ease(k)); RK.rocket.position.y = 32 - k * 3; });
    if (my !== retToken) return;
    P.fins.forEach(f => tween(.6, k => { f.rotation.x = ease(k) * Math.PI / 2; }));
    let legsOut = false;
    await tween(4.2, k => {
      const e = 1 - Math.pow(1 - k, 2.3); RK.rocket.position.y = 29 - (29 - .73) * e; RK.rocket.rotation.z = Math.sin(T * 9) * .006 * (1 - k);
      P.flames.visible = k > .5; if (k > .5) { P.flames.scale.setScalar(.7 + (k - .5) * .6); puff(new V(0, RK.rocket.position.y - .6, 0), 1, .3); }
      if (k > .72 && !legsOut) { legsOut = true; P.legs.forEach(l => tween(.7, q => { l.rotation.x = -.06 + ease(q) * 2.46; })); }
    });
    if (my !== retToken) return;
    RK.rocket.position.y = .73; P.flames.visible = false; puff(new V(0, .5, 0), 30, 1.4); burst(new V(0, .6, 0), 0xbfffe9); O.wave();
    panel(`<div class="tt">Pousou</div><p>Agora o foguete devolve cada módulo à mão que o entregou, e a base fica pronta para a próxima missão.</p>`);
    await tween(.8, () => {});
    for (let i = N - 1; i >= 0; i--) {
      if (my !== retToken) return;
      const h = hands[i], from = [4, 5].includes(i) ? new V(0, 24, 0) : RK.installAt(i).clone(), m = buildModule(i, K); m.position.copy(from); scene.add(m);
      if (i === 7) P.fuel.visible = false; if (i === 6) { P.keyIn.visible = false; P.dome.userData.line.material.color.setHex(EM); P.bunkerGlow.material.color.setHex(EM); P.bunkerGlow.material.opacity = .1; }
      if (i === 0) P.patch.visible = false;
      await tween(.75, k => { m.position.lerpVectors(from, h.work, ease(k)); m.position.y += Math.sin(k * Math.PI) * 2.2; m.rotation.y += .2; });
      scene.remove(m); burst(h.work, h.col); h.ring.material.color.setHex(h.f.h ? AMB : EM); RK.lights[i].material.color.setHex(0x2a3a35);
      if (i === 3) await tween(.5, k => P.stage1.scale.set(1, Math.max(.01, 1 - k), 1)).then(() => { P.stage1.visible = false; P.stage1.scale.set(1, 1, 1); });
    }
    if (my !== retToken) return;
    st.phase = "orbit"; ui(); RK.rocket.position.y = .35;
    panel(`<div class="tt">Base pronta</div><p class="ok">✓ cada módulo voltou para a mão que o entregou.</p><p>A task segue em órbita, em produção. O primeiro estágio pousou e a base está pronta para a próxima missão.</p><p><a href="${LINKEDIN}" rel="noopener">↗ falar com o Henrique</a> &nbsp; <button type="button" class="again">↻ lançar outro</button></p>`);
    const again2 = panelEl.querySelector(".again"); if (again2) again2.addEventListener("click", reset);
  }
  function reset() {
    clearInterval(countTimer); if (cleanupOverlay) { cleanupOverlay(); cleanupOverlay = null; }
    if (st.mod) { scene.remove(st.mod); }
    Object.assign(st, { pos: new V(0, 0, 5.2), face: 0, target: null, next: 0, carry: -1, mod: null, busy: false, inside: -1, inZone: false, phase: "build", hold: 0, holding: false, count: 10, ry: 0, rv: 0, t0: null, vel: new V(), shot: null, t0r: 0, tEndR: 0, tools: 0, level: 0, pulse: 0, auto: st.auto, broke: false, launchT: 0 }); retToken++;
    holo.forEach(h => { h.g.position.copy(h.off); h.g.visible = false; }); P.stage1.visible = false;
    hands.forEach(h => { h.sym.visible = true; }); O.setLevel(0); O.cower(false); lvEl.textContent = "nv 0"; craneT.copy(cranePark); droneT.forEach((v, k) => v.copy(dronePark[k])); weld.material.opacity = 0; bolts.visible = false; sweep.visible = false;
    tweens.length = 0; RK.reset(); RK.rocket.visible = true; O.setGear(0); countEl.textContent = "";
    hands.forEach(h => { h.agent.position.y = .3; h.agent.rotation.y = 0; h.armR.rotation.x = 0; h.head.rotation.y = 0; h.active = 0; });
    if (favLink) favLink.href = favBase; document.title = titleBase;
    ui(); intro();
  }

  /* ---------- input ---------- */
  const KEY = { ArrowUp: "U", w: "U", W: "U", ArrowDown: "D", s: "D", S: "D", ArrowLeft: "L", a: "L", A: "L", ArrowRight: "Rt", d: "Rt", D: "Rt" };
  const isFs = () => (document.fullscreenElement || document.webkitFullscreenElement) === wrapBox;
  let fsHome = null;
  function fallbackOn() { if (fsHome) return; fsHome = document.createComment("fg"); wrapBox.before(fsHome); document.body.appendChild(wrapBox); wrapBox.classList.add("fs-fallback", "fs"); }
  function fallbackOff() { if (!fsHome) return; fsHome.replaceWith(wrapBox); fsHome = null; wrapBox.classList.remove("fs-fallback", "fs"); }
  async function toggleFs() {
    if (fsHome) { fallbackOff(); return; }
    try {
      if (isFs()) { await (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
      const req = wrapBox.requestFullscreen || wrapBox.webkitRequestFullscreen; if (!req) throw new Error("no fullscreen");
      await Promise.race([req.call(wrapBox, { navigationUI: "hide" }), new Promise((_, no) => setTimeout(() => no(new Error("timeout")), 900))]);
      if (!isFs()) throw new Error("not in full screen");
      try { await screen.orientation.lock("landscape"); } catch (e) {}
    } catch (e) { fallbackOn(); }
  }
  const onFs = () => { wrapBox.classList.toggle("fs", isFs() || wrapBox.classList.contains("fs-fallback")); };
  document.addEventListener("fullscreenchange", onFs); document.addEventListener("webkitfullscreenchange", onFs);
  root.querySelector(".fg-fs").addEventListener("click", toggleFs);
  function setAuto(on) {
    st.auto = on; autoBtn.textContent = on ? "■ parar" : "▶ assistir"; autoBtn.classList.toggle("on", on); wrapBox.classList.toggle("auto", on);
    if (on) { hideHelp(); if (st.phase === "orbit") reset(); } else if (st.phase === "ready") setHold(false);
  }
  autoBtn.addEventListener("click", e => { e.stopPropagation(); setAuto(!st.auto); });
  const onDown = e => {
    if (e.target && e.target.tagName === "INPUT") return;
    if (e.key === "p" || e.key === "P") { e.preventDefault(); setAuto(!st.auto); return; }
    if (st.auto && (KEY[e.key] || e.key === " ")) setAuto(false);
    if (e.key === "f" || e.key === "F") { e.preventDefault(); toggleFs(); return; }
    if (e.key === "Escape" && fsHome) { fallbackOff(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector(".boot")) return;
    if (e.key === " " && st.phase === "ready") { e.preventDefault(); if (!e.repeat) setHold(true); return; }
    const k = KEY[e.key]; if (k) { keys.add(k); e.preventDefault(); } else if ((e.key === "r" || e.key === "R") && st.phase !== "count" && st.phase !== "launch") reset();
  };
  const onUp = e => { if (e.key === " ") setHold(false); const k = KEY[e.key]; if (k) keys.delete(k); };
  const onBlur = () => { keys.clear(); setHold(false); };
  addEventListener("keydown", onDown); addEventListener("keyup", onUp); addEventListener("blur", onBlur);
  const cvs = renderer.domElement; cvs.style.touchAction = "none";
  let pd = null; const ray = new THREE.Raycaster(), ground = new THREE.Plane(new V(0, 1, 0), 0), hit = new V(), ndc = new THREE.Vector2();
  cvs.addEventListener("pointerdown", e => { if (st.auto) setAuto(false); pd = { x: e.clientX, y: e.clientY, az: azT, drag: false }; cvs.setPointerCapture(e.pointerId); });
  cvs.addEventListener("pointermove", e => { if (!pd) return; const dx = e.clientX - pd.x; if (!pd.drag && Math.hypot(dx, e.clientY - pd.y) > 6) pd.drag = true; if (pd.drag) azT = pd.az - dx * .008; });
  cvs.addEventListener("pointerup", e => {
    if (pd && !pd.drag && !st.busy && st.phase === "build") {
      const r = cvs.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera);
      if (ray.ray.intersectPlane(ground, hit)) {
        const near = hands.find(h => h.pos.distanceTo(new V(hit.x, 0, hit.z)) < 1.9);
        const dPad = Math.hypot(hit.x, hit.z), dBun = Math.hypot(hit.x - RK.bunkerPos.x, hit.z - RK.bunkerPos.z);
        if (near) st.target = near.stand.clone();
        else if (dBun < 1.6) st.target = RK.bunkerPos.clone().add(new V(.6, 0, 1.3));
        else if (dPad < 2.6) st.target = new V(hit.x, 0, hit.z).normalize().multiplyScalar(2.9);
        else st.target = new V(hit.x, 0, hit.z);
      }
    }
    pd = null;
  });
  function constrain(p) {
    const d = Math.hypot(p.x, p.z);
    if (d > 13) { p.x *= 13 / d; p.z *= 13 / d; }
    if (d < 2.55) { if (d < 1e-3) p.set(0, 0, 2.55); else { p.x *= 2.55 / d; p.z *= 2.55 / d; } }
    const bx = p.x - RK.bunkerPos.x, bz = p.z - RK.bunkerPos.z, bd = Math.hypot(bx, bz); if (bd < 1.15 && bd > 1e-4) { p.x = RK.bunkerPos.x + bx / bd * 1.15; p.z = RK.bunkerPos.z + bz / bd * 1.15; }
    for (const h of hands) { const dx = p.x - h.pos.x, dz = p.z - h.pos.z, dd = Math.hypot(dx, dz); if (dd < .95 && dd > 1e-4) { p.x = h.pos.x + dx / dd * .95; p.z = h.pos.z + dz / dd * .95; } }
  }

  /* ---------- guide, mission panel, mini-map, quality ---------- */
  let quality = 2, fc = 0, fT = 0, lastMission = 0, lastRead = 0;
  const goal = () => { if (st.phase !== "build" || st.busy) return null; if (st.carry >= 0) { const z = zoneOf(st.carry); return z.name === "bunker" ? z.c.clone() : new V(0, 0, 0); } return hands[st.next].pos.clone(); };
  const goalName = () => st.carry >= 0 ? zoneOf(st.carry).name : FLOW[st.next].t;
  const goalAmber = () => st.carry >= 0 ? st.carry === 6 : !!FLOW[st.next].h;
  function drawMini(g) {
    const x = mini.getContext("2d"), S = mini.width, c = S / 2, sc = S / 2 / 14;
    const fx = -Math.sin(az), fz = -Math.cos(az), rx = Math.cos(az), rz = -Math.sin(az);
    const M = (px, pz) => [c + (px * rx + pz * rz) * sc, c - (px * fx + pz * fz) * sc];
    x.clearRect(0, 0, S, S);
    x.fillStyle = "rgba(5,6,7,.82)"; x.beginPath(); x.arc(c, c, c - 2, 0, Math.PI * 2); x.fill();
    x.strokeStyle = "#17312a"; x.lineWidth = 2; x.stroke();
    x.strokeStyle = "#1a5a47"; x.beginPath(); x.arc(c, c, R * sc, 0, Math.PI * 2); x.stroke();
    x.fillStyle = "#0b2c22"; x.strokeStyle = "#1fbf8f"; x.beginPath(); x.arc(c, c, 2.2 * sc, 0, Math.PI * 2); x.fill(); x.stroke();
    const [bx, by] = M(RK.bunkerPos.x, RK.bunkerPos.z); x.fillStyle = st.next > 6 ? "#e8743b" : "#1a7a5d"; x.fillRect(bx - 7, by - 7, 14, 14);
    hands.forEach(h => { const [hx, hy] = M(h.pos.x, h.pos.z); x.fillStyle = h.i < st.next ? "#1a7a5d" : (h.f.h ? "#e8743b" : "#46524e"); x.beginPath(); x.arc(hx, hy, 8, 0, Math.PI * 2); x.fill(); });
    if (g) { const [gx, gy] = M(g.x, g.z); x.strokeStyle = goalAmber() ? "#e8743b" : "#1fbf8f"; x.lineWidth = 3; x.beginPath(); x.arc(gx, gy, 13 + Math.sin(T * 6) * 4, 0, Math.PI * 2); x.stroke(); }
    const [ox, oy] = M(st.pos.x, st.pos.z), dx = Math.sin(st.face), dz = Math.cos(st.face), a = Math.atan2(-(dx * fx + dz * fz), dx * rx + dz * rz);
    x.save(); x.translate(ox, oy); x.rotate(a); x.fillStyle = "#ffc9a8"; x.beginPath(); x.moveTo(13, 0); x.lineTo(-8, 8); x.lineTo(-8, -8); x.closePath(); x.fill(); x.restore();
  }

  /* ---------- loop ---------- */
  const mv = new V(), lv = new V(), tmp = new V();
  function frame(now) {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    const rawDt = Math.min(.5, (now - last) / 1000), dt = Math.min(.05, rawDt); last = now; T += dt;
    for (let i = tweens.length - 1; i >= 0; i--) { const tw = tweens[i]; tw.t += dt; const k = Math.min(1, tw.t / tw.dur); tw.fn(k); if (k >= 1) { tweens.splice(i, 1); tw.res(); } }

    if (st.auto && !st.busy) {
      if (st.phase === "build") {
        if (st.carry >= 0) { const z = zoneOf(st.carry); st.target = z.name === "bunker" ? z.c.clone().add(new V(.6, 0, 1.3)) : new V(st.pos.x, 0, st.pos.z).normalize().multiplyScalar(2.9); }
        else st.target = hands[st.next].stand.clone();
      } else if (st.phase === "ready" && !st.holding) setHold(true);
    }
    mv.set(0, 0, 0);
    if (!st.busy && (st.phase === "build" || st.phase === "ready" || st.phase === "orbit")) {
      const f = (keys.has("U") ? 1 : 0) - (keys.has("D") ? 1 : 0), r = (keys.has("Rt") ? 1 : 0) - (keys.has("L") ? 1 : 0);
      if (f || r) { st.target = null; mv.set(-Math.sin(az), 0, -Math.cos(az)).multiplyScalar(f).addScaledVector(tmp.set(Math.cos(az), 0, -Math.sin(az)), r); }
      else if (st.target) { mv.subVectors(st.target, st.pos).setY(0); if (mv.length() < .1) { st.target = null; mv.set(0, 0, 0); } }
    }
    const wantMove = mv.lengthSq() > 0;
    st.pulse = wantMove ? st.pulse + dt * 1.9 : 0;
    const thrust = wantMove ? Math.pow(Math.max(0, Math.sin(st.pulse * Math.PI * 2)), 2) : 0;
    if (wantMove) { mv.normalize().multiplyScalar(SPEED * (st.carry >= 0 && !has(3) ? .75 : 1) * (has(5) ? 1.3 : 1) * (.55 + .9 * thrust)); if (!st.auto) hideHelp(); }
    st.vel.lerp(mv, 1 - Math.exp(-dt * (mv.lengthSq() > 0 ? 6.5 : 9)));
    const spd = st.vel.length(), moving = spd > .3;
    if (small && moving && st.phase === "build" && panelEl.classList.contains("open") && T - panelAt > 4) panelEl.classList.remove("open");
    st.pos.addScaledVector(st.vel, dt);
    if (moving) st.face = Math.atan2(st.vel.x, st.vel.z);
    constrain(st.pos);
    oct.rotation.x = spd / SPEED * .18;
    shadow.position.set(st.pos.x, .04, st.pos.z); shadow.scale.setScalar(1.05 + Math.sin(T * 3) * .05);
    if (moving) { bAcc += dt * spd * 2.2; while (bAcc > 1) { bAcc -= 1; const i = bHead++ % BN, back = st.vel.clone().normalize().multiplyScalar(-.7); bPos.set([st.pos.x + back.x + (Math.random() - .5) * .3, .45 + Math.random() * .4, st.pos.z + back.z + (Math.random() - .5) * .3], i * 3); } }
    for (let i = 0; i < BN; i++) { if (bPos[i * 3 + 1] < -100) continue; bPos[i * 3 + 1] += dt * .9; bPos[i * 3] += Math.sin(T * 4 + i) * dt * .15; if (bPos[i * 3 + 1] > 3.2) bPos[i * 3 + 1] = -9999; }
    bGeo.attributes.position.needsUpdate = true;
    oct.position.copy(st.pos); oct.rotation.y = lerpAngle(oct.rotation.y, st.phase === "count" || st.phase === "launch" ? Math.atan2(-st.pos.x, -st.pos.z) : st.face, 1 - Math.exp(-dt * 8));
    O.setLook(0, st.phase === "launch" ? -.5 : 0);
    O.anim(T, dt, Math.min(1.4, spd / SPEED * 1.2), thrust);
    // ink trail
    if (spd > 2.2 && st.phase === "build") { inkAcc += dt; if (inkAcc > .09) { inkAcc = 0; const m = inks[inkHead++ % inks.length], back = st.vel.clone().normalize().multiplyScalar(-.9); m.position.set(st.pos.x + back.x + (Math.random() - .5) * .25, .03, st.pos.z + back.z + (Math.random() - .5) * .25); m.userData.life = 1; m.scale.setScalar(.5); } }
    inks.forEach(m => { if (m.userData.life <= 0) return; m.userData.life = Math.max(0, m.userData.life - dt * .38); m.material.opacity = m.userData.life * .55; m.scale.setScalar(.5 + (1 - m.userData.life) * .9); });
    craneUpdate(dt);
    drones.forEach((d, k) => { d.position.lerp(droneT[k], 1 - Math.exp(-dt * 2.8)); d.position.y += Math.sin(T * 3 + k) * .004; d.userData.rotors.forEach(r => r.rotation.z += dt * 40); d.lookAt(st.mod ? st.mod.position : new V(0, d.position.y, 0)); });
    { const gg = goal(); O.setCompass(gg ? -(Math.atan2(gg.x - st.pos.x, gg.z - st.pos.z) - oct.rotation.y) : null); }
    const fuelLv = st.phase === "launch" || st.phase === "orbit" ? Math.max(0, 1 - st.ry / 45) : P.fuel.visible ? P.fuel1.scale.y : 0;
    O.setFuel(fuelLv); fuelEl.hidden = !has(7); if (has(7)) fuelEl.textContent = `⛽ ${Math.round(fuelLv * 100)}%`;
    slot.visible = has(4) && st.carry >= 0 && st.phase === "build";
    if (slot.visible) { const at = RK.installAt(st.carry); slot.position.copy(at); slot.scale.setScalar(1 + Math.sin(T * 5) * .15); slot.lookAt(camera.position); }

    if (st.phase === "build" && !st.busy) {
      let inside = -1; for (const h of hands) if (Math.hypot(st.pos.x - h.pos.x, st.pos.z - h.pos.z) < 1.45) inside = h.i;
      if (inside !== st.inside) { st.inside = inside; if (inside >= 0) visit(hands[inside]); }
      if (st.carry >= 0) { const z = zoneOf(st.carry); const inZ = Math.hypot(st.pos.x - z.c.x, st.pos.z - z.c.z) < z.r; if (inZ && !st.inZone) install(st.carry); st.inZone = inZ; }
      else st.inZone = false;
    }
    if (st.mod && st.carry >= 0 && !st.busy) { st.mod.position.lerp(carryPos(), 1 - Math.exp(-dt * 8)); st.mod.rotation.z = -st.vel.x * .07; st.mod.rotation.x = st.vel.z * .07; }
    if (st.mod) { st.mod.rotation.y += dt * 1.2; if (st.mod.userData.anim) st.mod.userData.anim(T, 0); }

    // ignition hold
    if (st.phase === "ready") {
      st.hold = st.holding ? Math.min(1, (performance.now() - holdStart) / 1600) : Math.max(0, st.hold - rawDt * 2.5);
      const bar = panelEl.querySelector("#holdbar"); if (bar) { const n = Math.round(st.hold * 20); bar.textContent = "[" + "█".repeat(n) + "░".repeat(20 - n) + "]"; bar.classList.toggle("hot", st.hold > .6); }
      P.flames.visible = st.hold > .15; P.flames.scale.setScalar(.15 + st.hold * .3);
    }
    // flames, smoke, ascent
    if (P.flames.visible) { const { outer, inner } = P.flames.userData; const fl = 1 + Math.sin(T * 40) * .08 + Math.random() * .08; outer.scale.set(fl, fl * (st.phase === "launch" ? 1.6 : 1), fl); inner.scale.set(fl, fl, fl); nozzleGlow.material.opacity = st.phase === "launch" ? 1 : st.phase === "count" && st.count <= 3 ? .7 : .3; }
    else nozzleGlow.material.opacity = 0;
    if (st.phase === "count" && st.count <= 3) puff(new V(0, .4, 0), 2, 1.2);
    if (st.phase === "launch") {
      st.rv += dt * 4.2; st.ry += st.rv * dt; RK.rocket.position.y = .35 + st.ry;
      puff(new V(0, .5, 0), st.ry < 6 ? 4 : 1, 1.6); puff(new V(0, RK.rocket.position.y - .8, 0), 1, .2);
      RK.rocket.rotation.z = Math.sin(T * 13) * .004;
      if (!st.broke) { const bp = new V(0, RK.rocket.position.y, 0).project(camera); if ((bp.y > .3 && st.ry > 4) || T - st.launchT > 7) { st.broke = true; breakout(); } }
    }
    for (let i = 0; i < SMN; i++) { smPos[i * 3] += smVel[i * 3] * dt; smPos[i * 3 + 1] += smVel[i * 3 + 1] * dt; smPos[i * 3 + 2] += smVel[i * 3 + 2] * dt; smVel[i * 3] *= .985; smVel[i * 3 + 2] *= .985; }
    smGeo.attributes.position.needsUpdate = true;

    if (P.patch.visible) P.patch.rotation.y += dt * .8;
    hands.forEach(h => {
      h.sym.userData.anim(T, h.active); h.sym.rotation.y = Math.sin(T * .5 + h.i) * .4;
      if (!h.active) h.agent.position.y = .3 + Math.sin(T * 1.6 + h.i) * .03;
      const d = Math.hypot(st.pos.x - h.pos.x, st.pos.z - h.pos.z);
      if (d < 5 && !h.active) { const yaw = Math.atan2(st.pos.x - h.pos.x, st.pos.z - h.pos.z) - h.g.rotation.y; const want = Math.max(-.9, Math.min(.9, Math.atan2(Math.sin(yaw), Math.cos(yaw)))); h.head.rotation.y = lerpAngle(h.head.rotation.y, want, 1 - Math.exp(-dt * 5)); }
    });
    beacon.material.opacity = .025 + (Math.sin(T * 3) * .5 + .5) * .035;
    if (beamLife > 0) { beamLife = Math.max(0, beamLife - dt * 1.1); beam.material.opacity = beamLife; }
    if (spLife > 0) { spLife = Math.max(0, spLife - dt * 1.2); spMat.opacity = spLife; for (let i = 0; i < SPN; i++) { spVel[i * 3 + 1] -= 6 * dt; spPos[i * 3] += spVel[i * 3] * dt; spPos[i * 3 + 1] += spVel[i * 3 + 1] * dt; spPos[i * 3 + 2] += spVel[i * 3 + 2] * dt; } spGeo.attributes.position.needsUpdate = true; }
    const sky = st.phase === "launch" || st.phase === "orbit" || st.phase === "count";
    scene.fog.density += ((st.phase === "launch" || st.phase === "return" ? .003 : sky ? .012 : .036) - scene.fog.density) * Math.min(1, dt * 1.5);
    stars.material.opacity += ((sky ? .9 : 0) - stars.material.opacity) * Math.min(1, dt * 1.2);

    // camera
    az = lerpAngle(az, azT, 1 - Math.exp(-dt * 8));
    if (st.phase === "return") {
      azT += dt * .06; const ry = Math.max(0, RK.rocket.position.y);
      camera.position.lerp(tmp.set(Math.sin(az) * (small ? 17 : 14), 2 + ry * .85, Math.cos(az) * (small ? 17 : 14)), 1 - Math.exp(-dt * 4));
      lv.lerp(new V(0, ry + 1.8, 0), 1 - Math.exp(-dt * 5));
    } else if (st.phase === "count" || st.phase === "launch") {
      azT += dt * .05;
      const ry = st.phase === "launch" ? Math.min(st.ry, 40) : 0, dist = small ? 15 : 12;
      tmp.set(Math.sin(az) * dist, 1.1 + ry * .3, Math.cos(az) * dist);
      camera.position.lerp(tmp, 1 - Math.exp(-dt * 2.5));
      lv.lerp(new V(0, 3.2 + ry * .5, 0), 1 - Math.exp(-dt * 3));
    } else {
      if (st.auto && !st.shot) azT += dt * .12;
      const el = st.shot ? st.shot.el : st.phase === "orbit" ? .55 : st.auto ? .72 : .95;
      const dist = st.shot ? st.shot.dist : (small ? 19 : 15.5) + st.vel.length() * .45;
      lv.lerp(st.shot ? st.shot.tgt : new V(st.pos.x * .7, st.phase === "orbit" ? 4 : .8 + (st.next >= 3 ? 1.2 : 0), st.pos.z * .7), 1 - Math.exp(-dt * (st.shot ? 4 : 3)));
      camera.position.lerp(tmp.set(lv.x + Math.sin(az) * Math.cos(el) * dist, lv.y + Math.sin(el) * dist, lv.z + Math.cos(az) * Math.cos(el) * dist), 1 - Math.exp(-dt * 6));
    }
    camera.lookAt(lv);
    if (!document.hidden && T > 3) { fc++; fT += rawDt; if (fT >= 2) { const fps = fc / fT; fc = 0; fT = 0; if (quality === 2 && fps < 38) { quality = 1; renderer.setPixelRatio(1); resize(); } else if (quality === 1 && fps < 24) { quality = 0; renderer.setPixelRatio(.7); resize(); } } }
    if (quality === 2) composer.render(); else renderer.render(scene, camera);

    const g = goal();
    const gd = g ? Math.hypot(g.x - st.pos.x, g.z - st.pos.z) : 0;
    chevrons.forEach((c, k) => { c.visible = has(0) && !!g && gd > 2.4 && st.phase === "build"; if (!c.visible) return; const dx = (g.x - st.pos.x) / gd, dz = (g.z - st.pos.z) / gd; c.position.set(st.pos.x + dx * (1.3 + k * .55), .06, st.pos.z + dz * (1.3 + k * .55)); c.rotation.y = Math.atan2(-dx, -dz); c.userData.m.material.opacity = .12 + .55 * Math.max(0, Math.sin(T * 5 - k * .9)); c.userData.m.material.color.setHex(goalAmber() ? AMB : EM); });
    if (has(0) && g && st.phase === "build") {
      const q = new V(g.x, 1, g.z).project(camera); let ex = q.x, ey = q.y; const behind = q.z > 1; if (behind) { ex = -ex; ey = -ey; }
      const off = behind || Math.abs(ex) > .92 || Math.abs(ey) > .88;
      edgeEl.style.display = off ? "" : "none";
      if (off) { const m = Math.max(Math.abs(ex) / .9, Math.abs(ey) / .82, 1e-3); const cx = ex / m, cy = ey / m, W2 = wrap.clientWidth, H2 = wrap.clientHeight; const ang = Math.atan2(-cy, cx); edgeEl.innerHTML = `<span class="ar" style="transform:rotate(${(ang * 180 / Math.PI + 90).toFixed(0)}deg)">▲</span> ${goalName()}`; edgeEl.className = "fg-edge" + (goalAmber() ? " h" : ""); edgeEl.style.transform = `translate(${((cx * .5 + .5) * W2).toFixed(0)}px, ${((-cy * .5 + .5) * H2).toFixed(0)}px) translate(-50%, -50%)`; }
    } else edgeEl.style.display = "none";
    if (st.t0r) { const end = st.tEndR || performance.now(), b = bestGet(); timerEl.innerHTML = `⏱ ${fmtT((end - st.t0r) / 1000)}${b ? `<span class="rec"> · recorde ${fmtT(b)}</span>` : ""}`; } else { const b = bestGet(); timerEl.innerHTML = b ? `<span class="rec">recorde ${fmtT(b)}</span>` : ""; }
    if (has(8)) drawMini(g);
    // reticle on the current goal
    if (g && st.phase === "build") { const q = new V(g.x, 1.2, g.z).project(camera); const on = q.z < 1 && Math.abs(q.x) < .92 && Math.abs(q.y) < .88; retEl.style.display = on ? "" : "none"; if (on) { retEl.style.transform = `translate(${((q.x * .5 + .5) * wrap.clientWidth).toFixed(0)}px, ${((-q.y * .5 + .5) * wrap.clientHeight).toFixed(0)}px) translate(-50%, -50%)`; retEl.className = "fg-ret" + (goalAmber() ? " h" : ""); retEl.lastChild.textContent = `${goalName()} · ${gd.toFixed(1)} m`; } } else retEl.style.display = "none";
    // tracking box on the rocket while it climbs (and while the first stage comes back)
    if ((st.phase === "launch" && !st.broke) || st.phase === "return") { const q = new V(0, RK.rocket.position.y + 3.5, 0).project(camera); trackEl.style.display = q.z < 1 ? "" : "none"; trackEl.style.transform = `translate(${((q.x * .5 + .5) * wrap.clientWidth).toFixed(0)}px, ${((-q.y * .5 + .5) * wrap.clientHeight).toFixed(0)}px) translate(-50%, -50%)`; trackEl.lastChild.textContent = st.phase === "return" ? `1º estágio · ALT ${Math.max(0, Math.round((RK.rocket.position.y - .7) * 140)).toLocaleString("pt-BR")} m` : `ALT ${Math.round(st.ry * 140).toLocaleString("pt-BR")} m · VEL ${Math.round(st.rv * 140).toLocaleString("pt-BR")} m/s`; } else trackEl.style.display = "none";
    if (T - lastRead > .15) { lastRead = T; const hd = ((oct.rotation.y * 180 / Math.PI) % 360 + 360) % 360; readEl.innerHTML = `<div>VEL <b>${spd.toFixed(1)}</b> m/s</div><div>RUMO <b>${hd.toFixed(0).padStart(3, "0")}°</b></div><div>TRAJE <b>nv ${st.level}</b></div><div>FERR <b>${st.tools}/9</b></div>`; }
    if (st.phase === "launch" && T - lastMission > .1) { lastMission = T; hud.innerHTML = `<b>decolou</b>${has(8) ? ` · ALT ${Math.round(st.ry * 140).toLocaleString("pt-BR")} m · VEL ${Math.round(st.rv * 140).toLocaleString("pt-BR")} m/s` : ""}`; }

    const W = wrap.clientWidth, H = wrap.clientHeight, p = new V();
    const place = (el, pos) => { p.copy(pos).project(camera); const vis = p.z < 1 && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.05 && st.phase !== "launch"; el.style.display = vis ? "" : "none"; if (vis) el.style.transform = `translate(${((p.x * .5 + .5) * W).toFixed(1)}px, ${((-p.y * .5 + .5) * H).toFixed(1)}px) translate(-50%, -100%)`; };
    hands.forEach(h => { const near = Math.hypot(st.pos.x - h.pos.x, st.pos.z - h.pos.z) < 4.6 || (h.i === st.next && st.carry < 0 && st.phase === "build"); if (!near) { h.lab.style.display = "none"; return; } place(h.lab, new V(h.pos.x, 2.6, h.pos.z)); });
    holo.forEach(h => { const show = P.ghost.visible && st.phase === "build" && h.i >= st.next && h.g.parent; h.g.visible = show && (h.g.visible || h.g.position.distanceTo(h.off) < .01); h.g.rotation.y = h.g.visible && h.g.position.distanceTo(h.off) < .01 ? Math.sin(T * .6 + h.i) * .25 : 0; if (h.g.visible && h.g.position.distanceTo(h.off) < .01) place(h.lab, RK.rocket.localToWorld(new V(h.off.x, h.cy + h.off.y + .9, h.off.z))); else h.lab.style.display = "none"; });
    const gn = st.carry >= 0 ? zoneOf(st.carry).name : "";
    if (gn === "plataforma" || Math.hypot(st.pos.x, st.pos.z) < 5) place(padLab, new V(0, .5, 2.4)); else padLab.style.display = "none";
    if (gn === "bunker" || Math.hypot(st.pos.x - RK.bunkerPos.x, st.pos.z - RK.bunkerPos.z) < 4) place(bunLab, new V(RK.bunkerPos.x, 1.4, RK.bunkerPos.z)); else bunLab.style.display = "none";
  }
  function resize() { const w = wrap.clientWidth, h = wrap.clientHeight; if (!w || !h) return; renderer.setSize(w, h); composer.setSize(w, h); bloom.resolution.set(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  const ro = new ResizeObserver(resize);
  ro.observe(wrap);
  lv.set(st.pos.x, .8, st.pos.z);
  ui(); intro();
  raf = requestAnimationFrame(frame);

  return () => {
    alive = false; cancelAnimationFrame(raf); ro.disconnect(); clearInterval(countTimer); clearTimeout(holdTimer);
    document.removeEventListener("fullscreenchange", onFs); document.removeEventListener("webkitfullscreenchange", onFs);
    if (isFs()) { try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) {} }
    if (fsHome) { fsHome.remove(); fsHome = null; wrapBox.remove(); }
    if (cleanupOverlay) cleanupOverlay();
    if (favLink) favLink.href = favBase; document.title = titleBase;
    removeEventListener("keydown", onDown); removeEventListener("keyup", onUp); removeEventListener("blur", onBlur);
    scene.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    composer.dispose && composer.dispose(); renderer.dispose(); renderer.domElement.remove();
  };
}
