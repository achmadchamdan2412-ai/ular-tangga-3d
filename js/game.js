import {
  PLAYER_PRESETS,
  AVATAR_CHOICES,
  COLOR_CHOICES,
  LADDERS,
  SNAKES,
  MYSTERY_TILES,
  EMOTE_CHOICES,
  SKILLS,
  rollRandomSkillId,
  generateRandomBoardLayout,
} from './config.js';
import { sound } from './audio.js';
import { Board3D } from './board3d.js';
import { PawnManager } from './pawns.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Lightweight canvas confetti for victory screen
class Confetti {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.running = false;
    this.pieces = [];
    this._raf = null;
  }

  start() {
    this.canvas.classList.remove('hidden');
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
    this.running = true;
    const colors = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];
    this.pieces = Array.from({ length: 95 }, () => ({
      x: Math.random() * this.canvas.width,
      y: -20 - Math.random() * this.canvas.height * 0.5,
      w: 7 + Math.random() * 6,
      h: 10 + Math.random() * 6,
      vx: (Math.random() - 0.5) * 3.2,
      vy: 2.5 + Math.random() * 3.8,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.16,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));
    this._loop();
  }

  stop() {
    this.running = false;
    if (this._raf) cancelAnimationFrame(this._raf);
    this.canvas.classList.add('hidden');
  }

  _loop() {
    if (!this.running) return;
    this._raf = requestAnimationFrame(() => this._loop());
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    for (const p of this.pieces) {
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vrot;
      if (p.y > this.canvas.height + 20) {
        p.y = -15;
        p.x = Math.random() * this.canvas.width;
      }
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
  }
}

class SnakesAndLaddersGame {
  constructor() {
    this.board = new Board3D(document.getElementById('canvas-wrap'));
    this.pawns = new PawnManager(this.board);
    this.confetti = new Confetti(document.getElementById('confetti-canvas'));

    // Lobby editable configs (up to 4 players)
    this.playerCount = 2;
    this.lobbyConfigs = PLAYER_PRESETS.map((p, i) => ({
      ...p,
      avatarIdx: i,
      colorIdx: i,
    }));

    // Runtime game state
    this.selectedTheme = 'sunny';
    this.ladderMap = new Map(LADDERS.map((l) => [l.from, l]));
    this.snakeMap = new Map(SNAKES.map((s) => [s.from, s]));
    this.mysterySet = new Set(MYSTERY_TILES);
    this.players = [];
    this.currentTurn = 0;
    this.isBusy = false;
    this.isPlaying = false;
    this.sessionId = 0;
    this.pendingTargetSkill = null;
    this._skipCutsceneResolve = null;
    this.rules = { skills: true, randomMap: false, bonusSix: true, exactFinish: true };

    this._cacheDom();
    this._bindUI();
    this._renderLobbyRows();
    this._renderEmotePopover();
  }

  _cacheDom() {
    this.dom = {
      hud: document.getElementById('hud'),
      playerStrip: document.getElementById('player-strip'),
      statusBanner: document.getElementById('status-banner'),
      statusDot: document.getElementById('status-dot'),
      statusText: document.getElementById('status-text'),
      gestureHint: document.getElementById('gesture-hint'),
      emotePopover: document.getElementById('emote-popover'),
      btnEmote: document.getElementById('btn-emote'),
      targetPicker: document.getElementById('target-picker'),
      skillBar: document.getElementById('skill-bar'),
      dockAvatar: document.getElementById('dock-avatar'),
      dockName: document.getElementById('dock-player-name'),
      dicePreview: document.getElementById('dice-preview'),
      diceFace: document.getElementById('dice-face'),
      dicePreview2: document.getElementById('dice-preview-2'),
      diceFace2: document.getElementById('dice-face-2'),
      btnRoll: document.getElementById('btn-roll'),

      cutsceneOverlay: document.getElementById('skill-cutscene'),
      cutsceneRibbon: document.getElementById('cutscene-ribbon'),
      cutsceneIcon: document.getElementById('cutscene-icon-badge'),
      cutsceneAvatar: document.getElementById('cutscene-caster-avatar'),
      cutsceneCaster: document.getElementById('cutscene-caster-name'),
      cutsceneTitle: document.getElementById('cutscene-title'),
      cutsceneSub: document.getElementById('cutscene-sub'),
      btnSkipCutscene: document.getElementById('btn-skip-cutscene'),

      btnCamFollow: document.getElementById('btn-cam-follow'),
      btnCamReset: document.getElementById('btn-cam-reset'),
      btnSound: document.getElementById('btn-sound'),
      btnHelp: document.getElementById('btn-help'),
      btnMenu: document.getElementById('btn-menu'),

      lobbyOverlay: document.getElementById('lobby-overlay'),
      playerCountGroup: document.getElementById('player-count-group'),
      playerSetupList: document.getElementById('player-setup-list'),
      themePickerGroup: document.getElementById('theme-picker-group'),
      optSkills: document.getElementById('opt-skills'),
      optRandomMap: document.getElementById('opt-random-map'),
      optBonusSix: document.getElementById('opt-bonus-six'),
      optExactFinish: document.getElementById('opt-exact-finish'),
      btnStartGame: document.getElementById('btn-start-game'),

      helpOverlay: document.getElementById('help-overlay'),
      btnCloseHelp: document.getElementById('btn-close-help'),
      btnOkHelp: document.getElementById('btn-ok-help'),

      victoryOverlay: document.getElementById('victory-overlay'),
      winnerName: document.getElementById('winner-name'),
      winnerSub: document.getElementById('winner-sub'),
      victoryAwards: document.getElementById('victory-awards'),
      standingsList: document.getElementById('standings-list'),
      btnPlayAgain: document.getElementById('btn-play-again'),
      btnBackLobby: document.getElementById('btn-back-lobby'),
    };
  }

