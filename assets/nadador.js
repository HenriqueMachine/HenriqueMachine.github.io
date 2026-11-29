// The swimming octopus: one octopus for the whole site. It sits in the guide slot while it types,
// then swims after the cursor with a soft lag and stops beside it. It points at links and buttons,
// hops on a click, and changes its outfit for each chapter.
import * as THREE from "three";
import { buildOctopus } from "./polvo3d.js";

export function createSwimmer({ reduce = false } = {}) {
  const probe = document.createElement("canvas");
  if (!(probe.getContext("webgl2") || probe.getContext("webgl"))) return null;
  const S = 132;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(S, S, false); renderer.setClearColor(0, 0);
  const cvs = renderer.domElement; cvs.className = "swim"; cvs.setAttribute("aria-hidden", "true"); document.body.appendChild(cvs);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, .1, 50); cam.position.set(0, 1.0, 6.2); cam.lookAt(0, .9, 0);
  const o = buildOctopus(); scene.add(o.group);
  const touch = matchMedia("(hover: none)").matches;

  const pos = { x: -200, y: -200 }, vel = { x: 0, y: 0 };
  let paused = false, mouse = null, lastMove = -1e9, home = null, typing = false, hover = null, hop = 0, T = 0, last = performance.now(), squash = 0, nextOutfit = null, hidden = false, placed = false;

  addEventListener("pointermove", e => { mouse = { x: e.clientX, y: e.clientY }; lastMove = performance.now(); hover = e.target && e.target.closest ? e.target.closest("a, button, [role=button]") : null; hidden = !!(e.target && e.target.closest && e.target.closest(".fg, .f3")); }, { passive: true });
  addEventListener("pointerdown", e => { mouse = { x: e.clientX, y: e.clientY }; lastMove = performance.now(); hop = 1; }, { passive: true });
  addEventListener("pointerleave", () => { mouse = null; });
  document.addEventListener("mouseleave", () => { mouse = null; });

  function homeRect() { if (!home || !home.isConnected) return null; const r = home.getBoundingClientRect(); if (!r.width) return null; return { x: r.left + r.width / 2, y: r.top + r.height / 2, vis: r.bottom > 0 && r.top < innerHeight }; }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now; T += dt;
    if (paused) { cvs.style.opacity = "0"; return; }
    const h = homeRect();
    const idle = now - lastMove > (touch ? 2500 : 1e9);
    let tx, ty, atHome = false;
    if ((typing || !mouse || idle || reduce) && h) { tx = h.x; ty = h.y; atHome = true; }
    else if (mouse) { const side = mouse.x > innerWidth - 120 ? -1 : 1; tx = mouse.x + side * 58; ty = mouse.y + 34; }
    else { tx = innerWidth - 80; ty = innerHeight - 120; }
    if (!placed && h) { pos.x = h.x; pos.y = h.y; placed = true; }
    // spring with damping: a soft lag, then it stops beside the cursor
    const k = 26, damp = Math.exp(-dt * 7.5);
    vel.x = (vel.x + (tx - pos.x) * k * dt) * damp; vel.y = (vel.y + (ty - pos.y) * k * dt) * damp;
    pos.x += vel.x * dt; pos.y += vel.y * dt;
    const speed = Math.hypot(vel.x, vel.y);

    // look and lean: towards where it swims, or at the link it points to
    let lx = 0, ly = 0, lean = Math.max(-.5, Math.min(.5, -vel.x * .0012));
    if (hover && !atHome) { const r = hover.getBoundingClientRect(); const dx = r.left + r.width / 2 - pos.x, dy = r.top + r.height / 2 - pos.y; lx = Math.max(-.9, Math.min(.9, dx / 200)); ly = Math.max(-.4, Math.min(.5, dy / 300)); lean += Math.max(-.35, Math.min(.35, -dx / 500)); }
    else if (mouse && !atHome) { lx = Math.max(-.8, Math.min(.8, (mouse.x - pos.x) / 220)); ly = Math.max(-.4, Math.min(.4, (mouse.y - pos.y) / 300)); }
    o.setLook(lx, ly);
    o.group.rotation.z += (lean - o.group.rotation.z) * Math.min(1, dt * 6);
    o.group.rotation.x += (Math.max(-.4, Math.min(.4, vel.y * .0009)) - o.group.rotation.x) * Math.min(1, dt * 6);
    o.group.rotation.y = Math.sin(T * .6) * .2 + lx * .3;
    o.anim(T, dt, Math.min(1.6, speed / 380) + (typing ? .6 : 0) + (hover ? .4 : 0));
    // outfit change: a quick squash, the swap in the middle
    if (squash > 0) { squash = Math.max(0, squash - dt * 3); const s = 1 - Math.sin((1 - squash) * Math.PI) * .45; o.group.scale.set(1 + (1 - s) * .5, s, 1 + (1 - s) * .5); if (nextOutfit && squash < .5) { o.setOutfit(nextOutfit, true); nextOutfit = null; } }
    else o.group.scale.setScalar(1);
    hop = Math.max(0, hop - dt * 3.2);
    const hy = Math.sin(hop * Math.PI) * 18 + (hover && !atHome ? Math.sin(T * 8) * 2 : 0);
    const scale = atHome ? .5 : .85;
    cvs.style.transform = `translate(${(pos.x - S / 2).toFixed(1)}px, ${(pos.y - S / 2 - hy).toFixed(1)}px) scale(${scale})`;
    cvs.style.opacity = hidden || (atHome && h && !h.vis) ? "0" : "1";
    renderer.render(scene, cam);
  }
  requestAnimationFrame(frame);

  return {
    setHome(el) { home = el; if (el) el.classList.add("swimhome"); },
    setTyping(b) { typing = b; },
    setPaused(b) { paused = b; },
    setOutfit(list, animate = true) { if (!animate || reduce) { o.setOutfit(list); return; } nextOutfit = list; squash = 1; },
  };
}
