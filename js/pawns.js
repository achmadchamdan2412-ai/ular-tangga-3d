import * as THREE from 'three';
import { tileToWorld, BOARD_TOP_Y } from './config.js';
import { sound } from './audio.js';
import { createCharacterModel, updateCharacterIdle } from './characters.js';

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function animateDuration(durationMs, onFrame) {
  return new Promise((resolve) => {
    const start = performance.now();
    function tick(now) {
      const p = Math.min(1, (now - start) / durationMs);
      onFrame(p);
      if (p < 1) {
        requestAnimationFrame(tick);
      } else {
        resolve();
      }
    }
    requestAnimationFrame(tick);
  });
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

const SLOT_OFFSETS = {
  1: [[0, 0]],
  2: [[-0.27, -0.14], [0.27, 0.14]],
  3: [[0, -0.26], [-0.28, 0.22], [0.28, 0.22]],
  4: [[-0.26, -0.24], [0.26, -0.24], [-0.26, 0.24], [0.26, 0.24]],
};

const emoteTexCache = new Map();
function getEmoteBubbleTexture(emoji) {
  if (emoteTexCache.has(emoji)) return emoteTexCache.get(emoji);
  const size = 192;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Crisp Gartic white rounded comic speech bubble with pointer tail
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 6;

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(22, 16, 148, 124, 42);
  ctx.fill();

  // Pointer triangle
  ctx.beginPath();
  ctx.moveTo(80, 134);
  ctx.lineTo(96, 168);
  ctx.lineTo(116, 134);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Crisp light-blue border around bubble
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(22, 16, 148, 124, 42);
  ctx.stroke();

  // Big crisp emoji
  ctx.font = '74px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, size / 2, 82);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  emoteTexCache.set(emoji, tex);
  return tex;
}

const chatTexCache = new Map();
function getChatBubbleTexture(text) {
  if (chatTexCache.has(text)) return chatTexCache.get(text);
  const w = 384;
  const h = 144;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.24)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(16, 14, w - 32, 90, 34);
  ctx.fill();

  // Pointer tail
  ctx.beginPath();
  ctx.moveTo(w / 2 - 16, 98);
  ctx.lineTo(w / 2, 130);
  ctx.lineTo(w / 2 + 16, 98);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(16, 14, w - 32, 90, 34);
  ctx.stroke();

  ctx.fillStyle = '#1e293b';
  ctx.font = '900 34px Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, 60, w - 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  chatTexCache.set(text, tex);
  return tex;
}

