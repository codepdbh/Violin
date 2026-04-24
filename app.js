import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const canvas = document.querySelector("#violinCanvas");
const stage = document.querySelector(".stage");
const statusEl = document.querySelector("#status");
const noteRibbon = document.querySelector("#noteRibbon");
const volumeInput = document.querySelector("#volume");
const resonanceInput = document.querySelector("#resonance");
const rotateButton = document.querySelector("#toggleRotate");
const resetButton = document.querySelector("#resetView");
const stringButtons = [...document.querySelectorAll(".string-button")];
const viewButtons = [...document.querySelectorAll(".view-button")];

const stringDefs = [
  { id: "G", label: "Sol", note: "G3", frequency: 196, x: -0.24, radius: 0.015, color: "#b08d51" },
  { id: "D", label: "Re", note: "D4", frequency: 293.66, x: -0.08, radius: 0.012, color: "#d8c18a" },
  { id: "A", label: "La", note: "A4", frequency: 440, x: 0.08, radius: 0.01, color: "#efe0aa" },
  { id: "E", label: "Mi", note: "E5", frequency: 659.25, x: 0.24, radius: 0.008, color: "#f7eac1" }
];

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x17090d, 0.055);

const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
camera.position.set(0, 0.42, 8.6);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 4.8;
controls.maxDistance = 12.2;
controls.maxPolarAngle = Math.PI * 0.78;
controls.target.set(0, 0.28, 0);

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const clock = new THREE.Clock();
const violin = new THREE.Group();
const stringMeshes = new Map();
const hitMeshes = [];

let audioContext;
let masterGain;
let hoverString = null;
let isBowing = false;
let bowedString = null;
let lastBowedAt = 0;
let autoRotate = false;

init();

function init() {
  scene.add(violin);
  addLights();
  addBackdrop();
  buildViolin();
  wireUi();
  setSize();
  animate();
}

function addLights() {
  const ambient = new THREE.HemisphereLight(0xffead1, 0x1a1014, 1.65);
  scene.add(ambient);

  const key = new THREE.DirectionalLight(0xffdeb0, 2.9);
  key.position.set(-4, 5, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(key);

  const rim = new THREE.PointLight(0xd6aa4e, 20, 10);
  rim.position.set(2.8, 1.6, 3.2);
  scene.add(rim);

  const cool = new THREE.PointLight(0x75aaa2, 8, 9);
  cool.position.set(-3.2, -1.2, 4);
  scene.add(cool);
}

function addBackdrop() {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 0.72),
    new THREE.MeshStandardMaterial({
      color: 0x22100d,
      roughness: 0.86,
      metalness: 0.04,
      transparent: true,
      opacity: 0.78
    })
  );
  floor.position.set(0, -2.74, -0.62);
  floor.receiveShadow = true;
  scene.add(floor);

  const archMat = new THREE.MeshStandardMaterial({
    color: 0x916d2d,
    roughness: 0.58,
    metalness: 0.28
  });

  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 5.7, 0.08), archMat);
    pillar.position.set(side * 1.78, 0.2, -0.58);
    scene.add(pillar);
  }

  const archCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.78, 3.03, -0.58),
    new THREE.Vector3(-1.16, 3.62, -0.58),
    new THREE.Vector3(0, 3.82, -0.58),
    new THREE.Vector3(1.16, 3.62, -0.58),
    new THREE.Vector3(1.78, 3.03, -0.58)
  ]);
  const arch = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 64, 0.04, 10), archMat);
  scene.add(arch);
}

function buildViolin() {
  const woodTexture = createWoodTexture();
  woodTexture.colorSpace = THREE.SRGBColorSpace;

  const bodyShape = createBodyShape();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xa24f1f,
    roughness: 0.34,
    metalness: 0.02,
    clearcoat: 0.75,
    clearcoatRoughness: 0.26,
    map: woodTexture
  });
  const topMat = new THREE.MeshPhysicalMaterial({
    color: 0xc06b2a,
    roughness: 0.36,
    metalness: 0.02,
    clearcoat: 0.65,
    clearcoatRoughness: 0.2,
    map: woodTexture
  });

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelSize: 0.035,
    bevelThickness: 0.045,
    bevelSegments: 14,
    steps: 1
  });
  bodyGeo.translate(0, 0, -0.14);
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.castShadow = true;
  body.receiveShadow = true;
  violin.add(body);

  const topPlate = new THREE.Mesh(new THREE.ShapeGeometry(bodyShape, 96), topMat);
  topPlate.position.z = 0.166;
  topPlate.castShadow = true;
  violin.add(topPlate);

  const backPlate = new THREE.Mesh(new THREE.ShapeGeometry(bodyShape, 96), bodyMat);
  backPlate.rotation.y = Math.PI;
  backPlate.position.z = -0.166;
  violin.add(backPlate);

  addPurfling(bodyShape, 0.965, 0.187, 0x2c130d);
  addPurfling(bodyShape, 0.914, 0.189, 0xf2d698);
  addCenterSeam();
  addSoundHoles();
  addNeckAndScroll();
  addBridge();
  addTailpiece();
  addStrings();
  addBow();

  violin.scale.setScalar(0.78);
  violin.position.y = -0.06;
  violin.rotation.x = -0.08;
}

