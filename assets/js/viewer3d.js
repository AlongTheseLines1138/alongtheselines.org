/* Along These Lines: the 3D model in a kit page's gallery.

   A figure.gallery-main with data-model="...glb" gets a WebGL view of that model (made by
   Website/tools/export_model.py) laid over its photo. The photo is the poster: it stays
   until the model has loaded and drawn, and stays for good if WebGL or the download
   fails. The model carries the hero photo's camera, so the first frame matches it.

   site.js toggles the figure's "is-3d" class when a thumbnail with data-viewer is picked;
   this file adds "is-ready" once the model is drawn. Mouse: drag to turn, right-drag or
   shift-drag to pan, scroll to zoom once you've clicked the model (so the page still
   scrolls past it). Touch: swipe sideways to turn (up and down still scroll the page);
   full screen takes every gesture. Keys: arrows turn, + and - zoom, 0 resets. */

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const fig = document.querySelector(".gallery-main[data-model]");

function safely(fn) {
  return (...args) => {
    try { fn(...args); }
    catch (err) {                        // leave the photo, as if there were no 3D view
      console.warn("3D view unavailable:", err);
      const stage = fig.querySelector(".viewer3d");
      if (stage) stage.remove();
      fig.classList.remove("is-ready");
    }
  };
}

const ICONS = {
  reset: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4.5v4h4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  expand: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  shrink: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};

function start(fig) {
  const build = safely(buildViewer);
  const saveData = navigator.connection && navigator.connection.saveData;
  if (!saveData) { build(fig); return; }
  // On a metered connection, wait until the visitor asks for the model.
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "viewer3d-load";
  btn.textContent = "Turn her around in 3D";
  fig.appendChild(btn);
  btn.addEventListener("click", () => { btn.remove(); build(fig); }, { once: true });
}