export class Pawn3D {
  constructor(player, scene) {
    this.id = player.id;
    this.avatar = player.avatar;
    this.colorHex = player.hex;
    this.tile = 0; // Starts at staging pad (tile 0)
    this.idlePhase = player.id * 1.37;
    this.isAnimating = false;
    this.isActive = false;
    this.isWinner = false;

    this.root = new THREE.Group();
    this.bodyPivot = new THREE.Group();
    this.root.add(this.bodyPivot);

    // Build stylized 3D character matching player's selected avatar
    const { group: charGroup, parts } = createCharacterModel(player.avatar, this.colorHex);
    this.charParts = parts;
    this.bodyPivot.add(charGroup);

    // Active turn glowing selection ring at ground level
    const ringMat = new THREE.MeshBasicMaterial({
      color: this.colorHex,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
    });
    this.activeRing = new THREE.Mesh(new THREE.RingGeometry(0.33, 0.44, 28), ringMat);
    this.activeRing.rotation.x = -Math.PI / 2;
    this.activeRing.position.y = 0.02;
    this.activeRing.visible = false;
    this.root.add(this.activeRing);

    // 1. 3D Shield Bubble attachment (Perisai Anti-Ular)
    this.shieldGroup = new THREE.Group();
    const shieldSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.65, 22, 16),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.28,
        roughness: 0.12,
        metalness: 0.1,
        depthWrite: false,
      })
    );
    shieldSphere.position.y = 0.56;
    this.shieldGroup.add(shieldSphere);

    this.shieldHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.028, 10, 28),
      new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.7,
        roughness: 0.2,
      })
    );
    this.shieldHalo.position.y = 0.56;
    this.shieldHalo.rotation.x = Math.PI / 2.3;
    this.shieldGroup.add(this.shieldHalo);
    this.shieldGroup.visible = false;
    this.root.add(this.shieldGroup);

    // 2. 3D Translucent Ice Block attachment (Beku Lawan)
    this.iceMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 1.24, 0.92),
      new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.22,
        transparent: true,
        opacity: 0.52,
        roughness: 0.08,
        metalness: 0.18,
        depthWrite: false,
      })
    );
    this.iceMesh.position.y = 0.62;
    this.iceMesh.visible = false;
    this.root.add(this.iceMesh);

    // 3. 3D Golden Turbo Aura Ring (Dadu Ganda)
    this.turboRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.045, 10, 28),
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.8,
        roughness: 0.2,
      })
    );
    this.turboRing.rotation.x = Math.PI / 2;
    this.turboRing.position.y = 0.1;
    this.turboRing.visible = false;
    this.root.add(this.turboRing);

    // 4. Floating 3D Gartic Speech-Bubble Emote Sprite
    this.emoteSprite = null;
    this.emoteState = null;

    scene.add(this.root);
    this.scene = scene;
  }

  showEmote(emoji) {
    this._spawnBubble(getEmoteBubbleTexture(emoji), 1.15, 1.15, 2.35);
  }

  showChatBubble(text) {
    this._spawnBubble(getChatBubbleTexture(text), 2.35, 0.92, 3.0);
  }

  _spawnBubble(texture, baseScaleX, baseScaleY, lifeSec) {
    if (this.emoteSprite) {
      this.root.remove(this.emoteSprite);
      this.emoteSprite.material.dispose();
      this.emoteSprite = null;
    }
    const mat = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      opacity: 1,
      depthTest: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(0, 1.55, 0);
    sprite.scale.set(0.01, 0.01, 1);
    sprite.renderOrder = 25;
    this.root.add(sprite);
    this.emoteSprite = sprite;
    this.emoteState = { age: 0, life: lifeSec, sx: baseScaleX, sy: baseScaleY };
  }

  setActive(flag) {
    this.isActive = flag;
    this.activeRing.visible = flag;
  }

  setShielded(flag) {
    this.shieldGroup.visible = flag;
    if (flag) this.shieldGroup.scale.setScalar(1);
  }

  setFrozen(flag) {
    this.iceMesh.visible = flag;
    if (flag) {
      this.iceMesh.position.y = 0.62;
      this.iceMesh.scale.setScalar(1);
    }
  }

  setTurbo(flag) {
    this.turboRing.visible = flag;
  }

  updateIdle(elapsed, dt = 0.016) {
    if (this.emoteSprite && this.emoteState) {
      this.emoteState.age += dt;
      const t = this.emoteState.age;
      const life = this.emoteState.life;
      if (t >= life) {
        this.root.remove(this.emoteSprite);
        this.emoteSprite.material.dispose();
        this.emoteSprite = null;
        this.emoteState = null;
      } else {
        // Bouncy pop-in -> gentle float -> smooth fade out
        const pop = t < 0.24 ? Math.sin((t / 0.24) * (Math.PI * 0.65)) * 1.18 : 1.05;
        const fade = t > life - 0.35 ? Math.max(0, (life - t) / 0.35) : 1;
        const sx = Math.max(0.01, pop * (this.emoteState.sx || 1.15));
        const sy = Math.max(0.01, pop * (this.emoteState.sy || 1.15));
        this.emoteSprite.scale.set(sx, sy, 1);
        this.emoteSprite.position.y = 1.62 + Math.sin(t * 4.5) * 0.07 + (1 - fade) * 0.25;
        this.emoteSprite.material.opacity = fade;
      }
    }

    if (this.shieldGroup.visible) {
      this.shieldHalo.rotation.z = elapsed * 2.4;
      this.shieldHalo.rotation.y = Math.sin(elapsed * 1.6) * 0.4;
    }
    if (this.turboRing.visible) {
      const s = 1 + Math.sin(elapsed * 8) * 0.1;
      this.turboRing.scale.setScalar(s);
      this.turboRing.position.y = 0.12 + Math.sin(elapsed * 6) * 0.06;
    }

    // Per-character living idle motion (tail wag, ear twitch, wing flutter, blinking, breathing)
    updateCharacterIdle(this.charParts, elapsed, this.idlePhase, {
      isActive: this.isActive,
      isFrozen: this.iceMesh.visible,
      isWinner: this.isWinner,
    });

    if (this.isWinner) {
      const jump = Math.abs(Math.sin(elapsed * 6.5));
      this.bodyPivot.position.y = jump * 0.48;
      this.root.rotation.y += 0.045;
      this.bodyPivot.scale.set(1 - jump * 0.08, 1 + jump * 0.12, 1 - jump * 0.08);
      return;
    }

    if (this.isActive && !this.isAnimating && !this.iceMesh.visible) {
      const pulse = 1 + Math.sin(elapsed * 5.2) * 0.12;
      this.activeRing.scale.set(pulse, pulse, 1);
      this.bodyPivot.position.y = Math.max(0, Math.sin(elapsed * 4.5)) * 0.07;
    } else if (!this.isAnimating) {
      this.bodyPivot.position.y = 0;
    }
  }

  dispose() {
    this.scene.remove(this.root);
  }
}

export class PawnManager {
  constructor(board) {
    this.board = board;
    this.pawns = [];

    this.board.updatables.push((dt, elapsed) => {
      for (const p of this.pawns) {
        p.updateIdle(elapsed, dt);
      }
    });
  }

