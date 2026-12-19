import * as THREE from "three";

// ---------------------------------------------------------------------------
// Web Audio Synthesizer (zero external assets)
// ---------------------------------------------------------------------------
class SoundFX {
  constructor() {
    this.ctx = null;
  }
  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }
  tone(freq, dur, type = "sine", vol = 0.12, slideTo = null) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }
  jump(squeaky = false) {
    if (squeaky) this.tone(520, 0.14, "triangle", 0.14, 980);
    else this.tone(260, 0.16, "triangle", 0.14, 520);
  }
  yeet() { this.tone(340, 0.1, "sine", 0.12, 160); }
  curse() { this.tone(140, 0.3, "sawtooth", 0.12, 310); }
  bounce() { this.tone(220, 0.28, "sine", 0.18, 780); }
  present() {
    this.tone(587.33, 0.1, "triangle", 0.14);
    setTimeout(() => this.tone(880, 0.16, "triangle", 0.14), 60);
  }
  checkpoint() {
    this.tone(523.25, 0.12, "sine", 0.14);
    setTimeout(() => this.tone(659.25, 0.12, "sine", 0.14), 80);
    setTimeout(() => this.tone(783.99, 0.2, "sine", 0.14), 160);
  }
  bonk() { this.tone(180, 0.25, "sawtooth", 0.14, 70); }
  sizzle() { this.tone(420, 0.35, "sawtooth", 0.12, 95); }
  win() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.22, "triangle", 0.16), i * 110);
    });
  }
}

const sfx = new SoundFX();

// ---------------------------------------------------------------------------
// Scene, Renderer, Camera
// ---------------------------------------------------------------------------
const canvas = document.getElementById("game-canvas");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b162c);
scene.fog = new THREE.FogExp2(0x0b162c, 0.011);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 300);

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Lights
const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.85);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.15);
dirLight.position.set(25, 45, 20);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(2048, 2048);
dirLight.shadow.camera.near = 1;
dirLight.shadow.camera.far = 140;
const d = 55;
dirLight.shadow.camera.left = -d;
dirLight.shadow.camera.right = d;
dirLight.shadow.camera.top = d;
dirLight.shadow.camera.bottom = -d;
scene.add(dirLight);

// Falling Snow Particles
const snowCount = 1000;
const snowGeo = new THREE.BufferGeometry();
const snowPos = new Float32Array(snowCount * 3);
for (let i = 0; i < snowCount; i++) {
  snowPos[i * 3] = (Math.random() - 0.5) * 140;
  snowPos[i * 3 + 1] = Math.random() * 50 - 5;
  snowPos[i * 3 + 2] = (Math.random() - 0.5) * 180 - 40;
}
snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
const snowMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.25, transparent: true, opacity: 0.75 });
const snowPoints = new THREE.Points(snowGeo, snowMat);
scene.add(snowPoints);

// ---------------------------------------------------------------------------
// Santa Character Builder
// ---------------------------------------------------------------------------
const texLoader = new THREE.TextureLoader();
const robSantaTex = texLoader.load("/rob_santa.png");
robSantaTex.colorSpace = THREE.SRGBColorSpace;

function makeNameSprite(text) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "rgba(10, 20, 40, 0.72)";
  ctx.beginPath();
  ctx.roundRect(16, 12, 224, 40, 14);
  ctx.fill();
  ctx.font = "bold 24px sans-serif";
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 128, 33);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.2, 0.55, 1);
  sprite.position.y = 2.45;
  return sprite;
}

