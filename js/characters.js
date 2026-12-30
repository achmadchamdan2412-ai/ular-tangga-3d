import * as THREE from 'three';

// Shared lightweight reusable materials & geometries cache
const matCache = new Map();
function getMat(color, opts = {}) {
  const key = `${color}_${opts.roughness ?? 0.35}_${opts.metalness ?? 0.05}_${opts.emissive ?? 0}`;
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.35,
    metalness: opts.metalness ?? 0.05,
    ...(opts.emissive ? { emissive: opts.emissive, emissiveIntensity: opts.emissiveIntensity ?? 0.3 } : {}),
  });
  matCache.set(key, m);
  return m;
}

function addCuteEyes(parent, { y = 0.04, z = 0.19, spread = 0.085, size = 0.055, ringColor = null } = {}) {
  const whiteMat = getMat(0xffffff, { roughness: 0.2 });
  const pupilMat = getMat(0x0f172a, { roughness: 0.15 });
  const eyeGroups = [];

  [-spread, spread].forEach((ex) => {
    const eg = new THREE.Group();
    eg.position.set(ex, y, z);

    if (ringColor !== null) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(size * 1.15, size * 0.22, 8, 16),
        getMat(ringColor, { roughness: 0.4 })
      );
      ring.position.z = -0.005;
      eg.add(ring);
    }

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(size, 12, 10), whiteMat);
    eg.add(sclera);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(size * 0.56, 10, 8), pupilMat);
    pupil.position.set(0, 0, size * 0.72);
    eg.add(pupil);

    // Tiny glossy catchlight dot
    const gleam = new THREE.Mesh(new THREE.SphereGeometry(size * 0.2, 6, 6), whiteMat);
    gleam.position.set(size * 0.22, size * 0.24, size * 1.08);
    eg.add(gleam);

    parent.add(eg);
    eyeGroups.push(eg);
  });

  return eyeGroups;
}

function addCheeks(parent, { y = -0.02, z = 0.17, spread = 0.135, color = 0xfda4af } = {}) {
  const mat = getMat(color, { roughness: 0.5 });
  [-spread, spread].forEach((cx) => {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), mat);
    cheek.scale.set(1.2, 0.7, 0.5);
    cheek.position.set(cx, y, z);
    parent.add(cheek);
  });
}

function addPedestal(parent, colorHex) {
  const baseMat = getMat(colorHex, { roughness: 0.28, metalness: 0.08 });
  const rimMat = getMat(0xffffff, { roughness: 0.35 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.31, 0.13, 22), baseMat);
  base.position.y = 0.065;
  base.castShadow = true;
  base.receiveShadow = true;
  parent.add(base);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.03, 10, 24), rimMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.135;
  parent.add(collar);
}

function addChibiBody(parent, bodyColor, bellyColor = 0xffffff) {
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.14;

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.215, 0.36, 18),
    getMat(bodyColor, { roughness: 0.36 })
  );
  torso.position.y = 0.18;
  torso.castShadow = true;
  bodyGroup.add(torso);

  if (bellyColor !== null) {
    const belly = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 14, 12),
      getMat(bellyColor, { roughness: 0.45 })
    );
    belly.scale.set(0.95, 1.05, 0.55);
    belly.position.set(0, 0.17, 0.13);
    bodyGroup.add(belly);
  }

  parent.add(bodyGroup);
  return bodyGroup;
}