  setupPlayers(players) {
    this.clear();
    players.forEach((pl) => {
      const pawn = new Pawn3D(pl, this.board.scene);
      this.pawns.push(pawn);
    });
    this.arrangeTileInstant(0);
  }

  clear() {
    this.pawns.forEach((p) => p.dispose());
    this.pawns = [];
  }

  getPawn(index) {
    return this.pawns[index];
  }

  setActivePawn(index) {
    this.pawns.forEach((p, i) => p.setActive(i === index));
  }

  _getTargetPosForPawn(pawn, tile, occupantCount, slotIndex) {
    const base = tileToWorld(tile);
    const offsets = SLOT_OFFSETS[Math.min(4, Math.max(1, occupantCount))];
    const [ox, oz] = offsets[slotIndex % offsets.length];
    return new THREE.Vector3(base.x + ox, base.y, base.z + oz);
  }

  arrangeTileInstant(tile) {
    const group = this.pawns.filter((p) => p.tile === tile);
    group.forEach((p, idx) => {
      const pos = this._getTargetPosForPawn(p, tile, group.length, idx);
      p.root.position.copy(pos);
      p.bodyPivot.position.set(0, 0, 0);
      p.bodyPivot.rotation.set(0, 0, 0);
      p.bodyPivot.scale.set(1, 1, 1);
    });
  }

  async arrangeTileSmooth(tile, excludePawn = null) {
    const group = this.pawns.filter((p) => p.tile === tile && p !== excludePawn);
    if (group.length === 0) return;

    const starts = group.map((p) => p.root.position.clone());
    const targets = group.map((p, idx) =>
      this._getTargetPosForPawn(p, tile, group.length, idx)
    );

    await animateDuration(180, (t) => {
      const ease = 1 - Math.pow(1 - t, 3);
      group.forEach((p, i) => {
        p.root.position.lerpVectors(starts[i], targets[i], ease);
      });
    });
  }

  /**
   * 1. ANIMASI BIDAK BERJALAN (Hopping tile-by-tile with squash & stretch)
   * Supports forward steps and exact-100 bounce-back steps!
   */
  async walkPath(pawnIndex, tileSequence) {
    const pawn = this.pawns[pawnIndex];
    if (!pawn || tileSequence.length === 0) return;

    pawn.isAnimating = true;
    const prevTile = pawn.tile;
    pawn.tile = -999; // Temporarily detach while walking
    this.arrangeTileSmooth(prevTile, pawn);

    for (let i = 0; i < tileSequence.length; i++) {
      const nextTile = tileSequence[i];
      const isLast = i === tileSequence.length - 1;
      const isBackstep = i > 0 && nextTile < tileSequence[i - 1];

      // Determine target coordinate (if last step, reserve its proper formation slot)
      let targetPos;
      if (isLast) {
        const existing = this.pawns.filter((p) => p.tile === nextTile && p !== pawn);
        targetPos = this._getTargetPosForPawn(pawn, nextTile, existing.length + 1, existing.length);
      } else {
        const c = tileToWorld(nextTile);
        targetPos = new THREE.Vector3(c.x, c.y, c.z);
      }

      const startPos = pawn.root.position.clone();
      const startRotY = pawn.root.rotation.y;
      const dx = targetPos.x - startPos.x;
      const dz = targetPos.z - startPos.z;
      const targetRotY = Math.hypot(dx, dz) > 0.01 ? Math.atan2(dx, dz) : startRotY;

      await animateDuration(265, (t) => {
        // Horizontal smooth glide
        const moveEase = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        pawn.root.position.x = THREE.MathUtils.lerp(startPos.x, targetPos.x, moveEase);
        pawn.root.position.z = THREE.MathUtils.lerp(startPos.z, targetPos.z, moveEase);
        pawn.root.position.y = targetPos.y;

        // Turn smoothly toward walking direction
        pawn.root.rotation.y = lerpAngle(startRotY, targetRotY, Math.min(1, t * 2.2));

        // Vertical hop arc
        const arc = Math.sin(t * Math.PI);
        pawn.bodyPivot.position.y = arc * (isBackstep ? 0.68 : 0.56);

        // Expressive squash & stretch + slight forward hop lean
        if (t < 0.16) {
          const s = t / 0.16;
          pawn.bodyPivot.scale.set(1 + 0.1 * s, 1 - 0.14 * s, 1 + 0.1 * s);
          pawn.bodyPivot.rotation.x = 0.08 * s;
        } else if (t < 0.84) {
          const stretch = Math.sin(((t - 0.16) / 0.68) * Math.PI);
          pawn.bodyPivot.scale.set(1 - 0.12 * stretch, 1 + 0.19 * stretch, 1 - 0.12 * stretch);
          pawn.bodyPivot.rotation.x = (isBackstep ? -0.18 : 0.2) * stretch;
        } else {
          const land = (t - 0.84) / 0.16;
          const squash = Math.sin(land * Math.PI);
          pawn.bodyPivot.scale.set(1 + 0.16 * squash, 1 - 0.18 * squash, 1 + 0.16 * squash);
          pawn.bodyPivot.rotation.x = 0;
        }

        this.board.setFollowTarget(pawn.root.position, pawn.root.rotation.y);
      });

      // Reset pivot cleanly after step
      pawn.bodyPivot.position.y = 0;
      pawn.bodyPivot.rotation.set(0, 0, 0);
      pawn.bodyPivot.scale.set(1, 1, 1);

      this.board.pulseTile(nextTile, pawn.colorHex);
      if (isBackstep) {
        sound.playBounceBack();
      } else {
        sound.playHop(i);
      }

      if (!isLast) {
        await wait(35);
      }
    }

    pawn.tile = tileSequence[tileSequence.length - 1];
    await this.arrangeTileSmooth(pawn.tile);
    pawn.isAnimating = false;
  }