function createCharacterMesh(character, colorHex, name) {
  const root = new THREE.Group();
  const accentMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.55 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfcd5b5, roughness: 0.6 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.6, roughness: 0.3 });

  const legGeo = new THREE.CylinderGeometry(0.11, 0.12, 0.45, 8);
  const armGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.5, 8);

  let leftLeg, rightLeg, leftArm, rightArm;

  if (character === "snowman") {
    const body1 = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 14), whiteMat);
    body1.position.y = 0.55;
    body1.castShadow = true;
    const body2 = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 14), whiteMat);
    body2.position.y = 1.12;
    body2.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 14), whiteMat);
    head.position.y = 1.58;
    head.castShadow = true;
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.07, 8, 14), accentMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.36;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.24, 8), new THREE.MeshStandardMaterial({ color: 0xf97316 }));
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 1.58, 0.3);
    const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 12), bootMat);
    hatBrim.position.y = 1.8;
    const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.32, 12), bootMat);
    hatTop.position.y = 1.98;
    root.add(body1, body2, head, scarf, nose, hatBrim, hatTop);

    const twigMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
    leftLeg = new THREE.Mesh(legGeo, bootMat);
    leftLeg.position.set(-0.16, 0.22, 0);
    rightLeg = new THREE.Mesh(legGeo, bootMat);
    rightLeg.position.set(0.16, 0.22, 0);
    leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6), twigMat);
    leftArm.position.set(-0.44, 1.12, 0);
    leftArm.rotation.z = 0.35;
    rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6), twigMat);
    rightArm.position.set(0.44, 1.12, 0);
    rightArm.rotation.z = -0.35;
    root.add(leftLeg, rightLeg, leftArm, rightArm);
  } else if (character === "reindeer") {
    const furMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.75 });
    const darkFurMat = new THREE.MeshStandardMaterial({ color: 0x4a2e16, roughness: 0.8 });
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.8, 12), furMat);
    torso.position.y = 0.85;
    torso.castShadow = true;
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 10), new THREE.MeshStandardMaterial({ color: 0xd6b89c }));
    belly.position.set(0, 0.82, 0.18);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.07, 8, 14), accentMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.24;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 14), furMat);
    head.position.y = 1.48;
    head.castShadow = true;
    const rudolphNose = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b })
    );
    rudolphNose.position.set(0, 1.46, 0.28);
    const antL = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.45, 6), darkFurMat);
    antL.position.set(-0.18, 1.82, 0);
    antL.rotation.z = 0.35;
    const antR = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.45, 6), darkFurMat);
    antR.position.set(0.18, 1.82, 0);
    antR.rotation.z = -0.35;
    root.add(torso, belly, collar, head, rudolphNose, antL, antR);

    leftLeg = new THREE.Mesh(legGeo, darkFurMat);
    leftLeg.position.set(-0.16, 0.23, 0);
    rightLeg = new THREE.Mesh(legGeo, darkFurMat);
    rightLeg.position.set(0.16, 0.23, 0);
    leftArm = new THREE.Mesh(armGeo, furMat);
    leftArm.position.set(-0.44, 0.95, 0);
    leftArm.rotation.z = 0.2;
    rightArm = new THREE.Mesh(armGeo, furMat);
    rightArm.position.set(0.44, 0.95, 0);
    rightArm.rotation.z = -0.2;
    root.add(leftLeg, rightLeg, leftArm, rightArm);
  } else if (character === "elf") {
    const elfGreen = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 });
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 0.78, 12), accentMat);
    torso.position.y = 0.84;
    torso.castShadow = true;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.06, 8, 14), goldMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.24;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 14), skinMat);
    head.position.y = 1.48;
    head.castShadow = true;
    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 6), skinMat);
    earL.rotation.z = Math.PI / 2;
    earL.position.set(-0.3, 1.48, 0);
    const earR = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 6), skinMat);
    earR.rotation.z = -Math.PI / 2;
    earR.position.set(0.3, 1.48, 0);
    const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.58, 12), elfGreen);
    hatCone.position.set(0, 1.9, -0.03);
    hatCone.rotation.x = -0.15;
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), goldMat);
    bell.position.set(0, 2.18, -0.08);
    root.add(torso, collar, head, earL, earR, hatCone, bell);

    leftLeg = new THREE.Mesh(legGeo, elfGreen);
    leftLeg.position.set(-0.15, 0.23, 0);
    rightLeg = new THREE.Mesh(legGeo, elfGreen);
    rightLeg.position.set(0.15, 0.23, 0);
    leftArm = new THREE.Mesh(armGeo, accentMat);
    leftArm.position.set(-0.42, 0.94, 0);
    leftArm.rotation.z = 0.2;
    rightArm = new THREE.Mesh(armGeo, accentMat);
    rightArm.position.set(0.42, 0.94, 0);
    rightArm.rotation.z = -0.2;
    root.add(leftLeg, rightLeg, leftArm, rightArm);
  } else if (character === "rob_santa") {
    // Rob Santa: Santa suit body + Rob Santa photo cutout head!
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.8, 12), accentMat);
    torso.position.y = 0.85;
    torso.castShadow = true;
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.43, 0.12, 12), bootMat);
    belt.position.y = 0.68;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.08), goldMat);
    buckle.position.set(0, 0.68, 0.41);
    const trim = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.46, 0.12, 12), whiteMat);
    trim.position.y = 0.48;
    root.add(torso, belt, buckle, trim);

    const faceMat = new THREE.SpriteMaterial({ map: robSantaTex, transparent: true });
    const faceSprite = new THREE.Sprite(faceMat);
    faceSprite.scale.set(1.05, 1.05, 1);
    faceSprite.position.y = 1.66;
    root.add(faceSprite);

    leftLeg = new THREE.Mesh(legGeo, bootMat);
    leftLeg.position.set(-0.16, 0.23, 0);
    leftLeg.castShadow = true;
    rightLeg = new THREE.Mesh(legGeo, bootMat);
    rightLeg.position.set(0.16, 0.23, 0);
    rightLeg.castShadow = true;
    leftArm = new THREE.Mesh(armGeo, accentMat);
    leftArm.position.set(-0.46, 0.95, 0);
    leftArm.rotation.z = 0.2;
    rightArm = new THREE.Mesh(armGeo, accentMat);
    rightArm.position.set(0.46, 0.95, 0);
    rightArm.rotation.z = -0.2;
    root.add(leftLeg, rightLeg, leftArm, rightArm);
  } else {
    // Classic Santa
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.8, 12), accentMat);
    torso.position.y = 0.85;
    torso.castShadow = true;
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.43, 0.12, 12), bootMat);
    belt.position.y = 0.68;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.08), goldMat);
    buckle.position.set(0, 0.68, 0.41);
    const trim = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.46, 0.12, 12), whiteMat);
    trim.position.y = 0.48;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 14), skinMat);
    head.position.y = 1.48;
    head.castShadow = true;
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.32, 10), whiteMat);
    beard.rotation.x = Math.PI;
    beard.position.set(0, 1.32, 0.12);
    const hatBrim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.07, 8, 14), whiteMat);
    hatBrim.rotation.x = Math.PI / 2;
    hatBrim.position.y = 1.66;
    const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.5, 12), accentMat);
    hatCone.position.set(0, 1.88, -0.04);
    hatCone.rotation.x = -0.2;
    hatCone.castShadow = true;
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), whiteMat);
    pom.position.set(0, 2.12, -0.09);
    root.add(torso, belt, buckle, trim, head, beard, hatBrim, hatCone, pom);

    leftLeg = new THREE.Mesh(legGeo, bootMat);
    leftLeg.position.set(-0.16, 0.23, 0);
    leftLeg.castShadow = true;
    rightLeg = new THREE.Mesh(legGeo, bootMat);
    rightLeg.position.set(0.16, 0.23, 0);
    rightLeg.castShadow = true;
    leftArm = new THREE.Mesh(armGeo, accentMat);
    leftArm.position.set(-0.46, 0.95, 0);
    leftArm.rotation.z = 0.2;
    rightArm = new THREE.Mesh(armGeo, accentMat);
    rightArm.position.set(0.46, 0.95, 0);
    rightArm.rotation.z = -0.2;
    root.add(leftLeg, rightLeg, leftArm, rightArm);
  }

  const sprite = makeNameSprite(name);
  root.add(sprite);

  root.userData = { leftLeg, rightLeg, leftArm, rightArm };
  return root;
}

// ---------------------------------------------------------------------------
// Obstacle Course Definition (3 Levels)
// ---------------------------------------------------------------------------
const levelGroup = new THREE.Group();
scene.add(levelGroup);

const platforms = [];
const bouncePads = [];
const firePits = [];
const snowmen = [];
const checkpoints = [];
const presents = [];
let finishZone = { x: 0, y: 10.1, z: -111.5, r: 3.0 };
let currentLevel = 1;

const snowBlockMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.75 });
const dirtBaseMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 });
const iceMat = new THREE.MeshStandardMaterial({
  color: 0x7dd3fc,
  roughness: 0.15,
  metalness: 0.15,
  transparent: true,
  opacity: 0.9,
});
const movingMat = new THREE.MeshStandardMaterial({ color: 0xfca5a5, roughness: 0.5 });

function addPlatform(x, y, z, w, h, d, opts = {}) {
  const type = opts.type || "normal"; // normal | ice | moving
  const group = new THREE.Group();
  const topMat = type === "ice" ? iceMat : type === "moving" ? movingMat : snowBlockMat;

  const top = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), topMat);
  top.receiveShadow = true;
  top.castShadow = true;
  group.add(top);

  if (type === "normal") {
    const base = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, h * 0.6, d * 0.92), dirtBaseMat);
    base.position.y = -h * 0.7;
    group.add(base);
  }

  group.position.set(x, y, z);
  levelGroup.add(group);

  const plat = {
    mesh: group,
    baseX: x,
    baseY: y,
    baseZ: z,
    x,
    y,
    z,
    prevX: x,
    prevY: y,
    prevZ: z,
    w,
    h,
    d,
    type,
    moveAxis: opts.moveAxis || null,
    moveAmp: opts.moveAmp || 0,
    moveSpeed: opts.moveSpeed || 1,
    movePhase: opts.movePhase || 0,
  };
  platforms.push(plat);
  return plat;
}