function createBodyShape() {
  const shape = new THREE.Shape();
  shape.moveTo(0, -2.58);
  shape.bezierCurveTo(0.8, -2.58, 1.29, -2.04, 1.22, -1.45);
  shape.bezierCurveTo(1.15, -0.92, 0.58, -0.91, 0.58, -0.42);
  shape.bezierCurveTo(0.58, 0.08, 1.04, 0.12, 0.98, 0.76);
  shape.bezierCurveTo(0.92, 1.36, 0.48, 1.71, 0, 1.75);
  shape.bezierCurveTo(-0.48, 1.71, -0.92, 1.36, -0.98, 0.76);
  shape.bezierCurveTo(-1.04, 0.12, -0.58, 0.08, -0.58, -0.42);
  shape.bezierCurveTo(-0.58, -0.91, -1.15, -0.92, -1.22, -1.45);
  shape.bezierCurveTo(-1.29, -2.04, -0.8, -2.58, 0, -2.58);
  shape.closePath();
  return shape;
}

function addPurfling(shape, scale, z, color) {
  const pts = shape.getPoints(220).map((point) => new THREE.Vector3(point.x * scale, point.y * scale, z));
  pts.push(pts[0].clone());
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.92 })
  );
  violin.add(line);
}

function addCenterSeam() {
  const seam = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, -2.26, 0.191),
      new THREE.Vector3(0, 1.48, 0.191)
    ]),
    new THREE.LineBasicMaterial({ color: 0x592915, transparent: true, opacity: 0.52 })
  );
  violin.add(seam);
}

function addSoundHoles() {
  for (const side of [-1, 1]) {
    const group = new THREE.Group();
    group.position.set(side * 0.45, -0.23, 0.205);
    group.rotation.z = side * -0.16;

    const black = new THREE.MeshBasicMaterial({ color: 0x13090a });
    const upper = new THREE.Mesh(createEllipseShape(0.055, 0.17), black);
    upper.position.set(side * 0.05, 0.31, 0);
    group.add(upper);

    const lower = new THREE.Mesh(createEllipseShape(0.06, 0.2), black);
    lower.position.set(side * -0.05, -0.31, 0);
    group.add(lower);

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * -0.08, 0.32, 0.01),
      new THREE.Vector3(side * 0.12, 0.08, 0.01),
      new THREE.Vector3(side * -0.12, -0.1, 0.01),
      new THREE.Vector3(side * 0.08, -0.36, 0.01)
    ]);
    const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.018, 8), black);
    group.add(stem);

    violin.add(group);
  }
}

function createEllipseShape(rx, ry) {
  const shape = new THREE.Shape();
  shape.absellipse(0, 0, rx, ry, 0, Math.PI * 2, false, 0);
  return new THREE.ShapeGeometry(shape, 36);
}