  /**
   * 2. ANIMASI NAIK TANGGA (Climbing rung-by-rung with alternating tilt & summit hop)
   */
  async climbLadder(pawnIndex, ladderFrom) {
    const pawn = this.pawns[pawnIndex];
    const ladder = this.board.ladderVisuals.get(ladderFrom);
    if (!pawn || !ladder) return;

    pawn.isAnimating = true;
    pawn.tile = -999;

    const footPt = ladder.curve.getPointAt(0);
    const tangent0 = ladder.curve.getTangentAt(0);
    const climbYaw = Math.atan2(tangent0.x, tangent0.z);

    // Phase 1: Excited little hop onto the ladder base + emerald sparkles
    sound.playLadderStart();
    this.board.spawnBurst(pawn.root.position, 0x10b981, 14);

    const startPos = pawn.root.position.clone();
    const startYaw = pawn.root.rotation.y;
    const mountPos = new THREE.Vector3(footPt.x, footPt.y + 0.04, footPt.z);

    await animateDuration(260, (t) => {
      pawn.root.position.lerpVectors(startPos, mountPos, t);
      pawn.root.rotation.y = lerpAngle(startYaw, climbYaw, t);
      pawn.bodyPivot.position.y = Math.sin(t * Math.PI) * 0.45;
      this.board.setFollowTarget(pawn.root.position, pawn.root.rotation.y);
    });

    // Phase 2: Rung-by-rung climbing along exact 3D ladder curve
    const rungCount = ladder.rungCount;
    const duration = Math.min(1750, Math.max(1050, ladder.length * 240));
    let lastRungPlayed = -1;

    await animateDuration(duration, (t) => {
      // Rhythmic climbing surge matching each rung
      const rungPhase = t * rungCount;
      const rungIdx = Math.floor(rungPhase);
      if (rungIdx > lastRungPlayed && rungIdx < rungCount) {
        lastRungPlayed = rungIdx;
        sound.playLadderStep(rungIdx);
      }

      const surge = Math.sin(rungPhase * Math.PI * 2) * (0.085 / rungCount);
      const u = THREE.MathUtils.clamp(t + surge, 0, 1);

      const pos = ladder.curve.getPointAt(u);
      const tan = ladder.curve.getTangentAt(u);

      pawn.root.position.set(pos.x, pos.y + 0.06, pos.z);
      pawn.root.rotation.y = Math.atan2(tan.x, tan.z);

      // Alternating left-right climbing wiggle + step lift + upward lean
      const stepOsc = Math.sin(rungPhase * Math.PI * 2);
      const stepLift = Math.abs(Math.sin(rungPhase * Math.PI)) * 0.14;
      pawn.bodyPivot.position.y = stepLift;
      pawn.bodyPivot.rotation.z = stepOsc * 0.25;
      pawn.bodyPivot.rotation.x = -0.24;
      pawn.bodyPivot.scale.set(
        1 - stepLift * 0.25,
        1 + stepLift * 0.4,
        1 - stepLift * 0.25
      );

      this.board.setFollowTarget(pawn.root.position, pawn.root.rotation.y);
    });

    // Phase 3: Celebratory vault onto destination tile
    const destTile = ladder.to;
    const existing = this.pawns.filter((p) => p.tile === destTile && p !== pawn);
    const destPos = this._getTargetPosForPawn(pawn, destTile, existing.length + 1, existing.length);
    const topPos = pawn.root.position.clone();

    await animateDuration(300, (t) => {
      pawn.root.position.lerpVectors(topPos, destPos, t);
      pawn.bodyPivot.position.y = Math.sin(t * Math.PI) * 0.65;
      pawn.bodyPivot.rotation.z = THREE.MathUtils.lerp(pawn.bodyPivot.rotation.z, 0, t);
      pawn.bodyPivot.rotation.x = THREE.MathUtils.lerp(-0.24, 0, t);
      const landSquash = t > 0.78 ? Math.sin(((t - 0.78) / 0.22) * Math.PI) : 0;
      pawn.bodyPivot.scale.set(1 + 0.16 * landSquash, 1 - 0.16 * landSquash, 1 + 0.16 * landSquash);
      this.board.setFollowTarget(pawn.root.position, pawn.root.rotation.y);
    });

    pawn.bodyPivot.position.set(0, 0, 0);
    pawn.bodyPivot.rotation.set(0, 0, 0);
    pawn.bodyPivot.scale.set(1, 1, 1);

    this.board.spawnBurst(destPos, 0xfbbf24, 18);
    this.board.pulseTile(destTile, 0x10b981);

    pawn.tile = destTile;
    await this.arrangeTileSmooth(destTile);
    pawn.isAnimating = false;
  }

