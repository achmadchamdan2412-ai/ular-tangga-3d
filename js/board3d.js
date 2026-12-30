import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  BOARD_TOP_Y,
  LADDERS,
  SNAKES,
  MYSTERY_TILES,
  THEMES,
  setActiveBoardMode,
  getBoardMetrics,
  tileToWorld,
  tileToRowCol,
} from './config.js';

function createTileTexture(num, { isLadderStart, isSnakeHead, isMystery }, theme = THEMES.sunny) {
  const { maxTile } = getBoardMetrics();
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Clean palette from active theme
  const { row, col } = tileToRowCol(num);
  const palette = theme.tilePalette;
  let bg = palette[(row * 2 + col) % palette.length];
  let border = theme.tileBorder;
  let textColor = theme.tileText;

  if (num === 1) {
    bg = theme.startBg;
    border = theme.startBorder;
    textColor = theme.startText;
  } else if (num === maxTile) {
    bg = theme.finishBg;
    border = theme.finishBorder;
    textColor = theme.finishText;
  } else if (isLadderStart) {
    bg = theme.ladderBg;
    border = theme.ladderBorder;
    textColor = theme.ladderText;
  } else if (isSnakeHead) {
    bg = theme.snakeBg;
    border = theme.snakeBorder;
    textColor = theme.snakeText;
  } else if (isMystery) {
    bg = theme.mysteryBg;
    border = theme.mysteryBorder;
    textColor = theme.mysteryText;
  }

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Subtle inner rounded frame
  ctx.strokeStyle = border;
  ctx.lineWidth = 6;
  const r = 16;
  ctx.beginPath();
  ctx.roundRect(6, 6, size - 12, size - 12, r);
  ctx.stroke();

  // Tile number
  ctx.fillStyle = textColor;
  ctx.font = num === maxTile ? '900 40px Nunito, sans-serif' : '800 38px Nunito, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(String(num), 16, 14);

  // Subtle icons for Start, Finish, Ladder, Snake, Mystery
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  if (num === 1) {
    ctx.fillStyle = theme.startText;
    ctx.font = '900 18px Nunito, sans-serif';
    ctx.fillText('START', size - 14, size - 14);
  } else if (num === maxTile) {
    ctx.font = '32px sans-serif';
    ctx.fillText('👑', size - 12, size - 10);
  } else if (isLadderStart) {
    ctx.fillStyle = '#10b981';
    ctx.font = '900 26px Nunito, sans-serif';
    ctx.fillText('▲', size - 14, size - 12);
  } else if (isSnakeHead) {
    ctx.fillStyle = '#ef4444';
    ctx.font = '900 26px Nunito, sans-serif';
    ctx.fillText('▼', size - 14, size - 12);
  } else if (isMystery) {
    ctx.fillStyle = theme.mysteryText;
    ctx.font = '900 28px Fredoka, Nunito, sans-serif';
    ctx.fillText('?', size - 15, size - 10);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createMysteryBoxTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#8b5cf6');
  grad.addColorStop(1, '#6366f1');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(8, 8, size - 16, size - 16, 18);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 72px Fredoka, Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', size / 2, size / 2 + 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let sleepZTex = null;
function getSleepZTexture() {
  if (sleepZTex) return sleepZTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.font = '76px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('💤', 64, 68);
  sleepZTex = new THREE.CanvasTexture(canvas);
  sleepZTex.colorSpace = THREE.SRGBColorSpace;
  return sleepZTex;
}

function createBananaTrapMesh(ownerColorHex = 0x84cc16) {
  const group = new THREE.Group();

  // Subtle colored danger ring under the banana peel
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.37, 24),
    new THREE.MeshBasicMaterial({
      color: ownerColorHex,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  group.add(ring);

  // Cute stylized 3D Banana Peel (3 arched bright-yellow petals + brown stem tip!)
  const peelMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xeab308,
    emissiveIntensity: 0.16,
    roughness: 0.32,
  });
  const innerMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.5 });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x713f12, roughness: 0.7 });

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const petalGroup = new THREE.Group();
    petalGroup.rotation.y = a;

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.28, 0),
      new THREE.Vector3(0.16, 0.22, 0),
      new THREE.Vector3(0.28, 0.07, 0),
      new THREE.Vector3(0.35, 0.04, 0),
    ]);
    const petal = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.058, 7, false), peelMat);
    petal.castShadow = true;
    petalGroup.add(petal);

    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), innerMat);
    tip.position.set(0.35, 0.04, 0);
    petalGroup.add(tip);

    group.add(petalGroup);
  }

  // Little brown banana crown stem at top
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.048, 0.12, 8), stemMat);
  stem.position.y = 0.32;
  group.add(stem);

  return group;
}

function createStartPadTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#eff6ff';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 10;
  ctx.setLineDash([16, 10]);
  ctx.beginPath();
  ctx.roundRect(14, 14, 228, 228, 28);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.fillStyle = '#2563eb';
  ctx.font = '900 34px Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MULAI', 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSnakeTexture(bodyColor, stripeColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bodyColor;
  ctx.fillRect(0, 0, 256, 64);

  // Cute organic band pattern along length (U)
  ctx.fillStyle = stripeColor;
  for (let x = 8; x < 256; x += 28) {
    ctx.beginPath();
    ctx.roundRect(x, 6, 12, 52, 6);
    ctx.fill();
  }

  // Subtle dorsal highlight line
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(0, 26, 256, 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDiceFaceTexture(value) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Ivory white face
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);

  // Soft bevel border
  ctx.strokeStyle = '#dbe4f4';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.roundRect(12, 12, size - 24, size - 24, 38);
  ctx.stroke();

  const positions = {
    1: [[0.5, 0.5]],
    2: [[0.28, 0.28], [0.72, 0.72]],
    3: [[0.28, 0.28], [0.5, 0.5], [0.72, 0.72]],
    4: [[0.28, 0.28], [0.72, 0.28], [0.28, 0.72], [0.72, 0.72]],
    5: [[0.28, 0.28], [0.72, 0.28], [0.5, 0.5], [0.28, 0.72], [0.72, 0.72]],
    6: [
      [0.28, 0.24], [0.72, 0.24],
      [0.28, 0.50], [0.72, 0.50],
      [0.28, 0.76], [0.72, 0.76],
    ],
  };

  const pips = positions[value];
  const radius = value === 1 ? 30 : 21;
  ctx.fillStyle = value === 1 ? '#ef4444' : '#1e293b';

  for (const [px, py] of pips) {
    ctx.beginPath();
    ctx.arc(px * size, py * size, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Create tapered tube geometry along a CatmullRomCurve3 for realistic snake body.
 */
function createTaperedTubeGeometry(curve, tubularSegments = 56, radialSegments = 10) {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, P);

    // Radius tapers gently from neck (0.14) -> mid (0.17) -> pointed tail (0.025)
    let radius;
    if (t < 0.12) {
      radius = 0.13 + (t / 0.12) * 0.04;
    } else {
      const k = (t - 0.12) / 0.88;
      radius = 0.17 * Math.pow(1 - k, 0.82) + 0.022;
    }

    const normal = frames.normals[i];
    const binormal = frames.binormals[i];

    for (let j = 0; j <= radialSegments; j++) {
      const angle = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(angle);
      const cos = -Math.cos(angle);

      N.x = cos * normal.x + sin * binormal.x;
      N.y = cos * normal.y + sin * binormal.y;
      N.z = cos * normal.z + sin * binormal.z;
      N.normalize();

      v.copy(P).addScaledVector(N, radius);
      positions.push(v.x, v.y, v.z);
      normals.push(N.x, N.y, N.z);
      uvs.push(t, j / radialSegments);
    }
  }

  for (let i = 1; i <= tubularSegments; i++) {
    for (let j = 1; j <= radialSegments; j++) {
      const a = (radialSegments + 1) * (i - 1) + (j - 1);
      const b = (radialSegments + 1) * i + (j - 1);
      const c = (radialSegments + 1) * i + j;
      const d = (radialSegments + 1) * (i - 1) + j;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setIndex(indices);
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geom;
}

export class Board3D {
  constructor(container) {
    this.container = container;
    this.tiles = new Map();
    this.tileAnimations = [];
    this.ladderVisuals = new Map();
    this.snakeVisuals = new Map();
    this.mysteryBoxes = new Map();
    this.trapVisuals = new Map();
    this.portalRings = [];
    this.particles = [];
    this.updatables = [];

    this.themeId = 'sunny';
    this.theme = THEMES.sunny;
    this.boardMode = 'classic';
    this.snakesSleeping = false;
    this.tilePickMode = false;
    this.validPickTiles = null;
    this._hoveredPickTile = null;
    this.onTileClick = null;

    this.activeLadders = LADDERS;
    this.activeSnakes = SNAKES;
    this.activeMysteryTiles = MYSTERY_TILES;

    this._clouds = [];
    this._fireflies = [];
    this._snowflakes = [];
    this._boardGroup = new THREE.Group();
    this._decorGroup = new THREE.Group();
    this._laddersGroup = new THREE.Group();
    this._snakesGroup = new THREE.Group();
    this._mysteryGroup = new THREE.Group();
    this._trapsGroup = new THREE.Group();

    this.skillsEnabled = true;
    this.cameraMode = 'follow'; // 'follow' | 'pov' | 'top'
    this.followEnabled = true;
    this.followTarget = null;
    this.followYaw = 0;
    this.idleOrbit = true;
    this._cutsceneCam = null;
    this._savedCamBeforeCutscene = null;
    this.clock = new THREE.Clock();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.onDiceClick = null;

    this._initScene();
    this._initLights();
    this._buildEnvironment();
    this.scene.add(
      this._boardGroup,
      this._decorGroup,
      this._laddersGroup,
      this._snakesGroup,
      this._mysteryGroup,
      this._trapsGroup
    );
    this._buildBoard();
    this._buildThemeDecor(this.themeId);
    this._buildLadders();
    this._buildSnakes();
    this._buildMysteryBoxes();
    this._buildDice();
    this._bindEvents();
    this._animate();
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xe6efff);
    this.scene.fog = new THREE.Fog(0xe6efff, 28, 56);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
    this._setDefaultCamera(true);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.maxPolarAngle = Math.PI * 0.43;
    this.controls.minPolarAngle = 0.22;
    this.controls.minDistance = 8.5;
    this.controls.maxDistance = 38;
    this.controls.target.set(0, 0.3, 0);
    this.controls.update();

    this._userInteracting = false;
    this.controls.addEventListener('start', () => {
      this._userInteracting = true;
      if (this.onUserInteract) this.onUserInteract();
    });
    this.controls.addEventListener('end', () => {
      this._userInteracting = false;
    });
  }

  _getOverviewPreset() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const aspect = w / Math.max(1, h);
    const distScale = aspect < 1 ? Math.min(1.65, 1.15 / Math.max(0.55, aspect)) : Math.max(1.06, 1.38 / Math.max(0.95, aspect));
    if (this.cameraMode === 'top') {
      return {
        pos: new THREE.Vector3(0.35, 25.0 * distScale, 2.1),
        target: new THREE.Vector3(0.35, 0.1, 0.3),
      };
    }
    return {
      pos: new THREE.Vector3(0.35, 18.6 * distScale, 17.6 * distScale),
      target: new THREE.Vector3(0.35, 0.1, 0.45),
    };
  }

  _setDefaultCamera(immediate = false) {
    const { pos, target } = this._getOverviewPreset();
    if (immediate) {
      this.camera.position.copy(pos);
      if (this.controls) {
        this.controls.target.copy(target);
        this.controls.update();
      }
    } else {
      this._resetCamAnim = {
        startPos: this.camera.position.clone(),
        endPos: pos,
        startTarget: this.controls.target.clone(),
        endTarget: target,
        t: 0,
      };
    }
  }

  resetCamera() {
    this.followTarget = null;
    this._setDefaultCamera(false);
  }

  setCameraMode(mode) {
    this.cameraMode = mode;
    this.followEnabled = mode === 'follow' || mode === 'pov';
    if (mode === 'top') {
      this.followTarget = null;
      this._setDefaultCamera(false);
    } else if (!this.followTarget) {
      this._setDefaultCamera(false);
    }
  }

  setFollowEnabled(flag) {
    this.setCameraMode(flag ? 'follow' : 'top');
  }

  setFollowTarget(vec3, yaw = null) {
    this.followTarget = vec3 ? vec3.clone() : null;
    if (yaw !== null && yaw !== undefined) {
      this.followYaw = yaw;
    }
  }

  setIdleOrbit(flag) {
    this.idleOrbit = flag;
  }

  _initLights() {
    this._hemiLight = new THREE.HemisphereLight(0xffffff, 0xc7d7f5, 0.92);
    this._hemiLight.position.set(0, 20, 0);
    this.scene.add(this._hemiLight);

    this._dirLight = new THREE.DirectionalLight(0xfff9f0, 1.15);
    this._dirLight.position.set(10, 20, 12);
    this._dirLight.castShadow = true;
    this._dirLight.shadow.mapSize.width = 1024;
    this._dirLight.shadow.mapSize.height = 1024;
    this._dirLight.shadow.camera.near = 2;
    this._dirLight.shadow.camera.far = 42;
    const d = 11.5;
    this._dirLight.shadow.camera.left = -d;
    this._dirLight.shadow.camera.right = d;
    this._dirLight.shadow.camera.top = d;
    this._dirLight.shadow.camera.bottom = -d;
    this._dirLight.shadow.bias = -0.0006;
    this.scene.add(this._dirLight);

    this._rimLight = new THREE.DirectionalLight(0x93c5fd, 0.42);
    this._rimLight.position.set(-12, 8, -10);
    this.scene.add(this._rimLight);
  }

  _buildEnvironment() {
    // Soft tabletop ground plane catching subtle shadows
    const floorGeom = new THREE.CircleGeometry(38, 48);
    this._floorMat = new THREE.MeshStandardMaterial({
      color: this.theme.floorHex,
      roughness: 0.92,
      metalness: 0.0,
    });
    const floor = new THREE.Mesh(floorGeom, this._floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.2;
    floor.receiveShadow = true;
    this.scene.add(floor);
  }

  _clearGroup(group) {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
    }
  }

  _buildThemeDecor(themeId) {
    this._clearGroup(this._decorGroup);
    this._clouds = [];
    this._fireflies = [];
    this._snowflakes = [];

    const addClouds = () => {
      const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
      const cloudSpots = [
        [-17, 3.2, -13, 1.15],
        [16, 4.1, -15, 1.3],
        [-18, 2.5, 11, 0.95],
        [18, 3.0, 10, 1.05],
      ];
      cloudSpots.forEach(([x, y, z, s], idx) => {
        const g = new THREE.Group();
        [
          [0, 0, 0, 1.2],
          [1.1, -0.15, 0.2, 0.9],
          [-1.0, -0.2, -0.1, 0.85],
          [0.3, 0.45, -0.2, 0.8],
        ].forEach(([bx, by, bz, r]) => {
          const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), cloudMat);
          m.position.set(bx, by, bz);
          g.add(m);
        });
        g.position.set(x, y, z);
        g.scale.setScalar(s);
        this._decorGroup.add(g);
        this._clouds.push({ group: g, baseY: y, phase: idx * 1.5 });
      });
    };

    const addPineTree = (x, z, scale = 1, snowy = false) => {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.3, 1.1, 8),
        new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 })
      );
      trunk.position.y = 0.55;
      tree.add(trunk);

      const leafColor = snowy ? 0x0f766e : 0x065f46;
      const leafMat = new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.75 });
      [
        [1.45, 1.6, 1.4],
        [1.12, 1.4, 2.3],
        [0.75, 1.15, 3.1],
      ].forEach(([r, h, y]) => {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), leafMat);
        cone.position.y = y;
        cone.castShadow = true;
        tree.add(cone);
      });

      if (snowy) {
        const cap = new THREE.Mesh(
          new THREE.ConeGeometry(0.62, 0.78, 8),
          new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 })
        );
        cap.position.y = 3.32;
        tree.add(cap);
      }

      tree.position.set(x, -1.2, z);
      tree.scale.setScalar(scale);
      this._decorGroup.add(tree);
    };

    const addPalmTree = (x, z, rotY = 0) => {
      const palm = new THREE.Group();
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.8 });
      for (let i = 0; i < 4; i++) {
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.18 - i * 0.02, 0.22 - i * 0.02, 0.85, 8), trunkMat);
        seg.position.set(i * 0.16, 0.4 + i * 0.75, 0);
        seg.rotation.z = -0.18;
        palm.add(seg);
      }
      const frondMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.85, 6), frondMat);
        frond.scale.set(1, 1, 0.22);
        frond.position.set(0.56 + Math.cos(a) * 0.75, 3.25, Math.sin(a) * 0.75);
        frond.rotation.y = -a;
        frond.rotation.z = -1.2;
        palm.add(frond);
      }
      palm.position.set(x, -1.2, z);
      palm.rotation.y = rotY;
      this._decorGroup.add(palm);
    };

    if (themeId === 'sunny') {
      addClouds();
    } else if (themeId === 'forest') {
      // Stylized twilight pine perimeter + floating glowing fireflies
      [
        [-13.5, -11.5, 1.15],
        [-15.2, -5.5, 0.9],
        [-13.8, 10.5, 1.05],
        [13.5, -12.0, 1.2],
        [15.4, -4.5, 0.95],
        [14.2, 10.2, 1.1],
        [-4.5, -14.2, 1.0],
        [5.5, -14.0, 1.1],
      ].forEach(([x, z, s]) => addPineTree(x, z, s, false));

      const flyGeom = new THREE.SphereGeometry(0.11, 8, 8);
      const flyMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
      for (let i = 0; i < 24; i++) {
        const angle = (i / 24) * Math.PI * 2 + Math.random() * 0.3;
        const dist = 9.5 + Math.random() * 6.5;
        const mesh = new THREE.Mesh(flyGeom, flyMat);
        const baseX = Math.cos(angle) * dist;
        const baseZ = Math.sin(angle) * dist;
        const baseY = 0.6 + Math.random() * 3.8;
        mesh.position.set(baseX, baseY, baseZ);
        this._decorGroup.add(mesh);
        this._fireflies.push({ mesh, baseX, baseY, baseZ, phase: i * 0.85 });
      }
    } else if (themeId === 'beach') {
      addClouds();
      // Warm sandy island ring beneath the board floating in turquoise ocean
      const sand = new THREE.Mesh(
        new THREE.CylinderGeometry(12.2, 13.4, 0.32, 36),
        new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.92 })
      );
      sand.position.y = -1.06;
      sand.receiveShadow = true;
      this._decorGroup.add(sand);

      addPalmTree(-11.2, -9.8, 0.5);
      addPalmTree(11.4, -10.2, 2.3);
      addPalmTree(-11.5, 9.2, -0.7);
      addPalmTree(11.8, 8.6, 3.6);
    } else if (themeId === 'snow') {
      // Snowy pine perimeter + gently falling 3D snowflakes
      [
        [-13.5, -11.5, 1.1],
        [-15.0, 2.0, 0.9],
        [-13.5, 10.8, 1.05],
        [13.6, -11.6, 1.15],
        [15.2, -2.2, 0.95],
        [14.0, 10.0, 1.05],
        [0, -14.2, 1.15],
      ].forEach(([x, z, s]) => addPineTree(x, z, s, true));

      const flakeGeom = new THREE.OctahedronGeometry(0.09, 0);
      const flakeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      for (let i = 0; i < 42; i++) {
        const mesh = new THREE.Mesh(flakeGeom, flakeMat);
        mesh.position.set(
          (Math.random() - 0.5) * 28,
          Math.random() * 12,
          (Math.random() - 0.5) * 26
        );
        this._decorGroup.add(mesh);
        this._snowflakes.push({
          mesh,
          speed: 1.0 + Math.random() * 1.1,
          drift: Math.random() * Math.PI * 2,
        });
      }
    }
  }

  /**
   * Switch 3D arena theme live (updates sky, fog, lighting, props, board frame, & tile textures).
   */
  applyTheme(themeId) {
    const theme = THEMES[themeId] || THEMES.sunny;
    this.themeId = theme.id;
    this.theme = theme;

    this.scene.background.setHex(theme.bgHex);
    this.scene.fog.color.setHex(theme.bgHex);
    this.scene.fog.near = theme.fogNear;
    this.scene.fog.far = theme.fogFar;

    this._hemiLight.color.setHex(theme.hemiSky);
    this._hemiLight.groundColor.setHex(theme.hemiGround);
    this._hemiLight.intensity = theme.hemiInt;
    this._dirLight.color.setHex(theme.dirColor);
    this._dirLight.intensity = theme.dirInt;
    this._rimLight.color.setHex(theme.rimColor);
    this._rimLight.intensity = theme.rimInt;

    this._floorMat.color.setHex(theme.floorHex);
    if (this._baseMat) this._baseMat.color.setHex(theme.baseHex);
    if (this._frameMat) this._frameMat.color.setHex(theme.frameHex);
    if (this._tileSideMat) this._tileSideMat.color.setHex(theme.tileSideHex);
    if (this._coasterRingMat) this._coasterRingMat.color.setHex(theme.coasterRingHex);

    document.body.style.background = theme.pageBg;
    this._buildThemeDecor(theme.id);
    this._refreshTileTextures();
  }

  /**
   * Switch board size (classic 10x10 vs quick 7x7) and rebuild snakes, ladders, mystery boxes, & dice tray.
   */
  setBoardLayout({ ladders, snakes, mysteryTiles }, modeId = this.boardMode) {
    const modeChanged = modeId !== this.boardMode;
    this.boardMode = modeId;
    setActiveBoardMode(modeId);

    this.activeLadders = ladders;
    this.activeSnakes = snakes;
    this.activeMysteryTiles = mysteryTiles;

    if (modeChanged || this.tiles.size !== getBoardMetrics().maxTile) {
      this._buildBoard();
      this._repositionDiceTray();
    } else {
      this._refreshTileTextures();
    }

    this._buildLadders();
    this._buildSnakes();
    this._buildMysteryBoxes();
  }

  _repositionDiceTray() {
    if (!this.diceMesh) return;
    const { size, tileStep } = getBoardMetrics();
    const boardSpan = size * tileStep + 0.95;
    const trayX = boardSpan / 2 + 1.5;
    const trayZ = size === 7 ? 1.8 : 2.2;
    this.diceHomePos.set(trayX, BOARD_TOP_Y + 0.58, trayZ);
    this.dice2HomePos.set(trayX, BOARD_TOP_Y + 0.58, trayZ + 1.45);
    this.diceMesh.position.copy(this.diceHomePos);
    this.diceMesh2.position.copy(this.dice2HomePos);
    if (this._diceCoaster) {
      this._diceCoaster.position.set(trayX, BOARD_TOP_Y - 0.14, trayZ);
    }
    if (this._diceCoasterRing) {
      this._diceCoasterRing.position.set(trayX, BOARD_TOP_Y - 0.01, trayZ);
    }
  }

  _refreshTileTextures() {
    const ladderStarts = new Set(this.activeLadders.map((l) => l.from));
    const snakeHeads = new Set(this.activeSnakes.map((s) => s.from));
    const mysterySet = new Set(this.activeMysteryTiles);

    this.tiles.forEach((entry, num) => {
      const oldMap = entry.topMat.map;
      entry.topMat.map = createTileTexture(
        num,
        {
          isLadderStart: ladderStarts.has(num),
          isSnakeHead: snakeHeads.has(num),
          isMystery: mysterySet.has(num),
        },
        this.theme
      );
      entry.topMat.needsUpdate = true;
      if (oldMap) oldMap.dispose();
    });
  }

  _buildBoard() {
    // Cleanly clear previous board geometry & textures when switching 10x10 <-> 7x7
    this.tiles.forEach((entry) => {
      if (entry.topMat?.map) entry.topMat.map.dispose();
      if (entry.topMat) entry.topMat.dispose();
    });
    this.tiles.clear();
    this.tileAnimations = [];
    this._clearGroup(this._boardGroup);

    const { size, maxTile, tileSize, tileStep } = getBoardMetrics();
    const boardSpan = size * tileStep + 0.95;

    // Lower wooden pedestal base
    const baseGeom = new THREE.BoxGeometry(boardSpan + 0.45, 0.72, boardSpan + 0.45);
    this._baseMat = new THREE.MeshStandardMaterial({
      color: this.theme.baseHex,
      roughness: 0.45,
      metalness: 0.05,
    });
    const base = new THREE.Mesh(baseGeom, this._baseMat);
    base.position.y = -0.54;
    base.castShadow = true;
    base.receiveShadow = true;
    this._boardGroup.add(base);

    // Clean upper frame
    const frameGeom = new THREE.BoxGeometry(boardSpan, 0.34, boardSpan);
    this._frameMat = new THREE.MeshStandardMaterial({
      color: this.theme.frameHex,
      roughness: 0.42,
      metalness: 0.02,
    });
    const frame = new THREE.Mesh(frameGeom, this._frameMat);
    frame.position.y = -0.05;
    frame.castShadow = true;
    frame.receiveShadow = true;
    this._boardGroup.add(frame);

    // Dedicated Start Pad beside tile 1 (staging area before first roll)
    const startPos = tileToWorld(0);
    const padGeom = new THREE.BoxGeometry(tileSize * 1.02, 0.24, tileSize * 1.18);
    const padSideMat = new THREE.MeshStandardMaterial({ color: 0xbfdbfe, roughness: 0.5 });
    const padTopMat = new THREE.MeshStandardMaterial({
      map: createStartPadTexture(),
      roughness: 0.55,
    });
    const pad = new THREE.Mesh(padGeom, [
      padSideMat, padSideMat, padTopMat, padSideMat, padSideMat, padSideMat,
    ]);
    pad.position.set(startPos.x, BOARD_TOP_Y - 0.14, startPos.z);
    pad.receiveShadow = true;
    pad.castShadow = true;
    this._boardGroup.add(pad);

    // Individual beveled-look tiles (1..maxTile)
    const tileGeom = new THREE.BoxGeometry(tileSize, 0.22, tileSize);
    this._tileSideMat = new THREE.MeshStandardMaterial({
      color: this.theme.tileSideHex,
      roughness: 0.6,
    });

    const ladderStarts = new Set(this.activeLadders.map((l) => l.from));
    const snakeHeads = new Set(this.activeSnakes.map((s) => s.from));
    const mysterySet = new Set(this.activeMysteryTiles);

    for (let num = 1; num <= maxTile; num++) {
      const pos = tileToWorld(num);
      const topMat = new THREE.MeshStandardMaterial({
        map: createTileTexture(
          num,
          {
            isLadderStart: ladderStarts.has(num),
            isSnakeHead: snakeHeads.has(num),
            isMystery: mysterySet.has(num),
          },
          this.theme
        ),
        roughness: 0.52,
        metalness: 0.02,
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 0,
      });

      const mesh = new THREE.Mesh(tileGeom, [
        this._tileSideMat, this._tileSideMat, topMat, this._tileSideMat, this._tileSideMat, this._tileSideMat,
      ]);
      const baseY = BOARD_TOP_Y - 0.11;
      mesh.position.set(pos.x, baseY, pos.z);
      mesh.receiveShadow = true;
      mesh.userData.tileNum = num;
      this._boardGroup.add(mesh);
      this.tiles.set(num, { mesh, topMat, baseY });
    }
  }

  /**
   * Subtle tile press + glow when pawn lands on a tile
   */
  pulseTile(num, colorHex = 0x3b82f6) {
    const entry = this.tiles.get(num);
    if (!entry) return;
    this.tileAnimations = this.tileAnimations.filter((a) => a.num !== num);
    entry.topMat.emissive.setHex(colorHex);
    this.tileAnimations.push({
      num,
      entry,
      t: 0,
      duration: 0.42,
    });
  }

  _buildLadders() {
    this._clearGroup(this._laddersGroup);
    this.ladderVisuals.clear();

    const woodMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.55,
      metalness: 0.05,
    });
    const rungMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.5,
      metalness: 0.05,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0x92400e,
      roughness: 0.6,
    });

    for (const ladder of this.activeLadders) {
      const pA = tileToWorld(ladder.from);
      const pB = tileToWorld(ladder.to);
      const start = new THREE.Vector3(pA.x, BOARD_TOP_Y + 0.08, pA.z);
      const end = new THREE.Vector3(pB.x, BOARD_TOP_Y + 0.08, pB.z);

      const dir = new THREE.Vector3().subVectors(end, start);
      const flatLen = Math.hypot(dir.x, dir.z);
      const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize();

      // Gentle 3D bridge arch so ladders visibly rise above the board and clear any crossing snakes
      const archHeight = Math.min(0.76, 0.34 + flatLen * 0.065);
      const railHalfWidth = 0.25;

      const makeCurve = (sideOffset) => {
        const pts = [];
        const segs = 12;
        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          const pt = new THREE.Vector3().lerpVectors(start, end, t);
          pt.y += Math.sin(t * Math.PI) * archHeight;
          pt.addScaledVector(perp, sideOffset);
          pts.push(pt);
        }
        return new THREE.CatmullRomCurve3(pts);
      };

      const centerCurve = makeCurve(0);
      const leftCurve = makeCurve(-railHalfWidth);
      const rightCurve = makeCurve(railHalfWidth);

      const group = new THREE.Group();

      // Side rails
      [leftCurve, rightCurve].forEach((curve) => {
        const railGeom = new THREE.TubeGeometry(curve, 24, 0.058, 8, false);
        const rail = new THREE.Mesh(railGeom, woodMat);
        rail.castShadow = true;
        rail.receiveShadow = true;
        group.add(rail);

        // Rounded rail end caps
        [0, 1].forEach((endT) => {
          const cap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), capMat);
          cap.position.copy(curve.getPointAt(endT));
          group.add(cap);
        });
      });

      // Evenly spaced wooden rungs
      const rungCount = Math.max(4, Math.floor(flatLen / 0.56));
      const rungGeom = new THREE.CylinderGeometry(0.042, 0.042, railHalfWidth * 2, 8);
      for (let i = 1; i < rungCount; i++) {
        const t = i / rungCount;
        const pL = leftCurve.getPointAt(t);
        const pR = rightCurve.getPointAt(t);
        const mid = new THREE.Vector3().addVectors(pL, pR).multiplyScalar(0.5);

        const rung = new THREE.Mesh(rungGeom, rungMat);
        rung.position.copy(mid);
        const rungDir = new THREE.Vector3().subVectors(pR, pL).normalize();
        rung.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), rungDir);
        rung.castShadow = true;
        group.add(rung);
      }

      this._laddersGroup.add(group);
      this.ladderVisuals.set(ladder.from, {
        ...ladder,
        curve: centerCurve,
        length: flatLen,
        rungCount,
        group,
      });
    }
  }

  _buildSnakes() {
    this._clearGroup(this._snakesGroup);
    this.snakeVisuals.clear();

    const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 });
    const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });
    const tongueMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });

    this.activeSnakes.forEach((snake, idx) => {
      const pHead = tileToWorld(snake.from);
      const pTail = tileToWorld(snake.to);

      const start = new THREE.Vector3(pHead.x + 0.14, BOARD_TOP_Y + 0.16, pHead.z + 0.12);
      const end = new THREE.Vector3(pTail.x + 0.1, BOARD_TOP_Y + 0.09, pTail.z + 0.1);

      const diff = new THREE.Vector3().subVectors(end, start);
      const dist = Math.hypot(diff.x, diff.z);
      const perp = new THREE.Vector3(-diff.z, 0, diff.x).normalize();

      // Sinusoidal S-curve spline from head (t=0) to tail (t=1)
      const waves = dist > 4.8 ? 2.5 : 1.75;
      const amp = Math.min(0.75, 0.36 + dist * 0.065) * (idx % 2 === 0 ? 1 : -1);
      const pts = [];
      const steps = 20;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const pt = new THREE.Vector3().lerpVectors(start, end, t);
        const envelope = Math.sin(t * Math.PI);
        const lateral = Math.sin(t * Math.PI * 2 * waves) * amp * envelope;
        pt.addScaledVector(perp, lateral);
        // Gentle vertical undulation so body pops in 3D
        pt.y += envelope * 0.16 + Math.abs(Math.sin(t * Math.PI * waves * 2)) * 0.05 * envelope;
        pts.push(pt);
      }

      const curve = new THREE.CatmullRomCurve3(pts);
      const group = new THREE.Group();

      // Tapered striped snake body
      const bodyGeom = createTaperedTubeGeometry(curve, 60, 10);
      const bodyMat = new THREE.MeshStandardMaterial({
        map: createSnakeTexture(snake.bodyColor, snake.stripeColor),
        roughness: 0.42,
        metalness: 0.04,
      });
      const bodyMesh = new THREE.Mesh(bodyGeom, bodyMat);
      bodyMesh.castShadow = true;
      bodyMesh.receiveShadow = true;
      group.add(bodyMesh);

      // Cute stylized 3D snake head
      const headGroup = new THREE.Group();
      const headPos = curve.getPointAt(0);
      const tangent = curve.getTangentAt(0).normalize();
      // Face opposite to body direction (looking outward playfully)
      const lookDir = tangent.clone().negate();
      lookDir.y = 0;
      if (lookDir.lengthSq() < 0.001) lookDir.set(0, 0, 1);
      lookDir.normalize();

      headGroup.position.copy(headPos);
      headGroup.position.y += 0.04;
      headGroup.lookAt(headGroup.position.clone().add(lookDir));

      const headMat = new THREE.MeshStandardMaterial({
        color: snake.bodyColor,
        roughness: 0.36,
      });
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), headMat);
      skull.scale.set(1.08, 0.82, 1.32);
      skull.castShadow = true;
      headGroup.add(skull);

      // Cute expressive eyes
      [-0.12, 0.12].forEach((ex) => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), eyeWhiteMat);
        eye.position.set(ex, 0.11, 0.12);
        headGroup.add(eye);

        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), pupilMat);
        pupil.position.set(ex * 1.04, 0.12, 0.175);
        headGroup.add(pupil);
      });

      // Tiny forked red tongue
      const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.015, 0.2), tongueMat);
      tongue.position.set(0, -0.04, 0.31);
      headGroup.add(tongue);

      group.add(headGroup);

      // Sleeping '💤' sprite for Sleepy Snakes Chaos Event
      const sleepSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: getSleepZTexture(),
          transparent: true,
          opacity: 0.95,
          depthTest: false,
        })
      );
      sleepSprite.position.set(headPos.x, headPos.y + 0.72, headPos.z);
      sleepSprite.scale.set(0.75, 0.75, 1);
      sleepSprite.visible = this.snakesSleeping;
      sleepSprite.renderOrder = 20;
      group.add(sleepSprite);

      this._snakesGroup.add(group);

      this.snakeVisuals.set(snake.from, {
        ...snake,
        curve,
        group,
        headGroup,
        sleepSprite,
        baseHeadY: headGroup.position.y,
        phase: idx * 1.2,
        wiggleTimer: 0,
      });
    });
  }

  triggerSnakeWiggle(fromTile) {
    const s = this.snakeVisuals.get(fromTile);
    if (s) s.wiggleTimer = 1.6;
  }

  setSnakesSleeping(flag) {
    this.snakesSleeping = flag;
    this.snakeVisuals.forEach((s) => {
      if (s.sleepSprite) s.sleepSprite.visible = flag;
    });
  }

  respawnAllMysteryBoxes() {
    this.mysteryBoxes.forEach((b) => {
      b.cooldown = 0;
      if (this.skillsEnabled) {
        b.mesh.visible = true;
        b.mesh.scale.setScalar(0.1);
        this.spawnBurst(b.mesh.position, 0xa855f7, 8);
      }
    });
  }

  /**
   * Enable or disable interactive 3D board tile clicking (for Banana Trap placement!)
   */
  setTilePickMode(enabled, validTilesSet = null) {
    this.tilePickMode = enabled;
    this.validPickTiles = validTilesSet;
    this._clearHoveredPickTile();
    this.renderer.domElement.style.cursor = enabled ? 'crosshair' : '';
  }

  _clearHoveredPickTile() {
    if (this._hoveredPickTile !== null) {
      const entry = this.tiles.get(this._hoveredPickTile);
      if (entry) {
        entry.topMat.emissiveIntensity = 0;
      }
      this._hoveredPickTile = null;
    }
  }

  placeTrap3D(tileNum, ownerColorHex = 0x84cc16) {
    this.removeTrap3D(tileNum, false);
    const p = tileToWorld(tileNum);
    const mesh = createBananaTrapMesh(ownerColorHex);
    mesh.position.set(p.x, BOARD_TOP_Y + 0.01, p.z);
    mesh.scale.setScalar(0.05);
    this._trapsGroup.add(mesh);
    this.trapVisuals.set(tileNum, { mesh, age: 0, phase: Math.random() * 6 });
    this.spawnBurst(mesh.position, 0xfacc15, 16);
    this.pulseTile(tileNum, 0x84cc16);
  }

  removeTrap3D(tileNum, withBurst = true) {
    const entry = this.trapVisuals.get(tileNum);
    if (!entry) return;
    if (withBurst) {
      this.spawnBurst(entry.mesh.position, 0xfacc15, 22);
    }
    this._trapsGroup.remove(entry.mesh);
    this.trapVisuals.delete(tileNum);
  }

  clearAllTraps() {
    this._clearGroup(this._trapsGroup);
    this.trapVisuals.clear();
  }

  _buildMysteryBoxes() {
    this._clearGroup(this._mysteryGroup);
    this.mysteryBoxes.clear();

    const boxTex = createMysteryBoxTexture();
    const boxGeom = new THREE.BoxGeometry(0.42, 0.42, 0.42);
    const boxMat = new THREE.MeshStandardMaterial({
      map: boxTex,
      roughness: 0.3,
      metalness: 0.08,
    });

    this.activeMysteryTiles.forEach((tile, idx) => {
      const p = tileToWorld(tile);
      const mesh = new THREE.Mesh(boxGeom, boxMat);
      mesh.position.set(p.x + 0.14, BOARD_TOP_Y + 0.52, p.z + 0.12);
      mesh.castShadow = true;
      mesh.visible = this.skillsEnabled;
      this._mysteryGroup.add(mesh);

      this.mysteryBoxes.set(tile, {
        mesh,
        baseY: BOARD_TOP_Y + 0.52,
        phase: idx * 0.9,
        cooldown: 0,
      });
    });
  }

  setSkillsEnabled(flag) {
    this.skillsEnabled = flag;
    this.mysteryBoxes.forEach((b) => {
      b.mesh.visible = flag && b.cooldown <= 0;
    });
  }

  collectMysteryBox(tile) {
    const box = this.mysteryBoxes.get(tile);
    if (!box) return;
    this.spawnBurst(box.mesh.position, 0x8b5cf6, 18);
    this.spawnBurst(box.mesh.position, 0xfbbf24, 10);
    box.cooldown = 6.5;
    box.mesh.visible = false;
    box.mesh.scale.setScalar(0.01);
  }

  /**
   * Dramatic smooth camera zoom-in for skill cutscenes
   */
  focusCutscene(worldPos) {
    if (!this._savedCamBeforeCutscene) {
      this._savedCamBeforeCutscene = {
        pos: this.camera.position.clone(),
        target: this.controls.target.clone(),
      };
    }
    this._resetCamAnim = null;
    const focus = new THREE.Vector3(worldPos.x, Math.max(0.55, worldPos.y + 0.5), worldPos.z);
    // Offset camera slightly forward-right-above for crisp dramatic hero angle
    const desiredPos = new THREE.Vector3(
      THREE.MathUtils.clamp(worldPos.x + 2.6, -12, 12),
      5.4,
      THREE.MathUtils.clamp(worldPos.z + 6.4, -4, 18)
    );
    this._cutsceneCam = {
      startPos: this.camera.position.clone(),
      endPos: desiredPos,
      startTarget: this.controls.target.clone(),
      endTarget: focus,
      t: 0,
      duration: 0.42,
      returning: false,
    };
  }

  endCutscene() {
    if (!this._savedCamBeforeCutscene) {
      this._cutsceneCam = null;
      return;
    }
    const saved = this._savedCamBeforeCutscene;
    this._savedCamBeforeCutscene = null;
    this._cutsceneCam = {
      startPos: this.camera.position.clone(),
      endPos: saved.pos,
      startTarget: this.controls.target.clone(),
      endTarget: saved.target,
      t: 0,
      duration: 0.42,
      returning: true,
    };
  }

  /**
   * Expanding glowing portal ring on the board for Swap / Skill activations
   */
  spawnPortalRing(worldPos, colorHex = 0x8b5cf6, durationSec = 1.1) {
    const geom = new THREE.TorusGeometry(0.55, 0.06, 10, 32);
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.85,
      transparent: true,
      opacity: 0.95,
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(worldPos.x, BOARD_TOP_Y + 0.08, worldPos.z);
    this.scene.add(mesh);
    this.portalRings.push({ mesh, mat, age: 0, life: durationSec });
  }

  _buildDice() {
    // Three.js BoxGeometry material order: [+X, -X, +Y, -Y, +Z, -Z]
    // Mapped to standard die (opposite faces sum to 7):
    // +Y=1, -Y=6, +X=3, -X=4, +Z=2, -Z=5
    const faceValues = [3, 4, 1, 6, 2, 5];
    const materials = faceValues.map(
      (v) =>
        new THREE.MeshStandardMaterial({
          map: createDiceFaceTexture(v),
          roughness: 0.28,
          metalness: 0.04,
        })
    );

    const diceGeom = new THREE.BoxGeometry(1.15, 1.15, 1.15);
    this.diceMesh = new THREE.Mesh(diceGeom, materials);
    this.diceMesh.castShadow = true;
    this.diceMesh.receiveShadow = true;

    // Rest neatly on a subtle floating tray to the right-center of the board (always in view)
    this.diceHomePos = new THREE.Vector3(8.65, BOARD_TOP_Y + 0.58, 2.2);
    this.diceMesh.position.copy(this.diceHomePos);
    this.scene.add(this.diceMesh);

    // Secondary golden-tinted die for Turbo / Double Dice skill!
    const turboMaterials = faceValues.map(
      (v) =>
        new THREE.MeshStandardMaterial({
          map: createDiceFaceTexture(v),
          color: 0xfef3c7,
          roughness: 0.24,
          metalness: 0.12,
        })
    );
    this.diceMesh2 = new THREE.Mesh(diceGeom, turboMaterials);
    this.diceMesh2.castShadow = true;
    this.diceMesh2.receiveShadow = true;
    this.dice2HomePos = new THREE.Vector3(8.65, BOARD_TOP_Y + 0.58, 3.65);
    this.diceMesh2.position.copy(this.dice2HomePos);
    this.diceMesh2.visible = false;
    this.scene.add(this.diceMesh2);

    // Pedestal coaster under dice
    const coaster = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.28, 0.24, 24),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
    );
    coaster.position.set(this.diceHomePos.x, BOARD_TOP_Y - 0.14, this.diceHomePos.z);
    coaster.receiveShadow = true;
    coaster.castShadow = true;
    this._diceCoaster = coaster;
    this.scene.add(coaster);

    this._coasterRingMat = new THREE.MeshStandardMaterial({ color: this.theme.coasterRingHex, roughness: 0.4 });
    const coasterRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.02, 0.045, 10, 32),
      this._coasterRingMat
    );
    coasterRing.rotation.x = Math.PI / 2;
    coasterRing.position.set(this.diceHomePos.x, BOARD_TOP_Y - 0.01, this.diceHomePos.z);
    this._diceCoasterRing = coasterRing;
    this.scene.add(coasterRing);

    this._diceTargetQuat = this._getDiceQuaternionForValue(6, 0.3);
    this.diceMesh.quaternion.copy(this._diceTargetQuat);
    this._diceAnim = null;
  }

  _getDiceQuaternionForValue(val, yaw = 0) {
    const e = new THREE.Euler(0, 0, 0, 'XYZ');
    switch (val) {
      case 1: e.set(0, 0, 0); break;
      case 6: e.set(Math.PI, 0, 0); break;
      case 2: e.set(-Math.PI / 2, 0, 0); break;
      case 5: e.set(Math.PI / 2, 0, 0); break;
      case 3: e.set(0, 0, Math.PI / 2); break;
      case 4: e.set(0, 0, -Math.PI / 2); break;
      default: e.set(0, 0, 0);
    }
    const qFace = new THREE.Quaternion().setFromEuler(e);
    const qYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    return qYaw.multiply(qFace);
  }

  /**
   * Animate 1 or 2 3D dice tossing up, spinning briskly, bouncing twice, and landing on exact values.
   */
  rollDice3D(value, secondValue = null) {
    return new Promise((resolve) => {
      const yaw = (Math.random() - 0.5) * 0.9;
      const targetQuat = this._getDiceQuaternionForValue(value, yaw);
      const startQuat = this.diceMesh.quaternion.clone();

      let second = null;
      if (secondValue !== null) {
        this.diceMesh2.visible = true;
        this.diceMesh2.position.copy(this.dice2HomePos);
        const yaw2 = (Math.random() - 0.5) * 0.9;
        second = {
          startQuat: this.diceMesh2.quaternion.clone(),
          targetQuat: this._getDiceQuaternionForValue(secondValue, yaw2),
          spinAxis: new THREE.Vector3(
            0.8 + Math.random(),
            1.4 + Math.random(),
            1.1 + Math.random()
          ).normalize(),
          lastAirQuat: null,
        };
      } else {
        this.diceMesh2.visible = false;
      }

      this._diceAnim = {
        t: 0,
        duration: 0.78,
        startQuat,
        targetQuat,
        spinAxis: new THREE.Vector3(
          1 + Math.random(),
          1.2 + Math.random(),
          0.9 + Math.random()
        ).normalize(),
        totalSpin: Math.PI * 5.2,
        second,
        resolve,
      };
    });
  }

  hideSecondDice() {
    this.diceMesh2.visible = false;
  }

  /**
   * Lightweight 3D particle burst for climbs, snake hits, and celebrations.
   */
  spawnBurst(worldPos, colorHex = 0x10b981, count = 16) {
    const geom = new THREE.OctahedronGeometry(0.11, 0);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.35,
        roughness: 0.3,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(geom, mat);
      mesh.position.set(worldPos.x, worldPos.y + 0.35, worldPos.z);
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const speed = 1.4 + Math.random() * 2.2;
      const vel = new THREE.Vector3(
        Math.cos(angle) * speed,
        2.4 + Math.random() * 2.2,
        Math.sin(angle) * speed
      );
      this.scene.add(mesh);
      this.particles.push({ mesh, mat, vel, age: 0, life: 0.65 + Math.random() * 0.3 });
    }
  }

  _bindEvents() {
    window.addEventListener('resize', () => {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    });

    // Click / tap on 3D dice OR directly on a 3D board tile (when placing a Banana Trap!)
    let downX = 0;
    let downY = 0;
    const dom = this.renderer.domElement;

    const getTileMeshes = () => {
      const list = [];
      this.tiles.forEach((entry) => list.push(entry.mesh));
      return list;
    };

    dom.addEventListener('pointermove', (e) => {
      if (!this.tilePickMode) return;
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(getTileMeshes(), false);
      const hitTile = hits[0]?.object?.userData?.tileNum ?? null;
      const valid = hitTile !== null && (!this.validPickTiles || this.validPickTiles.has(hitTile));

      if (valid) {
        if (this._hoveredPickTile !== hitTile) {
          this._clearHoveredPickTile();
          this._hoveredPickTile = hitTile;
          const entry = this.tiles.get(hitTile);
          if (entry) {
            entry.topMat.emissive.setHex(0x84cc16);
            entry.topMat.emissiveIntensity = 0.48;
          }
        }
      } else {
        this._clearHoveredPickTile();
      }
    });

    dom.addEventListener('pointerdown', (e) => {
      downX = e.clientX;
      downY = e.clientY;
    });
    dom.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 12) return;
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);

      if (this.tilePickMode) {
        const tileHits = this.raycaster.intersectObjects(getTileMeshes(), false);
        const hitTile = tileHits[0]?.object?.userData?.tileNum ?? null;
        if (hitTile !== null && (!this.validPickTiles || this.validPickTiles.has(hitTile))) {
          if (this.onTileClick) this.onTileClick(hitTile);
        }
        return;
      }

      const hits = this.raycaster.intersectObject(this.diceMesh);
      if (hits.length > 0 && this.onDiceClick) {
        this.onDiceClick();
      }
    });
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    // Gentle lobby orbit when lobby modal is open
    if (this.idleOrbit && !this._userInteracting) {
      const angle = elapsed * 0.16;
      const radius = 19.5;
      this.camera.position.x = Math.sin(angle) * radius;
      this.camera.position.z = Math.cos(angle) * radius;
      this.camera.position.y = 14.5 + Math.sin(elapsed * 0.4) * 0.7;
      this.controls.target.set(0, 0.3, 0);
    }

    // Cutscene dramatic camera takes highest priority
    if (this._cutsceneCam) {
      const c = this._cutsceneCam;
      c.t = Math.min(1, c.t + dt / c.duration);
      const k = 1 - Math.pow(1 - c.t, 3);
      this.camera.position.lerpVectors(c.startPos, c.endPos, k);
      this.controls.target.lerpVectors(c.startTarget, c.endTarget, k);
      if (c.t >= 1 && c.returning) {
        this._cutsceneCam = null;
      }
    } else if (this._resetCamAnim) {
      const a = this._resetCamAnim;
      a.t += dt * 2.4;
      const k = 1 - Math.pow(1 - Math.min(1, a.t), 3);
      this.camera.position.lerpVectors(a.startPos, a.endPos, k);
      this.controls.target.lerpVectors(a.startTarget, a.endTarget, k);
      if (a.t >= 1) this._resetCamAnim = null;
    } else if (!this._userInteracting && !this.idleOrbit) {
      if (this.cameraMode === 'pov') {
        if (this.followTarget) {
          // Roller-Coaster POV: glide close behind & slightly above moving character!
          const backX = -Math.sin(this.followYaw);
          const backZ = -Math.cos(this.followYaw);
          const desiredPos = new THREE.Vector3(
            this.followTarget.x + backX * 4.4,
            Math.max(2.9, this.followTarget.y + 2.85),
            this.followTarget.z + backZ * 4.4
          );
          const desiredTarget = new THREE.Vector3(
            this.followTarget.x - backX * 1.1,
            this.followTarget.y + 0.65,
            this.followTarget.z - backZ * 1.1
          );
          const alpha = 1 - Math.exp(-dt * 5.2);
          this.camera.position.lerp(desiredPos, alpha);
          this.controls.target.lerp(desiredTarget, alpha);
        } else {
          // Smoothly pull back to overview while waiting for dice roll
          const { pos, target } = this._getOverviewPreset();
          const alpha = 1 - Math.exp(-dt * 3.2);
          this.camera.position.lerp(pos, alpha);
          this.controls.target.lerp(target, alpha);
        }
      } else if (this.cameraMode === 'follow') {
        const desiredTarget = this.followTarget
          ? new THREE.Vector3(this.followTarget.x * 0.45, 0.3, this.followTarget.z * 0.45)
          : new THREE.Vector3(0.35, 0.1, 0.45);
        this.controls.target.lerp(desiredTarget, 1 - Math.exp(-dt * 4.2));
      }
    }

    this.controls.update();

    // Update floating decorative clouds
    for (const c of this._clouds) {
      c.group.position.y = c.baseY + Math.sin(elapsed * 0.6 + c.phase) * 0.25;
    }

    // Update night forest fireflies
    for (const f of this._fireflies) {
      f.mesh.position.x = f.baseX + Math.sin(elapsed * 0.9 + f.phase) * 0.6;
      f.mesh.position.y = f.baseY + Math.sin(elapsed * 1.4 + f.phase) * 0.45;
      f.mesh.position.z = f.baseZ + Math.cos(elapsed * 0.8 + f.phase) * 0.6;
      const pulse = 0.65 + Math.sin(elapsed * 3.5 + f.phase) * 0.35;
      f.mesh.scale.setScalar(pulse);
    }

    // Update winter snowflakes
    for (const sf of this._snowflakes) {
      sf.mesh.position.y -= sf.speed * dt;
      sf.mesh.position.x += Math.sin(elapsed * 1.2 + sf.drift) * 0.35 * dt;
      if (sf.mesh.position.y < -1.0) {
        sf.mesh.position.y = 11.5;
      }
    }

    // Update snake idle head bobbing, triggered wiggle, & sleepy '💤' float
    this.snakeVisuals.forEach((s) => {
      if (s.sleepSprite && s.sleepSprite.visible) {
        s.sleepSprite.position.y = s.baseHeadY + 0.72 + Math.sin(elapsed * 2.2 + s.phase) * 0.14;
      }
      if (this.snakesSleeping) {
        s.headGroup.rotation.z = Math.sin(elapsed * 0.9 + s.phase) * 0.04;
        s.headGroup.position.y = s.baseHeadY - 0.03 + Math.sin(elapsed * 1.1 + s.phase) * 0.015;
      } else if (s.wiggleTimer > 0) {
        s.wiggleTimer = Math.max(0, s.wiggleTimer - dt);
        const intensity = s.wiggleTimer;
        s.headGroup.rotation.z = Math.sin(elapsed * 26) * 0.32 * intensity;
        s.headGroup.position.y = s.baseHeadY + Math.abs(Math.sin(elapsed * 18)) * 0.12 * intensity;
      } else {
        s.headGroup.rotation.z = Math.sin(elapsed * 2.1 + s.phase) * 0.08;
        s.headGroup.position.y = s.baseHeadY + Math.sin(elapsed * 2.6 + s.phase) * 0.025;
      }
    });

    // Update 3D Banana Peel traps pop-in & subtle wobble
    this.trapVisuals.forEach((tr) => {
      tr.age += dt;
      if (tr.age < 0.35) {
        const k = tr.age / 0.35;
        const bounce = 1 + Math.sin(k * Math.PI) * 0.25;
        tr.mesh.scale.setScalar(Math.min(1, k * 1.2) * bounce);
      } else {
        tr.mesh.scale.setScalar(1);
        tr.mesh.rotation.y = Math.sin(elapsed * 2.2 + tr.phase) * 0.18;
      }
    });

    // Update floating 3D mystery '?' cubes
    this.mysteryBoxes.forEach((b) => {
      if (!this.skillsEnabled) {
        b.mesh.visible = false;
        return;
      }
      if (b.cooldown > 0) {
        b.cooldown = Math.max(0, b.cooldown - dt);
        if (b.cooldown === 0) {
          b.mesh.visible = true;
          b.mesh.scale.setScalar(0.05);
        }
        return;
      }
      b.mesh.visible = true;
      if (b.mesh.scale.x < 1) {
        const s = Math.min(1, b.mesh.scale.x + dt * 3.5);
        b.mesh.scale.setScalar(s);
      }
      b.mesh.position.y = b.baseY + Math.sin(elapsed * 2.8 + b.phase) * 0.09;
      b.mesh.rotation.y = elapsed * 1.4 + b.phase;
      b.mesh.rotation.x = Math.sin(elapsed * 1.8 + b.phase) * 0.22;
    });

    // Update glowing portal rings
    for (let i = this.portalRings.length - 1; i >= 0; i--) {
      const r = this.portalRings[i];
      r.age += dt;
      const p = r.age / r.life;
      if (p >= 1) {
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        r.mat.dispose();
        this.portalRings.splice(i, 1);
        continue;
      }
      const scale = 0.6 + Math.sin(p * Math.PI) * 0.95;
      r.mesh.scale.setScalar(scale);
      r.mesh.rotation.z += dt * 4.5;
      r.mat.opacity = Math.sin(p * Math.PI) * 0.92;
    }

    // Update 3D dice toss & bounce animation (supports single & dual dice!)
    if (this._diceAnim) {
      const a = this._diceAnim;
      a.t += dt / a.duration;
      const p = Math.min(1, a.t);

      // Two crisp bounces using piecewise parabolic arc
      let yOffset = 0;
      if (p < 0.72) {
        const u = p / 0.72;
        yOffset = Math.sin(u * Math.PI) * 3.1;
      } else {
        const u = (p - 0.72) / 0.28;
        yOffset = Math.sin(u * Math.PI) * 0.62;
      }
      this.diceMesh.position.set(
        this.diceHomePos.x + Math.sin(p * Math.PI * 2) * (1 - p) * 0.4,
        this.diceHomePos.y + yOffset,
        this.diceHomePos.z + Math.cos(p * Math.PI * 2) * (1 - p) * 0.4
      );

      // Spin rapidly while airborne, then smoothly lock onto exact target face quaternion
      if (p < 0.78) {
        const spinQ = new THREE.Quaternion().setFromAxisAngle(
          a.spinAxis,
          a.totalSpin * (1 - Math.pow(1 - p / 0.78, 2))
        );
        this.diceMesh.quaternion.copy(a.startQuat).premultiply(spinQ);
        this._diceLastAirQuat = this.diceMesh.quaternion.clone();
      } else {
        const settleT = (p - 0.78) / 0.22;
        const easeOut = 1 - Math.pow(1 - settleT, 3);
        const fromQ = this._diceLastAirQuat || a.startQuat;
        this.diceMesh.quaternion.slerpQuaternions(fromQ, a.targetQuat, easeOut);
      }

      // Secondary golden die if Double Dice skill is active
      if (a.second) {
        const s = a.second;
        this.diceMesh2.position.set(
          this.dice2HomePos.x - Math.sin(p * Math.PI * 2) * (1 - p) * 0.35,
          this.dice2HomePos.y + yOffset * 1.08,
          this.dice2HomePos.z + Math.cos(p * Math.PI * 2) * (1 - p) * 0.35
        );
        if (p < 0.78) {
          const spinQ2 = new THREE.Quaternion().setFromAxisAngle(
            s.spinAxis,
            a.totalSpin * 1.15 * (1 - Math.pow(1 - p / 0.78, 2))
          );
          this.diceMesh2.quaternion.copy(s.startQuat).premultiply(spinQ2);
          s.lastAirQuat = this.diceMesh2.quaternion.clone();
        } else {
          const settleT = (p - 0.78) / 0.22;
          const easeOut = 1 - Math.pow(1 - settleT, 3);
          this.diceMesh2.quaternion.slerpQuaternions(s.lastAirQuat || s.startQuat, s.targetQuat, easeOut);
        }
      }

      if (p >= 1) {
        this.diceMesh.position.copy(this.diceHomePos);
        this.diceMesh.quaternion.copy(a.targetQuat);
        if (a.second) {
          this.diceMesh2.position.copy(this.dice2HomePos);
          this.diceMesh2.quaternion.copy(a.second.targetQuat);
        }
        const done = a.resolve;
        this._diceAnim = null;
        done();
      }
    } else if (!this.idleOrbit) {
      // Subtle inviting float rotation pulse on dice when idle
      this.diceMesh.position.y = this.diceHomePos.y + Math.sin(elapsed * 2.4) * 0.03;
      if (this.diceMesh2.visible) {
        this.diceMesh2.position.y = this.dice2HomePos.y + Math.sin(elapsed * 2.4 + 0.8) * 0.03;
      }
    }

    // Update tile pulse animations
    for (let i = this.tileAnimations.length - 1; i >= 0; i--) {
      const a = this.tileAnimations[i];
      a.t += dt / a.duration;
      if (a.t >= 1) {
        a.entry.mesh.position.y = a.entry.baseY;
        a.entry.topMat.emissiveIntensity = 0;
        this.tileAnimations.splice(i, 1);
      } else {
        const wave = Math.sin(a.t * Math.PI);
        a.entry.mesh.position.y = a.entry.baseY - wave * 0.06;
        a.entry.topMat.emissiveIntensity = wave * 0.35;
      }
    }

    // Update 3D particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.age += dt;
      if (pt.age >= pt.life) {
        this.scene.remove(pt.mesh);
        pt.mat.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      pt.vel.y -= 8.5 * dt;
      pt.mesh.position.addScaledVector(pt.vel, dt);
      pt.mesh.rotation.x += 5 * dt;
      pt.mesh.rotation.y += 6 * dt;
      const alpha = 1 - pt.age / pt.life;
      pt.mat.opacity = alpha;
      pt.mesh.scale.setScalar(0.5 + alpha * 0.7);
    }

    // Custom updatables (pawn idle bounce / victory dance)
    for (const fn of this.updatables) {
      fn(dt, elapsed);
    }

    this.renderer.render(this.scene, this.camera);
  }
}