function addNeckAndScroll() {
  const neckMat = new THREE.MeshPhysicalMaterial({
    color: 0x5d2c16,
    roughness: 0.42,
    clearcoat: 0.45,
    clearcoatRoughness: 0.28
  });
  const ebonyMat = new THREE.MeshStandardMaterial({ color: 0x120d0d, roughness: 0.42, metalness: 0.04 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd6aa4e, roughness: 0.35, metalness: 0.34 });

  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.72, 0.18), neckMat);
  neck.position.set(0, 2.4, 0.02);
  neck.castShadow = true;
  violin.add(neck);

  const boardShape = new THREE.Shape();
  boardShape.moveTo(-0.28, 0.66);
  boardShape.lineTo(0.28, 0.66);
  boardShape.lineTo(0.15, 3.18);
  boardShape.lineTo(-0.15, 3.18);
  boardShape.closePath();
  const boardGeo = new THREE.ExtrudeGeometry(boardShape, {
    depth: 0.075,
    bevelEnabled: true,
    bevelSize: 0.015,
    bevelThickness: 0.018,
    bevelSegments: 8
  });
  boardGeo.translate(0, 0, 0.16);
  const fingerboard = new THREE.Mesh(boardGeo, ebonyMat);
  fingerboard.castShadow = true;
  violin.add(fingerboard);

  const nut = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.07, 0.09), goldMat);
  nut.position.set(0, 1.76, 0.28);
  nut.castShadow = true;
  violin.add(nut);

  const pegbox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.56, 0.2), neckMat);
  pegbox.position.set(0, 3.43, 0.02);
  pegbox.castShadow = true;
  violin.add(pegbox);

  const scroll = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.035, 12, 64, Math.PI * 1.72), neckMat);
  scroll.position.set(0, 3.8, 0.06);
  scroll.rotation.z = -0.9;
  scroll.castShadow = true;
  violin.add(scroll);

  const scrollEye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), goldMat);
  scrollEye.position.set(0.04, 3.81, 0.06);
  violin.add(scrollEye);

  const pegPositions = [
    [-0.22, 3.26],
    [0.22, 3.37],
    [-0.22, 3.5],
    [0.22, 3.61]
  ];
  pegPositions.forEach(([x, y], index) => {
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.52, 18), neckMat);
    peg.rotation.z = Math.PI / 2;
    peg.position.set(x, y, 0.03);
    peg.castShadow = true;
    violin.add(peg);

    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 18, 12), neckMat);
    knob.scale.set(1.28, 0.74, 0.7);
    knob.position.set(x + (index % 2 === 0 ? -0.28 : 0.28), y, 0.03);
    knob.castShadow = true;
    violin.add(knob);
  });
}

function addBridge() {
  const bridgeMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0c184,
    roughness: 0.5,
    metalness: 0.03,
    clearcoat: 0.25
  });
  const bridgeShape = new THREE.Shape();
  bridgeShape.moveTo(-0.42, -0.94);
  bridgeShape.quadraticCurveTo(-0.36, -0.58, -0.24, -0.48);
  bridgeShape.quadraticCurveTo(-0.08, -0.41, 0, -0.5);
  bridgeShape.quadraticCurveTo(0.08, -0.41, 0.24, -0.48);
  bridgeShape.quadraticCurveTo(0.36, -0.58, 0.42, -0.94);
  bridgeShape.lineTo(0.28, -1.02);
  bridgeShape.lineTo(0.16, -0.76);
  bridgeShape.lineTo(-0.16, -0.76);
  bridgeShape.lineTo(-0.28, -1.02);
  bridgeShape.closePath();

  const bridgeGeo = new THREE.ExtrudeGeometry(bridgeShape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelSize: 0.008,
    bevelThickness: 0.012,
    bevelSegments: 5
  });
  bridgeGeo.translate(0, 0, 0.275);
  const bridge = new THREE.Mesh(bridgeGeo, bridgeMat);
  bridge.castShadow = true;
  violin.add(bridge);
}

function addTailpiece() {
  const ebonyMat = new THREE.MeshStandardMaterial({ color: 0x100b0b, roughness: 0.5, metalness: 0.08 });
  const tailShape = new THREE.Shape();
  tailShape.moveTo(-0.36, -2.3);
  tailShape.quadraticCurveTo(-0.31, -1.76, -0.24, -1.34);
  tailShape.quadraticCurveTo(0, -1.17, 0.24, -1.34);
  tailShape.quadraticCurveTo(0.31, -1.76, 0.36, -2.3);
  tailShape.quadraticCurveTo(0, -2.49, -0.36, -2.3);

  const geo = new THREE.ExtrudeGeometry(tailShape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelSize: 0.018,
    bevelThickness: 0.02,
    bevelSegments: 8
  });
  geo.translate(0, 0, 0.2);
  const tailpiece = new THREE.Mesh(geo, ebonyMat);
  tailpiece.castShadow = true;
  violin.add(tailpiece);

  const saddle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.07, 20),
    new THREE.MeshStandardMaterial({ color: 0xd6aa4e, roughness: 0.35, metalness: 0.45 })
  );
  saddle.rotation.x = Math.PI / 2;
  saddle.position.set(0, -2.43, 0.25);
  violin.add(saddle);
}

function addStrings() {
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });

  stringDefs.forEach((def) => {
    const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color(def.color),
      roughness: 0.18,
      metalness: 0.78,
      emissive: new THREE.Color(0x000000)
    });
    const curve = createStringCurve(def, 0, 0);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 80, def.radius, 8), material);
    mesh.userData = { ...def, energy: 0, lastPlayed: 0 };
    mesh.castShadow = true;
    violin.add(mesh);

    const hit = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.065, 8), hitMat);
    hit.userData = { stringId: def.id };
    violin.add(hit);

    stringMeshes.set(def.id, mesh);
    hitMeshes.push(hit);
  });
}