function addBouncePad(x, y, z) {
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.2, 0.25, 16),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x78350f, roughness: 0.3 })
  );
  pad.position.set(x, y + 0.13, z);
  pad.receiveShadow = true;
  levelGroup.add(pad);
  bouncePads.push({ x, y: y + 0.13, z, r: 1.25, mesh: pad });
}

function addFirePit(x, y, z, r = 1.45) {
  const g = new THREE.Group();
  const embers = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r * 1.1, 0.18, 16),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, roughness: 0.5 })
  );
  const flameMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, transparent: true, opacity: 0.9 });
  const tipMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04 });
  const flames = [];
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2;
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.05, 7), i % 2 === 0 ? flameMat : tipMat);
    f.position.set(Math.cos(angle) * (r * 0.4), 0.55, Math.sin(angle) * (r * 0.4));
    g.add(f);
    flames.push(f);
  }
  const centerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.35, 8), tipMat);
  centerFlame.position.y = 0.7;
  g.add(embers, centerFlame);
  flames.push(centerFlame);
  g.position.set(x, y + 0.08, z);
  levelGroup.add(g);
  firePits.push({ x, y: y + 0.08, z, r, flames });
}

function addSnowman(x, y, z, axis = "x", amp = 2.5, speed = 1.6, phase = 0) {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
  const coal = new THREE.MeshStandardMaterial({ color: 0x0f172a });
  const carrot = new THREE.MeshStandardMaterial({ color: 0xf97316 });

  const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 12), white);
  b1.position.y = 0.5;
  b1.castShadow = true;
  const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 12), white);
  b2.position.y = 1.2;
  b2.castShadow = true;
  const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), white);
  b3.position.y = 1.72;
  b3.castShadow = true;

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.25, 8), carrot);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 1.72, 0.32);

  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.32, 10), coal);
  hat.position.y = 2.08;

  g.add(b1, b2, b3, nose, hat);
  g.position.set(x, y, z);
  levelGroup.add(g);

  snowmen.push({ mesh: g, baseX: x, baseY: y, baseZ: z, x, y, z, axis, amp, speed, phase });
}

function addCheckpoint(id, x, y, z) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 2.2, 8),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.5 })
  );
  pole.position.y = 1.1;
  const flagMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x854d0e });
  const flag = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.08), flagMat);
  flag.position.set(0.45, 1.9, 0);
  g.add(pole, flag);
  g.position.set(x, y, z);
  levelGroup.add(g);
  checkpoints.push({ id, x, y, z, flagMat, activated: id === 0 });
}

function addPresent(id, x, y, z, color = 0xef4444) {
  const cursed = id % 3 === 2;
  const g = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.75, 0.75),
    new THREE.MeshStandardMaterial({
      color: cursed ? 0x9333ea : color,
      emissive: cursed ? 0x4c1d95 : 0x000000,
      roughness: 0.4,
    })
  );
  box.castShadow = true;
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: cursed ? 0x4ade80 : 0xfef08a,
    emissive: cursed ? 0x166534 : 0x713f12,
  });
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.78, 0.16), ribbonMat);
  const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.78, 0.8), ribbonMat);
  g.add(box, r1, r2);
  g.position.set(x, y, z);
  levelGroup.add(g);
  presents.push({ id, mesh: g, baseY: y, x, z, collected: false, cursed });
}

function addSleigh(x, y, z) {
  finishZone = { x, y, z, r: 3.0 };
  const sleigh = new THREE.Group();
  const sleighBody = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 1.0, 3.6),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.4 })
  );
  sleighBody.position.y = 0.8;
  sleighBody.castShadow = true;
  const runnerMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.7, roughness: 0.25 });
  const rLeft = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 4.2), runnerMat);
  rLeft.position.set(-1.1, 0.15, 0);
  const rRight = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 4.2), runnerMat);
  rRight.position.set(1.1, 0.15, 0);
  sleigh.add(sleighBody, rLeft, rRight);
  sleigh.position.set(x, y, z);
  levelGroup.add(sleigh);
}