function buildViewer(fig) {
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");

  const stage = document.createElement("div");
  stage.className = "viewer3d";
  stage.innerHTML =
    '<canvas tabindex="0" role="img" aria-label="3D model of the finished, painted boat. ' +
      'Drag or use the arrow keys to turn it; plus and minus zoom; 0 resets the view."></canvas>' +
    '<p class="viewer3d-hint" aria-hidden="true">' +
      (coarse ? "Swipe to turn"
              : 'Drag to turn<span class="viewer3d-hint-more"> &middot; click, then scroll to zoom</span>') + "</p>" +
    '<div class="viewer3d-tools">' +
      '<button type="button" data-act="reset" aria-label="Reset the view" title="Reset the view">' + ICONS.reset + "</button>" +
      '<button type="button" data-act="expand" aria-label="Full screen" aria-pressed="false" title="Full screen">' + ICONS.expand + "</button>" +
    "</div>" +
    '<div class="viewer3d-progress" aria-hidden="true"><span></span></div>';
  fig.insertBefore(stage, fig.querySelector("figcaption"));
  const canvas = stage.querySelector("canvas");
  const bar = stage.querySelector(".viewer3d-progress span");
  const expandBtn = stage.querySelector('[data-act="expand"]');

  // throws without WebGL, and safely() puts the photo back
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 1.0;       // the clearcoat's reflections lift the navy, as in the photos
  pmrem.dispose();

  // The photo studio's lights (render_photos.py; render_photos_seiner.py's studio is the
  // same, scaled up, so the directions hold for both boats), Blender (x, y, z) -> glTF
  // (x, z, -y), fixed to the boat, so turning her is walking round her in the studio.
  // Strengths are matched by eye to the painted hero photos the first frame replaces.
  const centre = new THREE.Vector3(0.23, 0.06, 0);
  [["#fff1dc", 3.2, [0.55, 1.1, 1.0]],      // key
   ["#dfe9f5", 0.9, [-0.6, 0.7, -0.9]],     // fill
   ["#ffffff", 1.5, [0.23, 1.4, 0.0]],      // top
   ["#ffffff", 1.0, [-0.7, 0.35, 0.5]]      // rim
  ].forEach(([color, intensity, p]) => {
    const l = new THREE.DirectionalLight(color, intensity);
    l.position.set(p[0], p[1], p[2]);
    l.target.position.copy(centre);
    scene.add(l, l.target);
  });
  scene.add(new THREE.HemisphereLight("#dfe6ee", "#8f877a", 0.55));   // so her bottom isn't black

  const camera = new THREE.PerspectiveCamera(21, 1.6, 0.005, 20);
  const controls = new OrbitControls(camera, canvas);
  canvas.style.touchAction = "";          // OrbitControls sets "none"; site.css decides (pan-y)
  controls.enabled = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.rotateSpeed = 0.7;
  controls.zoomToCursor = true;
  controls.screenSpacePanning = true;
  controls.minPolarAngle = 0;
  controls.maxPolarAngle = Math.PI;      // all the way round: under her keel too

  const home = { yfov: 21, aspect: 1.6, position: new THREE.Vector3(), target: new THREE.Vector3() };
  let tween = null;
  let dirty = true;
  let queued = false;
  let last = 0;

  // The photo is framed tight, and turned she'd run out of the frame; so on the first
  // grab the camera eases back to ORBIT times the photo's distance. Reset brings the
  // photo's framing back (and the next grab eases back again).
  const ORBIT = 1.3;
  let atHome = true;
  let backOff = 0;                        // the distance being eased back to, or 0
  function orbitDistance() { return home.position.distanceTo(home.target) * ORBIT; }
  function leaveHome() {
    if (!atHome) return;
    atHome = false;
    if (camera.position.distanceTo(controls.target) < orbitDistance()) backOff = orbitDistance();
  }
  function stepBackOff(dt) {
    const off = camera.position.clone().sub(controls.target);
    const r = off.length();
    const next = r + (backOff - r) * (1 - Math.exp(-dt / 160));
    camera.position.copy(controls.target).addScaledVector(off.normalize(), next);
    if (Math.abs(backOff - next) < 1e-4) backOff = 0;
  }

  function active() { return fig.classList.contains("is-3d") && !document.hidden; }

  function frame(now) {
    queued = false;
    const dt = Math.max(1, Math.min(now - last, 50));
    last = now;
    if (!active() || !controls.enabled) return;
    let moving = false;
    if (tween) moving = stepTween(now) || moving;
    if (backOff) { stepBackOff(dt); moving = true; }
    moving = controls.update() || moving;
    if (moving || dirty) { renderer.render(scene, camera); dirty = false; }
    if (moving || tween) schedule();
  }
  function schedule() {
    if (!queued) { queued = true; last = performance.now(); requestAnimationFrame(frame); }
  }
  controls.addEventListener("change", schedule);
  controls.addEventListener("start", () => { tween = null; leaveHome(); used(); });

  // Fit the field of view to the frame the way the photo is fitted (object-fit: contain):
  // the photo's whole width, or its whole height if the frame is wider than the photo.
  function fit() {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const a = w / h;
    const tanY = Math.tan(THREE.MathUtils.degToRad(home.yfov) / 2);
    const t = a >= home.aspect ? tanY : tanY * home.aspect / a;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(t));
    camera.aspect = a;
    camera.updateProjectionMatrix();
    dirty = true;
    schedule();
  }
  new ResizeObserver(fit).observe(stage);
  fig.addEventListener("atl:gallery", () => { dirty = true; schedule(); });
  document.addEventListener("visibilitychange", () => { dirty = true; schedule(); });

  // ---- moving the camera by keys and the reset button: in spherical coordinates
  // about the target, so a move never swings through the boat
  const sph = new THREE.Spherical();
  function pose(position, target) {
    return { s: new THREE.Spherical().setFromVector3(position.clone().sub(target)), t: target.clone() };
  }
  function goTo(to, ms) {
    const from = pose(camera.position, controls.target);
    let dTheta = to.s.theta - from.s.theta;
    dTheta = Math.atan2(Math.sin(dTheta), Math.cos(dTheta));        // the short way round
    if (still.matches) ms = 0;
    backOff = 0;
    tween = { from, to, dTheta, t0: performance.now(), ms };
    schedule();
  }
  function stepTween(now) {
    const { from, to, dTheta, t0, ms } = tween;
    const u = ms ? Math.min(1, (now - t0) / ms) : 1;
    const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    sph.set(from.s.radius + (to.s.radius - from.s.radius) * e,
            from.s.phi + (to.s.phi - from.s.phi) * e,
            from.s.theta + dTheta * e);
    controls.target.lerpVectors(from.t, to.t, e);
    camera.position.setFromSpherical(sph).add(controls.target);
    camera.lookAt(controls.target);
    if (u >= 1) tween = null;
    return true;
  }
  function nudge(dTheta, dPhi, zoom) {
    // from where the last key was taking her, so quick presses add up
    const p = tween ? { s: tween.to.s.clone(), t: tween.to.t.clone() }
                    : pose(camera.position, controls.target);
    p.s.theta += dTheta;
    p.s.phi = THREE.MathUtils.clamp(p.s.phi + dPhi, 0.001, Math.PI - 0.001);
    const backingOff = atHome && zoom === 1;
    if (backingOff) p.s.radius = Math.max(p.s.radius, orbitDistance());
    atHome = false;
    p.s.radius = THREE.MathUtils.clamp(p.s.radius * zoom, controls.minDistance, controls.maxDistance);
    goTo(p, backingOff ? 450 : 220);
  }
  function reset() {
    goTo(pose(home.position, home.target), 650);
    atHome = true;
  }

  canvas.addEventListener("keydown", (e) => {
    const step = Math.PI / 12;
    const k = e.key;
    if (k === "ArrowLeft") nudge(-step, 0, 1);
    else if (k === "ArrowRight") nudge(step, 0, 1);
    else if (k === "ArrowUp") nudge(0, -step, 1);
    else if (k === "ArrowDown") nudge(0, step, 1);
    else if (k === "+" || k === "=") nudge(0, 0, 0.8);
    else if (k === "-" || k === "_") nudge(0, 0, 1.25);
    else if (k === "0" || k === "Home") reset();
    else return;
    e.preventDefault();
    used();
  });

  // ---- scroll to zoom only once the model has been clicked (or it's full screen, or
  // a trackpad pinch, which arrives as a ctrl-wheel), so the page scrolls past it
  let armed = false;
  stage.addEventListener("pointerdown", (e) => {
    armed = true;
    if (!e.isPrimary) backOff = 0;        // a pinch: leave the distance to the fingers
  });
  stage.addEventListener("pointerleave", () => { armed = false; });
  stage.addEventListener("wheel", (e) => {
    controls.enableZoom = armed || e.ctrlKey || stage.classList.contains("is-expanded");
    if (controls.enableZoom) { backOff = 0; atHome = false; used(); }
  }, { capture: true, passive: true });

  function used() { stage.classList.add("is-used"); }

  // ---- full screen: the stage fills the window (works on phones without the
  // Fullscreen API) and takes every touch gesture
  function setExpanded(on) {
    stage.classList.toggle("is-expanded", on);
    document.documentElement.classList.toggle("viewer3d-open", on);
    expandBtn.setAttribute("aria-pressed", on ? "true" : "false");
    expandBtn.setAttribute("aria-label", on ? "Leave full screen" : "Full screen");
    expandBtn.title = on ? "Leave full screen" : "Full screen";
    expandBtn.innerHTML = on ? ICONS.shrink : ICONS.expand;
    canvas.focus({ preventScroll: true });
  }
  stage.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    if (b.dataset.act === "reset") reset();
    else setExpanded(!stage.classList.contains("is-expanded"));
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && stage.classList.contains("is-expanded")) setExpanded(false);
  });

  // ---- load
  const draco = new DRACOLoader();
  draco.setDecoderPath(import.meta.resolve("three/addons/libs/draco/gltf/"));
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  loader.load(fig.dataset.model, safely((gltf) => {
    const model = gltf.scene;
    model.updateMatrixWorld(true);
    const box = new THREE.Box3();
    model.traverse((o) => { if (o.isMesh) box.expandByObject(o); });
    scene.add(model);
    scene.add(contactShadow(box));

    // open on the photo's camera, turning about the point on its line of sight nearest
    // the middle of the boat
    const cam = gltf.cameras && gltf.cameras[0];
    if (cam) {
      cam.getWorldPosition(home.position);
      home.yfov = cam.fov;
      home.aspect = cam.aspect || 1.6;
      const ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.getWorldQuaternion(new THREE.Quaternion()));
      const mid = box.getCenter(new THREE.Vector3());
      home.target.copy(home.position).addScaledVector(ahead, mid.clone().sub(home.position).dot(ahead));
    } else {
      home.target.copy(box.getCenter(new THREE.Vector3()));
      home.position.copy(home.target).add(new THREE.Vector3(0.45, 0.2, 0.55));
    }
    camera.position.copy(home.position);
    controls.target.copy(home.target);
    const d = home.position.distanceTo(home.target);
    controls.minDistance = d * 0.2;
    controls.maxDistance = d * 2.5;
    controls.cursor.copy(home.target);                   // panning stays near the boat
    controls.maxTargetRadius = box.getSize(new THREE.Vector3()).length() * 0.5;
    controls.enabled = true;
    controls.update();
    fit();
    renderer.render(scene, camera);
    dirty = false;
    stage.querySelector(".viewer3d-progress").remove();
    fig.classList.add("is-ready");
    draco.dispose();
  }), (e) => {
    if (e.total) bar.style.width = Math.round(100 * e.loaded / e.total) + "%";
  }, (err) => {
    console.warn("3D model failed to load:", err);
    stage.remove();
    renderer.dispose();
  });
}

// A soft shadow on the ground under the keel, drawn once into a texture. Seen only from
// above: from below the ground isn't there.
function contactShadow(box) {
  const size = box.getSize(new THREE.Vector3());
  const c = document.createElement("canvas");
  c.width = c.height = 256;                 // a round blur, stretched by the plane into
  const g = c.getContext("2d");             // an ellipse, long fore and aft
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, "rgba(0,0,0,0.55)");
  grad.addColorStop(0.35, "rgba(0,0,0,0.32)");
  grad.addColorStop(0.7, "rgba(0,0,0,0.08)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(size.x * 1.35, size.z * 1.9),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })
  );
  mesh.rotation.x = -Math.PI / 2;
  const mid = box.getCenter(new THREE.Vector3());
  mesh.position.set(mid.x, box.min.y + 0.0003, mid.z);
  mesh.renderOrder = -1;
  return mesh;
}

if (fig) start(fig);