// 1. FOX 🦊
function buildFox(root, colorHex) {
  addPedestal(root, colorHex);
  const body = addChibiBody(root, 0xf97316, 0xfff7ed);

  const head = new THREE.Group();
  head.position.set(0, 0.68, 0);
  const orangeMat = getMat(0xf97316);
  const creamMat = getMat(0xfff7ed);
  const darkMat = getMat(0x1e293b);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), orangeMat);
  skull.scale.set(1.06, 0.94, 1.02);
  skull.castShadow = true;
  head.add(skull);

  // Cute fox cheek fluff
  [-0.14, 0.14].forEach((x) => {
    const fluff = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), creamMat);
    fluff.scale.set(1.1, 0.72, 0.8);
    fluff.position.set(x, -0.06, 0.11);
    head.add(fluff);
  });

  // Tapered fox snout + black nose
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.16, 12), creamMat);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, -0.04, 0.24);
  head.add(snout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), darkMat);
  nose.position.set(0, -0.03, 0.32);
  head.add(nose);

  const eyes = addCuteEyes(head, { y: 0.045, z: 0.185, spread: 0.092, size: 0.05 });

  // Pointy fox ears with dark tips
  const ears = [];
  [-1, 1].forEach((side) => {
    const ear = new THREE.Group();
    ear.position.set(side * 0.14, 0.18, -0.01);
    ear.rotation.z = -side * 0.24;

    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.22, 10), orangeMat);
    outer.position.y = 0.08;
    outer.castShadow = true;
    ear.add(outer);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.09, 10), darkMat);
    tip.position.y = 0.16;
    ear.add(tip);

    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.13, 8), creamMat);
    inner.position.set(0, 0.06, 0.04);
    ear.add(inner);

    head.add(ear);
    ears.push(ear);
  });

  // Fluffy curved fox tail with white tip
  const tail = new THREE.Group();
  tail.position.set(0, 0.25, -0.18);
  const tailMain = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), orangeMat);
  tailMain.scale.set(0.85, 0.9, 1.55);
  tailMain.position.set(0, 0.08, -0.12);
  tailMain.rotation.x = 0.45;
  tailMain.castShadow = true;
  tail.add(tailMain);

  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), creamMat);
  tailTip.position.set(0, 0.17, -0.24);
  tail.add(tailTip);

  root.add(head, tail);
  return { kind: 'fox', body, head, ears, tail, eyes };
}

// 2. PANDA 🐼
function buildPanda(root, colorHex) {
  addPedestal(root, colorHex);
  const body = addChibiBody(root, 0xf8fafc, null);

  const whiteMat = getMat(0xf8fafc);
  const blackMat = getMat(0x1e293b);

  // Iconic black shoulder band
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.185, 0.14, 18), blackMat);
  band.position.y = 0.29;
  body.add(band);

  // Chubby swaying black arms
  const arms = [];
  [-1, 1].forEach((side) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.17, 0.28, 0.02);
    const limb = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.11, 6, 10), blackMat);
    limb.position.set(side * 0.03, -0.06, 0.02);
    limb.rotation.z = side * 0.35;
    limb.castShadow = true;
    arm.add(limb);
    body.add(arm);
    arms.push(arm);
  });

  const head = new THREE.Group();
  head.position.set(0, 0.69, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.23, 18, 14), whiteMat);
  skull.scale.set(1.08, 0.96, 1.0);
  skull.castShadow = true;
  head.add(skull);

  // Round black panda ears
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), blackMat);
    ear.position.set(side * 0.18, 0.19, -0.01);
    ear.castShadow = true;
    head.add(ear);
  });

  // Tilted dark eye patches
  [-1, 1].forEach((side) => {
    const patch = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), blackMat);
    patch.scale.set(1.15, 0.85, 0.42);
    patch.position.set(side * 0.095, 0.035, 0.195);
    patch.rotation.z = -side * 0.28;
    head.add(patch);
  });

  const eyes = addCuteEyes(head, { y: 0.045, z: 0.212, spread: 0.092, size: 0.036 });
  addCheeks(head, { y: -0.04, z: 0.19, spread: 0.145 });

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), blackMat);
  nose.scale.set(1.25, 0.8, 0.8);
  nose.position.set(0, -0.035, 0.23);
  head.add(nose);

  // Tiny round tail
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), blackMat);
  tail.position.set(0, 0.23, -0.19);
  root.add(head, tail);

  return { kind: 'panda', body, head, arms, eyes };
}