function loadLevel(lvl) {
  currentLevel = lvl;
  while (levelGroup.children.length > 0) {
    levelGroup.remove(levelGroup.children[0]);
  }
  platforms.length = 0;
  bouncePads.length = 0;
  firePits.length = 0;
  snowmen.length = 0;
  checkpoints.length = 0;
  presents.length = 0;

  if (lvl === 2) {
    // Level 2: Frozen Gauntlet
    addPlatform(0, 0, 0, 9, 1, 9);
    addCheckpoint(0, 0, 0.5, 2.5);

    addPlatform(-3, 0.5, -9, 4, 0.8, 6, { type: "ice" });
    addPresent(0, -3, 1.8, -9, 0x3b82f6);
    addPlatform(3, 1.0, -16, 4, 0.8, 6, { type: "ice" });
    addPresent(1, 3, 2.3, -16, 0x22c55e);

    addPlatform(0, 1.5, -26, 4.2, 0.8, 4.2, { type: "moving", moveAxis: "x", moveAmp: 4.5, moveSpeed: 1.8, movePhase: 0 });
    addPresent(2, 0, 2.9, -26, 0xef4444);
    addPlatform(0, 2.0, -34, 4.2, 0.8, 4.2, { type: "moving", moveAxis: "x", moveAmp: 4.5, moveSpeed: 1.8, movePhase: Math.PI });
    addPresent(3, 0, 3.4, -34, 0xa855f7);

    addPlatform(0, 2.0, -44, 8, 1, 10);
    addCheckpoint(1, -2.5, 2.5, -41);
    addSnowman(0, 2.5, -44, "x", 3.0, 2.4, 0);
    addFirePit(-2.2, 2.5, -46.0, 1.3);
    addBouncePad(0, 2.5, -47.2);
    addPresent(4, 2.5, 3.5, -44, 0xf97316);

    addPlatform(0, 8.0, -56, 6, 0.8, 10, { type: "ice" });
    addSnowman(0, 8.4, -56, "x", 2.2, 2.3, 1.2);
    addPresent(5, -1.8, 9.4, -54, 0xec4899);
    addPresent(6, 1.8, 9.4, -58, 0x14b8a6);

    addPlatform(0, 8.5, -67, 4.5, 0.8, 4.5, { type: "moving", moveAxis: "y", moveAmp: 2.5, moveSpeed: 1.8, movePhase: 0 });
    addPresent(7, 0, 11.5, -67, 0xeab308);

    addPlatform(0, 10.0, -78, 8, 1, 12);
    addCheckpoint(2, 2.5, 10.5, -74);
    addSnowman(0, 10.5, -78, "x", 2.9, 2.6, 0);
    addSnowman(0, 10.5, -81.5, "x", 2.9, 2.6, Math.PI);
    addPresent(8, 0, 11.8, -79.5, 0xef4444);

    addPlatform(-3.2, 10.5, -90, 3.6, 0.8, 5.5, { type: "ice" });
    addPresent(9, -3.2, 11.8, -90, 0x3b82f6);
    addPlatform(3.2, 11.0, -97, 3.6, 0.8, 5.5, { type: "ice" });
    addPresent(10, 3.2, 12.3, -97, 0x22c55e);

    addPlatform(0, 11.5, -108, 11, 1.2, 11);
    addPresent(11, 0, 13.2, -104.5, 0xfacc15);
    addSleigh(0, 12.1, -109.5);
  } else if (lvl === 3) {
    // Level 3: Candy Cane Summit
    addPlatform(0, 0, 0, 9, 1, 9);
    addCheckpoint(0, 0, 0.5, 2.5);
    addBouncePad(0, 0.5, -2.5);

    addPlatform(0, 6.0, -11, 5, 0.8, 5);
    addPresent(0, 0, 7.5, -11, 0xef4444);
    addBouncePad(0, 6.4, -12.2);

    addPlatform(0, 12.0, -21, 6, 0.8, 8, { type: "ice" });
    addSnowman(0, 12.4, -21, "x", 2.2, 2.3, 0);
    addPresent(1, -2, 13.5, -20, 0x22c55e);
    addPresent(2, 2, 13.5, -22, 0x3b82f6);

    addPlatform(0, 12.5, -31, 4, 0.8, 4, { type: "moving", moveAxis: "y", moveAmp: 2.8, moveSpeed: 1.9, movePhase: 0 });
    addPresent(3, 0, 15.8, -31, 0xa855f7);

    addPlatform(0, 14.5, -40, 4, 0.8, 4, { type: "moving", moveAxis: "x", moveAmp: 4.5, moveSpeed: 2.0, movePhase: 0 });
    addPresent(4, 0, 16.0, -40, 0xf97316);

    addPlatform(0, 15.0, -50, 7, 1, 8);
    addCheckpoint(1, -2.2, 15.5, -48);
    addFirePit(2.0, 15.5, -50, 1.3);
    addSnowman(0, 15.5, -51, "x", 2.6, 2.5, 0);
    addPresent(5, 0, 16.8, -52, 0xec4899);

    addPlatform(-3.5, 15.5, -60, 3.5, 0.8, 5, { type: "ice" });
    addPresent(6, -3.5, 16.8, -60, 0x14b8a6);
    addPlatform(3.5, 16.0, -67, 3.5, 0.8, 5, { type: "ice" });
    addPresent(7, 3.5, 17.3, -67, 0xeab308);
    addPlatform(0, 16.5, -75, 4, 0.8, 4, { type: "moving", moveAxis: "x", moveAmp: 4.2, moveSpeed: 2.1, movePhase: Math.PI });
    addPresent(8, 0, 18.0, -75, 0xef4444);

    addPlatform(0, 17.0, -88, 8, 1, 16);
    addCheckpoint(2, 2.5, 17.5, -82);
    addSnowman(0, 17.5, -85, "x", 3.0, 2.7, 0);
    addSnowman(0, 17.5, -89, "x", 3.0, 2.7, Math.PI);
    addSnowman(0, 17.5, -93, "x", 3.0, 2.7, 1.5);
    addPresent(9, -2.2, 18.8, -87, 0x3b82f6);
    addPresent(10, 2.2, 18.8, -91, 0x22c55e);

    addPlatform(0, 17.5, -104, 11, 1.2, 11);
    addPresent(11, 0, 19.2, -100.5, 0xfacc15);
    addSleigh(0, 18.1, -105.5);
  } else {
    // Level 1: Snowy Skyway
    addPlatform(0, 0, 0, 9, 1, 9);
    addCheckpoint(0, 0, 0.5, 2.5);

    addPlatform(0, 0.5, -8, 4.5, 0.8, 4.5);
    addPresent(0, 0, 1.8, -8, 0xef4444);

    addPlatform(-3.5, 1.2, -14.5, 4.2, 0.8, 4.2);
    addPresent(1, -3.5, 2.5, -14.5, 0x22c55e);

    addPlatform(2.5, 1.8, -20.5, 4.2, 0.8, 4.2);
    addPresent(2, 2.5, 3.1, -20.5, 0x3b82f6);

    addPlatform(0, 2.0, -31, 6, 0.8, 12, { type: "ice" });
    addSnowman(0, 2.4, -31, "x", 2.1, 1.8, 0);
    addPresent(3, -1.8, 3.3, -29, 0xa855f7);
    addPresent(4, 1.8, 3.3, -33, 0xec4899);

    addPlatform(0, 2.0, -42, 7, 1, 6);
    addCheckpoint(1, -2.2, 2.5, -42);
    addFirePit(2.0, 2.5, -41.5, 1.25);
    addBouncePad(0, 2.5, -43.5);

    addPlatform(0, 5.5, -52, 4.5, 0.8, 4.5, { type: "moving", moveAxis: "x", moveAmp: 3.8, moveSpeed: 1.3, movePhase: 0 });
    addPresent(5, 0, 7.0, -52, 0xf97316);

    addPlatform(0, 6.0, -60, 4.5, 0.8, 4.5, { type: "moving", moveAxis: "x", moveAmp: 3.8, moveSpeed: 1.3, movePhase: Math.PI });
    addPresent(6, 0, 7.5, -60, 0x14b8a6);

    addPlatform(0, 7.0, -68, 5, 0.8, 5, { type: "moving", moveAxis: "y", moveAmp: 2.2, moveSpeed: 1.5, movePhase: 0 });
    addPresent(7, 0, 9.8, -68, 0xeab308);

    addPlatform(0, 8.0, -80, 8, 1, 14);
    addCheckpoint(2, 2.8, 8.5, -75);
    addSnowman(0, 8.5, -79, "x", 2.8, 2.2, 0);
    addSnowman(0, 8.5, -83.5, "x", 2.8, 2.2, Math.PI);
    addPresent(8, 0, 9.8, -81.2, 0xef4444);

    addPlatform(-2.5, 8.5, -92, 3.8, 0.8, 6, { type: "ice" });
    addPresent(9, -2.5, 9.8, -92, 0x3b82f6);
    addPlatform(2.5, 9.0, -99, 3.8, 0.8, 6, { type: "ice" });
    addPresent(10, 2.5, 10.3, -99, 0x22c55e);

    addPlatform(0, 9.5, -110, 11, 1.2, 11);
    addPresent(11, 0, 11.2, -106.5, 0xfacc15);
    addSleigh(0, 10.1, -111.5);
  }
}

loadLevel(1);

// ---------------------------------------------------------------------------
// Local Player State & Controls
// ---------------------------------------------------------------------------
const keys = {};
let camYaw = 0;
let camPitch = 0.42;
let isDragging = false;
let lastMouseX = 0;
let lastMouseY = 0;