function addBow() {
  const wood = new THREE.MeshStandardMaterial({ color: 0x6d3519, roughness: 0.45, metalness: 0.05 });
  const hair = new THREE.MeshBasicMaterial({ color: 0xf6ead4, transparent: true, opacity: 0.72 });

  const bowGroup = new THREE.Group();
  bowGroup.position.set(1.18, -0.15, 0.28);
  bowGroup.rotation.z = -0.12;

  const stickCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -1.8, 0),
    new THREE.Vector3(0.08, -0.65, 0.02),
    new THREE.Vector3(0.08, 0.65, 0.02),
    new THREE.Vector3(0, 1.75, 0)
  ]);
  const stick = new THREE.Mesh(new THREE.TubeGeometry(stickCurve, 48, 0.018, 8), wood);
  bowGroup.add(stick);

  const hairCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.09, -1.65, 0),
    new THREE.Vector3(-0.1, -0.3, 0),
    new THREE.Vector3(-0.1, 1.54, 0)
  ]);
  const hairMesh = new THREE.Mesh(new THREE.TubeGeometry(hairCurve, 48, 0.009, 6), hair);
  bowGroup.add(hairMesh);

  const frog = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.09), wood);
  frog.position.set(-0.03, -1.72, 0);
  bowGroup.add(frog);

  violin.add(bowGroup);
}

function createStringCurve(def, vibration, elapsed) {
  const base = new THREE.CatmullRomCurve3([
    new THREE.Vector3(def.x * 0.46, -2.39, 0.31),
    new THREE.Vector3(def.x * 0.72, -0.82, 0.575),
    new THREE.Vector3(def.x * 0.44, 1.77, 0.39),
    new THREE.Vector3(def.x * 1.12, 3.42, 0.2)
  ]);

  const points = [];
  for (let index = 0; index <= 42; index += 1) {
    const t = index / 42;
    const p = base.getPoint(t);
    const envelope = Math.sin(t * Math.PI);
    const flutter = Math.sin(t * Math.PI * 9 + elapsed * def.frequency * 0.026);
    p.x += flutter * vibration * envelope;
    points.push(p);
  }
  return new THREE.CatmullRomCurve3(points);
}

function createWoodTexture() {
  const textureCanvas = document.createElement("canvas");
  textureCanvas.width = 512;
  textureCanvas.height = 512;
  const ctx = textureCanvas.getContext("2d");

  const gradient = ctx.createLinearGradient(0, 0, 512, 512);
  gradient.addColorStop(0, "#8d3d18");
  gradient.addColorStop(0.45, "#ca7431");
  gradient.addColorStop(1, "#5f2712");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 1) {
    const wave = Math.sin(y * 0.045) * 12 + Math.sin(y * 0.012) * 26;
    ctx.strokeStyle = `rgba(51, 20, 10, ${0.08 + (y % 17) / 260})`;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(130 + wave, y - 18, 292 - wave, y + 20, 512, y + Math.sin(y * 0.03) * 8);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(textureCanvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1.1, 1.8);
  return texture;
}

function wireUi() {
  window.addEventListener("resize", setSize);

  renderer.domElement.addEventListener("pointermove", onPointerMove);
  renderer.domElement.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointerup", onPointerUp);

  stringButtons.forEach((button) => {
    button.addEventListener("click", () => pluckString(button.dataset.string, 1));
  });

  rotateButton.addEventListener("click", () => {
    autoRotate = !autoRotate;
    rotateButton.setAttribute("aria-pressed", String(autoRotate));
  });

  resetButton.addEventListener("click", () => setCameraView("front"));

  viewButtons.forEach((button) => {
    button.addEventListener("click", () => setCameraView(button.dataset.view));
  });

  window.addEventListener("keydown", (event) => {
    const keyMap = { 1: "G", 2: "D", 3: "A", 4: "E" };
    if (keyMap[event.key]) {
      pluckString(keyMap[event.key], 1);
    }
  });
}

function setCameraView(view) {
  const positions = {
    front: new THREE.Vector3(0, 0.42, 8.6),
    left: new THREE.Vector3(-6.8, 0.56, 3.6),
    top: new THREE.Vector3(0, 7.2, 3.65)
  };
  camera.position.copy(positions[view] ?? positions.front);
  controls.target.set(0, 0.28, 0);
  controls.update();
}

function onPointerMove(event) {
  setPointer(event);
  const hit = getStringHit();
  setHoverString(hit?.object.userData.stringId ?? null);

  if (isBowing && hit) {
    const stringId = hit.object.userData.stringId;
    const now = performance.now();
    if (stringId !== bowedString || now - lastBowedAt > 150) {
      bowedString = stringId;
      lastBowedAt = now;
      pluckString(stringId, 0.68);
    }
  }
}