// 3. FROG 🐸
function buildFrog(root, colorHex) {
  addPedestal(root, colorHex);
  const greenMat = getMat(0x22c55e);
  const limeMat = getMat(0xdcfce7);

  const body = new THREE.Group();
  body.position.y = 0.14;

  // Plump rounded frog torso
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), greenMat);
  torso.scale.set(1.06, 0.92, 1.0);
  torso.position.y = 0.19;
  torso.castShadow = true;
  body.add(torso);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), limeMat);
  belly.scale.set(0.95, 0.85, 0.55);
  belly.position.set(0, 0.17, 0.14);
  body.add(belly);

  const head = new THREE.Group();
  head.position.set(0, 0.62, 0);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.225, 18, 14), greenMat);
  skull.scale.set(1.16, 0.82, 1.02);
  skull.castShadow = true;
  head.add(skull);

  // Iconic top-mounted bulging frog eyes!
  const eyeMounts = [];
  [-0.125, 0.125].forEach((ex) => {
    const mount = new THREE.Group();
    mount.position.set(ex, 0.17, 0.06);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), greenMat);
    dome.castShadow = true;
    mount.add(dome);
    head.add(mount);
    eyeMounts.push(mount);
  });

  const eyes = addCuteEyes(head, { y: 0.175, z: 0.125, spread: 0.125, size: 0.062 });
  addCheeks(head, { y: -0.02, z: 0.195, spread: 0.155, color: 0xfb7185 });

  // Wide cute smile arc
  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.085, 0.015, 8, 16, Math.PI),
    getMat(0x14532d)
  );
  smile.rotation.z = Math.PI;
  smile.position.set(0, -0.01, 0.215);
  head.add(smile);

  root.add(body, head);
  return { kind: 'frog', body, head, belly, eyes, eyeMounts };
}

// 4. LION 🦁
function buildLion(root, colorHex) {
  addPedestal(root, colorHex);
  const goldMat = getMat(0xf59e0b);
  const maneMat = getMat(0x92400e, { roughness: 0.55 });
  const creamMat = getMat(0xfef3c7);
  const darkMat = getMat(0x1e293b);

  const body = addChibiBody(root, 0xf59e0b, 0xfef3c7);

  const head = new THREE.Group();
  head.position.set(0, 0.69, 0);

  // Fluffy radial 3D mane ring!
  const mane = new THREE.Group();
  const puffCount = 10;
  for (let i = 0; i < puffCount; i++) {
    const a = (i / puffCount) * Math.PI * 2;
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.092, 10, 10), maneMat);
    puff.position.set(Math.cos(a) * 0.21, Math.sin(a) * 0.21, -0.02);
    puff.castShadow = true;
    mane.add(puff);
  }
  head.add(mane);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.205, 16, 14), goldMat);
  skull.castShadow = true;
  head.add(skull);

  // Cute ears peeking above mane
  [-0.16, 0.16].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 10), goldMat);
    ear.position.set(ex, 0.19, 0.03);
    head.add(ear);
  });

  // Cream muzzle + brown nose
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), creamMat);
  muzzle.scale.set(1.2, 0.85, 0.8);
  muzzle.position.set(0, -0.055, 0.185);
  head.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), darkMat);
  nose.scale.set(1.2, 0.8, 0.8);
  nose.position.set(0, -0.025, 0.245);
  head.add(nose);

  const eyes = addCuteEyes(head, { y: 0.05, z: 0.18, spread: 0.082, size: 0.045 });

  // Tufted swishing lion tail
  const tail = new THREE.Group();
  tail.position.set(0, 0.22, -0.18);
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.24, 8), goldMat);
  stalk.rotation.x = -0.85;
  stalk.position.set(0, 0.07, -0.1);
  tail.add(stalk);

  const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 10), maneMat);
  tuft.position.set(0, 0.16, -0.2);
  tail.add(tuft);

  root.add(head, tail);
  return { kind: 'lion', body, head, mane, tail, eyes };
}