  /**
   * 3. ANIMASI TURUN ULAR (Startled hop + serpentine spline slide + dizzy tumble landing)
   */
  async slideDownSnake(pawnIndex, snakeFrom) {
    const pawn = this.pawns[pawnIndex];
    const snake = this.board.snakeVisuals.get(snakeFrom);
    if (!pawn || !snake) return;

    pawn.isAnimating = true;
    pawn.tile = -999;

    // Phase 1: Startled jump & shake at the snake head!
    sound.playSnakeStart();
    this.board.triggerSnakeWiggle(snakeFrom);
    this.board.spawnBurst(pawn.root.position, 0xef4444, 14);

    const headPt = snake.curve.getPointAt(0);
    const startPos = pawn.root.position.clone();
    const mountPos = new THREE.Vector3(headPt.x, headPt.y + 0.18, headPt.z);

    await animateDuration(340, (t) => {
      pawn.root.position.lerpVectors(startPos, mountPos, Math.min(1, t * 1.4));
      pawn.bodyPivot.position.y = Math.sin(t * Math.PI) * 0.62;
      pawn.bodyPivot.rotation.z = Math.sin(t * Math.PI * 8) * 0.28;
      this.board.setFollowTarget(pawn.root.position, pawn.root.rotation.y);
    });

    // Phase 2: Smooth winding slide along the exact 3D snake spine
    const slideDuration = 1150;
    let prevTan = snake.curve.getTangentAt(0).normalize();

    await animateDuration(slideDuration, (t) => {
      // Natural accelerating slide easing
      const u = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const pt = snake.curve.getPointAt(u);
      const tan = snake.curve.getTangentAt(u).normalize();

      // Curve curvature approximation for banking left/right through S-turns
      const crossY = prevTan.x * tan.z - prevTan.z * tan.x;
      prevTan.copy(tan);

      pawn.root.position.set(pt.x, pt.y + 0.17, pt.z);
      const targetYaw = Math.atan2(tan.x, tan.z);
      pawn.root.rotation.y = lerpAngle(pawn.root.rotation.y, targetYaw, 0.35);

      // Lean back like sliding down a playground slide + wobble & bank into bends
      pawn.bodyPivot.position.y = Math.abs(Math.sin(t * Math.PI * 5)) * 0.06;
      pawn.bodyPivot.rotation.x = -0.38;
      pawn.bodyPivot.rotation.z = THREE.MathUtils.clamp(crossY * 14, -0.45, 0.45) + Math.sin(t * Math.PI * 10) * 0.12;
      pawn.bodyPivot.scale.set(0.94, 1.08, 0.94);

      this.board.setFollowTarget(pawn.root.position, pawn.root.rotation.y);
    });

    // Phase 3: Comic tumble/pop onto tail tile with soft dizzy squash
    const destTile = snake.to;
    const existing = this.pawns.filter((p) => p.tile === destTile && p !== pawn);
    const destPos = this._getTargetPosForPawn(pawn, destTile, existing.length + 1, existing.length);
    const tailPos = pawn.root.position.clone();
    const startSpin = pawn.root.rotation.y;

    sound.playSnakeLand();

    await animateDuration(340, (t) => {
      pawn.root.position.lerpVectors(tailPos, destPos, t);
      pawn.bodyPivot.position.y = Math.sin(t * Math.PI) * 0.46;
      pawn.root.rotation.y = startSpin + t * Math.PI * 2;
      pawn.bodyPivot.rotation.x = THREE.MathUtils.lerp(-0.38, 0, t);
      pawn.bodyPivot.rotation.z = THREE.MathUtils.lerp(0.2, 0, t);

      if (t > 0.72) {
        const s = Math.sin(((t - 0.72) / 0.28) * Math.PI);
        pawn.bodyPivot.scale.set(1 + 0.24 * s, 1 - 0.24 * s, 1 + 0.24 * s);
      } else {
        pawn.bodyPivot.scale.set(1, 1, 1);
      }
      this.board.setFollowTarget(pawn.root.position, pawn.root.rotation.y);
    });

    pawn.bodyPivot.position.set(0, 0, 0);
    pawn.bodyPivot.rotation.set(0, 0, 0);
    pawn.bodyPivot.scale.set(1, 1, 1);

    this.board.spawnBurst(destPos, 0xf97316, 12);
    this.board.pulseTile(destTile, 0xef4444);

    pawn.tile = destTile;
    await this.arrangeTileSmooth(destTile);
    pawn.isAnimating = false;
  }