window.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (e.code === "Space") e.preventDefault();
});
window.addEventListener("keyup", (e) => {
  keys[e.code] = false;
});
canvas.addEventListener("mousedown", (e) => {
  isDragging = true;
  lastMouseX = e.clientX;
  lastMouseY = e.clientY;
});
window.addEventListener("mouseup", () => { isDragging = false; });
window.addEventListener("mousemove", (e) => {
  if (!isDragging) return;
  camYaw -= (e.clientX - lastMouseX) * 0.006;
  camPitch = Math.max(0.12, Math.min(1.1, camPitch + (e.clientY - lastMouseY) * 0.005));
  lastMouseX = e.clientX;
  lastMouseY = e.clientY;
});

const localPlayer = {
  id: null,
  name: "Santa",
  color: "#e63946",
  character: "santa",
  x: 0,
  y: 2,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  ry: 0,
  grounded: false,
  coyoteTimer: 0,
  jumpBuffer: 0,
  onIce: false,
  standingPlat: null,
  checkpoint: 0,
  presents: 0,
  finished: false,
  anim: "idle",
  mesh: null,
  curse: null,
  curseTimer: 0,
  yeetCooldown: 0,
  spinTimer: 0,
  meltTimer: 0,
};

const snowballs = [];
const snowballGeo = new THREE.SphereGeometry(0.32, 10, 10);
const snowballMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
let activeChaos = null;
let chaosTimer = 0;

const FUNNY_FALLS = [
  "forgot how gravity works!",
  "achieved low-earth orbit!",
  "slipped on a rogue candy cane!",
  "tried to hug the void!",
  "entered the shadow realm!",
];

function spawnSnowball(x, y, z, vx, vy, vz, ownerId) {
  const mesh = new THREE.Mesh(snowballGeo, snowballMat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  scene.add(mesh);
  snowballs.push({ mesh, x, y, z, vx, vy, vz, ownerId, life: 3.0 });
}

// ---------------------------------------------------------------------------
// Multiplayer State & WebSocket
// ---------------------------------------------------------------------------
let ws = null;
let joined = false;
let serverTimeOffset = 0; // localNow + offset ≈ serverTime
let raceStartTime = 0;
const remotePlayers = new Map(); // id -> { mesh, targetX, targetY, targetZ, targetRy, data }

function getSyncedServerTime() {
  return performance.now() / 1000 + serverTimeOffset;
}

const hudEl = document.getElementById("hud");
const joinOverlay = document.getElementById("join-overlay");
const hudRoom = document.getElementById("hud-room");
const hudLevel = document.getElementById("hud-level");
const hudPresents = document.getElementById("hud-presents");
const hudTimer = document.getElementById("hud-timer");
const leaderboardList = document.getElementById("leaderboard-list");
const toastEl = document.getElementById("toast");
const chaosBanner = document.getElementById("chaos-banner");
const finishBanner = document.getElementById("finish-banner");
const finishSummary = document.getElementById("finish-summary");

let toastTimeout = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove("hidden");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toastEl.classList.add("hidden"), 2500);
}

function respawnAtCheckpoint() {
  const cp = checkpoints.find((c) => c.id === localPlayer.checkpoint) || checkpoints[0];
  localPlayer.x = cp.x;
  localPlayer.y = cp.y + 1.5;
  localPlayer.z = cp.z;
  localPlayer.vx = 0;
  localPlayer.vy = 0;
  localPlayer.vz = 0;
  localPlayer.grounded = false;
}

function resetLocalCourse() {
  localPlayer.checkpoint = 0;
  localPlayer.presents = 0;
  localPlayer.finished = false;
  checkpoints.forEach((c) => {
    c.activated = c.id === 0;
    c.flagMat.color.setHex(c.activated ? 0x22c55e : 0xfacc15);
  });
  presents.forEach((p) => {
    p.collected = false;
    p.mesh.visible = true;
  });
  hudPresents.textContent = `0 / ${presents.length}`;
  finishBanner.classList.add("hidden");
  respawnAtCheckpoint();
}

function renderLeaderboard(players) {
  const sorted = [...players].sort((a, b) => {
    if (a.finishTime !== null && b.finishTime !== null) return a.finishTime - b.finishTime;
    if (a.finishTime !== null) return -1;
    if (b.finishTime !== null) return 1;
    return b.presents - a.presents;
  });
  leaderboardList.innerHTML = "";
  for (const p of sorted) {
    const li = document.createElement("li");
    const status = p.finishTime !== null ? `${p.finishTime}s` : `${p.presents}🎁`;
    li.innerHTML = `<span><span class="player-dot" style="background:${p.color}"></span>${p.name}</span><strong>${status}</strong>`;
    leaderboardList.appendChild(li);
  }
}

function spawnOrUpdateRemote(p) {
  if (p.id === localPlayer.id) return;
  let entry = remotePlayers.get(p.id);
  if (!entry) {
    const mesh = createCharacterMesh(p.character || "santa", p.color, p.name);
    mesh.position.set(p.x, p.y, p.z);
    scene.add(mesh);
    entry = {
      mesh,
      targetX: p.x,
      targetY: p.y,
      targetZ: p.z,
      targetRy: p.ry,
      data: p,
    };
    remotePlayers.set(p.id, entry);
  } else {
    entry.targetX = p.x;
    entry.targetY = p.y;
    entry.targetZ = p.z;
    entry.targetRy = p.ry;
    entry.data = p;
  }
}

let selectedCharacter = "santa";
document.querySelectorAll(".char-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".char-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    selectedCharacter = btn.dataset.char;
  });
});

function connectAndJoin(name, room, character, level) {
  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  ws = new WebSocket(`${proto}//${location.host}/ws`);

  ws.addEventListener("open", () => {
    ws.send(JSON.stringify({ type: "join", name, room, character, level }));
  });

  ws.addEventListener("message", (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.type === "welcome") {
      localPlayer.id = msg.id;
      localPlayer.name = name;
      localPlayer.color = msg.color;
      localPlayer.character = msg.character || character;
      serverTimeOffset = msg.serverTime - performance.now() / 1000;
      raceStartTime = msg.raceStartTime;

      loadLevel(msg.level || 1);
      hudLevel.textContent = `${currentLevel}/3`;

      if (localPlayer.mesh) scene.remove(localPlayer.mesh);
      localPlayer.mesh = createCharacterMesh(localPlayer.character, localPlayer.color, localPlayer.name);
      scene.add(localPlayer.mesh);

      resetLocalCourse();
      hudRoom.textContent = msg.room;
      joinOverlay.classList.add("hidden");
      hudEl.classList.remove("hidden");
      joined = true;

      msg.players.forEach(spawnOrUpdateRemote);
      renderLeaderboard(msg.players);
      showToast(`Joined room ${msg.room} (Level ${currentLevel})!`);
    } else if (msg.type === "player_join") {
      spawnOrUpdateRemote(msg.player);
      showToast(`${msg.player.name} joined the race!`);
    } else if (msg.type === "snapshot") {
      serverTimeOffset = msg.t - performance.now() / 1000;
      msg.players.forEach(spawnOrUpdateRemote);
      renderLeaderboard(msg.players);
    } else if (msg.type === "leave") {
      const entry = remotePlayers.get(msg.id);
      if (entry) {
        scene.remove(entry.mesh);
        remotePlayers.delete(msg.id);
      }
    } else if (msg.type === "player_finished") {
      showToast(`🏁 ${msg.name} finished in ${msg.finishTime}s (${msg.presents} presents)!`);
    } else if (msg.type === "snowball") {
      spawnSnowball(msg.x, msg.y, msg.z, msg.vx, msg.vy, msg.vz, msg.ownerId);
    } else if (msg.type === "room_toast") {
      showToast(msg.text);
    } else if (msg.type === "chaos_event") {
      activeChaos = msg.event;
      chaosTimer = msg.duration || 8.0;
      chaosBanner.textContent = `CHAOS: ${msg.label}`;
      chaosBanner.classList.remove("hidden");
      sfx.curse();
    } else if (msg.type === "race_restart") {
      serverTimeOffset = msg.serverTime - performance.now() / 1000;
      raceStartTime = msg.raceStartTime;
      if (msg.level && msg.level !== currentLevel) {
        loadLevel(msg.level);
      }
      hudLevel.textContent = `${currentLevel}/3`;
      resetLocalCourse();
      showToast(`Level ${currentLevel} started!`);
    }
  });

  ws.addEventListener("close", () => {
    showToast("Disconnected from server.");
  });
}