// 5. CAT 🐱
function buildCat(root, colorHex) {
  addPedestal(root, colorHex);
  const catColor = 0xfbbf24;
  const catMat = getMat(catColor);
  const creamMat = getMat(0xfffbeb);
  const pinkMat = getMat(0xfb7185);

  const body = addChibiBody(root, catColor, 0xfffbeb);

  const head = new THREE.Group();
  head.position.set(0, 0.68, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.215, 18, 14), catMat);
  skull.scale.set(1.08, 0.94, 0.98);
  skull.castShadow = true;
  head.add(skull);

  const eyes = addCuteEyes(head, { y: 0.035, z: 0.185, spread: 0.088, size: 0.048 });
  addCheeks(head, { y: -0.035, z: 0.175, spread: 0.135 });

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.03, 6), pinkMat);
  nose.rotation.x = Math.PI;
  nose.position.set(0, -0.025, 0.215);
  head.add(nose);

  // Cute whisker accents
  const whiskMat = getMat(0x92400e);
  [-1, 1].forEach((side) => {
    [-0.02, 0.025].forEach((wy) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.11, 6), whiskMat);
      w.rotation.z = Math.PI / 2 + side * (wy * 4);
      w.position.set(side * 0.16, -0.03 + wy, 0.16);
      head.add(w);
    });
  });

  // Sharp triangular cat ears
  const ears = [];
  [-1, 1].forEach((side) => {
    const ear = new THREE.Group();
    ear.position.set(side * 0.145, 0.165, 0);
    ear.rotation.z = -side * 0.22;

    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.078, 0.19, 10), catMat);
    outer.position.y = 0.07;
    outer.castShadow = true;
    ear.add(outer);

    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.11, 8), pinkMat);
    inner.position.set(0, 0.055, 0.036);
    ear.add(inner);

    head.add(ear);
    ears.push(ear);
  });

  // Tall graceful curved cat tail
  const tail = new THREE.Group();
  tail.position.set(0, 0.22, -0.17);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.12, -0.14),
    new THREE.Vector3(0, 0.30, -0.16),
    new THREE.Vector3(0, 0.39, -0.09),
  ]);
  const tailMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.038, 8, false), catMat);
  tailMesh.castShadow = true;
  tail.add(tailMesh);

  root.add(head, tail);
  return { kind: 'cat', body, head, ears, tail, eyes };
}

// 6. DOG 🐶
function buildDog(root, colorHex) {
  addPedestal(root, colorHex);
  const furMat = getMat(0xd97706);
  const earMat = getMat(0x92400e);
  const muzzleMat = getMat(0xfef3c7);
  const darkMat = getMat(0x1e293b);
  const tongueMat = getMat(0xfb7185);

  const body = addChibiBody(root, 0xd97706, 0xfef3c7);

  const head = new THREE.Group();
  head.position.set(0, 0.68, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.215, 18, 14), furMat);
  skull.castShadow = true;
  head.add(skull);

  // Cute round puppy muzzle + dark button nose + happy pink tongue
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), muzzleMat);
  muzzle.scale.set(1.12, 0.85, 0.95);
  muzzle.position.set(0, -0.055, 0.18);
  head.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), darkMat);
  nose.scale.set(1.2, 0.85, 0.85);
  nose.position.set(0, -0.02, 0.27);
  head.add(nose);

  const tongue = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.04, 6, 8), tongueMat);
  tongue.position.set(0, -0.11, 0.22);
  tongue.rotation.x = 0.25;
  head.add(tongue);

  const eyes = addCuteEyes(head, { y: 0.055, z: 0.18, spread: 0.088, size: 0.048 });

  // Floppy puppy ears hanging on sides!
  const ears = [];
  [-1, 1].forEach((side) => {
    const ear = new THREE.Group();
    ear.position.set(side * 0.195, 0.09, -0.01);
    const flap = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.14, 6, 10), earMat);
    flap.scale.set(0.75, 1.0, 1.15);
    flap.position.set(side * 0.02, -0.09, 0);
    flap.rotation.z = side * 0.18;
    flap.castShadow = true;
    ear.add(flap);
    head.add(ear);
    ears.push(ear);
  });

  // Wagging stubby puppy tail
  const tail = new THREE.Group();
  tail.position.set(0, 0.23, -0.18);
  const tMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.12, 6, 8), earMat);
  tMesh.rotation.x = -0.65;
  tMesh.position.set(0, 0.07, -0.06);
  tail.add(tMesh);

  root.add(head, tail);
  return { kind: 'dog', body, head, ears, tail, tongue, eyes };
}