  _bindUI() {
    // Fade out gesture hint once player orbits/zooms board
    this.board.onUserInteract = () => {
      this.dom.gestureHint.classList.add('fade-out');
    };

    // Click directly on 3D dice to roll
    this.board.onDiceClick = () => {
      if (this.isPlaying && !this.isBusy && !this.players[this.currentTurn]?.isBot) {
        this.handleRoll();
      }
    };

    // Skip cutscene handler
    const skipCutscene = () => {
      if (this._skipCutsceneResolve) {
        const fn = this._skipCutsceneResolve;
        this._skipCutsceneResolve = null;
        fn();
      }
    };
    this.dom.btnSkipCutscene.addEventListener('click', (e) => {
      e.stopPropagation();
      skipCutscene();
    });
    this.dom.cutsceneOverlay.addEventListener('click', skipCutscene);

    // Lobby Arena Theme Picker (live-updates 3D scene behind lobby!)
    this.dom.themePickerGroup.addEventListener('click', (e) => {
      const chip = e.target.closest('.theme-chip');
      if (!chip) return;
      sound.unlock();
      sound.playClick();
      this.selectedTheme = chip.dataset.theme;
      this.dom.themePickerGroup.querySelectorAll('.theme-chip').forEach((c) => {
        c.classList.toggle('active', c === chip);
      });
      this.board.applyTheme(this.selectedTheme);
    });

    // Quick Emote Popover Toggle
    this.dom.btnEmote.addEventListener('click', () => {
      sound.unlock();
      sound.playClick();
      const willOpen = this.dom.emotePopover.classList.contains('hidden');
      this.dom.emotePopover.classList.toggle('hidden', !willOpen);
      this.dom.btnEmote.classList.toggle('open', willOpen);
    });

    // Player count segmented control
    this.dom.playerCountGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      sound.playClick();
      this.playerCount = Number(btn.dataset.count);
      this.dom.playerCountGroup.querySelectorAll('.seg-btn').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      this._renderLobbyRows();
    });

    // Start game
    this.dom.btnStartGame.addEventListener('click', () => {
      sound.unlock();
      sound.playClick();
      this.startMatch();
    });

    // Roll dice button
    this.dom.btnRoll.addEventListener('click', () => {
      sound.unlock();
      this.handleRoll();
    });

    // Spacebar shortcut for PC
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' && this.isPlaying && !this.isBusy) {
        if (document.activeElement?.tagName === 'INPUT') return;
        if (!this.dom.helpOverlay.classList.contains('hidden')) return;
        if (!this.players[this.currentTurn]?.isBot) {
          e.preventDefault();
          sound.unlock();
          this.handleRoll();
        }
      }
    });

    // Top-right HUD controls
    this.dom.btnCamFollow.addEventListener('click', () => {
      sound.playClick();
      const next = !this.board.followEnabled;
      this.board.setFollowEnabled(next);
      this.dom.btnCamFollow.classList.toggle('active', next);
      this._showStatus(next ? 'Kamera otomatis mengikuti bidak' : 'Kamera bebas aktif');
    });

    this.dom.btnCamReset.addEventListener('click', () => {
      sound.playClick();
      this.board.resetCamera();
    });

    this.dom.btnSound.addEventListener('click', () => {
      const next = !sound.enabled;
      sound.setEnabled(next);
      this.dom.btnSound.classList.toggle('active', next);
      this.dom.btnSound.querySelector('.icon-sound-on').classList.toggle('hidden', !next);
      this.dom.btnSound.querySelector('.icon-sound-off').classList.toggle('hidden', next);
      if (next) sound.playClick();
    });

    this.dom.btnHelp.addEventListener('click', () => {
      sound.playClick();
      this.dom.helpOverlay.classList.remove('hidden');
    });

    const closeHelp = () => {
      sound.playClick();
      this.dom.helpOverlay.classList.add('hidden');
    };
    this.dom.btnCloseHelp.addEventListener('click', closeHelp);
    this.dom.btnOkHelp.addEventListener('click', closeHelp);

    this.dom.btnMenu.addEventListener('click', () => {
      sound.playClick();
      this.returnToLobby();
    });

    // Victory modal buttons
    this.dom.btnPlayAgain.addEventListener('click', () => {
      sound.playClick();
      this.startMatch();
    });
    this.dom.btnBackLobby.addEventListener('click', () => {
      sound.playClick();
      this.returnToLobby();
    });
  }

  _renderLobbyRows() {
    const list = this.dom.playerSetupList;
    list.innerHTML = '';

    for (let i = 0; i < this.playerCount; i++) {
      const cfg = this.lobbyConfigs[i];
      const row = document.createElement('div');
      row.className = 'player-row';

      // Avatar & Color cycler
      const avBtn = document.createElement('button');
      avBtn.type = 'button';
      avBtn.className = 'avatar-picker-btn';
      avBtn.style.setProperty('--row-color', cfg.color);
      avBtn.title = 'Klik untuk ganti ikon & warna';
      avBtn.textContent = cfg.avatar;
      avBtn.addEventListener('click', () => {
        sound.playClick();
        cfg.avatarIdx = (cfg.avatarIdx + 1) % AVATAR_CHOICES.length;
        cfg.colorIdx = (cfg.colorIdx + 1) % COLOR_CHOICES.length;
        cfg.avatar = AVATAR_CHOICES[cfg.avatarIdx];
        cfg.color = COLOR_CHOICES[cfg.colorIdx].css;
        cfg.hex = COLOR_CHOICES[cfg.colorIdx].hex;
        avBtn.textContent = cfg.avatar;
        avBtn.style.setProperty('--row-color', cfg.color);
      });

      // Player Name Input
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'player-name-input';
      input.maxLength = 14;
      input.value = cfg.name;
      input.placeholder = `Pemain ${i + 1}`;
      input.addEventListener('input', () => {
        cfg.name = input.value.trim() || `Pemain ${i + 1}`;
      });

      // Human / Bot Toggle
      const roleBtn = document.createElement('button');
      roleBtn.type = 'button';
      roleBtn.className = `role-toggle ${cfg.isBot ? 'is-bot' : ''}`;
      roleBtn.textContent = cfg.isBot ? '🤖 Bot' : '👤 Orang';
      roleBtn.addEventListener('click', () => {
        sound.playClick();
        cfg.isBot = !cfg.isBot;
        roleBtn.classList.toggle('is-bot', cfg.isBot);
        roleBtn.textContent = cfg.isBot ? '🤖 Bot' : '👤 Orang';
      });

      row.append(avBtn, input, roleBtn);
      list.appendChild(row);
    }
  }

  _renderEmotePopover() {
    const pop = this.dom.emotePopover;
    pop.innerHTML = '';
    EMOTE_CHOICES.forEach((em) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'emote-pick-btn';
      btn.title = em.label;
      btn.textContent = em.emoji;
      btn.addEventListener('click', () => {
        sound.unlock();
        sound.playEmote(em.emoji);
        pop.classList.add('hidden');
        this.dom.btnEmote.classList.remove('open');
        // Show emote above current human player, or first human player if bot is moving
        const active = this.players[this.currentTurn];
        let targetIdx = this.currentTurn;
        if (active?.isBot) {
          const firstHuman = this.players.find((p) => !p.isBot);
          if (firstHuman) targetIdx = firstHuman.id;
        }
        this.pawns.showEmote(targetIdx, em.emoji);
      });
      pop.appendChild(btn);
    });
  }

  _pickStarterSkill() {
    const starterPool = ['shield', 'turbo', 'freeze'];
    return starterPool[Math.floor(Math.random() * starterPool.length)];
  }

  startMatch() {
    this.sessionId++;
    this.confetti.stop();
    this._hideCutsceneImmediate();

    this.rules.skills = this.dom.optSkills.checked;
    this.rules.randomMap = this.dom.optRandomMap.checked;
    this.rules.bonusSix = this.dom.optBonusSix.checked;
    this.rules.exactFinish = this.dom.optExactFinish.checked;

    // Apply Classic or freshly generated Random Map layout
    const layout = this.rules.randomMap
      ? generateRandomBoardLayout()
      : { ladders: LADDERS, snakes: SNAKES, mysteryTiles: MYSTERY_TILES };

    this.ladderMap = new Map(layout.ladders.map((l) => [l.from, l]));
    this.snakeMap = new Map(layout.snakes.map((s) => [s.from, s]));
    this.mysterySet = new Set(layout.mysteryTiles);
    this.board.setBoardLayout(layout);

    this.players = this.lobbyConfigs.slice(0, this.playerCount).map((c, idx) => ({
      id: idx,
      name: c.name || `Pemain ${idx + 1}`,
      color: c.color,
      hex: c.hex,
      avatar: c.avatar,
      isBot: c.isBot,
      pos: 0,
      skills: this.rules.skills ? [this._pickStarterSkill()] : [],
      shielded: false,
      frozen: false,
      turboActive: false,
      usedSkillThisTurn: false,
      stats: { rolls: 0, sixes: 0, ladders: 0, snakes: 0, skillsUsed: 0, mysteryPicked: 0 },
    }));

    this.currentTurn = 0;
    this.isBusy = false;
    this.isPlaying = true;
    this.pendingTargetSkill = null;

    this.dom.lobbyOverlay.classList.add('hidden');
    this.dom.victoryOverlay.classList.add('hidden');
    this.dom.hud.classList.remove('hidden');
    this.dom.gestureHint.classList.remove('fade-out');
    this.dom.targetPicker.classList.add('hidden');
    this.dom.emotePopover.classList.add('hidden');
    this.dom.btnEmote.classList.remove('open');
    this.dom.dicePreview2.classList.add('hidden');

    this.board.setSkillsEnabled(this.rules.skills);
    this.board.hideSecondDice();
    this.board.setIdleOrbit(false);
    this.board.resetCamera();
    this.pawns.setupPlayers(this.players);

    this._renderPlayerStrip();
    this._prepareTurn(this.sessionId);
  }

  returnToLobby() {
    this.sessionId++;
    this.isPlaying = false;
    this.isBusy = false;
    this.pendingTargetSkill = null;
    this.confetti.stop();
    this._hideCutsceneImmediate();
    this.dom.victoryOverlay.classList.add('hidden');
    this.dom.hud.classList.add('hidden');
    this.dom.lobbyOverlay.classList.remove('hidden');
    this.board.hideSecondDice();
    this.board.setFollowTarget(null);
    this.board.setIdleOrbit(true);
  }

  _hideCutsceneImmediate() {
    document.body.classList.remove('cutscene-active');
    this.dom.cutsceneOverlay.classList.add('hidden');
    this.dom.cutsceneOverlay.classList.remove('leaving');
    this._skipCutsceneResolve = null;
    this.board.endCutscene();
  }

  _renderPlayerStrip() {
    const strip = this.dom.playerStrip;
    strip.innerHTML = '';

    this.players.forEach((p, idx) => {
      const pill = document.createElement('div');
      pill.className = 'player-pill';
      pill.dataset.index = idx;
      pill.style.setProperty('--player-color', p.color);
      pill.innerHTML = `
        <div class="pill-avatar">${p.avatar}</div>
        <div class="pill-info">
          <div class="pill-name-row">
            <span class="pill-name"></span>
            ${p.isBot ? '<span class="bot-tag">BOT</span>' : ''}
            <span class="pill-badges" data-badges="${idx}"></span>
          </div>
          <span class="pill-pos">Petak <strong data-pos="${idx}">${p.pos === 0 ? 'Start' : p.pos}</strong></span>
        </div>
      `;
      pill.querySelector('.pill-name').textContent = p.name;
      strip.appendChild(pill);
    });
  }

  _getValidTargets(casterIdx, skillId) {
    const caster = this.players[casterIdx];
    return this.players.filter((p) => {
      if (p.id === casterIdx) return false;
      if (skillId === 'freeze') return !p.frozen;
      if (skillId === 'swap') return p.pos !== caster.pos;
      return true;
    });
  }

  _isSkillUsable(player, skillId) {
    if (player.usedSkillThisTurn) return { ok: false, reason: '1x/giliran' };
    if (skillId === 'shield' && player.shielded) return { ok: false, reason: 'Sudah aktif' };
    if (skillId === 'turbo' && player.turboActive) return { ok: false, reason: 'Sudah aktif' };
    if (skillId === 'freeze') {
      const targets = this._getValidTargets(player.id, 'freeze');
      if (targets.length === 0) return { ok: false, reason: 'Lawan beku' };
    }
    if (skillId === 'swap') {
      const targets = this._getValidTargets(player.id, 'swap');
      if (targets.length === 0) return { ok: false, reason: 'Posisi sama' };
    }
    return { ok: true, reason: '' };
  }

  _renderSkillBar() {
    const bar = this.dom.skillBar;
    const active = this.players[this.currentTurn];
    const show =
      this.rules.skills &&
      this.isPlaying &&
      !this.isBusy &&
      active &&
      !active.isBot &&
      !active.frozen &&
      active.skills.length > 0;

    if (!show) {
      bar.classList.add('hidden');
      bar.innerHTML = '';
      this.dom.targetPicker.classList.add('hidden');
      return;
    }

    bar.classList.remove('hidden');
    bar.innerHTML = '';

    active.skills.forEach((skillId, cardIndex) => {
      const sk = SKILLS[skillId];
      if (!sk) return;
      const check = this._isSkillUsable(active, skillId);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'skill-card-btn';
      btn.style.setProperty('--skill-color', sk.color);
      btn.style.setProperty('--skill-dark', sk.colorDark);
      btn.disabled = !check.ok;
      btn.title = sk.desc;
      btn.innerHTML = `
        <span class="skill-card-icon">${sk.icon}</span>
        <span class="skill-card-text">
          <span class="skill-card-name">${sk.shortName}</span>
          <span class="skill-card-hint">${check.ok ? 'Pakai skill' : check.reason}</span>
        </span>
      `;
      btn.addEventListener('click', () => {
        sound.unlock();
        sound.playClick();
        this._onHumanClickSkill(cardIndex, skillId);
      });
      bar.appendChild(btn);
    });
  }

  _onHumanClickSkill(cardIndex, skillId) {
    if (!this.isPlaying || this.isBusy) return;
    const sk = SKILLS[skillId];
    if (!sk) return;

    if (!sk.needsTarget) {
      this.dom.targetPicker.classList.add('hidden');
      this.activateSkill(this.currentTurn, cardIndex, null);
      return;
    }

    const targets = this._getValidTargets(this.currentTurn, skillId);
    if (targets.length === 0) return;

    // Auto-target in 2-player game (zero extra clicks!)
    if (targets.length === 1) {
      this.dom.targetPicker.classList.add('hidden');
      this.activateSkill(this.currentTurn, cardIndex, targets[0].id);
      return;
    }

    // Show clean inline target picker for 3-4 players
    const picker = this.dom.targetPicker;
    picker.innerHTML = `<span class="target-picker-label">${sk.icon} Pilih target:</span>`;
    targets.forEach((t) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'target-btn';
      b.innerHTML = `<span>${t.avatar}</span><span></span><small style="color:${t.color}">#${t.pos || 'Start'}</small>`;
      b.querySelector('span:nth-child(2)').textContent = t.name;
      b.addEventListener('click', () => {
        sound.playClick();
        picker.classList.add('hidden');
        this.activateSkill(this.currentTurn, cardIndex, t.id);
      });
      picker.appendChild(b);
    });

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'target-cancel';
    cancelBtn.textContent = 'Batal';
    cancelBtn.addEventListener('click', () => {
      sound.playClick();
      picker.classList.add('hidden');
    });
    picker.appendChild(cancelBtn);
    picker.classList.remove('hidden');
  }

  _syncHud() {
    const active = this.players[this.currentTurn];
    if (!active) return;

    // Update top pills + active skill status badges
    this.dom.playerStrip.querySelectorAll('.player-pill').forEach((el, idx) => {
      const pl = this.players[idx];
      el.classList.toggle('active', idx === this.currentTurn);
      const posEl = el.querySelector(`[data-pos="${idx}"]`);
      if (posEl) {
        posEl.textContent = pl.pos === 0 ? 'Start' : String(pl.pos);
      }
      const badgeEl = el.querySelector(`[data-badges="${idx}"]`);
      if (badgeEl) {
        let badges = '';
        if (pl.shielded) badges += '<span title="Perisai Anti-Ular">🛡️</span>';
        if (pl.frozen) badges += '<span title="Membeku 1 giliran">❄️</span>';
        if (pl.turboActive) badges += '<span title="Dadu Ganda aktif">⚡</span>';
        badgeEl.innerHTML = badges;
      }
    });

    // Update bottom dock
    this.dom.dockAvatar.textContent = active.avatar;
    this.dom.dockAvatar.style.background = active.color;
    this.dom.dockName.textContent = active.name;

    // Toggle secondary golden dice indicator when Turbo is armed
    this.dom.dicePreview2.classList.toggle('hidden', !active.turboActive);

    const canHumanRoll = this.isPlaying && !this.isBusy && !active.isBot && !active.frozen;
    this.dom.btnRoll.disabled = !canHumanRoll;
    const label = this.dom.btnRoll.querySelector('.btn-roll-text');
    if (active.isBot) {
      label.textContent = 'GILIRAN BOT...';
    } else if (this.isBusy) {
      label.textContent = 'BERJALAN...';
    } else if (active.turboActive) {
      label.textContent = 'KOCOK 2 DADU!';
    } else {
      label.textContent = 'KOCOK DADU';
    }

    this.pawns.setActivePawn(this.currentTurn);
    this._renderSkillBar();
  }

  _showStatus(message, variant = '', dotColor = null) {
    const banner = this.dom.statusBanner;
    banner.classList.remove('ladder', 'snake', 'bonus', 'skill', 'pop');
    if (variant) banner.classList.add(variant);
    void banner.offsetWidth;
    banner.classList.add('pop');
    this.dom.statusText.textContent = message;
    this.dom.statusDot.style.background =
      dotColor || this.players[this.currentTurn]?.color || '#3b82f6';
  }

  /**
   * Hybrid Skill Cutscene: 3D dramatic camera zoom + Gartic diagonal slash banner + live 3D skill action!
   */
  async _playSkillCutscene(caster, skill, subtitle, focusWorldPos, on3DAction) {
    const sid = this.sessionId;
    sound.playSkillCutscene();

    // Populate clean comic slash ribbon
    this.dom.cutsceneRibbon.style.setProperty('--cs-color', skill.color);
    this.dom.cutsceneRibbon.style.setProperty('--cs-dark', skill.colorDark);
    this.dom.cutsceneIcon.textContent = skill.icon;
    this.dom.cutsceneAvatar.textContent = caster.avatar;
    this.dom.cutsceneCaster.textContent = caster.name;
    this.dom.cutsceneTitle.textContent = skill.cutsceneTitle;
    this.dom.cutsceneSub.textContent = subtitle;

    document.body.classList.add('cutscene-active');
    this.dom.cutsceneOverlay.classList.remove('hidden', 'leaving');
    if (focusWorldPos) {
      this.board.focusCutscene(focusWorldPos);
    }

    // Skippable wait helper
    const waitSkippable = (ms) =>
      new Promise((resolve) => {
        const timer = setTimeout(() => {
          this._skipCutsceneResolve = null;
          resolve();
        }, ms);
        this._skipCutsceneResolve = () => {
          clearTimeout(timer);
          resolve();
        };
      });

    // Brief dramatic beat for camera zoom-in & ribbon slash
    await waitSkippable(540);
    if (sid !== this.sessionId) return;

    // Run the 3D showcase animation right in close-up view!
    if (on3DAction) {
      await on3DAction();
    }
    if (sid !== this.sessionId) return;

    await waitSkippable(420);
    if (sid !== this.sessionId) return;

    // Clean exit
    this.dom.cutsceneOverlay.classList.add('leaving');
    this.board.endCutscene();
    await wait(240);
    if (sid !== this.sessionId) return;
    document.body.classList.remove('cutscene-active');
    this.dom.cutsceneOverlay.classList.add('hidden');
    this.dom.cutsceneOverlay.classList.remove('leaving');
  }

  /**
   * Execute an active skill card with full cutscene + 3D effects
   */
  async activateSkill(casterIdx, cardIndex, targetIdx = null) {
    if (!this.isPlaying || this.isBusy) return;
    const sid = this.sessionId;
    const caster = this.players[casterIdx];
    const skillId = caster?.skills[cardIndex];
    const skill = SKILLS[skillId];
    if (!caster || !skill) return;

    this.isBusy = true;
    this.dom.targetPicker.classList.add('hidden');
    caster.skills.splice(cardIndex, 1);
    caster.usedSkillThisTurn = true;
    caster.stats.skillsUsed++;
    this._syncHud();

    const casterPawn = this.pawns.getPawn(casterIdx);

    if (skillId === 'shield') {
      caster.shielded = true;
      await this._playSkillCutscene(
        caster,
        skill,
        `${caster.name} kebal dari 1x gigitan ular!`,
        casterPawn.root.position,
        () => this.pawns.animateShieldActivate(casterIdx)
      );
      if (sid !== this.sessionId) return;
      this._showStatus(`🛡️ ${caster.name} mengaktifkan Perisai Anti-Ular!`, 'skill', skill.color);
    } else if (skillId === 'turbo') {
      caster.turboActive = true;
      await this._playSkillCutscene(
        caster,
        skill,
        `${caster.name} akan melempar 2 dadu sekaligus!`,
        casterPawn.root.position,
        () => this.pawns.animateTurboActivate(casterIdx)
      );
      if (sid !== this.sessionId) return;
      this._showStatus(`⚡ Dadu Ganda aktif! ${caster.name} lempar 2 dadu!`, 'bonus', skill.color);
    } else if (skillId === 'freeze') {
      const target = this.players[targetIdx];
      const targetPawn = this.pawns.getPawn(targetIdx);
      if (target && targetPawn) {
        target.frozen = true;
        await this._playSkillCutscene(
          caster,
          skill,
          `${target.name} dibekukan selama 1 giliran!`,
          targetPawn.root.position,
          () => this.pawns.animateFreezeDrop(targetIdx)
        );
        if (sid !== this.sessionId) return;
        this.pawns.showEmote(targetIdx, '🥶');
        this._showStatus(`❄️ ${target.name} membeku 1 giliran!`, 'skill', skill.color);
      }
    } else if (skillId === 'swap') {
      const target = this.players[targetIdx];
      const targetPawn = this.pawns.getPawn(targetIdx);
      if (target && targetPawn) {
        const midFocus = casterPawn.root.position.clone().lerp(targetPawn.root.position, 0.5);
        await this._playSkillCutscene(
          caster,
          skill,
          `${caster.name} bertukar petak dengan ${target.name}!`,
          midFocus,
          async () => {
            await this.pawns.animateSwap(casterIdx, targetIdx);
            const tmp = caster.pos;
            caster.pos = target.pos;
            target.pos = tmp;
          }
        );
        if (sid !== this.sessionId) return;
        this._showStatus(
          `🔄 ${caster.name} (#${caster.pos || 'Start'}) ⇄ ${target.name} (#${target.pos || 'Start'})!`,
          'skill',
          skill.color
        );
      }
    }

    if (sid !== this.sessionId) return;
    this.isBusy = false;
    this.board.setFollowTarget(null);
    this._syncHud();
  }

  _chooseBotSkill(bot) {
    if (!this.rules.skills || bot.usedSkillThisTurn || bot.skills.length === 0) return null;

    for (let i = 0; i < bot.skills.length; i++) {
      const id = bot.skills[i];
      if (!this._isSkillUsable(bot, id).ok) continue;

      if (id === 'swap') {
        const bestOpp = this._getValidTargets(bot.id, 'swap').sort((a, b) => b.pos - a.pos)[0];
        if (bestOpp && bestOpp.pos - bot.pos >= 8) {
          return { cardIndex: i, targetId: bestOpp.id };
        }
      } else if (id === 'freeze') {
        const leadOpp = this._getValidTargets(bot.id, 'freeze').sort((a, b) => b.pos - a.pos)[0];
        if (leadOpp && (leadOpp.pos >= 15 || Math.random() < 0.45)) {
          return { cardIndex: i, targetId: leadOpp.id };
        }
      } else if (id === 'turbo') {
        if (bot.pos <= 88) {
          return { cardIndex: i, targetId: null };
        }
      } else if (id === 'shield') {
        if (!bot.shielded && (bot.pos >= 12 || Math.random() < 0.55)) {
          return { cardIndex: i, targetId: null };
        }
      }
    }
    return null;
  }

  async _prepareTurn(sid) {
    if (sid !== this.sessionId || !this.isPlaying) return;
    const active = this.players[this.currentTurn];
    active.usedSkillThisTurn = false;
    this._syncHud();

    // Return camera gently to centered board overview while waiting for roll
    this.board.setFollowTarget(null);

    // Handle Frozen turn skip with 3D shiver + ice shatter animation!
    if (active.frozen) {
      this.isBusy = true;
      this._syncHud();
      this._showStatus(`❄️ ${active.name} membeku! Giliran dilewati...`, 'skill', '#38bdf8');
      await wait(450);
      if (sid !== this.sessionId) return;
      await this.pawns.animateFrozenSkip(this.currentTurn);
      if (sid !== this.sessionId) return;
      active.frozen = false;
      this.currentTurn = (this.currentTurn + 1) % this.players.length;
      this.isBusy = false;
      await wait(240);
      this._prepareTurn(sid);
      return;
    }

    if (active.isBot) {
      this._showStatus(`Giliran ${active.name}...`);
      await wait(600);
      if (sid !== this.sessionId || !this.isPlaying) return;

      // Bot smartly decides whether to cast a skill before rolling
      const botPick = this._chooseBotSkill(active);
      if (botPick) {
        await this.activateSkill(this.currentTurn, botPick.cardIndex, botPick.targetId);
        if (sid !== this.sessionId || !this.isPlaying) return;
        await wait(380);
        if (sid !== this.sessionId || !this.isPlaying) return;
      }

      this.handleRoll();
    } else {
      const hasSkill = this.rules.skills && active.skills.length > 0;
      this._showStatus(
        hasSkill
          ? `Giliran ${active.name} — Pakai skill atau kocok dadu!`
          : `Giliran ${active.name} — Kocok dadu!`
      );
    }
  }

  async handleRoll(forcedRoll = null, forcedRoll2 = null) {
    if (!this.isPlaying || this.isBusy) return;
    const sid = this.sessionId;
    this.isBusy = true;
    this.dom.targetPicker.classList.add('hidden');
    const player = this.players[this.currentTurn];
    const isTurbo = player.turboActive;
    this._syncHud();

    const roll1 = forcedRoll ?? (Math.floor(Math.random() * 6) + 1);
    const roll2 = isTurbo ? (forcedRoll2 ?? (Math.floor(Math.random() * 6) + 1)) : null;
    const totalRoll = isTurbo ? roll1 + roll2 : roll1;

    player.stats.rolls++;
    if (roll1 === 6 || roll2 === 6) player.stats.sixes++;

    this._showStatus(
      isTurbo
        ? `⚡ ${player.name} mengocok 2 DADU sekaligus!`
        : `${player.name} mengocok dadu...`,
      isTurbo ? 'bonus' : ''
    );
    sound.playDiceRoll();

    // Animate 2D preview face(s) alongside 3D rolling dice
    this.dom.dicePreview.classList.add('rolling');
    if (isTurbo) this.dom.dicePreview2.classList.add('rolling');

    const previewTimer = setInterval(() => {
      this.dom.diceFace.dataset.val = String(Math.floor(Math.random() * 6) + 1);
      if (isTurbo) {
        this.dom.diceFace2.dataset.val = String(Math.floor(Math.random() * 6) + 1);
      }
    }, 85);

    await this.board.rollDice3D(roll1, roll2);

    clearInterval(previewTimer);
    this.dom.dicePreview.classList.remove('rolling');
    this.dom.dicePreview2.classList.remove('rolling');
    this.dom.diceFace.dataset.val = String(roll1);
    if (isTurbo) this.dom.diceFace2.dataset.val = String(roll2);

    if (sid !== this.sessionId) return;
    sound.playDiceLand(Math.min(6, roll1));
    this._showStatus(
      isTurbo
        ? `⚡ ${player.name} dapat ${roll1} + ${roll2} = ${totalRoll} langkah!`
        : `${player.name} dapat angka ${roll1}!`,
      isTurbo ? 'bonus' : ''
    );
    await wait(280);
    if (sid !== this.sessionId) return;

    // Consume Turbo state right after roll
    if (isTurbo) {
      player.turboActive = false;
      this.pawns.getPawn(this.currentTurn)?.setTurbo(false);
    }

    // Build tile-by-tile walking sequence (supporting exact-100 bounce-back)
    const sequence = [];
    const startTile = player.pos;
    if (startTile + totalRoll <= 100) {
      for (let t = startTile + 1; t <= startTile + totalRoll; t++) {
        sequence.push(t);
      }
    } else if (this.rules.exactFinish) {
      for (let t = startTile + 1; t <= 100; t++) {
        sequence.push(t);
      }
      const overshoot = startTile + totalRoll - 100;
      for (let i = 1; i <= overshoot; i++) {
        sequence.push(100 - i);
      }
    } else {
      for (let t = startTile + 1; t <= 100; t++) {
        sequence.push(t);
      }
    }

    // 1. Walk animation (tile-by-tile hopping)
    await this.pawns.walkPath(this.currentTurn, sequence);
    if (sid !== this.sessionId) return;

    this.board.hideSecondDice();
    let landed = sequence[sequence.length - 1];
    player.pos = landed;
    this._syncHud();

    // 2. Check Ladder -> Climb animation!
    const ladder = this.ladderMap.get(landed);
    if (ladder) {
      player.stats.ladders++;
      this.pawns.showEmote(this.currentTurn, '🔥');
      this._showStatus(`🪜 ${player.name} naik tangga! ${ladder.from} → ${ladder.to}`, 'ladder', '#10b981');
      await wait(200);
      if (sid !== this.sessionId) return;
      await this.pawns.climbLadder(this.currentTurn, ladder.from);
      if (sid !== this.sessionId) return;
      landed = ladder.to;
      player.pos = landed;
      this._syncHud();
    }

    // 3. Check Snake -> Shield Block OR Slide animation!
    const snake = this.snakeMap.get(landed);
    if (snake) {
      player.stats.snakes++;
      if (player.shielded) {
        this.pawns.showEmote(this.currentTurn, '😎');
        this._showStatus(`🛡️ Perisai ${player.name} menahan gigitan ular!`, 'skill', '#0ea5e9');
        await wait(180);
        if (sid !== this.sessionId) return;
        await this.pawns.animateShieldBlock(this.currentTurn, snake.from);
        if (sid !== this.sessionId) return;
        player.shielded = false;
        this._syncHud();
      } else {
        this.pawns.showEmote(this.currentTurn, '😱');
        // Playful rival reaction!
        const rival = this.players.find((p) => p.id !== this.currentTurn);
        if (rival) this.pawns.showEmote(rival.id, '😂');
        this._showStatus(`🐍 Aduh! ${player.name} turun ular! ${snake.from} → ${snake.to}`, 'snake', '#ef4444');
        await wait(200);
        if (sid !== this.sessionId) return;
        await this.pawns.slideDownSnake(this.currentTurn, snake.from);
        if (sid !== this.sessionId) return;
        landed = snake.to;
        player.pos = landed;
        this._syncHud();
      }
    }

    // 4. Check Mystery '?' Tile -> Award Skill Card!
    if (this.rules.skills && this.mysterySet.has(landed)) {
      player.stats.mysteryPicked++;
      this.board.collectMysteryBox(landed);
      sound.playMysteryPickup();
      const newSkillId = rollRandomSkillId();
      const sk = SKILLS[newSkillId];
      if (player.skills.length >= 2) {
        player.skills.shift(); // Keep max 2 cards fresh
      }
      player.skills.push(newSkillId);
      this._showStatus(`✨ ${player.name} dapat skill: ${sk.icon} ${sk.name}!`, 'skill', sk.color);
      this._syncHud();
      await wait(650);
      if (sid !== this.sessionId) return;
    }

    // 5. Check Victory!
    if (player.pos === 100) {
      this._handleVictory(player);
      return;
    }

    // 6. Bonus roll on 6 (or doubles when using Double Dice)
    const earnedBonus = this.rules.bonusSix && (isTurbo ? roll1 === roll2 : roll1 === 6);
    if (earnedBonus) {
      sound.playBonusSix();
      this._showStatus(
        isTurbo
          ? `🎉 Dadu Kembar (${roll1}-${roll2})! ${player.name} lempar lagi!`
          : `🎉 Dadu 6! ${player.name} dapat bonus lempar lagi!`,
        'bonus',
        '#f59e0b'
      );
      await wait(700);
      if (sid !== this.sessionId) return;
      this.isBusy = false;
      this._prepareTurn(sid);
      return;
    }

    // Next player's turn
    await wait(280);
    if (sid !== this.sessionId) return;
    this.currentTurn = (this.currentTurn + 1) % this.players.length;
    this.isBusy = false;
    this._prepareTurn(sid);
  }

  _handleVictory(winner) {
    this.isPlaying = false;
    this.isBusy = false;
    sound.playVictory();
    this.pawns.markWinner(winner.id);

    const pawn = this.pawns.getPawn(winner.id);
    if (pawn) {
      this.board.spawnBurst(pawn.root.position, 0xfbbf24, 28);
      this.board.setFollowTarget(pawn.root.position);
    }

    this._showStatus(`🏆 ${winner.name} MENANG!`, 'bonus', '#f59e0b');

    setTimeout(() => {
      this.confetti.start();
      this.dom.winnerName.textContent = `${winner.avatar} ${winner.name}`;
      this.dom.winnerSub.textContent = `Menang dalam ${winner.stats.rolls} lemparan dadu!`;

      // Build fun party-game awards strip from real match stats
      const awards = [];
      const topBy = (key) =>
        [...this.players].sort((a, b) => b.stats[key] - a.stats[key])[0];

      const topLadder = topBy('ladders');
      if (topLadder && topLadder.stats.ladders > 0) {
        awards.push({ icon: '🪜', title: 'Pendaki Andal', who: `${topLadder.avatar} ${topLadder.name}`, stat: `${topLadder.stats.ladders}x tangga` });
      }
      const topSnake = topBy('snakes');
      if (topSnake && topSnake.stats.snakes > 0) {
        awards.push({ icon: '🐍', title: 'Langganan Ular', who: `${topSnake.avatar} ${topSnake.name}`, stat: `${topSnake.stats.snakes}x ular` });
      }
      const topSkill = topBy('skillsUsed');
      if (topSkill && topSkill.stats.skillsUsed > 0) {
        awards.push({ icon: '✨', title: 'Ahli Strategi', who: `${topSkill.avatar} ${topSkill.name}`, stat: `${topSkill.stats.skillsUsed}x skill` });
      }
      const topSix = topBy('sixes');
      if (awards.length < 3 && topSix && topSix.stats.sixes > 0) {
        awards.push({ icon: '🎲', title: 'Raja Dadu 6', who: `${topSix.avatar} ${topSix.name}`, stat: `${topSix.stats.sixes}x angka 6` });
      }
      if (awards.length === 0) {
        awards.push({ icon: '⚡', title: 'Kilat', who: `${winner.avatar} ${winner.name}`, stat: `${winner.stats.rolls} lemparan` });
      }

      this.dom.victoryAwards.innerHTML = '';
      awards.slice(0, 3).forEach((aw) => {
        const chip = document.createElement('div');
        chip.className = 'award-chip';
        chip.innerHTML = `
          <span class="award-icon">${aw.icon}</span>
          <span class="award-title">${aw.title}</span>
          <span class="award-winner"></span>
          <span class="award-stat">${aw.stat}</span>
        `;
        chip.querySelector('.award-winner').textContent = aw.who;
        this.dom.victoryAwards.appendChild(chip);
      });

      const ranked = [...this.players].sort((a, b) => b.pos - a.pos);
      this.dom.standingsList.innerHTML = '';
      ranked.forEach((p, idx) => {
        const item = document.createElement('div');
        item.className = 'standing-item';
        item.innerHTML = `
          <div class="standing-left">
            <span class="standing-rank">#${idx + 1}</span>
            <span>${p.avatar}</span>
            <span class="s-name"></span>
          </div>
          <span style="color:${p.color}">Petak ${p.pos}</span>
        `;
        item.querySelector('.s-name').textContent = p.name;
        this.dom.standingsList.appendChild(item);
      });

      this.dom.victoryOverlay.classList.remove('hidden');
    }, 850);
  }
}

const game = new SnakesAndLaddersGame();
window.__game = game;