document.getElementById("join-form").addEventListener("submit", (e) => {
  e.preventDefault();
  sfx.init();
  const name = document.getElementById("player-name").value.trim() || "Santa";
  const room = document.getElementById("room-code").value.trim() || "XMAS";
  const level = parseInt(document.getElementById("level-select").value, 10) || 1;
  connectAndJoin(name, room, selectedCharacter, level);
});

document.getElementById("btn-next-level").addEventListener("click", () => {
  if (ws && ws.readyState === WebSocket.OPEN) {
    const nextLvl = (currentLevel % 3) + 1;
    ws.send(JSON.stringify({ type: "restart", level: nextLvl }));
  }
});

document.getElementById("btn-restart").addEventListener("click", () => {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: "restart", level: currentLevel }));
  }
});

document.getElementById("btn-hud-restart").addEventListener("click", () => {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: "restart", level: currentLevel }));
  }
});

document.getElementById("btn-hud-menu").addEventListener("click", () => {
  joined = false;
  if (ws) {
    ws.close();
    ws = null;
  }
  if (localPlayer.mesh) {
    scene.remove(localPlayer.mesh);
    localPlayer.mesh = null;
  }
  for (const entry of remotePlayers.values()) {
    scene.remove(entry.mesh);
  }
  remotePlayers.clear();
  activeChaos = null;
  chaosTimer = 0;
  localPlayer.curse = null;
  localPlayer.curseTimer = 0;
  localPlayer.meltTimer = 0;
  chaosBanner.classList.add("hidden");
  finishBanner.classList.add("hidden");
  hudEl.classList.add("hidden");
  joinOverlay.classList.remove("hidden");
});