// 7. RABBIT 🐰
function buildRabbit(root, colorHex) {
  addPedestal(root, colorHex);
  const whiteMat = getMat(0xf8fafc);
  const pinkMat = getMat(0xf9a8d4);

  const body = addChibiBody(root, 0xf8fafc, 0xfce7f3);

  const head = new THREE.Group();
  head.position.set(0, 0.67, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.215, 18, 14), whiteMat);
  skull.scale.set(1.06, 0.96, 1.0);
  skull.castShadow = true;
  head.add(skull);

  const eyes = addCuteEyes(head, { y: 0.035, z: 0.185, spread: 0.09, size: 0.048 });
  addCheeks(head, { y: -0.04, z: 0.18, spread: 0.135, color: 0xf9a8d4 });

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), pinkMat);
  nose.position.set(0, -0.02, 0.218);
  head.add(nose);

  // Two tall adorable bunny ears (right ear slightly bent for character!)
  const ears = [];
  [-1, 1].forEach((side) => {
    const ear = new THREE.Group();
    ear.position.set(side * 0.095, 0.18, -0.01);
    ear.rotation.z = -side * (side === 1 ? 0.22 : 0.1);
    ear.rotation.x = side === 1 ? 0.16 : 0;

    const outer = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.24, 6, 10), whiteMat);
    outer.scale.set(0.95, 1, 0.62);
    outer.position.y = 0.15;
    outer.castShadow = true;
    ear.add(outer);

    const inner = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.17, 6, 8), pinkMat);
    inner.scale.set(0.9, 1, 0.45);
    inner.position.set(0, 0.14, 0.024);
    ear.add(inner);

    head.add(ear);
    ears.push(ear);
  });

  // Fluffy cotton-ball tail
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), whiteMat);
  tail.position.set(0, 0.23, -0.2);
  root.add(head, tail);

  return { kind: 'rabbit', body, head, ears, tail, eyes };
}

// 8. OWL 🦉
function buildOwl(root, colorHex) {
  addPedestal(root, colorHex);
  const brownMat = getMat(0x854d0e);
  const creamMat = getMat(0xfef3c7);
  const beakMat = getMat(0xf59e0b);

  const body = new THREE.Group();
  body.position.y = 0.14;

  // Plump oval feathered owl body
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 14), brownMat);
  torso.scale.set(1.0, 1.28, 0.94);
  torso.position.y = 0.27;
  torso.castShadow = true;
  body.add(torso);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), creamMat);
  belly.scale.set(0.92, 1.15, 0.55);
  belly.position.set(0, 0.24, 0.13);
  body.add(belly);

  // Cute fluttering side wings
  const wings = [];
  [-1, 1].forEach((side) => {
    const wing = new THREE.Group();
    wing.position.set(side * 0.22, 0.34, 0);
    const feather = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), brownMat);
    feather.scale.set(0.45, 1.35, 0.85);
    feather.position.set(side * 0.02, -0.09, -0.01);
    feather.castShadow = true;
    wing.add(feather);
    body.add(wing);
    wings.push(wing);
  });

  const head = new THREE.Group();
  head.position.set(0, 0.68, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.215, 18, 14), brownMat);
  skull.scale.set(1.08, 0.92, 0.96);
  skull.castShadow = true;
  head.add(skull);

  // Big wise spectacled owl eyes!
  const eyes = addCuteEyes(head, { y: 0.03, z: 0.175, spread: 0.092, size: 0.068, ringColor: 0xfde68a });

  // Orange pointed beak
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.10, 8), beakMat);
  beak.rotation.x = Math.PI / 2 + 0.25;
  beak.position.set(0, -0.04, 0.22);
  head.add(beak);

  // Little owl ear tufts
  [-1, 1].forEach((side) => {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.12, 8), brownMat);
    tuft.position.set(side * 0.16, 0.18, 0);
    tuft.rotation.z = -side * 0.4;
    head.add(tuft);
  });

  root.add(body, head);
  return { kind: 'owl', body, head, wings, eyes };
}

