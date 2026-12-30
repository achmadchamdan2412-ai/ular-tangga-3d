import {
  PLAYER_PRESETS,
  AVATAR_CHOICES,
  COLOR_CHOICES,
  CHARACTER_PASSIVES,
  BOARD_MODES,
  LADDERS,
  SNAKES,
  MYSTERY_TILES,
  EMOTE_CHOICES,
  QUICK_CHAT_CHOICES,
  SKILLS,
  CHAOS_EVENTS,
  rollRandomSkillId,
  rollRandomChaosEventId,
  getDefaultLayoutForMode,
  generateRandomBoardLayout,
  tileToWorld,
} from './config.js';
import { sound } from './audio.js';
import { Board3D } from './board3d.js';
import { PawnManager } from './pawns.js';
import { NetworkManager } from './network.js';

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
    this.net = new NetworkManager();

    // Lobby editable configs (Local mode up to 4 players)
    this.lobbyMode = 'local'; // 'local' | 'online'
    this.playerCount = 2;
    this.lobbyConfigs = PLAYER_PRESETS.map((p, i) => ({
      ...p,
      avatarIdx: i,
      colorIdx: i,
    }));

    // Online Profile & Room Roster
    this.myProfile = {
      name: 'Pemain 1',
      avatarIdx: 0,
      colorIdx: 0,
      avatar: AVATAR_CHOICES[0],
      color: COLOR_CHOICES[0].css,
      hex: COLOR_CHOICES[0].hex,
    };
    this.onlineRoster = []; // [{ peerId, name, avatar, color, hex, isBot, isHost }]
    this.myPlayerId = 0;
    this._awaitingHost = false;
    this._pickerContext = null; // { targetObj, title, onApply, usedMap }

    // Runtime game state
    this.selectedTheme = 'sunny';
    this.boardMode = 'classic'; // 'classic' (10x10) | 'quick' (7x7)
    this.maxTile = 100;
    this.ladderMap = new Map(LADDERS.map((l) => [l.from, l]));
    this.snakeMap = new Map(SNAKES.map((s) => [s.from, s]));
    this.mysterySet = new Set(MYSTERY_TILES);
    this.traps = new Map(); // tileNum -> { ownerId, ownerName, ownerColorHex }
    this.pendingTrapCardIndex = null;
    this.roundNumber = 1;
    this.activeChaosEvent = null; // { id, roundsLeft }
    this.cameraMode = 'follow'; // 'follow' | 'pov' | 'top'
    this._turnTimerInterval = null;
    this._turnSecondsLeft = 0;
    this.players = [];
    this.currentTurn = 0;
    this.isBusy = false;
    this.isPlaying = false;
    this.sessionId = 0;
    this.pendingTargetSkill = null;
    this._skipCutsceneResolve = null;
    this.rules = { skills: true, randomMap: false, bonusSix: true, exactFinish: true, turnTimer: false };

    this._cacheDom();
    this._bindUI();
    this._bindNetwork();
    this._renderLobbyRows();
    this._renderEmotePopover();
    this._syncOnlineProfileUI();
    this._checkUrlInvite();
  }

  _cacheDom() {
    this.dom = {
      hud: document.getElementById('hud'),
      playerStrip: document.getElementById('player-strip'),
      statusBanner: document.getElementById('status-banner'),
      statusDot: document.getElementById('status-dot'),
      statusText: document.getElementById('status-text'),
      turnTimerBadge: document.getElementById('turn-timer-badge'),
      chaosEventPill: document.getElementById('chaos-event-pill'),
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

      hudRoomBadge: document.getElementById('hud-room-badge'),
      hudRoomCode: document.getElementById('hud-room-code'),

      cutsceneOverlay: document.getElementById('skill-cutscene'),
      cutsceneRibbon: document.getElementById('cutscene-ribbon'),
      cutsceneIcon: document.getElementById('cutscene-icon-badge'),
      cutsceneAvatar: document.getElementById('cutscene-caster-avatar'),
      cutsceneCaster: document.getElementById('cutscene-caster-name'),
      cutsceneTitle: document.getElementById('cutscene-title'),
      cutsceneSub: document.getElementById('cutscene-sub'),
      btnSkipCutscene: document.getElementById('btn-skip-cutscene'),

      btnCamFollow: document.getElementById('btn-cam-follow'),
      camModeIcon: document.getElementById('cam-mode-icon'),
      camModeLabel: document.getElementById('cam-mode-label'),
      btnCamReset: document.getElementById('btn-cam-reset'),
      btnBgm: document.getElementById('btn-bgm'),
      btnSound: document.getElementById('btn-sound'),
      btnHelp: document.getElementById('btn-help'),
      btnMenu: document.getElementById('btn-menu'),

      lobbyOverlay: document.getElementById('lobby-overlay'),
      lobbyModeTabs: document.getElementById('lobby-mode-tabs'),
      localSetupPanel: document.getElementById('local-setup-panel'),
      onlineSetupPanel: document.getElementById('online-setup-panel'),
      sharedMatchOptions: document.getElementById('shared-match-options'),
      lobbyFooter: document.getElementById('lobby-footer'),

      onlineAvatarBtn: document.getElementById('online-avatar-btn'),
      onlineNameInput: document.getElementById('online-name-input'),
      onlinePassiveNote: document.getElementById('online-passive-note'),
      onlineEntryBox: document.getElementById('online-entry-box'),
      btnCreateRoom: document.getElementById('btn-create-room'),
      joinCodeInput: document.getElementById('join-code-input'),
      btnJoinRoom: document.getElementById('btn-join-room'),
      onlineError: document.getElementById('online-error'),

      onlineRoomBox: document.getElementById('online-room-box'),
      roomCodeDisplay: document.getElementById('room-code-display'),
      btnCopyLink: document.getElementById('btn-copy-link'),
      btnLeaveRoom: document.getElementById('btn-leave-room'),
      onlineRosterCount: document.getElementById('online-roster-count'),
      btnAddBot: document.getElementById('btn-add-bot'),
      onlineRosterList: document.getElementById('online-roster-list'),
      onlineGuestWait: document.getElementById('online-guest-wait'),

      playerCountGroup: document.getElementById('player-count-group'),
      playerSetupList: document.getElementById('player-setup-list'),
      boardModeGroup: document.getElementById('board-mode-group'),
      exactFinishLabel: document.getElementById('exact-finish-label'),
      themePickerGroup: document.getElementById('theme-picker-group'),
      optSkills: document.getElementById('opt-skills'),
      optRandomMap: document.getElementById('opt-random-map'),
      optBonusSix: document.getElementById('opt-bonus-six'),
      optExactFinish: document.getElementById('opt-exact-finish'),
      optTurnTimer: document.getElementById('opt-turn-timer'),
      btnStartGame: document.getElementById('btn-start-game'),
      btnStartLabel: document.getElementById('btn-start-label'),

      helpOverlay: document.getElementById('help-overlay'),
      btnCloseHelp: document.getElementById('btn-close-help'),
      btnOkHelp: document.getElementById('btn-ok-help'),

      charPickerOverlay: document.getElementById('char-picker-overlay'),
      cpHeading: document.getElementById('cp-heading'),
      cpPreviewAvatar: document.getElementById('cp-preview-avatar'),
      cpPreviewName: document.getElementById('cp-preview-name'),
      cpPreviewPassiveTag: document.getElementById('cp-preview-passive-tag'),
      cpPreviewDesc: document.getElementById('cp-preview-desc'),
      cpCharGrid: document.getElementById('cp-char-grid'),
      cpColorRow: document.getElementById('cp-color-row'),
      btnCpRandom: document.getElementById('btn-cp-random'),
      btnCloseCp: document.getElementById('btn-close-cp'),
      btnCpConfirm: document.getElementById('btn-cp-confirm'),

      victoryOverlay: document.getElementById('victory-overlay'),
      winnerName: document.getElementById('winner-name'),
      winnerSub: document.getElementById('winner-sub'),
      victoryAwards: document.getElementById('victory-awards'),
      standingsList: document.getElementById('standings-list'),
      btnPlayAgain: document.getElementById('btn-play-again'),
      btnBackLobby: document.getElementById('btn-back-lobby'),
    };
  }

  _checkUrlInvite() {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      const cleaned = roomParam.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      if (cleaned) {
        this._setLobbyMode('online');
        this.dom.joinCodeInput.value = cleaned;
        this.myProfile.name = `Tamu ${Math.floor(10 + Math.random() * 89)}`;
        this.dom.onlineNameInput.value = this.myProfile.name;
      }
    }
  }

  _setLobbyMode(mode) {
    if (this.net.isOnline && mode === 'local') {
      this._leaveOnlineRoom();
    }
    this.lobbyMode = mode;
    this.dom.lobbyModeTabs.querySelectorAll('.mode-tab').forEach((t) => {
      const active = t.dataset.mode === mode;
      t.classList.toggle('active', active);
      t.setAttribute('aria-selected', String(active));
    });
    this.dom.localSetupPanel.classList.toggle('hidden', mode !== 'local');
    this.dom.onlineSetupPanel.classList.toggle('hidden', mode !== 'online');
    this._syncLobbyControls();
  }

  _syncOnlineProfileUI() {
    this.dom.onlineAvatarBtn.textContent = this.myProfile.avatar;
    this.dom.onlineAvatarBtn.style.setProperty('--row-color', this.myProfile.color);
    this.dom.onlineNameInput.value = this.myProfile.name;
    const p = CHARACTER_PASSIVES[this.myProfile.avatar];
    if (p && this.dom.onlinePassiveNote) {
      this.dom.onlinePassiveNote.innerHTML = `✨ Pasif <strong>${p.title}</strong>: ${p.fullDesc}`;
    }
  }

  _setOnlineError(msg = '') {
    if (!msg) {
      this.dom.onlineError.classList.add('hidden');
      this.dom.onlineError.textContent = '';
    } else {
      this.dom.onlineError.textContent = msg;
      this.dom.onlineError.classList.remove('hidden');
    }
  }

  _syncLobbyControls() {
    const inOnline = this.lobbyMode === 'online';
    const connected = this.net.isOnline;

    this.dom.onlineEntryBox.classList.toggle('hidden', connected);
    this.dom.onlineRoomBox.classList.toggle('hidden', !connected);

    if (!inOnline) {
      // Local mode
      this.dom.sharedMatchOptions.classList.remove('hidden', 'readonly');
      this.dom.lobbyFooter.classList.remove('hidden');
      this.dom.btnStartGame.disabled = false;
      this.dom.btnStartLabel.textContent = 'MULAI PERMAINAN';
      return;
    }

    if (!connected) {
      // Online entry screen (before creating or joining a room)
      this.dom.sharedMatchOptions.classList.add('hidden');
      this.dom.lobbyFooter.classList.add('hidden');
      return;
    }

    // Connected inside an Online Room
    this.dom.roomCodeDisplay.textContent = this.net.roomCode || '----';
    this.dom.sharedMatchOptions.classList.remove('hidden');

    if (this.net.isHost) {
      this.dom.sharedMatchOptions.classList.remove('readonly');
      this.dom.btnAddBot.classList.toggle('hidden', this.onlineRoster.length >= 4);
      this.dom.onlineGuestWait.classList.add('hidden');
      this.dom.lobbyFooter.classList.remove('hidden');
      const ready = this.onlineRoster.length >= 2;
      this.dom.btnStartGame.disabled = !ready;
      this.dom.btnStartLabel.textContent = ready ? 'MULAI PERMAINAN' : 'BUTUH MIN. 2 PEMAIN';
    } else {
      // Guest view
      this.dom.sharedMatchOptions.classList.add('readonly');
      this.dom.btnAddBot.classList.add('hidden');
      this.dom.onlineGuestWait.classList.remove('hidden');
      this.dom.lobbyFooter.classList.add('hidden');
    }

    this._renderOnlineRoster();
  }

  _renderOnlineRoster() {
    const list = this.dom.onlineRosterList;
    list.innerHTML = '';
    this.dom.onlineRosterCount.textContent = `Pemain di Room (${this.onlineRoster.length}/4)`;

    this.onlineRoster.forEach((m, idx) => {
      const row = document.createElement('div');
      row.className = 'roster-row';
      const isMe = m.peerId && m.peerId === this.net.myPeerId;

      const left = document.createElement('div');
      left.className = 'roster-left';
      left.innerHTML = `
        <div class="roster-avatar" style="background:${m.color}">${m.avatar}</div>
        <span class="roster-name"></span>
      `;
      left.querySelector('.roster-name').textContent = m.name;

      const right = document.createElement('div');
      right.className = 'roster-right';
      if (m.isHost) right.innerHTML += '<span class="host-tag">HOST</span>';
      if (isMe) right.innerHTML += '<span class="me-tag">KAMU</span>';
      if (m.isBot) right.innerHTML += '<span class="bot-tag">BOT</span>';

      if (this.net.isHost && m.isBot) {
        const kick = document.createElement('button');
        kick.type = 'button';
        kick.className = 'btn-kick-bot';
        kick.title = 'Hapus Bot';
        kick.textContent = '✕';
        kick.addEventListener('click', () => {
          sound.playClick();
          this.onlineRoster.splice(idx, 1);
          this._broadcastLobbyState();
          this._syncLobbyControls();
        });
        right.appendChild(kick);
      }

      row.append(left, right);
      list.appendChild(row);
    });
  }

  async _copyInviteLink(btnEl = null) {
    const url = this.net.getShareUrl();
    try {
      await navigator.clipboard.writeText(url);
    } catch (_) {
      // Fallback copy
      const ta = document.createElement('textarea');
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    sound.playClick();
    if (btnEl) {
      const prev = btnEl.textContent;
      btnEl.textContent = '✅ Tersalin!';
      setTimeout(() => { btnEl.textContent = prev; }, 1600);
    }
    if (this.isPlaying) {
      this._showStatus(`📋 Link undangan Room ${this.net.roomCode} disalin!`);
    }
  }

  _leaveOnlineRoom() {
    this.net.disconnect();
    this.onlineRoster = [];
    this._awaitingHost = false;
    this.dom.hudRoomBadge.classList.add('hidden');
    this._setOnlineError('');
    // Remove ?room query param cleanly
    const url = new URL(window.location.href);
    if (url.searchParams.has('room')) {
      url.searchParams.delete('room');
      window.history.replaceState({}, '', url.toString());
    }
    this._syncLobbyControls();
  }

  _broadcastLobbyState() {
    if (!this.net.isHost) return;
    this.rules.skills = this.dom.optSkills.checked;
    this.rules.randomMap = this.dom.optRandomMap.checked;
    this.rules.bonusSix = this.dom.optBonusSix.checked;
    this.rules.exactFinish = this.dom.optExactFinish.checked;
    this.rules.turnTimer = this.dom.optTurnTimer.checked;

    this.net.broadcast({
      type: 'LOBBY_STATE',
      roomCode: this.net.roomCode,
      boardMode: this.boardMode,
      theme: this.selectedTheme,
      rules: { ...this.rules },
      roster: this.onlineRoster,
    });
  }

  _applyBoardModeUI(modeId) {
    const mode = BOARD_MODES[modeId] || BOARD_MODES.classic;
    this.boardMode = mode.id;
    this.maxTile = mode.maxTile;
    this.dom.boardModeGroup.querySelectorAll('.seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.board === mode.id);
    });
    if (this.dom.exactFinishLabel) {
      this.dom.exactFinishLabel.textContent = `Pas angka ${mode.maxTile}`;
    }
    const previewLayout = getDefaultLayoutForMode(mode.id);
    this.board.setBoardLayout(previewLayout, mode.id);
  }

  _applyThemeUI(themeId) {
    this.selectedTheme = themeId;
    this.dom.themePickerGroup.querySelectorAll('.theme-chip').forEach((c) => {
      c.classList.toggle('active', c.dataset.theme === themeId);
    });
    this.board.applyTheme(themeId);
    sound.setBgmTheme(themeId);
  }

  _bindNetwork() {
    this.net.onMessage = (msg, fromPeerId) => {
      if (!msg || !msg.type) return;

      // ===== HOST HANDLERS =====
      if (this.net.isHost) {
        if (msg.type === 'HELLO') {
          if (this.isPlaying) {
            this.net.sendTo(fromPeerId, { type: 'ROOM_REJECT', reason: 'Permainan sudah dimulai.' });
            return;
          }
          if (this.onlineRoster.length >= 4) {
            this.net.sendTo(fromPeerId, { type: 'ROOM_REJECT', reason: 'Room sudah penuh (maks 4 pemain).' });
            return;
          }
          const exists = this.onlineRoster.find((m) => m.peerId === fromPeerId);
          if (!exists) {
            this.onlineRoster.push({
              peerId: fromPeerId,
              name: String(msg.name || 'Tamu').slice(0, 14),
              avatar: msg.avatar || AVATAR_CHOICES[this.onlineRoster.length % AVATAR_CHOICES.length],
              color: msg.color || COLOR_CHOICES[this.onlineRoster.length % COLOR_CHOICES.length].css,
              hex: msg.hex || COLOR_CHOICES[this.onlineRoster.length % COLOR_CHOICES.length].hex,
              isBot: false,
              isHost: false,
            });
            sound.playMysteryPickup();
          }
          this._broadcastLobbyState();
          this._syncLobbyControls();
        } else if (msg.type === 'UPDATE_PROFILE') {
          const member = this.onlineRoster.find((m) => m.peerId === fromPeerId);
          if (member && !this.isPlaying) {
            member.name = String(msg.name || member.name).slice(0, 14);
            member.avatar = msg.avatar || member.avatar;
            member.color = msg.color || member.color;
            member.hex = msg.hex || member.hex;
            this._broadcastLobbyState();
            this._syncLobbyControls();
          }
        } else if (msg.type === 'REQ_ROLL') {
          const active = this.players[this.currentTurn];
          if (this.isPlaying && !this.isBusy && active && active.peerId === fromPeerId) {
            this._hostTriggerRoll();
          }
        } else if (msg.type === 'REQ_SKILL') {
          const active = this.players[this.currentTurn];
          if (this.isPlaying && !this.isBusy && active && active.peerId === fromPeerId) {
            const cardIndex = Number(msg.cardIndex);
            const targetIdx = msg.targetIdx !== null && msg.targetIdx !== undefined ? Number(msg.targetIdx) : null;
            const extra = msg.extra !== undefined ? msg.extra : null;
            this._hostTriggerSkill(this.currentTurn, cardIndex, targetIdx, extra);
          }
        } else if (msg.type === 'EMOTE') {
          const idx = this.players.findIndex((p) => p.peerId === fromPeerId);
          if (idx >= 0 && msg.emoji) {
            sound.playEmote(msg.emoji);
            this.pawns.showEmote(idx, msg.emoji);
            this.net.broadcast({ type: 'EMOTE', playerIdx: idx, emoji: msg.emoji }, fromPeerId);
          }
        } else if (msg.type === 'CHAT') {
          const idx = this.players.findIndex((p) => p.peerId === fromPeerId);
          if (idx >= 0 && msg.text) {
            const safeText = String(msg.text).slice(0, 32);
            sound.playEmote('💬');
            this.pawns.showChatBubble(idx, safeText);
            this.net.broadcast({ type: 'CHAT', playerIdx: idx, text: safeText }, fromPeerId);
          }
        }
        return;
      }

      // ===== GUEST HANDLERS =====
      if (this.net.isGuest) {
        if (msg.type === 'ROOM_REJECT') {
          const reason = msg.reason || 'Tidak bisa bergabung ke room.';
          this._leaveOnlineRoom();
          this._setOnlineError(reason);
        } else if (msg.type === 'LOBBY_STATE') {
          this.onlineRoster = msg.roster || [];
          if (msg.boardMode && msg.boardMode !== this.boardMode) {
            this._applyBoardModeUI(msg.boardMode);
          }
          if (msg.theme && msg.theme !== this.selectedTheme) {
            this._applyThemeUI(msg.theme);
          }
          if (msg.rules) {
            this.dom.optSkills.checked = !!msg.rules.skills;
            this.dom.optRandomMap.checked = !!msg.rules.randomMap;
            this.dom.optBonusSix.checked = !!msg.rules.bonusSix;
            this.dom.optExactFinish.checked = !!msg.rules.exactFinish;
            this.dom.optTurnTimer.checked = !!msg.rules.turnTimer;
          }
          this._syncLobbyControls();
        } else if (msg.type === 'START_MATCH') {
          this._startMatchFromPayload(msg);
        } else if (msg.type === 'EXEC_ROLL') {
          this._awaitingHost = false;
          if (this.isPlaying) {
            this._executeRoll(msg.roll1, msg.roll2, msg.mysterySkillId);
          }
        } else if (msg.type === 'EXEC_SKILL') {
          this._awaitingHost = false;
          if (this.isPlaying) {
            this.activateSkill(msg.casterIdx, msg.cardIndex, msg.targetIdx, msg.extra ?? null);
          }
        } else if (msg.type === 'EXEC_CHAOS') {
          if (this.isPlaying) {
            this._executeChaosEvent(msg.eventId, msg.bonusSkills || []);
          }
        } else if (msg.type === 'EMOTE') {
          if (typeof msg.playerIdx === 'number' && msg.emoji) {
            sound.playEmote(msg.emoji);
            this.pawns.showEmote(msg.playerIdx, msg.emoji);
          }
        } else if (msg.type === 'CHAT') {
          if (typeof msg.playerIdx === 'number' && msg.text) {
            sound.playEmote('💬');
            this.pawns.showChatBubble(msg.playerIdx, String(msg.text).slice(0, 32));
          }
        } else if (msg.type === 'PLAYER_TO_BOT') {
          const pl = this.players[msg.playerIdx];
          if (pl) {
            pl.isBot = true;
            pl.peerId = null;
            this._renderPlayerStrip();
            this._syncHud();
            this._showStatus(`⚠️ ${pl.name} terputus — dilanjutkan oleh Bot!`);
          }
        } else if (msg.type === 'RETURN_LOBBY') {
          this._returnToLobbyUI(false);
        }
      }
    };

    this.net.onPeerLeft = (peerId) => {
      if (this.net.isHost) {
        // Remove from lobby roster
        const rIdx = this.onlineRoster.findIndex((m) => m.peerId === peerId);
        if (rIdx >= 0 && !this.isPlaying) {
          this.onlineRoster.splice(rIdx, 1);
          this._broadcastLobbyState();
          this._syncLobbyControls();
        }

        // If mid-match, convert disconnected player to Bot seamlessly!
        if (this.isPlaying) {
          const pIdx = this.players.findIndex((p) => p.peerId === peerId);
          if (pIdx >= 0) {
            const pl = this.players[pIdx];
            pl.isBot = true;
            pl.peerId = null;
            this.net.broadcast({ type: 'PLAYER_TO_BOT', playerIdx: pIdx });
            this._renderPlayerStrip();
            this._syncHud();
            this._showStatus(`⚠️ ${pl.name} terputus — dilanjutkan oleh Bot!`);
            if (pIdx === this.currentTurn && !this.isBusy) {
              this._runHostBotTurn(this.sessionId);
            }
          }
        }
      } else if (this.net.isGuest) {
        // Host disconnected
        this._returnToLobbyUI(false);
        this._leaveOnlineRoom();
        this._setLobbyMode('online');
        this._setOnlineError('Koneksi ke Host terputus.');
      }
    };
  }

  _bindUI() {
    // Fade out gesture hint once player orbits/zooms board
    this.board.onUserInteract = () => {
      this.dom.gestureHint.classList.add('fade-out');
    };

    // Click directly on 3D dice to roll
    this.board.onDiceClick = () => {
      if (this._canLocalHumanAct()) {
        this.requestRoll();
      }
    };

    // Click directly on a 3D board tile when planting a Banana Peel Trap!
    this.board.onTileClick = (tileNum) => {
      if (this.pendingTrapCardIndex === null || !this._canLocalHumanAct()) return;
      const cardIdx = this.pendingTrapCardIndex;
      this._cancelTilePickMode();
      sound.unlock();
      sound.playClick();
      this.requestSkill(cardIdx, null, tileNum);
    };

    // Lobby Mode Tabs (Lokal vs Mabar Online)
    this.dom.lobbyModeTabs.addEventListener('click', (e) => {
      const tab = e.target.closest('.mode-tab');
      if (!tab) return;
      sound.unlock();
      sound.playClick();
      this._setLobbyMode(tab.dataset.mode);
    });

    // Online Profile Avatar Picker Modal (1-click grid!)
    this.dom.onlineAvatarBtn.addEventListener('click', () => {
      sound.unlock();
      sound.playClick();
      const usedMap = new Map();
      this.onlineRoster.forEach((m) => {
        if (m.peerId !== this.net.myPeerId) usedMap.set(m.avatar, m.color);
      });
      this._openCharacterPicker({
        targetObj: this.myProfile,
        title: `Karakter ${this.myProfile.name}`,
        usedMap,
        onApply: () => {
          this._syncOnlineProfileUI();
          this._syncMyProfileToRoom();
        },
      });
    });

    // Character & Color Picker Modal controls
    const closeCharPicker = () => {
      sound.playClick();
      this.dom.charPickerOverlay.classList.add('hidden');
      this._pickerContext = null;
    };
    this.dom.btnCloseCp.addEventListener('click', closeCharPicker);
    this.dom.btnCpConfirm.addEventListener('click', closeCharPicker);
    this.dom.charPickerOverlay.addEventListener('click', (e) => {
      if (e.target === this.dom.charPickerOverlay) closeCharPicker();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !this.dom.charPickerOverlay.classList.contains('hidden')) {
        closeCharPicker();
      }
    });
    this.dom.btnCpRandom.addEventListener('click', () => {
      if (!this._pickerContext) return;
      sound.playClick();
      const { targetObj, onApply } = this._pickerContext;
      const randA = Math.floor(Math.random() * AVATAR_CHOICES.length);
      const randC = Math.floor(Math.random() * COLOR_CHOICES.length);
      targetObj.avatarIdx = randA;
      targetObj.avatar = AVATAR_CHOICES[randA];
      targetObj.colorIdx = randC;
      targetObj.color = COLOR_CHOICES[randC].css;
      targetObj.hex = COLOR_CHOICES[randC].hex;
      onApply();
      this._renderCharacterPickerState();
    });

    // Online Profile Name Input
    this.dom.onlineNameInput.addEventListener('input', () => {
      this.myProfile.name = this.dom.onlineNameInput.value.trim() || 'Pemain';
      this._syncMyProfileToRoom();
    });

    // Create Online Room
    this.dom.btnCreateRoom.addEventListener('click', async () => {
      sound.unlock();
      sound.playClick();
      this._setOnlineError('');
      this.dom.btnCreateRoom.disabled = true;
      this.dom.btnCreateRoom.textContent = '⏳ MEMBUAT ROOM...';
      try {
        const { roomCode, peerId } = await this.net.createRoom();
        this.onlineRoster = [
          {
            peerId,
            name: this.myProfile.name,
            avatar: this.myProfile.avatar,
            color: this.myProfile.color,
            hex: this.myProfile.hex,
            isBot: false,
            isHost: true,
          },
        ];
        this.dom.roomCodeDisplay.textContent = roomCode;
        // Enable Anti-AFK Turn Timer by default for Online Rooms (Host can still toggle off)
        this.dom.optTurnTimer.checked = true;
        this._syncLobbyControls();
      } catch (err) {
        this._setOnlineError(err.message || 'Gagal membuat room.');
      } finally {
        this.dom.btnCreateRoom.disabled = false;
        this.dom.btnCreateRoom.textContent = '✨ BUAT ROOM BARU';
      }
    });

    // Join Online Room
    const triggerJoin = async () => {
      sound.unlock();
      sound.playClick();
      this._setOnlineError('');
      const code = this.dom.joinCodeInput.value.trim().toUpperCase();
      if (code.length < 4) {
        this._setOnlineError('Masukkan kode room 4 huruf/angka dari Host.');
        return;
      }
      this.dom.btnJoinRoom.disabled = true;
      this.dom.btnJoinRoom.textContent = '...';
      try {
        await this.net.joinRoom(code);
        this.net.sendToHost({
          type: 'HELLO',
          name: this.myProfile.name,
          avatar: this.myProfile.avatar,
          color: this.myProfile.color,
          hex: this.myProfile.hex,
        });
        this._syncLobbyControls();
      } catch (err) {
        this._setOnlineError(err.message || 'Gagal bergabung ke room.');
      } finally {
        this.dom.btnJoinRoom.disabled = false;
        this.dom.btnJoinRoom.textContent = 'GABUNG';
      }
    };
    this.dom.btnJoinRoom.addEventListener('click', triggerJoin);
    this.dom.joinCodeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') triggerJoin();
    });

    // Copy invite link & Leave room
    this.dom.btnCopyLink.addEventListener('click', () => this._copyInviteLink(this.dom.btnCopyLink));
    this.dom.hudRoomBadge.addEventListener('click', () => this._copyInviteLink(null));
    this.dom.btnLeaveRoom.addEventListener('click', () => {
      sound.playClick();
      this._leaveOnlineRoom();
    });

    // Host Add Bot inside Online Room
    this.dom.btnAddBot.addEventListener('click', () => {
      if (!this.net.isHost || this.onlineRoster.length >= 4) return;
      sound.playClick();
      const idx = this.onlineRoster.length;
      const preset = PLAYER_PRESETS[idx % PLAYER_PRESETS.length];
      this.onlineRoster.push({
        peerId: null,
        name: `Bot ${idx + 1}`,
        avatar: AVATAR_CHOICES[(idx + 1) % AVATAR_CHOICES.length],
        color: preset.color,
        hex: preset.hex,
        isBot: true,
        isHost: false,
      });
      this._broadcastLobbyState();
      this._syncLobbyControls();
    });

    // Broadcast rule toggles when Host changes them
    [
      this.dom.optSkills,
      this.dom.optRandomMap,
      this.dom.optBonusSix,
      this.dom.optExactFinish,
      this.dom.optTurnTimer,
    ].forEach((el) => {
      el.addEventListener('change', () => {
        if (this.net.isHost) this._broadcastLobbyState();
      });
    });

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

    // Lobby Board Mode Picker (Klasik 10x10 vs Kilat 7x7 — live-updates 3D board & syncs to Guests!)
    this.dom.boardModeGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn || this.net.isGuest) return;
      sound.unlock();
      sound.playClick();
      this._applyBoardModeUI(btn.dataset.board);
      if (this.net.isHost) this._broadcastLobbyState();
    });

    // Lobby Arena Theme Picker (live-updates 3D scene behind lobby & syncs to Guests!)
    this.dom.themePickerGroup.addEventListener('click', (e) => {
      const chip = e.target.closest('.theme-chip');
      if (!chip) return;
      if (this.net.isGuest) return;
      sound.unlock();
      sound.playClick();
      this._applyThemeUI(chip.dataset.theme);
      if (this.net.isHost) this._broadcastLobbyState();
    });

    // Quick Emote Popover Toggle
    this.dom.btnEmote.addEventListener('click', () => {
      sound.unlock();
      sound.playClick();
      const willOpen = this.dom.emotePopover.classList.contains('hidden');
      this.dom.emotePopover.classList.toggle('hidden', !willOpen);
      this.dom.btnEmote.classList.toggle('open', willOpen);
    });

    // Player count segmented control (Local)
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
      this.requestRoll();
    });

    // Spacebar shortcut for PC
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' && this._canLocalHumanAct()) {
        if (document.activeElement?.tagName === 'INPUT') return;
        if (!this.dom.helpOverlay.classList.contains('hidden')) return;
        e.preventDefault();
        sound.unlock();
        this.requestRoll();
      }
    });

    // Top-right HUD controls: 3-Mode Camera (Ikuti -> POV Aksi -> Tampak Atas)
    const camModes = [
      { id: 'follow', icon: '📷', label: 'Ikuti', toast: '📷 Kamera Ikuti Bidak aktif' },
      { id: 'pov', icon: '🎥', label: 'POV', toast: '🎥 Kamera POV Roller-Coaster aktif!' },
      { id: 'top', icon: '🗺️', label: 'Atas', toast: '🗺️ Kamera Tampak Atas penuh aktif' },
    ];
    this.dom.btnCamFollow.addEventListener('click', () => {
      sound.playClick();
      const idx = camModes.findIndex((m) => m.id === this.cameraMode);
      const next = camModes[(idx + 1) % camModes.length];
      this.cameraMode = next.id;
      this.board.setCameraMode(next.id);
      this.dom.camModeIcon.textContent = next.icon;
      this.dom.camModeLabel.textContent = next.label;
      this.dom.btnCamFollow.classList.remove('pov', 'top');
      if (next.id === 'pov' || next.id === 'top') {
        this.dom.btnCamFollow.classList.add(next.id);
      }
      this._showStatus(next.toast);
    });

    this.dom.btnCamReset.addEventListener('click', () => {
      sound.playClick();
      this.board.resetCamera();
    });

    // Separate BGM (Music) toggle button
    this.dom.btnBgm.addEventListener('click', () => {
      sound.unlock();
      const next = !sound.bgmEnabled;
      sound.setBgmEnabled(next);
      this.dom.btnBgm.classList.toggle('active', next);
      this.dom.btnBgm.querySelector('.icon-bgm-on').classList.toggle('hidden', !next);
      this.dom.btnBgm.querySelector('.icon-bgm-off').classList.toggle('hidden', next);
      sound.playClick();
      this._showStatus(next ? '🎵 Musik latar dinyalakan' : '🔇 Musik latar dimatikan');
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
      if (this.net.isGuest) return;
      this.startMatch();
    });
    this.dom.btnBackLobby.addEventListener('click', () => {
      sound.playClick();
      this.returnToLobby();
    });
  }

  _syncMyProfileToRoom() {
    if (!this.net.isOnline || this.isPlaying) return;
    if (this.net.isHost) {
      const me = this.onlineRoster.find((m) => m.peerId === this.net.myPeerId);
      if (me) {
        me.name = this.myProfile.name;
        me.avatar = this.myProfile.avatar;
        me.color = this.myProfile.color;
        me.hex = this.myProfile.hex;
      }
      this._broadcastLobbyState();
      this._renderOnlineRoster();
    } else if (this.net.isGuest) {
      this.net.sendToHost({
        type: 'UPDATE_PROFILE',
        name: this.myProfile.name,
        avatar: this.myProfile.avatar,
        color: this.myProfile.color,
        hex: this.myProfile.hex,
      });
    }
  }

  _canLocalHumanAct() {
    if (!this.isPlaying || this.isBusy || this._awaitingHost) return false;
    const active = this.players[this.currentTurn];
    if (!active || active.isBot || active.frozen) return false;
    if (this.net.isOnline) {
      return active.id === this.myPlayerId;
    }
    return true;
  }

  _renderLobbyRows() {
    const list = this.dom.playerSetupList;
    list.innerHTML = '';

    for (let i = 0; i < this.playerCount; i++) {
      const cfg = this.lobbyConfigs[i];
      const wrap = document.createElement('div');
      wrap.className = 'player-row-wrap';

      const row = document.createElement('div');
      row.className = 'player-row-top';

      const passiveLine = document.createElement('div');
      passiveLine.className = 'row-passive-line';
      const updatePassiveText = () => {
        const p = CHARACTER_PASSIVES[cfg.avatar];
        passiveLine.innerHTML = p ? `✨ ${p.title}: <span>${p.shortDesc}</span>` : '';
      };
      updatePassiveText();

      const avBtn = document.createElement('button');
      avBtn.type = 'button';
      avBtn.className = 'avatar-picker-btn';
      avBtn.style.setProperty('--row-color', cfg.color);
      avBtn.title = 'Klik untuk pilih karakter & warna';
      avBtn.textContent = cfg.avatar;
      avBtn.addEventListener('click', () => {
        sound.unlock();
        sound.playClick();
        const usedMap = new Map();
        for (let j = 0; j < this.playerCount; j++) {
          if (j !== i) usedMap.set(this.lobbyConfigs[j].avatar, this.lobbyConfigs[j].color);
        }
        this._openCharacterPicker({
          targetObj: cfg,
          title: `Karakter ${cfg.name || `Pemain ${i + 1}`}`,
          usedMap,
          onApply: () => {
            avBtn.textContent = cfg.avatar;
            avBtn.style.setProperty('--row-color', cfg.color);
            updatePassiveText();
          },
        });
      });

      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'player-name-input';
      input.maxLength = 14;
      input.value = cfg.name;
      input.placeholder = `Pemain ${i + 1}`;
      input.addEventListener('input', () => {
        cfg.name = input.value.trim() || `Pemain ${i + 1}`;
      });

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
      wrap.append(row, passiveLine);
      list.appendChild(wrap);
    }
  }

  _openCharacterPicker(ctx) {
    this._pickerContext = ctx;
    this.dom.cpHeading.textContent = ctx.title || 'Pilih Karakter';
    this._renderCharacterPickerState();
    this.dom.charPickerOverlay.classList.remove('hidden');
  }

  _renderCharacterPickerState() {
    if (!this._pickerContext) return;
    const { targetObj, usedMap, onApply } = this._pickerContext;
    const passive = CHARACTER_PASSIVES[targetObj.avatar];

    // Live Preview Card
    this.dom.cpPreviewAvatar.textContent = targetObj.avatar;
    this.dom.cpPreviewAvatar.style.background = targetObj.color;
    this.dom.cpPreviewName.textContent = passive?.name || 'Karakter';
    this.dom.cpPreviewPassiveTag.textContent = passive ? `✨ ${passive.title}` : '';
    this.dom.cpPreviewDesc.textContent = passive?.fullDesc || '';

    // Render 10-Character 1-Click Grid
    const grid = this.dom.cpCharGrid;
    grid.innerHTML = '';
    AVATAR_CHOICES.forEach((emoji, idx) => {
      const info = CHARACTER_PASSIVES[emoji];
      const isSelected = targetObj.avatar === emoji;
      const usedByColor = usedMap?.get(emoji);

      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = `cp-char-tile ${isSelected ? 'selected' : ''}`;
      tile.setAttribute('role', 'radio');
      tile.setAttribute('aria-checked', String(isSelected));
      tile.title = `${info.name} — ${info.title}: ${info.shortDesc}`;
      tile.innerHTML = `
        ${usedByColor ? `<span class="cp-used-dot" style="background:${usedByColor}" title="Dipakai pemain lain"></span>` : ''}
        <span class="cp-tile-emoji">${emoji}</span>
        <span class="cp-tile-name">${info.name}</span>
        <span class="cp-tile-badge">${info.badge}</span>
      `;
      tile.addEventListener('click', () => {
        sound.playClick();
        targetObj.avatarIdx = idx;
        targetObj.avatar = emoji;
        onApply();
        this._renderCharacterPickerState();
      });
      grid.appendChild(tile);
    });

    // Render 6 Independent Color Swatches
    const colorRow = this.dom.cpColorRow;
    colorRow.innerHTML = '';
    COLOR_CHOICES.forEach((c, idx) => {
      const isSelected = targetObj.color === c.css;
      const swatch = document.createElement('button');
      swatch.type = 'button';
      swatch.className = `cp-color-swatch ${isSelected ? 'selected' : ''}`;
      swatch.style.background = c.css;
      swatch.setAttribute('role', 'radio');
      swatch.setAttribute('aria-checked', String(isSelected));
      swatch.setAttribute('aria-label', `Warna ${idx + 1}`);
      swatch.textContent = isSelected ? '✓' : '';
      swatch.addEventListener('click', () => {
        sound.playClick();
        targetObj.colorIdx = idx;
        targetObj.color = c.css;
        targetObj.hex = c.hex;
        onApply();
        this._renderCharacterPickerState();
      });
      colorRow.appendChild(swatch);
    });
  }

  _renderEmotePopover() {
    const pop = this.dom.emotePopover;
    pop.innerHTML = '';

    const resolveActorIdx = () => {
      if (this.net.isOnline) return this.myPlayerId;
      const active = this.players[this.currentTurn];
      if (active?.isBot) {
        const firstHuman = this.players.find((p) => !p.isBot);
        if (firstHuman) return firstHuman.id;
      }
      return this.currentTurn;
    };

    const emojiRow = document.createElement('div');
    emojiRow.className = 'emote-emoji-row';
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
        const idx = resolveActorIdx();
        this.pawns.showEmote(idx, em.emoji);
        if (this.net.isOnline) {
          if (this.net.isHost) {
            this.net.broadcast({ type: 'EMOTE', playerIdx: idx, emoji: em.emoji });
          } else {
            this.net.sendToHost({ type: 'EMOTE', emoji: em.emoji });
          }
        }
      });
      emojiRow.appendChild(btn);
    });

    const chatRow = document.createElement('div');
    chatRow.className = 'quick-chat-row';
    QUICK_CHAT_CHOICES.forEach((phrase) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quick-chat-btn';
      btn.textContent = phrase;
      btn.addEventListener('click', () => {
        sound.unlock();
        sound.playEmote('💬');
        pop.classList.add('hidden');
        this.dom.btnEmote.classList.remove('open');
        const idx = resolveActorIdx();
        this.pawns.showChatBubble(idx, phrase);
        if (this.net.isOnline) {
          if (this.net.isHost) {
            this.net.broadcast({ type: 'CHAT', playerIdx: idx, text: phrase });
          } else {
            this.net.sendToHost({ type: 'CHAT', text: phrase });
          }
        }
      });
      chatRow.appendChild(btn);
    });

    pop.append(emojiRow, chatRow);
  }

  _pickStarterSkill() {
    const starterPool = ['shield', 'turbo', 'freeze', 'golden', 'trap'];
    return starterPool[Math.floor(Math.random() * starterPool.length)];
  }

  startMatch() {
    if (this.net.isGuest) return;

    const rules = {
      skills: this.dom.optSkills.checked,
      randomMap: this.dom.optRandomMap.checked,
      bonusSix: this.dom.optBonusSix.checked,
      exactFinish: this.dom.optExactFinish.checked,
      turnTimer: this.dom.optTurnTimer.checked,
    };

    const layout = rules.randomMap
      ? generateRandomBoardLayout(this.boardMode)
      : getDefaultLayoutForMode(this.boardMode);

    const sourceList = this.net.isHost
      ? this.onlineRoster
      : this.lobbyConfigs.slice(0, this.playerCount);

    if (sourceList.length < 2) return;

    const playersPayload = sourceList.map((c, idx) => {
      // Passive: Owl starts with 2 skill cards!
      const startSkills = [];
      if (rules.skills) {
        startSkills.push(this._pickStarterSkill());
        if (c.avatar === '🦉') {
          startSkills.push(this._pickStarterSkill());
        }
      }
      return {
        id: idx,
        peerId: c.peerId || null,
        name: c.name || `Pemain ${idx + 1}`,
        color: c.color,
        hex: c.hex,
        avatar: c.avatar,
        isBot: !!c.isBot,
        skills: startSkills,
      };
    });

    const payload = {
      type: 'START_MATCH',
      boardMode: this.boardMode,
      theme: this.selectedTheme,
      rules,
      layout,
      players: playersPayload,
    };

    if (this.net.isHost) {
      this.net.broadcast(payload);
    }

    this._startMatchFromPayload(payload);
  }

  _startMatchFromPayload(payload) {
    this.sessionId++;
    this.confetti.stop();
    this._hideCutsceneImmediate();
    this._awaitingHost = false;

    const modeId = payload.boardMode || 'classic';
    const mode = BOARD_MODES[modeId] || BOARD_MODES.classic;
    this.boardMode = mode.id;
    this.maxTile = mode.maxTile;

    this.rules = { ...payload.rules };
    if (payload.theme && payload.theme !== this.selectedTheme) {
      this._applyThemeUI(payload.theme);
    }

    const layout = payload.layout;
    this.ladderMap = new Map(layout.ladders.map((l) => [l.from, l]));
    this.snakeMap = new Map(layout.snakes.map((s) => [s.from, s]));
    this.mysterySet = new Set(layout.mysteryTiles);
    this.board.setBoardLayout(layout, mode.id);

    this.players = payload.players.map((p, idx) => ({
      ...p,
      id: idx,
      pos: 0,
      skills: [...(p.skills || [])],
      // Passive: Unicorn starts with Shield active!
      shielded: p.avatar === '🦄',
      frozen: false,
      turboActive: false,
      goldenRoll: null,
      usedSkillThisTurn: false,
      stats: { rolls: 0, sixes: 0, ladders: 0, snakes: 0, skillsUsed: 0, mysteryPicked: 0 },
    }));

    if (this.net.isOnline) {
      const myIdx = this.players.findIndex((p) => p.peerId === this.net.myPeerId);
      this.myPlayerId = myIdx >= 0 ? myIdx : 0;
      this.dom.hudRoomCode.textContent = this.net.roomCode;
      this.dom.hudRoomBadge.classList.remove('hidden');
    } else {
      this.myPlayerId = 0;
      this.dom.hudRoomBadge.classList.add('hidden');
    }

    this.currentTurn = 0;
    this.roundNumber = 1;
    this.activeChaosEvent = null;
    this.traps.clear();
    this._cancelTilePickMode();
    this._stopTurnTimer();
    sound.stopBgm();
    this.board.clearAllTraps();
    this.board.setSnakesSleeping(false);
    this._syncChaosPill();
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
    sound.startBgm(this.selectedTheme);
    // Activate 3D shield bubble immediately for Unicorn passive
    this.players.forEach((p, idx) => {
      if (p.shielded) this.pawns.getPawn(idx)?.setShielded(true);
    });

    this._renderPlayerStrip();
    this._prepareTurn(this.sessionId);
  }

  returnToLobby() {
    if (this.net.isHost) {
      this.net.broadcast({ type: 'RETURN_LOBBY' });
      this._returnToLobbyUI(false);
    } else if (this.net.isGuest) {
      // Guest clicking Home leaves the online room
      this._returnToLobbyUI(true);
    } else {
      this._returnToLobbyUI(false);
    }
  }

  _returnToLobbyUI(disconnectGuest = false) {
    this.sessionId++;
    this.isPlaying = false;
    this.isBusy = false;
    this._awaitingHost = false;
    this.pendingTargetSkill = null;
    this.activeChaosEvent = null;
    this.traps.clear();
    this._cancelTilePickMode();
    this._stopTurnTimer();
    sound.stopBgm();
    this.board.clearAllTraps();
    this.board.setSnakesSleeping(false);
    this._syncChaosPill();
    this.confetti.stop();
    this._hideCutsceneImmediate();
    this.dom.victoryOverlay.classList.add('hidden');
    this.dom.hud.classList.add('hidden');
    this.dom.lobbyOverlay.classList.remove('hidden');
    this.board.hideSecondDice();
    this.board.setFollowTarget(null);
    this.board.setIdleOrbit(true);

    if (disconnectGuest) {
      this._leaveOnlineRoom();
    } else {
      this._syncLobbyControls();
    }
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
      const isMe = this.net.isOnline && idx === this.myPlayerId;
      const passive = CHARACTER_PASSIVES[p.avatar];
      pill.title = passive ? `Pasif ${passive.title}: ${passive.fullDesc}` : '';
      pill.innerHTML = `
        <div class="pill-avatar">${p.avatar}</div>
        <div class="pill-info">
          <div class="pill-name-row">
            <span class="pill-name"></span>
            ${isMe ? '<span class="me-tag">KAMU</span>' : ''}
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
      if (skillId === 'gust') return p.pos > 1;
      return true;
    });
  }

  _isSkillUsable(player, skillId) {
    if (player.usedSkillThisTurn) return { ok: false, reason: '1x/giliran' };
    if (skillId === 'shield' && player.shielded) return { ok: false, reason: 'Sudah aktif' };
    if (skillId === 'turbo' && (player.turboActive || player.goldenRoll !== null)) return { ok: false, reason: 'Sudah aktif' };
    if (skillId === 'golden' && (player.goldenRoll !== null || player.turboActive)) return { ok: false, reason: 'Sudah aktif' };
    if (skillId === 'freeze') {
      const targets = this._getValidTargets(player.id, 'freeze');
      if (targets.length === 0) return { ok: false, reason: 'Lawan beku' };
    }
    if (skillId === 'swap') {
      const targets = this._getValidTargets(player.id, 'swap');
      if (targets.length === 0) return { ok: false, reason: 'Posisi sama' };
    }
    if (skillId === 'gust') {
      const targets = this._getValidTargets(player.id, 'gust');
      if (targets.length === 0) return { ok: false, reason: 'Lawan di Start' };
    }
    return { ok: true, reason: '' };
  }

  _renderSkillBar() {
    const bar = this.dom.skillBar;
    const active = this.players[this.currentTurn];
    const show =
      this.rules.skills &&
      this._canLocalHumanAct() &&
      active &&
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

  _stopTurnTimer() {
    if (this._turnTimerInterval) {
      clearInterval(this._turnTimerInterval);
      this._turnTimerInterval = null;
    }
    if (this.dom.turnTimerBadge) {
      this.dom.turnTimerBadge.classList.add('hidden');
      this.dom.turnTimerBadge.classList.remove('warn', 'urgent');
    }
  }

  _startTurnTimer(sid) {
    this._stopTurnTimer();
    if (!this.rules.turnTimer || !this.isPlaying) return;
    const active = this.players[this.currentTurn];
    if (!active || active.isBot || active.frozen) return;

    this._turnSecondsLeft = 15;
    const badge = this.dom.turnTimerBadge;
    const renderTick = () => {
      badge.textContent = `⏱️ ${this._turnSecondsLeft}s`;
      badge.classList.remove('hidden', 'warn', 'urgent');
      if (this._turnSecondsLeft <= 3) {
        badge.classList.add('urgent');
      } else if (this._turnSecondsLeft <= 6) {
        badge.classList.add('warn');
      }
    };
    renderTick();

    this._turnTimerInterval = setInterval(() => {
      if (sid !== this.sessionId || !this.isPlaying || this.isBusy) {
        this._stopTurnTimer();
        return;
      }
      this._turnSecondsLeft--;
      if (this._turnSecondsLeft <= 3 && this._turnSecondsLeft > 0) {
        sound.playTimerTick(this._turnSecondsLeft === 1);
      }
      if (this._turnSecondsLeft <= 0) {
        this._stopTurnTimer();
        this._cancelTilePickMode();
        // Host (or Offline) auto-rolls to prevent AFK stall!
        if (!this.net.isGuest) {
          this._showStatus(`⏰ Waktu ${active.name} habis! Dadu otomatis dikocok!`, 'bonus');
          this._hostTriggerRoll();
        }
        return;
      }
      renderTick();
    }, 1000);
  }

  _cancelTilePickMode() {
    this.pendingTrapCardIndex = null;
    this.board.setTilePickMode(false, null);
    this.dom.targetPicker.classList.add('hidden');
  }

  _syncChaosPill() {
    const pill = this.dom.chaosEventPill;
    if (!pill) return;
    if (!this.activeChaosEvent) {
      pill.classList.add('hidden');
      return;
    }
    const ev = CHAOS_EVENTS[this.activeChaosEvent.id];
    if (!ev || !ev.pillText) {
      pill.classList.add('hidden');
      return;
    }
    pill.style.setProperty('--ev-color', ev.color);
    pill.style.setProperty('--ev-dark', ev.colorDark);
    pill.textContent = ev.pillText;
    pill.classList.remove('hidden');
  }

  _onHumanClickSkill(cardIndex, skillId) {
    if (!this._canLocalHumanAct()) return;
    const sk = SKILLS[skillId];
    if (!sk) return;

    this._cancelTilePickMode();

    // Direct 3D Board Tile Click Mode for Banana Peel Trap!
    if (sk.needsTileClick) {
      const validTiles = new Set();
      for (let t = 2; t < this.maxTile; t++) {
        if (!this.traps.has(t)) validTiles.add(t);
      }
      if (validTiles.size === 0) return;

      this.pendingTrapCardIndex = cardIndex;
      this.board.setTilePickMode(true, validTiles);

      const picker = this.dom.targetPicker;
      picker.innerHTML = `<span class="target-picker-label">🍌 Ketuk petak di papan 3D untuk pasang jebakan!</span>`;
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'target-cancel';
      cancelBtn.textContent = 'Batal';
      cancelBtn.addEventListener('click', () => {
        sound.playClick();
        this._cancelTilePickMode();
      });
      picker.appendChild(cancelBtn);
      picker.classList.remove('hidden');
      this._showStatus('🍌 Pilih langsung petak di papan 3D untuk menaruh kulit pisang!', 'skill', sk.color);
      return;
    }

    // Special 1-6 Number Picker for Golden Dice!
    if (sk.needsNumber) {
      const picker = this.dom.targetPicker;
      picker.innerHTML = `<span class="target-picker-label">🎯 Pilih angka dadu:</span>`;
      for (let num = 1; num <= 6; num++) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'num-pick-btn';
        b.textContent = String(num);
        b.addEventListener('click', () => {
          sound.playClick();
          picker.classList.add('hidden');
          this.requestSkill(cardIndex, null, num);
        });
        picker.appendChild(b);
      }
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
      return;
    }

    if (!sk.needsTarget) {
      this.dom.targetPicker.classList.add('hidden');
      this.requestSkill(cardIndex, null, null);
      return;
    }

    const targets = this._getValidTargets(this.currentTurn, skillId);
    if (targets.length === 0) return;

    if (targets.length === 1) {
      this.dom.targetPicker.classList.add('hidden');
      this.requestSkill(cardIndex, targets[0].id, null);
      return;
    }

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
        this.requestSkill(cardIndex, t.id, null);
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

  requestSkill(cardIndex, targetIdx, extra = null) {
    if (!this._canLocalHumanAct()) return;
    if (this.net.isGuest) {
      this._awaitingHost = true;
      this._syncHud();
      this.net.sendToHost({ type: 'REQ_SKILL', cardIndex, targetIdx, extra });
      return;
    }
    this._hostTriggerSkill(this.currentTurn, cardIndex, targetIdx, extra);
  }

  _hostTriggerSkill(casterIdx, cardIndex, targetIdx, extra = null) {
    if (this.net.isHost) {
      this.net.broadcast({ type: 'EXEC_SKILL', casterIdx, cardIndex, targetIdx, extra });
    }
    return this.activateSkill(casterIdx, cardIndex, targetIdx, extra);
  }

  requestRoll(forcedRoll = null, forcedRoll2 = null) {
    if (!this._canLocalHumanAct()) return;
    if (this.net.isGuest) {
      this._awaitingHost = true;
      this._syncHud();
      this.net.sendToHost({ type: 'REQ_ROLL' });
      return;
    }
    this._hostTriggerRoll(forcedRoll, forcedRoll2);
  }

  _hostTriggerRoll(forcedRoll = null, forcedRoll2 = null) {
    if (!this.isPlaying || this.isBusy) return;
    this._cancelTilePickMode();
    const player = this.players[this.currentTurn];
    const isTurbo = player.turboActive || this.activeChaosEvent?.id === 'double_fever';
    const roll1 = forcedRoll ?? (player.goldenRoll !== null ? player.goldenRoll : Math.floor(Math.random() * 6) + 1);
    const roll2 = isTurbo ? (forcedRoll2 ?? (Math.floor(Math.random() * 6) + 1)) : null;
    // Passive: Fox gets 2x chance for rare skills from '?' boxes!
    const mysterySkillId = rollRandomSkillId(player.avatar === '🦊');

    if (this.net.isHost) {
      this.net.broadcast({
        type: 'EXEC_ROLL',
        turn: this.currentTurn,
        roll1,
        roll2,
        mysterySkillId,
      });
    }
    return this._executeRoll(roll1, roll2, mysterySkillId);
  }

  _syncHud() {
    const active = this.players[this.currentTurn];
    if (!active) return;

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
        if (pl.goldenRoll !== null) badges += `<span title="Dadu Emas: ${pl.goldenRoll}">🎯${pl.goldenRoll}</span>`;
        badgeEl.innerHTML = badges;
      }
    });

    this.dom.dockAvatar.textContent = active.avatar;
    this.dom.dockAvatar.style.background = active.color;
    this.dom.dockName.textContent = active.name;
    const doubleActive = active.turboActive || this.activeChaosEvent?.id === 'double_fever';
    this.dom.dicePreview2.classList.toggle('hidden', !doubleActive);

    const canAct = this._canLocalHumanAct();
    this.dom.btnRoll.disabled = !canAct;
    const label = this.dom.btnRoll.querySelector('.btn-roll-text');
    if (active.isBot) {
      label.textContent = 'GILIRAN BOT...';
    } else if (this.isBusy || this._awaitingHost) {
      label.textContent = 'BERJALAN...';
    } else if (this.net.isOnline && active.id !== this.myPlayerId) {
      label.textContent = `GILIRAN ${active.name.toUpperCase()}`;
    } else if (active.goldenRoll !== null) {
      label.textContent = `LEMPAR ANGKA ${active.goldenRoll}!`;
    } else if (doubleActive) {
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

  async _playSkillCutscene(caster, skill, subtitle, focusWorldPos, on3DAction) {
    const sid = this.sessionId;
    sound.playSkillCutscene();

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

    await waitSkippable(540);
    if (sid !== this.sessionId) return;

    if (on3DAction) {
      await on3DAction();
    }
    if (sid !== this.sessionId) return;

    await waitSkippable(420);
    if (sid !== this.sessionId) return;

    this.dom.cutsceneOverlay.classList.add('leaving');
    this.board.endCutscene();
    await wait(240);
    if (sid !== this.sessionId) return;
    document.body.classList.remove('cutscene-active');
    this.dom.cutsceneOverlay.classList.add('hidden');
    this.dom.cutsceneOverlay.classList.remove('leaving');
  }

  async activateSkill(casterIdx, cardIndex, targetIdx = null, extra = null) {
    if (!this.isPlaying || this.isBusy) return;
    const sid = this.sessionId;
    const caster = this.players[casterIdx];
    const skillId = caster?.skills[cardIndex];
    const skill = SKILLS[skillId];
    if (!caster || !skill) return;

    this.isBusy = true;
    this._stopTurnTimer();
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
    } else if (skillId === 'golden') {
      const chosen = Math.max(1, Math.min(6, Number(extra) || 6));
      caster.goldenRoll = chosen;
      await this._playSkillCutscene(
        caster,
        skill,
        `${caster.name} mengunci dadu di angka ${chosen}!`,
        casterPawn.root.position,
        () => this.pawns.animateGoldenActivate(casterIdx)
      );
      if (sid !== this.sessionId) return;
      this._showStatus(`🎯 Dadu Emas aktif! Lemparan berikutnya pasti angka ${chosen}!`, 'bonus', skill.color);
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
    } else if (skillId === 'gust') {
      const target = this.players[targetIdx];
      const targetPawn = this.pawns.getPawn(targetIdx);
      if (target && targetPawn && target.pos > 1) {
        const stepsBack = Math.min(3, target.pos - 1);
        const backSeq = [];
        for (let s = 1; s <= stepsBack; s++) {
          backSeq.push(target.pos - s);
        }
        const destTile = backSeq[backSeq.length - 1];
        await this._playSkillCutscene(
          caster,
          skill,
          `${target.name} terdorong mundur ${stepsBack} petak!`,
          targetPawn.root.position,
          () => this.pawns.animateGustPush(targetIdx, backSeq)
        );
        if (sid !== this.sessionId) return;
        target.pos = destTile;
        this.pawns.showEmote(targetIdx, '😱');
        this._syncHud();
        this._showStatus(`🌪️ ${target.name} terdorong angin ke petak ${destTile}!`, 'skill', skill.color);

        // Tactical trap! Pushing an opponent directly onto a Snake Head triggers it!
        const trapSnake = this.snakeMap.get(destTile);
        if (trapSnake && this.activeChaosEvent?.id !== 'sleepy_snakes') {
          target.stats.snakes++;
          await wait(240);
          if (sid !== this.sessionId) return;
          if (target.shielded) {
            this.pawns.showEmote(targetIdx, '😎');
            this._showStatus(`🛡️ Perisai ${target.name} menahan jebakan ular!`, 'skill', '#0ea5e9');
            await this.pawns.animateShieldBlock(targetIdx, trapSnake.from);
            if (sid !== this.sessionId) return;
            target.shielded = false;
          } else {
            this.pawns.showEmote(casterIdx, '😂');
            this._showStatus(`🐍 Jebakan sempurna! ${target.name} turun ular ${trapSnake.from} → ${trapSnake.to}!`, 'snake', '#ef4444');
            await this.pawns.slideDownSnake(targetIdx, trapSnake.from);
            if (sid !== this.sessionId) return;
            target.pos = trapSnake.to;
          }
        }
      }
    } else if (skillId === 'trap') {
      const tileNum = Math.max(2, Math.min(this.maxTile - 1, Number(extra) || 5));
      const worldPt = tileToWorld(tileNum);
      await this._playSkillCutscene(
        caster,
        skill,
        `${caster.name} memasang kulit pisang di Petak ${tileNum}!`,
        worldPt,
        async () => {
          sound.playTrapPlant();
          this.traps.set(tileNum, {
            ownerId: casterIdx,
            ownerName: caster.name,
            ownerColorHex: caster.hex,
          });
          this.board.placeTrap3D(tileNum, caster.hex);
          await wait(360);
        }
      );
      if (sid !== this.sessionId) return;
      this.pawns.showEmote(casterIdx, '😎');
      this._showStatus(`🍌 ${caster.name} memasang Jebakan Pisang di Petak ${tileNum}!`, 'skill', skill.color);
    }

    if (sid !== this.sessionId) return;
    this.isBusy = false;
    this.board.setFollowTarget(null);
    this._syncHud();
    // Restart turn timer cleanly after casting a skill so player still has time to roll
    this._startTurnTimer(sid);
  }

  /**
   * Global Chaos Round Event Cutscene & Execution (synced across Online Host & Guests!)
   */
  async _executeChaosEvent(eventId, bonusSkills = []) {
    const ev = CHAOS_EVENTS[eventId];
    if (!ev || !this.isPlaying) return;
    const sid = this.sessionId;
    this.isBusy = true;
    this._syncHud();

    sound.playChaosEvent();
    const fakeCaster = { name: `RONDE ${this.roundNumber}`, avatar: '⚡' };
    await this._playSkillCutscene(
      fakeCaster,
      ev,
      ev.desc,
      null,
      async () => {
        if (eventId === 'sleepy_snakes') {
          this.activeChaosEvent = { id: 'sleepy_snakes', roundsLeft: ev.durationRounds };
          this.board.setSnakesSleeping(true);
          this._syncChaosPill();
          await wait(450);
        } else if (eventId === 'double_fever') {
          this.activeChaosEvent = { id: 'double_fever', roundsLeft: ev.durationRounds };
          this._syncChaosPill();
          await wait(450);
        } else if (eventId === 'mystery_rain') {
          this.board.respawnAllMysteryBoxes();
          sound.playMysteryPickup();
          this.players.forEach((pl, idx) => {
            const skId = bonusSkills[idx] || rollRandomSkillId(pl.avatar === '🦊');
            const maxHand = pl.avatar === '🐙' ? 3 : 2;
            if (pl.skills.length >= maxHand) pl.skills.shift();
            pl.skills.push(skId);
            this.pawns.showEmote(idx, '✨');
          });
          await wait(500);
        } else if (eventId === 'tailwind') {
          sound.playGust();
          const moves = [];
          this.players.forEach((pl, idx) => {
            if (pl.pos > 0 && pl.pos < this.maxTile - 2) {
              const seq = [pl.pos + 1, pl.pos + 2];
              pl.pos = pl.pos + 2;
              moves.push(this.pawns.walkPath(idx, seq));
              this.pawns.showEmote(idx, '🔥');
            }
          });
          if (moves.length > 0) {
            await Promise.all(moves);
          } else {
            await wait(400);
          }
        }
      }
    );

    if (sid !== this.sessionId) return;
    this._showStatus(`${ev.icon} Event Ronde: ${ev.name}!`, 'bonus', ev.color);
    this.isBusy = false;
    this._syncHud();
  }

  _chooseBotSkill(bot) {
    if (!this.rules.skills || bot.usedSkillThisTurn || bot.skills.length === 0) return null;

    for (let i = 0; i < bot.skills.length; i++) {
      const id = bot.skills[i];
      if (!this._isSkillUsable(bot, id).ok) continue;

      if (id === 'golden') {
        // Smartly pick exact win, ladder, or highest safe number!
        let bestNum = 6;
        let bestScore = -999;
        for (let n = 1; n <= 6; n++) {
          const dest = bot.pos + n;
          if (dest === this.maxTile) {
            bestNum = n;
            break;
          }
          if (dest > this.maxTile) continue;
          let score = n * 2;
          const lad = this.ladderMap.get(dest);
          if (lad) score += (lad.to - dest) * 5;
          if (this.snakeMap.has(dest)) score -= 80;
          if (this.mysterySet.has(dest)) score += 12;
          if (score > bestScore) {
            bestScore = score;
            bestNum = n;
          }
        }
        return { cardIndex: i, targetId: null, extra: bestNum };
      } else if (id === 'trap') {
        // Smartly plant banana trap 2..5 tiles ahead of the leading opponent!
        const leadOpp = this.players
          .filter((p) => p.id !== bot.id)
          .sort((a, b) => b.pos - a.pos)[0];
        if (leadOpp) {
          for (const offset of [3, 4, 2, 5, 6]) {
            const candidate = leadOpp.pos + offset;
            if (candidate >= 2 && candidate < this.maxTile && !this.traps.has(candidate)) {
              return { cardIndex: i, targetId: null, extra: candidate };
            }
          }
        }
      } else if (id === 'gust') {
        const opps = this._getValidTargets(bot.id, 'gust');
        const snakeVictim = opps.find((o) => this.snakeMap.has(Math.max(1, o.pos - 3)));
        if (snakeVictim) return { cardIndex: i, targetId: snakeVictim.id, extra: null };
        const leader = opps.sort((a, b) => b.pos - a.pos)[0];
        if (leader && leader.pos >= Math.round(this.maxTile * 0.14)) {
          return { cardIndex: i, targetId: leader.id, extra: null };
        }
      } else if (id === 'swap') {
        const bestOpp = this._getValidTargets(bot.id, 'swap').sort((a, b) => b.pos - a.pos)[0];
        const minGap = this.maxTile <= 50 ? 5 : 8;
        if (bestOpp && bestOpp.pos - bot.pos >= minGap) {
          return { cardIndex: i, targetId: bestOpp.id, extra: null };
        }
      } else if (id === 'freeze') {
        const leadOpp = this._getValidTargets(bot.id, 'freeze').sort((a, b) => b.pos - a.pos)[0];
        if (leadOpp && (leadOpp.pos >= Math.round(this.maxTile * 0.15) || Math.random() < 0.45)) {
          return { cardIndex: i, targetId: leadOpp.id, extra: null };
        }
      } else if (id === 'turbo') {
        if (bot.pos <= this.maxTile - 11) {
          return { cardIndex: i, targetId: null, extra: null };
        }
      } else if (id === 'shield') {
        if (!bot.shielded && (bot.pos >= Math.round(this.maxTile * 0.12) || Math.random() < 0.55)) {
          return { cardIndex: i, targetId: null, extra: null };
        }
      }
    }
    return null;
  }

  async _runHostBotTurn(sid) {
    const active = this.players[this.currentTurn];
    if (!active || !active.isBot) return;
    this._showStatus(`Giliran ${active.name}...`);
    await wait(600);
    if (sid !== this.sessionId || !this.isPlaying) return;

    const botPick = this._chooseBotSkill(active);
    if (botPick) {
      await this._hostTriggerSkill(this.currentTurn, botPick.cardIndex, botPick.targetId, botPick.extra ?? null);
      if (sid !== this.sessionId || !this.isPlaying) return;
      await wait(380);
      if (sid !== this.sessionId || !this.isPlaying) return;
    }

    this._hostTriggerRoll();
  }

  async _prepareTurn(sid) {
    if (sid !== this.sessionId || !this.isPlaying) return;
    const active = this.players[this.currentTurn];
    active.usedSkillThisTurn = false;
    this._syncHud();

    this.board.setFollowTarget(null);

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
      // Only Host (or Offline) drives Bot AI; Guests wait for EXEC_SKILL / EXEC_ROLL
      if (!this.net.isGuest) {
        this._runHostBotTurn(sid);
      } else {
        this._showStatus(`Giliran ${active.name}...`);
      }
    } else if (this.net.isOnline && active.id !== this.myPlayerId) {
      this._showStatus(`Menunggu ${active.name} mengocok dadu...`);
      this._startTurnTimer(sid);
    } else {
      const hasSkill = this.rules.skills && active.skills.length > 0;
      this._showStatus(
        hasSkill
          ? `Giliran ${active.name} — Pakai skill atau kocok dadu!`
          : `Giliran ${active.name} — Kocok dadu!`
      );
      this._startTurnTimer(sid);
    }
  }

  async _executeRoll(roll1, roll2 = null, preRolledMysterySkill = null) {
    if (!this.isPlaying || this.isBusy) return;
    const sid = this.sessionId;
    this.isBusy = true;
    this._stopTurnTimer();
    this.dom.targetPicker.classList.add('hidden');
    const player = this.players[this.currentTurn];
    const isTurbo = roll2 !== null;
    const usedGolden = player.goldenRoll !== null;
    let totalRoll = isTurbo ? roll1 + roll2 : roll1;

    player.stats.rolls++;
    if (roll1 === 6 || roll2 === 6) player.stats.sixes++;
    this._syncHud();

    this._showStatus(
      usedGolden
        ? `🎯 ${player.name} melempar Dadu Emas (${roll1})!`
        : isTurbo
        ? `⚡ ${player.name} mengocok 2 DADU sekaligus!`
        : `${player.name} mengocok dadu...`,
      isTurbo || usedGolden ? 'bonus' : ''
    );
    sound.playDiceRoll();

    this.dom.dicePreview.classList.add('rolling');
    if (isTurbo) {
      this.dom.dicePreview2.classList.remove('hidden');
      this.dom.dicePreview2.classList.add('rolling');
    }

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

    // Character Roll Passives (Panda, Lion, Rabbit)
    let passiveNote = '';
    if (player.avatar === '🐼' && !isTurbo && !usedGolden && roll1 === 1) {
      totalRoll = 2;
      passiveNote = '🐼 Pasif Anti-Sial! Dadu 1 → 2 langkah!';
    } else if (player.avatar === '🦁' && roll1 === 6 && player.pos < this.maxTile - 10) {
      totalRoll += 1;
      passiveNote = `🦁 Pasif Semangat Raja! Bonus +1 (total ${totalRoll})!`;
    } else if (player.avatar === '🐰' && player.stats.rolls % 3 === 0 && player.pos + totalRoll < this.maxTile) {
      totalRoll += 1;
      passiveNote = `🐰 Pasif Kaki Cepat! Bonus +1 (total ${totalRoll})!`;
    }

    if (passiveNote) {
      sound.playPassiveTrigger();
      this.pawns.showEmote(this.currentTurn, '✨');
      this._showStatus(passiveNote, 'skill', player.color);
    } else {
      this._showStatus(
        usedGolden
          ? `🎯 Dadu Emas tepat mendarat di angka ${roll1}!`
          : isTurbo
          ? `⚡ ${player.name} dapat ${roll1} + ${roll2} = ${totalRoll} langkah!`
          : `${player.name} dapat angka ${roll1}!`,
        isTurbo || usedGolden ? 'bonus' : ''
      );
    }
    await wait(passiveNote ? 420 : 280);
    if (sid !== this.sessionId) return;

    if (isTurbo || usedGolden) {
      player.turboActive = false;
      player.goldenRoll = null;
      this.pawns.getPawn(this.currentTurn)?.setTurbo(false);
    }

    const maxTile = this.maxTile;
    const sequence = [];
    const startTile = player.pos;
    if (startTile + totalRoll <= maxTile) {
      for (let t = startTile + 1; t <= startTile + totalRoll; t++) {
        sequence.push(t);
      }
    } else if (this.rules.exactFinish) {
      for (let t = startTile + 1; t <= maxTile; t++) {
        sequence.push(t);
      }
      const overshoot = startTile + totalRoll - maxTile;
      for (let i = 1; i <= overshoot; i++) {
        sequence.push(maxTile - i);
      }
    } else {
      for (let t = startTile + 1; t <= maxTile; t++) {
        sequence.push(t);
      }
    }

    // 1. Walk animation
    await this.pawns.walkPath(this.currentTurn, sequence);
    if (sid !== this.sessionId) return;

    this.board.hideSecondDice();
    let landed = sequence[sequence.length - 1];
    player.pos = landed;
    this._syncHud();

    // 1.5. Check 3D Banana Peel Trap (triggers on opponents!)
    const bananaTrap = this.traps.get(landed);
    if (bananaTrap && bananaTrap.ownerId !== player.id) {
      this.traps.delete(landed);
      this.board.removeTrap3D(landed, true);
      const stepsBack = Math.min(3, Math.max(1, landed - 1));
      const backSeq = [];
      for (let s = 1; s <= stepsBack; s++) {
        backSeq.push(Math.max(1, landed - s));
      }
      this.pawns.showEmote(this.currentTurn, '😵');
      this.pawns.showEmote(bananaTrap.ownerId, '😂');
      this._showStatus(
        `🍌 Ops! ${player.name} terpeleset jebakan ${bananaTrap.ownerName} (-${stepsBack} petak)!`,
        'snake',
        '#eab308'
      );
      await wait(180);
      if (sid !== this.sessionId) return;
      await this.pawns.animateBananaSlip(this.currentTurn, backSeq);
      if (sid !== this.sessionId) return;
      landed = backSeq[backSeq.length - 1];
      player.pos = landed;
      this._syncHud();
    }

    // 2. Ladder (+ Frog Passive!)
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

      // Passive: Frog jumps +1 extra tile after climbing a ladder!
      if (player.avatar === '🐸' && landed < maxTile) {
        sound.playPassiveTrigger();
        this._showStatus(`🐸 Pasif Lompat Ekstra! ${player.name} +1 petak!`, 'ladder', '#10b981');
        await this.pawns.walkPath(this.currentTurn, [landed + 1]);
        if (sid !== this.sessionId) return;
        landed += 1;
        player.pos = landed;
        this._syncHud();
      }
    }

    // 3. Snake (+ Sleepy Snakes Chaos Event + Shield + Cat Passive!)
    const snake = this.snakeMap.get(landed);
    if (snake) {
      if (this.activeChaosEvent?.id === 'sleepy_snakes') {
        this.pawns.showEmote(this.currentTurn, '😎');
        this._showStatus(`💤 Ular sedang tidur! ${player.name} lewat dengan aman!`, 'skill', '#6366f1');
        await wait(420);
        if (sid !== this.sessionId) return;
      } else {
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

          // Passive: Cat lands on its feet and recovers +2 tiles!
          if (player.avatar === '🐱' && landed + 2 < snake.from) {
            sound.playPassiveTrigger();
            this.pawns.showEmote(this.currentTurn, '😎');
            this._showStatus(`🐱 Pasif Jatuh Manis! ${player.name} pulih +2 petak!`, 'skill', '#f59e0b');
            await this.pawns.walkPath(this.currentTurn, [landed + 1, landed + 2]);
            if (sid !== this.sessionId) return;
            landed += 2;
            player.pos = landed;
            this._syncHud();
          }
        }
      }
    }

    // Passive: Dog gets +1 cheerful hop when landing on the same tile as another player!
    if (player.avatar === '🐶' && landed > 0 && landed < maxTile) {
      const sharesTile = this.players.some((p) => p.id !== player.id && p.pos === landed);
      if (sharesTile) {
        sound.playPassiveTrigger();
        this.pawns.showEmote(this.currentTurn, '🔥');
        this._showStatus(`🐶 Pasif Salip Cepat! ${player.name} +1 petak!`, 'skill', '#d97706');
        await this.pawns.walkPath(this.currentTurn, [landed + 1]);
        if (sid !== this.sessionId) return;
        landed += 1;
        player.pos = landed;
        this._syncHud();
      }
    }

    // 4. Mystery '?' Tile (+ Octopus 3-card capacity passive!)
    if (this.rules.skills && this.mysterySet.has(landed)) {
      player.stats.mysteryPicked++;
      this.board.collectMysteryBox(landed);
      sound.playMysteryPickup();
      const newSkillId = preRolledMysterySkill || rollRandomSkillId(player.avatar === '🦊');
      const sk = SKILLS[newSkillId];
      const maxHand = player.avatar === '🐙' ? 3 : 2;
      if (player.skills.length >= maxHand) {
        player.skills.shift();
      }
      player.skills.push(newSkillId);
      this._showStatus(`✨ ${player.name} dapat skill: ${sk.icon} ${sk.name}!`, 'skill', sk.color);
      this._syncHud();
      await wait(650);
      if (sid !== this.sessionId) return;
    }

    // 5. Victory
    if (player.pos === maxTile) {
      this._handleVictory(player);
      return;
    }

    // 6. Bonus roll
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

    await wait(280);
    if (sid !== this.sessionId) return;
    const nextTurn = (this.currentTurn + 1) % this.players.length;
    this.currentTurn = nextTurn;
    this.isBusy = false;

    // New full round started! Tick active Chaos Event & check for a fresh Chaos Round
    if (nextTurn === 0) {
      this.roundNumber++;
      if (this.activeChaosEvent) {
        this.activeChaosEvent.roundsLeft--;
        if (this.activeChaosEvent.roundsLeft <= 0) {
          if (this.activeChaosEvent.id === 'sleepy_snakes') {
            this.board.setSnakesSleeping(false);
          }
          this.activeChaosEvent = null;
          this._syncChaosPill();
        }
      }

      const chaosInterval = this.boardMode === 'quick' ? 3 : 4;
      if (this.rules.skills && !this.net.isGuest && (this.roundNumber - 1) % chaosInterval === 0) {
        const eventId = rollRandomChaosEventId();
        const bonusSkills = this.players.map((p) => rollRandomSkillId(p.avatar === '🦊'));
        if (this.net.isHost) {
          this.net.broadcast({ type: 'EXEC_CHAOS', eventId, bonusSkills });
        }
        await this._executeChaosEvent(eventId, bonusSkills);
        if (sid !== this.sessionId || !this.isPlaying) return;
      }
    }

    this._prepareTurn(sid);
  }

  // Convenience alias for deterministic testing
  handleRoll(forcedRoll = null, forcedRoll2 = null) {
    return this.requestRoll(forcedRoll, forcedRoll2);
  }

  _handleVictory(winner) {
    this.isPlaying = false;
    this.isBusy = false;
    this._stopTurnTimer();
    sound.stopBgm();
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

      // Adjust victory action buttons for Online Guest vs Host/Local
      if (this.net.isGuest) {
        this.dom.btnPlayAgain.classList.add('hidden');
        this.dom.btnBackLobby.textContent = 'KELUAR ROOM';
      } else {
        this.dom.btnPlayAgain.classList.remove('hidden');
        this.dom.btnBackLobby.textContent = this.net.isHost ? 'KEMBALI KE ROOM' : 'UBAH PEMAIN';
      }

      this.dom.victoryOverlay.classList.remove('hidden');
    }, 850);
  }
}

const game = new SnakesAndLaddersGame();
window.__game = game;