  markWinner(pawnIndex) {
    this.pawns.forEach((p, i) => {
      p.isWinner = i === pawnIndex;
    });
  }

  showEmote(pawnIndex, emoji) {
    const pawn = this.pawns[pawnIndex];
    if (pawn) pawn.showEmote(emoji);
  }

  showChatBubble(pawnIndex, text) {
    const pawn = this.pawns[pawnIndex];
    if (pawn) pawn.showChatBubble(text);
  }

  /**
   * SKILL 3D ANIMATION: Shield Dome Activation
   */
  async animateShieldActivate(pawnIndex) {
    const pawn = this.pawns[pawnIndex];
    if (!pawn) return;
    pawn.isAnimating = true;
    pawn.setShielded(true);
    pawn.shieldGroup.scale.setScalar(0.05);
    sound.playShieldOn();
    this.board.spawnPortalRing(pawn.root.position, 0x0ea5e9, 0.9);
    this.board.spawnBurst(pawn.root.position, 0x38bdf8, 18);

    await animateDuration(480, (t) => {
      const ease = 1 - Math.pow(1 - t, 3);
      const overshoot = 1 + Math.sin(t * Math.PI) * 0.18;
      pawn.shieldGroup.scale.setScalar(ease * overshoot);
      pawn.bodyPivot.position.y = Math.sin(t * Math.PI) * 0.35;
    });
    pawn.shieldGroup.scale.setScalar(1);
    pawn.bodyPivot.position.y = 0;
    pawn.isAnimating = false;
  }

  /**
   * SKILL 3D ANIMATION: Shield blocks a snake bite!
   */
  async animateShieldBlock(pawnIndex, snakeFrom) {
    const pawn = this.pawns[pawnIndex];
    if (!pawn) return;
    pawn.isAnimating = true;
    sound.playShieldBlock();
    this.board.triggerSnakeWiggle(snakeFrom);
    this.board.spawnBurst(pawn.root.position, 0x38bdf8, 22);

    await animateDuration(520, (t) => {
      pawn.bodyPivot.position.y = Math.sin(t * Math.PI) * 0.55;
      pawn.shieldGroup.scale.setScalar(1 + t * 0.65);
    });

    pawn.setShielded(false);
    pawn.bodyPivot.position.y = 0;
    pawn.isAnimating = false;
  }

  /**
   * SKILL 3D ANIMATION: Turbo Double-Dice Power-up
   */
  async animateTurboActivate(pawnIndex) {
    const pawn = this.pawns[pawnIndex];
    if (!pawn) return;
    pawn.isAnimating = true;
    pawn.setTurbo(true);
    this.board.spawnPortalRing(pawn.root.position, 0xf59e0b, 0.95);
    this.board.spawnBurst(pawn.root.position, 0xfbbf24, 22);

    const startYaw = pawn.root.rotation.y;
    await animateDuration(520, (t) => {
      pawn.bodyPivot.position.y = Math.sin(t * Math.PI) * 0.68;
      pawn.root.rotation.y = startYaw + t * Math.PI * 2;
      const stretch = Math.sin(t * Math.PI);
      pawn.bodyPivot.scale.set(1 - 0.1 * stretch, 1 + 0.16 * stretch, 1 - 0.1 * stretch);
    });
    pawn.bodyPivot.position.y = 0;
    pawn.bodyPivot.scale.set(1, 1, 1);
    pawn.isAnimating = false;
  }

  /**
   * SKILL 3D ANIMATION: Ice Cube drops onto target pawn
   */
  async animateFreezeDrop(targetIndex) {
    const pawn = this.pawns[targetIndex];
    if (!pawn) return;
    pawn.isAnimating = true;
    pawn.setFrozen(true);
    pawn.iceMesh.position.y = 4.2;
    sound.playFreeze();

    await animateDuration(460, (t) => {
      const easeIn = t * t * t;
      pawn.iceMesh.position.y = THREE.MathUtils.lerp(4.2, 0.62, easeIn);
      if (t > 0.78) {
        const s = Math.sin(((t - 0.78) / 0.22) * Math.PI);
        pawn.iceMesh.scale.set(1 + 0.18 * s, 1 - 0.18 * s, 1 + 0.18 * s);
      }
    });

    pawn.iceMesh.position.y = 0.62;
    pawn.iceMesh.scale.setScalar(1);
    this.board.spawnBurst(pawn.root.position, 0xbae6fd, 22);
    this.board.spawnPortalRing(pawn.root.position, 0x38bdf8, 0.8);
    pawn.isAnimating = false;
  }