// 9. OCTOPUS 🐙
function buildOctopus(root, colorHex) {
  addPedestal(root, colorHex);
  const octoMat = getMat(0xec4899);
  const spotMat = getMat(0xfbcfe8);

  const body = new THREE.Group();
  body.position.y = 0.14;

  // 6 curled cute 3D tentacles radiating around the base
  const tentacles = [];
  const count = 6;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + 0.3;
    const tGroup = new THREE.Group();
    tGroup.rotation.y = a;
    tGroup.position.y = 0.09;

    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.13, 6, 8), octoMat);
    leg.rotation.z = Math.PI / 2 - 0.32;
    leg.position.set(0.18, 0.01, 0);
    leg.castShadow = true;
    tGroup.add(leg);

    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), spotMat);
    tip.position.set(0.26, 0.04, 0);
    tGroup.add(tip);

    body.add(tGroup);
    tentacles.push(tGroup);
  }

  // Bulbous cute octopus head dome
  const head = new THREE.Group();
  head.position.set(0, 0.56, 0);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.255, 20, 16), octoMat);
  dome.scale.set(1.04, 1.15, 1.02);
  dome.castShadow = true;
  head.add(dome);

  // Cute glossy decorative spots on dome
  [
    [0.14, 0.16, 0.1],
    [-0.15, 0.14, 0.08],
    [0.04, 0.24, -0.06],
  ].forEach(([x, y, z]) => {
    const spot = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), spotMat);
    spot.position.set(x, y, z);
    head.add(spot);
  });

  const eyes = addCuteEyes(head, { y: -0.04, z: 0.215, spread: 0.095, size: 0.056 });
  addCheeks(head, { y: -0.11, z: 0.20, spread: 0.145, color: 0xf9a8d4 });

  root.add(body, head);
  return { kind: 'octopus', body, head, tentacles, eyes };
}

// 10. UNICORN 🦄
function buildUnicorn(root, colorHex) {
  addPedestal(root, colorHex);
  const whiteMat = getMat(0xffffff, { roughness: 0.3 });
  const hornMat = getMat(0xfbbf24, { roughness: 0.2, metalness: 0.3, emissive: 0xf59e0b, emissiveIntensity: 0.25 });
  const maneColors = [0xf472b6, 0xa78bfa, 0x38bdf8];

  const body = addChibiBody(root, 0xffffff, 0xfdf2f8);

  const head = new THREE.Group();
  head.position.set(0, 0.68, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 14), whiteMat);
  skull.castShadow = true;
  head.add(skull);

  // Cute pony snout
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), getMat(0xfce7f3));
  snout.scale.set(1.0, 0.82, 1.15);
  snout.position.set(0, -0.05, 0.18);
  head.add(snout);

  const eyes = addCuteEyes(head, { y: 0.05, z: 0.175, spread: 0.095, size: 0.046 });

  // Iconic magical golden unicorn horn!
  const horn = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.26, 12), hornMat);
  horn.position.set(0, 0.26, 0.10);
  horn.rotation.x = 0.28;
  horn.castShadow = true;
  head.add(horn);

  // Cute pony ears
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 8), whiteMat);
    ear.position.set(side * 0.14, 0.19, 0.01);
    ear.rotation.z = -side * 0.28;
    head.add(ear);
  });

  // Colorful pastel crest mane
  const mane = new THREE.Group();
  maneColors.forEach((mc, i) => {
    const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), getMat(mc));
    tuft.position.set(0, 0.2 - i * 0.08, -0.08 - i * 0.065);
    mane.add(tuft);
  });
  head.add(mane);

  // Flowing pastel tail
  const tail = new THREE.Group();
  tail.position.set(0, 0.24, -0.18);
  maneColors.forEach((mc, i) => {
    const blob = new THREE.Mesh(new THREE.SphereGeometry(0.062 - i * 0.008, 10, 10), getMat(mc));
    blob.position.set(0, 0.06 - i * 0.03, -0.08 - i * 0.07);
    tail.add(blob);
  });

  root.add(head, tail);
  return { kind: 'unicorn', body, head, horn, mane, tail, eyes };
}