function onPointerDown(event) {
  setPointer(event);
  const hit = getStringHit();
  if (!hit) {
    return;
  }

  event.preventDefault();
  isBowing = true;
  controls.enabled = false;
  bowedString = hit.object.userData.stringId;
  lastBowedAt = performance.now();
  pluckString(bowedString, 1);
}

function onPointerUp() {
  isBowing = false;
  bowedString = null;
  controls.enabled = true;
}

function setPointer(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
}

function getStringHit() {
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(hitMeshes, false);
  return hits[0] ?? null;
}

function setHoverString(stringId) {
  if (hoverString === stringId) {
    return;
  }

  hoverString = stringId;
  stringMeshes.forEach((mesh, id) => {
    mesh.material.emissive.set(id === stringId ? 0x4f340c : 0x000000);
  });
}

function pluckString(stringId, intensity) {
  const def = stringDefs.find((item) => item.id === stringId);
  const mesh = stringMeshes.get(stringId);
  if (!def || !mesh) {
    return;
  }

  mesh.userData.energy = Math.max(mesh.userData.energy, 0.09 * intensity);
  mesh.userData.lastPlayed = performance.now();
  playNote(def.frequency, intensity);
  updateUiForNote(def);
}

function updateUiForNote(def) {
  statusEl.textContent = `${def.label} ${def.note}`;
  noteRibbon.textContent = def.label;
  noteRibbon.classList.remove("is-live");
  window.requestAnimationFrame(() => noteRibbon.classList.add("is-live"));

  stringButtons.forEach((button) => {
    const isActive = button.dataset.string === def.id;
    button.classList.toggle("is-active", isActive);
  });

  window.clearTimeout(updateUiForNote.timeout);
  updateUiForNote.timeout = window.setTimeout(() => {
    stringButtons.forEach((button) => button.classList.remove("is-active"));
  }, 520);
}

function ensureAudio() {
  if (audioContext) {
    if (audioContext.state === "suspended") {
      audioContext.resume();
    }
    return;
  }

  audioContext = new AudioContext();
  masterGain = audioContext.createGain();
  masterGain.gain.value = Number(volumeInput.value);

  const compressor = audioContext.createDynamicsCompressor();
  compressor.threshold.value = -18;
  compressor.knee.value = 18;
  compressor.ratio.value = 8;
  compressor.attack.value = 0.006;
  compressor.release.value = 0.22;

  masterGain.connect(compressor);
  compressor.connect(audioContext.destination);

  volumeInput.addEventListener("input", () => {
    masterGain.gain.setTargetAtTime(Number(volumeInput.value), audioContext.currentTime, 0.02);
  });
}

function playNote(frequency, intensity) {
  ensureAudio();

  const now = audioContext.currentTime;
  const resonance = Number(resonanceInput.value);
  const gain = audioContext.createGain();
  const filter = audioContext.createBiquadFilter();
  const osc = audioContext.createOscillator();
  const overtone = audioContext.createOscillator();

  filter.type = "lowpass";
  filter.frequency.setValueAtTime(2800 + intensity * 900, now);
  filter.Q.setValueAtTime(2.2, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.34 * intensity + 0.02, now + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.001, now + resonance);

  osc.type = "triangle";
  osc.frequency.setValueAtTime(frequency, now);
  osc.detune.setValueAtTime(-4, now);

  overtone.type = "sine";
  overtone.frequency.setValueAtTime(frequency * 2.01, now);
  overtone.detune.setValueAtTime(5, now);

  osc.connect(filter);
  overtone.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);

  osc.start(now);
  overtone.start(now);
  osc.stop(now + resonance + 0.08);
  overtone.stop(now + resonance + 0.08);
}

function setSize() {
  const { width, height } = stage.getBoundingClientRect();
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

function animate() {
  const elapsed = clock.getElapsedTime();
  controls.autoRotate = autoRotate;
  controls.autoRotateSpeed = 0.72;
  controls.update();

  stringMeshes.forEach((mesh) => {
    mesh.userData.energy *= 0.925;
    if (mesh.userData.energy < 0.001) {
      mesh.userData.energy = 0;
    }
    const curve = createStringCurve(mesh.userData, mesh.userData.energy, elapsed);
    mesh.geometry.dispose();
    mesh.geometry = new THREE.TubeGeometry(curve, 80, mesh.userData.radius, 8);
  });

  renderer.render(scene, camera);
  window.requestAnimationFrame(animate);
}