  /**
   * SKILL 3D ANIMATION: Frozen pawn shivers and ice shatters when turn is skipped
   */
  async animateFrozenSkip(pawnIndex) {
    const pawn = this.pawns[pawnIndex];
    if (!pawn) return;
    pawn.isAnimating = true;
    this.board.setFollowTarget(pawn.root.position, pawn.root.rotation.y);

    await animateDuration(520, (t) => {
      const shake = Math.sin(t * Math.PI * 14) * 0.14 * (1 - t * 0.3);
      pawn.bodyPivot.rotation.z = shake;
      pawn.iceMesh.rotation.z = shake * 0.7;
    });

    sound.playIceShatter();
    this.board.spawnBurst(pawn.root.position, 0xbae6fd, 24);
    pawn.setFrozen(false);
    pawn.bodyPivot.rotation.z = 0;
    pawn.iceMesh.rotation.z = 0;
    pawn.isAnimating = false;
  }

  /**
   * SKILL 3D ANIMATION: Aerial dual-portal Swap between two pawns!
   */
  async animateSwap(idxA, idxB) {
    const pawnA = this.pawns[idxA];
    const pawnB = this.pawns[idxB];
    if (!pawnA || !pawnB) return;

    pawnA.isAnimating = true;
    pawnB.isAnimating = true;

    const tileA = pawnA.tile;
    const tileB = pawnB.tile;
    const startA = pawnA.root.position.clone();
    const startB = pawnB.root.position.clone();

    sound.playSwap();
    this.board.spawnPortalRing(startA, 0x8b5cf6, 1.15);
    this.board.spawnPortalRing(startB, 0x8b5cf6, 1.15);
    this.board.spawnBurst(startA, 0xa78bfa, 16);
    this.board.spawnBurst(startB, 0xa78bfa, 16);

    // Swap tile assignments first so target slots resolve cleanly
    pawnA.tile = tileB;
    pawnB.tile = tileA;
    const destA = startB.clone();
    const destB = startA.clone();

    const startYawA = pawnA.root.rotation.y;
    const startYawB = pawnB.root.rotation.y;

    await animateDuration(920, (t) => {
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const arc = Math.sin(t * Math.PI);

      // Pawn A arcs higher, Pawn B arcs slightly lower & offset so they pass cleanly in midair
      pawnA.root.position.lerpVectors(startA, destA, ease);
      pawnA.root.position.y = Math.max(startA.y, destA.y) + arc * 3.1;
      pawnA.root.rotation.y = startYawA + t * Math.PI * 4;

      pawnB.root.position.lerpVectors(startB, destB, ease);
      pawnB.root.position.y = Math.max(startB.y, destB.y) + arc * 1.9;
      pawnB.root.rotation.y = startYawB - t * Math.PI * 4;

      const mid = new THREE.Vector3().addVectors(pawnA.root.position, pawnB.root.position).multiplyScalar(0.5);
      this.board.setFollowTarget(mid);
    });

    pawnA.root.position.copy(destA);
    pawnB.root.position.copy(destB);
    this.board.spawnBurst(destA, 0x8b5cf6, 16);
    this.board.spawnBurst(destB, 0x8b5cf6, 16);
    if (tileB > 0) this.board.pulseTile(tileB, 0x8b5cf6);
    if (tileA > 0) this.board.pulseTile(tileA, 0x8b5cf6);

    await Promise.all([
      this.arrangeTileSmooth(tileA),
      this.arrangeTileSmooth(tileB),
    ]);

    pawnA.isAnimating = false;
    pawnB.isAnimating = false;
  }