// Send local state at 20 Hz
setInterval(() => {
  if (!joined || !ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(
    JSON.stringify({
      type: "state",
      x: localPlayer.x,
      y: localPlayer.y,
      z: localPlayer.z,
      ry: localPlayer.ry,
      anim: localPlayer.anim,
      presents: localPlayer.presents,
      checkpoint: localPlayer.checkpoint,
    })
  );
}, 50);

// ---------------------------------------------------------------------------
// Main Game Loop
// ---------------------------------------------------------------------------
let lastFrame = performance.now();

function animateSanta(mesh, anim, t) {
  const { leftLeg, rightLeg, leftArm, rightArm } = mesh.userData;
  if (anim === "run") {
    const swing = Math.sin(t * 14) * 0.65;
    leftLeg.rotation.x = swing;
    rightLeg.rotation.x = -swing;
    leftArm.rotation.x = -swing * 0.8;
    rightArm.rotation.x = swing * 0.8;
  } else if (anim === "jump") {
    leftLeg.rotation.x = -0.35;
    rightLeg.rotation.x = 0.35;
    leftArm.rotation.x = -0.9;
    rightArm.rotation.x = -0.9;
  } else {
    leftLeg.rotation.x = 0;
    rightLeg.rotation.x = 0;
    leftArm.rotation.x = 0;
    rightArm.rotation.x = 0;
  }
}

function updateWorldObjects(t) {
  // Moving platforms driven by synced server time
  for (const p of platforms) {
    p.prevX = p.x;
    p.prevY = p.y;
    p.prevZ = p.z;
    if (p.type === "moving") {
      const offset = Math.sin(t * p.moveSpeed + p.movePhase) * p.moveAmp;
      p.x = p.baseX + (p.moveAxis === "x" ? offset : 0);
      p.y = p.baseY + (p.moveAxis === "y" ? offset : 0);
      p.z = p.baseZ + (p.moveAxis === "z" ? offset : 0);
      p.mesh.position.set(p.x, p.y, p.z);
    }
  }

  // Patrolling snowmen
  for (const s of snowmen) {
    const offset = Math.sin(t * s.speed + s.phase) * s.amp;
    s.x = s.baseX + (s.axis === "x" ? offset : 0);
    s.z = s.baseZ + (s.axis === "z" ? offset : 0);
    s.mesh.position.set(s.x, s.y, s.z);
    s.mesh.rotation.y = Math.cos(t * s.speed + s.phase) >= 0 ? Math.PI / 2 : -Math.PI / 2;
  }

  // Spinning presents
  for (const pr of presents) {
    if (!pr.collected) {
      pr.mesh.rotation.y = t * 2.2 + pr.id;
      pr.mesh.position.y = pr.baseY + Math.sin(t * 3 + pr.id) * 0.22;
    }
  }

  // Flickering fire pits
  for (const fp of firePits) {
    fp.flames.forEach((f, idx) => {
      const s = 0.8 + Math.sin(t * 14 + idx * 1.7) * 0.28;
      f.scale.set(1, s, 1);
    });
  }
}

function updateLocalPlayer(dt, t) {
  if (!joined || !localPlayer.mesh) return;

  if (keys["KeyQ"]) camYaw += 2.0 * dt;
  if (keys["KeyE"]) camYaw -= 2.0 * dt;
  if (keys["KeyR"]) {
    localPlayer.meltTimer = 0;
    respawnAtCheckpoint();
    return;
  }

  // Snowman melting animation & respawn
  if (localPlayer.meltTimer > 0) {
    localPlayer.meltTimer -= dt;
    const p = Math.max(0.08, localPlayer.meltTimer / 0.85);
    localPlayer.mesh.scale.set(1.6 - p * 0.6, p, 1.6 - p * 0.6);
    if (localPlayer.meltTimer <= 0) {
      localPlayer.mesh.scale.setScalar(1.0);
      respawnAtCheckpoint();
    }
    return;
  }

  // Timers for curses, chaos, and snowball cooldown
  if (localPlayer.curseTimer > 0) {
    localPlayer.curseTimer = Math.max(0, localPlayer.curseTimer - dt);
    if (localPlayer.curseTimer === 0) localPlayer.curse = null;
  }
  if (localPlayer.yeetCooldown > 0) {
    localPlayer.yeetCooldown = Math.max(0, localPlayer.yeetCooldown - dt);
  }
  if (localPlayer.spinTimer > 0) {
    localPlayer.spinTimer = Math.max(0, localPlayer.spinTimer - dt);
  }

  // Throw snowball with F
  if (keys["KeyF"] && localPlayer.yeetCooldown <= 0) {
    localPlayer.yeetCooldown = 1.2;
    const dirX = Math.sin(localPlayer.ry);
    const dirZ = Math.cos(localPlayer.ry);
    const sx = localPlayer.x + dirX * 0.9;
    const sy = localPlayer.y + 1.2;
    const sz = localPlayer.z + dirZ * 0.9;
    const svx = dirX * 22 + localPlayer.vx * 0.3;
    const svy = 4.5;
    const svz = dirZ * 22 + localPlayer.vz * 0.3;
    spawnSnowball(sx, sy, sz, svx, svy, svz, localPlayer.id);
    sfx.yeet();
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "snowball", x: sx, y: sy, z: sz, vx: svx, vy: svy, vz: svz }));
    }
  }

  // Carry player with moving platform
  if (localPlayer.grounded && localPlayer.standingPlat) {
    const sp = localPlayer.standingPlat;
    localPlayer.x += sp.x - sp.prevX;
    localPlayer.y += sp.y - sp.prevY;
    localPlayer.z += sp.z - sp.prevZ;
  }

  // Input direction relative to camera yaw
  let inX = 0;
  let inZ = 0;
  if (keys["KeyW"] || keys["ArrowUp"]) inZ -= 1;
  if (keys["KeyS"] || keys["ArrowDown"]) inZ += 1;
  if (keys["KeyA"] || keys["ArrowLeft"]) inX -= 1;
  if (keys["KeyD"] || keys["ArrowRight"]) inX += 1;

  if (localPlayer.curse === "invert") {
    inX = -inX;
    inZ = -inZ;
  }

  const mag = Math.hypot(inX, inZ);
  if (mag > 0) {
    inX /= mag;
    inZ /= mag;
  }

  const sinY = Math.sin(camYaw);
  const cosY = Math.cos(camYaw);
  const moveX = inX * cosY + inZ * sinY;
  const moveZ = -inX * sinY + inZ * cosY;

  const isButter = localPlayer.onIce || localPlayer.curse === "butter";
  const maxSpeed = activeChaos === "turbo" ? 15.0 : 9.5;
  const accel = localPlayer.grounded ? (isButter ? 8 : 48) : 24;
  const friction = localPlayer.grounded ? (isButter ? 1.4 : 14) : 2;

  if (mag > 0) {
    localPlayer.vx += moveX * accel * dt;
    localPlayer.vz += moveZ * accel * dt;
    const horiz = Math.hypot(localPlayer.vx, localPlayer.vz);
    if (horiz > maxSpeed) {
      localPlayer.vx = (localPlayer.vx / horiz) * maxSpeed;
      localPlayer.vz = (localPlayer.vz / horiz) * maxSpeed;
    }
    localPlayer.ry = Math.atan2(moveX, moveZ);
  } else {
    const damp = Math.max(0, 1 - friction * dt);
    localPlayer.vx *= damp;
    localPlayer.vz *= damp;
  }

  // Wind chaos event
  if (activeChaos === "wind") {
    localPlayer.vx += Math.sin(t * 1.5) * 9.5 * dt;
  }

  // Jump buffering & coyote time
  if (keys["Space"]) {
    localPlayer.jumpBuffer = 0.14;
  } else {
    localPlayer.jumpBuffer = Math.max(0, localPlayer.jumpBuffer - dt);
  }

  if (localPlayer.grounded) {
    localPlayer.coyoteTimer = 0.12;
  } else {
    localPlayer.coyoteTimer = Math.max(0, localPlayer.coyoteTimer - dt);
  }

  if (localPlayer.jumpBuffer > 0 && localPlayer.coyoteTimer > 0) {
    localPlayer.vy = 11.5;
    localPlayer.grounded = false;
    localPlayer.coyoteTimer = 0;
    localPlayer.jumpBuffer = 0;
    sfx.jump(activeChaos === "tiny");
  }

  // Gravity (moon curse = low gravity)
  const grav = localPlayer.curse === "moon" ? 11.5 : 28;
  localPlayer.vy -= grav * dt;

  // Integrate
  const prevY = localPlayer.y;
  localPlayer.x += localPlayer.vx * dt;
  localPlayer.y += localPlayer.vy * dt;
  localPlayer.z += localPlayer.vz * dt;

  // Platform collisions (top-surface landing)
  localPlayer.grounded = false;
  localPlayer.onIce = false;
  localPlayer.standingPlat = null;
  const radius = 0.35;

  for (const p of platforms) {
    const topY = p.y + p.h * 0.5;
    const halfW = p.w * 0.5 + radius;
    const halfD = p.d * 0.5 + radius;
    if (Math.abs(localPlayer.x - p.x) <= halfW && Math.abs(localPlayer.z - p.z) <= halfD) {
      if (localPlayer.vy <= 0 && prevY >= topY - 0.35 && localPlayer.y <= topY + 0.08) {
        localPlayer.y = topY;
        if (activeChaos === "eggnog") {
          localPlayer.vy = 13.5;
          localPlayer.grounded = false;
          sfx.bounce();
        } else {
          localPlayer.vy = 0;
          localPlayer.grounded = true;
          localPlayer.onIce = p.type === "ice";
          localPlayer.standingPlat = p;
        }
        break;
      }
    }
  }

  // Bounce pads
  for (const b of bouncePads) {
    if (Math.hypot(localPlayer.x - b.x, localPlayer.z - b.z) < b.r && Math.abs(localPlayer.y - b.y) < 1.0) {
      localPlayer.vy = 18.5;
      localPlayer.grounded = false;
      sfx.bounce();
    }
  }

  // Fire pits (Snowman melts into a puddle; others get a hot-foot jump!)
  for (const fp of firePits) {
    if (Math.hypot(localPlayer.x - fp.x, localPlayer.z - fp.z) < fp.r && Math.abs(localPlayer.y - fp.y) < 1.1) {
      if (localPlayer.character === "snowman") {
        localPlayer.meltTimer = 0.85;
        localPlayer.vx = 0;
        localPlayer.vz = 0;
        sfx.sizzle();
        showToast("YOU MELTED INTO A PUDDLE! 🫠");
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "bonk_toast", text: "melted into a puddle!" }));
        }
        return;
      } else {
        localPlayer.vy = 11.5;
        localPlayer.grounded = false;
        sfx.sizzle();
        showToast("HOT FOOT! 🔥");
      }
    }
  }

  // Snowmen hazards
  for (const s of snowmen) {
    if (Math.hypot(localPlayer.x - s.x, localPlayer.z - s.z) < 0.95 && Math.abs(localPlayer.y - s.y) < 1.6) {
      sfx.bonk();
      showToast("Bonked by a Snowman!");
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "bonk_toast", text: "got bodied by a Snowman!" }));
      }
      respawnAtCheckpoint();
      return;
    }
  }

  // Checkpoints
  for (const cp of checkpoints) {
    if (!cp.activated && Math.hypot(localPlayer.x - cp.x, localPlayer.z - cp.z) < 2.2 && Math.abs(localPlayer.y - cp.y) < 2.5) {
      cp.activated = true;
      cp.flagMat.color.setHex(0x22c55e);
      localPlayer.checkpoint = Math.max(localPlayer.checkpoint, cp.id);
      sfx.checkpoint();
      showToast("Checkpoint reached!");
    }
  }

  // Presents (with Cursed Mystery Presents!)
  for (const pr of presents) {
    if (!pr.collected && Math.hypot(localPlayer.x - pr.x, localPlayer.z - pr.z) < 1.25 && Math.abs(localPlayer.y - pr.baseY) < 1.5) {
      pr.collected = true;
      pr.mesh.visible = false;
      localPlayer.presents += 1;
      hudPresents.textContent = `${localPlayer.presents} / ${presents.length}`;
      if (pr.cursed) {
        const curses = [
          { id: "moon", msg: "CURSED PRESENT: MOON GRAVITY! 🌕" },
          { id: "giant", msg: "CURSED PRESENT: GIANT MODE! 🦖" },
          { id: "invert", msg: "CURSED PRESENT: INVERTED CONTROLS! 🙃" },
          { id: "butter", msg: "CURSED PRESENT: BUTTER BOOTS! 🧈" },
        ];
        const c = curses[Math.floor(Math.random() * curses.length)];
        localPlayer.curse = c.id;
        localPlayer.curseTimer = 7.0;
        sfx.curse();
        showToast(c.msg);
      } else {
        sfx.present();
      }
    }
  }

  // Finish Line
  if (
    !localPlayer.finished &&
    Math.hypot(localPlayer.x - finishZone.x, localPlayer.z - finishZone.z) < finishZone.r &&
    Math.abs(localPlayer.y - finishZone.y) < 2.5
  ) {
    localPlayer.finished = true;
    sfx.win();
    const elapsed = (t - raceStartTime).toFixed(2);
    finishSummary.textContent = `You reached the sleigh in ${elapsed}s with ${localPlayer.presents} / ${presents.length} presents!`;
    finishBanner.classList.remove("hidden");
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "finish", presents: localPlayer.presents }));
    }
  }

  // Fall out of sky
  if (localPlayer.y < -12) {
    sfx.bonk();
    const quip = FUNNY_FALLS[Math.floor(Math.random() * FUNNY_FALLS.length)];
    showToast(`${localPlayer.name} ${quip}`);
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "bonk_toast", text: quip }));
    }
    respawnAtCheckpoint();
  }

  // Animation state & scale/spin
  const horizSpeed = Math.hypot(localPlayer.vx, localPlayer.vz);
  localPlayer.anim = !localPlayer.grounded ? "jump" : horizSpeed > 0.6 ? "run" : "idle";
  localPlayer.mesh.position.set(localPlayer.x, localPlayer.y, localPlayer.z);
  localPlayer.mesh.rotation.y = localPlayer.spinTimer > 0 ? localPlayer.ry + localPlayer.spinTimer * 18 : localPlayer.ry;
  const targetScale = activeChaos === "tiny" ? 0.45 : localPlayer.curse === "giant" ? 1.8 : 1.0;
  localPlayer.mesh.scale.setScalar(targetScale);
  animateSanta(localPlayer.mesh, localPlayer.anim, t);

  // Timer HUD
  if (!localPlayer.finished) {
    hudTimer.textContent = `${Math.max(0, t - raceStartTime).toFixed(1)}s`;
  }
}