/**
 * Create a charming stylized 3D character figurine matching the player's avatar emoji.
 */
export function createCharacterModel(avatar, colorHex) {
  const group = new THREE.Group();
  let parts;

  switch (avatar) {
    case '🦊': parts = buildFox(group, colorHex); break;
    case '🐼': parts = buildPanda(group, colorHex); break;
    case '🐸': parts = buildFrog(group, colorHex); break;
    case '🦁': parts = buildLion(group, colorHex); break;
    case '🐱': parts = buildCat(group, colorHex); break;
    case '🐶': parts = buildDog(group, colorHex); break;
    case '🐰': parts = buildRabbit(group, colorHex); break;
    case '🦉': parts = buildOwl(group, colorHex); break;
    case '🐙': parts = buildOctopus(group, colorHex); break;
    case '🦄': parts = buildUnicorn(group, colorHex); break;
    default: parts = buildFox(group, colorHex); break;
  }

  // Record resting local Y for smooth relative idle offsets
  parts.baseHeadY = parts.head ? parts.head.position.y : 0.68;
  parts.baseBodyY = parts.body ? parts.body.position.y : 0.14;

  return { group, parts };
}

/**
 * Per-character living idle animation! Runs every frame with staggered phase.
 */
export function updateCharacterIdle(parts, elapsed, phase, { isActive = false, isFrozen = false, isWinner = false } = {}) {
  if (!parts || isFrozen) return;

  const t = elapsed + phase;
  const energy = isWinner ? 2.2 : isActive ? 1.45 : 1.0;

  // Universal gentle breathing squash on torso + subtle head bob
  const breath = Math.sin(t * 2.8 * (isActive ? 1.25 : 1.0));
  if (parts.body) {
    parts.body.scale.set(1 + breath * 0.028, 1 - breath * 0.025, 1 + breath * 0.028);
  }
  if (parts.head) {
    parts.head.position.y = parts.baseHeadY + breath * 0.015;
    parts.head.rotation.z = Math.sin(t * 1.45) * 0.07 * energy;
    parts.head.rotation.y = Math.sin(t * 0.95) * 0.11 * energy;
  }

  // Periodic cute eye-blink (every ~3.8s)
  if (parts.eyes) {
    const blinkCycle = (t % 3.8);
    const blinkScaleY = blinkCycle > 3.66 ? Math.max(0.12, Math.abs(Math.cos(((blinkCycle - 3.66) / 0.14) * Math.PI))) : 1;
    for (const eg of parts.eyes) {
      eg.scale.y = blinkScaleY;
    }
  }

  // Character-specific signature idle movements!
  switch (parts.kind) {
    case 'fox': {
      parts.tail.rotation.y = Math.sin(t * 4.4 * energy) * 0.42;
      parts.tail.rotation.x = Math.sin(t * 2.2) * 0.08;
      // Occasional perky ear twitch
      const twitch = (t % 3.1) > 2.9 ? Math.sin(t * 36) * 0.18 : 0;
      parts.ears[0].rotation.z = 0.24 + twitch;
      parts.ears[1].rotation.z = -0.24 - twitch * 0.5;
      break;
    }
    case 'panda': {
      parts.arms[0].rotation.x = Math.sin(t * 2.6 * energy) * 0.26;
      parts.arms[1].rotation.x = -Math.sin(t * 2.6 * energy) * 0.26;
      parts.head.rotation.z = Math.sin(t * 1.6) * 0.12 * energy;
      break;
    }
    case 'frog': {
      // Cute throat/belly puff + occasional tiny ribbit hop
      const puff = 1 + Math.max(0, Math.sin(t * 3.2)) * 0.14;
      parts.belly.scale.set(0.95 * puff, 0.85 * puff, 0.55 * puff);
      const hopPhase = t % 2.9;
      if (hopPhase < 0.32 && isActive) {
        parts.head.position.y = parts.baseHeadY + Math.sin((hopPhase / 0.32) * Math.PI) * 0.05;
      }
      break;
    }
    case 'lion': {
      parts.tail.rotation.y = Math.sin(t * 3.6 * energy) * 0.36;
      parts.mane.rotation.z = Math.sin(t * 2.0) * 0.04;
      break;
    }
    case 'cat': {
      parts.tail.rotation.y = Math.sin(t * 2.6 * energy) * 0.35;
      parts.tail.rotation.z = Math.cos(t * 1.8) * 0.1;
      const earFlick = (t % 2.7) > 2.52 ? Math.sin(t * 42) * 0.22 : 0;
      parts.ears[1].rotation.z = -0.22 - earFlick;
      break;
    }
    case 'dog': {
      // Enthusiastic fast puppy tail wag + bouncing floppy ears!
      parts.tail.rotation.y = Math.sin(t * 8.5 * energy) * 0.52;
      const earBounce = Math.abs(Math.sin(t * 4.2 * energy)) * 0.14;
      parts.ears[0].rotation.z = -earBounce;
      parts.ears[1].rotation.z = earBounce;
      if (parts.tongue) {
        parts.tongue.scale.y = 0.85 + Math.sin(t * 9.0) * 0.18;
      }
      break;
    }
    case 'rabbit': {
      // Asynchronous bouncy bunny ears!
      parts.ears[0].rotation.x = Math.sin(t * 3.4 * energy) * 0.15;
      parts.ears[1].rotation.x = 0.16 + Math.sin(t * 3.4 * energy + 1.1) * 0.18;
      break;
    }
    case 'owl': {
      // Wise curious head swivel + periodic wing flutter
      parts.head.rotation.y = Math.sin(t * 1.35) * 0.28;
      const flutter = (t % 3.4) > 3.0 ? Math.abs(Math.sin(t * 24)) * 0.38 : Math.sin(t * 2.2) * 0.05;
      parts.wings[0].rotation.z = -flutter;
      parts.wings[1].rotation.z = flutter;
      break;
    }
    case 'octopus': {
      // Aquatic floating bob + rhythmic tentacle wave!
      parts.head.position.y = parts.baseHeadY + Math.sin(t * 3.0) * 0.035;
      parts.head.scale.set(1 + breath * 0.04, 1 - breath * 0.04, 1 + breath * 0.04);
      parts.tentacles.forEach((leg, i) => {
        leg.rotation.z = Math.sin(t * 3.8 * energy + i * 1.05) * 0.22;
      });
      break;
    }
    case 'unicorn': {
      parts.tail.rotation.y = Math.sin(t * 3.2 * energy) * 0.32;
      parts.head.rotation.x = Math.sin(t * 2.0) * 0.09;
      if (parts.horn) {
        parts.horn.rotation.y = t * 1.4;
      }
      break;
    }
  }
}