  /**
   * SKILL 3D ANIMATION: Swirling Tornado Gust pushes target pawn backward 3 tiles!
   */
  async animateGustPush(targetIndex, backSequence) {
    const pawn = this.pawns[targetIndex];
    if (!pawn || backSequence.length === 0) return;

    pawn.isAnimating = true;
    const prevTile = pawn.tile;
    pawn.tile = -999;
    this.arrangeTileSmooth(prevTile, pawn);

    sound.playGust();
    this.board.spawnPortalRing(pawn.root.position, 0x14b8a6, 0.95);
    this.board.spawnBurst(pawn.root.position, 0x5eead4, 20);

    for (let i = 0; i < backSequence.length; i++) {
      const nextTile = backSequence[i];
      const isLast = i === backSequence.length - 1;
      let targetPos;
      if (isLast) {
        const existing = this.pawns.filter((p) => p.tile === nextTile && p !== pawn);
        targetPos = this._getTargetPosForPawn(pawn, nextTile, existing.length + 1, existing.length);
      } else {
        const c = tileToWorld(nextTile);
        targetPos = new THREE.Vector3(c.x, c.y, c.z);
      }

      const startPos = pawn.root.position.clone();
      const startYaw = pawn.root.rotation.y;

      await animateDuration(290, (t) => {
        const ease = 1 - Math.pow(1 - t, 2);
        pawn.root.position.lerpVectors(startPos, targetPos, ease);
        pawn.bodyPivot.position.y = Math.sin(t * Math.PI) * 0.95;
        pawn.root.rotation.y = startYaw + t * Math.PI * 2.5;
        pawn.bodyPivot.rotation.z = Math.sin(t * Math.PI) * 0.38;
        this.board.setFollowTarget(pawn.root.position, pawn.root.rotation.y);
      });

      pawn.bodyPivot.position.y = 0;
      pawn.bodyPivot.rotation.z = 0;
      this.board.pulseTile(nextTile, 0x14b8a6);
      this.board.spawnBurst(targetPos, 0x99f6e4, 8);
      sound.playBounceBack();
    }

    pawn.tile = backSequence[backSequence.length - 1];
    await this.arrangeTileSmooth(pawn.tile);
    pawn.isAnimating = false;
  }

  /**
   * SKILL 3D ANIMATION: Golden Dice royal starburst power-up!
   */
  async animateGoldenActivate(pawnIndex) {
    const pawn = this.pawns[pawnIndex];
    if (!pawn) return;
    pawn.isAnimating = true;
    pawn.setTurbo(true);
    sound.playGoldenDice();
    this.board.spawnPortalRing(pawn.root.position, 0xeab308, 1.0);
    this.board.spawnBurst(pawn.root.position, 0xfde047, 26);

    const startYaw = pawn.root.rotation.y;
    await animateDuration(520, (t) => {
      pawn.bodyPivot.position.y = Math.sin(t * Math.PI) * 0.72;
      pawn.root.rotation.y = startYaw + t * Math.PI * 2;
      const s = Math.sin(t * Math.PI);
      pawn.bodyPivot.scale.set(1 - 0.1 * s, 1 + 0.18 * s, 1 - 0.1 * s);
    });
    pawn.bodyPivot.position.y = 0;
    pawn.bodyPivot.scale.set(1, 1, 1);
    pawn.isAnimating = false;
  }

  /**
   * SKILL 3D ANIMATION: Comic Banana Peel Slip — flips backward 3 tiles!
   */
  async animateBananaSlip(pawnIndex, backSequence) {
    const pawn = this.pawns[pawnIndex];
    if (!pawn || backSequence.length === 0) return;

    pawn.isAnimating = true;
    const prevTile = pawn.tile;
    pawn.tile = -999;
    this.arrangeTileSmooth(prevTile, pawn);

    sound.playBananaSlip();
    this.board.spawnBurst(pawn.root.position, 0xfacc15, 22);

    const startPos = pawn.root.position.clone();
    const destTile = backSequence[backSequence.length - 1];
    const existing = this.pawns.filter((p) => p.tile === destTile && p !== pawn);
    const destPos = this._getTargetPosForPawn(pawn, destTile, existing.length + 1, existing.length);

    // Big comic airborne slip-flip from trap tile straight back to destination tile
    await animateDuration(680, (t) => {
      const ease = 1 - Math.pow(1 - t, 2);
      pawn.root.position.lerpVectors(startPos, destPos, ease);
      pawn.bodyPivot.position.y = Math.sin(t * Math.PI) * 2.15;
      // Head-over-heels cartoon backflip!
      pawn.bodyPivot.rotation.x = -t * Math.PI * 2;
      pawn.bodyPivot.rotation.z = Math.sin(t * Math.PI * 3) * 0.4;
      if (t > 0.84) {
        const s = Math.sin(((t - 0.84) / 0.16) * Math.PI);
        pawn.bodyPivot.scale.set(1 + 0.25 * s, 1 - 0.25 * s, 1 + 0.25 * s);
      } else {
        pawn.bodyPivot.scale.set(1, 1, 1);
      }
      this.board.setFollowTarget(pawn.root.position, pawn.root.rotation.y);
    });

    pawn.bodyPivot.position.set(0, 0, 0);
    pawn.bodyPivot.rotation.set(0, 0, 0);
    pawn.bodyPivot.scale.set(1, 1, 1);
    this.board.pulseTile(destTile, 0xeab308);
    this.board.spawnBurst(destPos, 0xfacc15, 14);

    pawn.tile = destTile;
    await this.arrangeTileSmooth(destTile);
    pawn.isAnimating = false;
  }
}