function updateCamera() {
  const targetX = joined ? localPlayer.x : 0;
  const targetY = joined ? localPlayer.y + 1.6 : 4;
  const targetZ = joined ? localPlayer.z : -12;
  const dist = joined ? 9.5 : 22;

  const cx = targetX + Math.sin(camYaw) * Math.cos(camPitch) * dist;
  const cy = targetY + Math.sin(camPitch) * dist;
  const cz = targetZ + Math.cos(camYaw) * Math.cos(camPitch) * dist;

  camera.position.lerp(new THREE.Vector3(cx, cy, cz), 0.18);
  camera.lookAt(targetX, targetY, targetZ);
}

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  const t = getSyncedServerTime();

  // Animate snow
  const posAttr = snowGeo.attributes.position;
  for (let i = 0; i < snowCount; i++) {
    let y = posAttr.getY(i) - dt * 3.5;
    if (y < -10) y = 45;
    posAttr.setY(i, y);
  }
  posAttr.needsUpdate = true;

  updateWorldObjects(t);
  updateLocalPlayer(dt, t);

  // Chaos event countdown
  if (chaosTimer > 0) {
    chaosTimer = Math.max(0, chaosTimer - dt);
    if (chaosTimer === 0) {
      activeChaos = null;
      chaosBanner.classList.add("hidden");
    }
  }

  // Update snowballs & check hits on local player
  for (let i = snowballs.length - 1; i >= 0; i--) {
    const sb = snowballs[i];
    sb.life -= dt;
    sb.vy -= 14 * dt;
    sb.x += sb.vx * dt;
    sb.y += sb.vy * dt;
    sb.z += sb.vz * dt;
    sb.mesh.position.set(sb.x, sb.y, sb.z);

    if (
      joined &&
      sb.ownerId !== localPlayer.id &&
      Math.hypot(sb.x - localPlayer.x, sb.z - localPlayer.z) < 0.9 &&
      Math.abs(sb.y - (localPlayer.y + 1.0)) < 1.2
    ) {
      localPlayer.vx += sb.vx * 0.65;
      localPlayer.vy = 8.5;
      localPlayer.vz += sb.vz * 0.65;
      localPlayer.grounded = false;
      localPlayer.spinTimer = 0.7;
      sfx.bonk();
      showToast("SNOWBALLED! 💥");
      sb.life = 0;
    }

    if (sb.life <= 0) {
      scene.remove(sb.mesh);
      snowballs.splice(i, 1);
    }
  }

  // Interpolate remote Santas
  for (const entry of remotePlayers.values()) {
    entry.mesh.position.lerp(new THREE.Vector3(entry.targetX, entry.targetY, entry.targetZ), 0.25);
    entry.mesh.rotation.y = entry.targetRy;
    animateSanta(entry.mesh, entry.data.anim || "idle", t);
  }

  updateCamera();
  renderer.render(scene, camera);
}

requestAnimationFrame(loop);
