// Lightweight Host-Authoritative WebRTC Multiplayer Manager using PeerJS (GitHub Pages compatible)
const ROOM_PREFIX = 'ulartangga3d-room-';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const PEER_CONFIG = {
  debug: 0,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
    ],
  },
};

export function generateRoomCode(len = 4) {
  let code = '';
  for (let i = 0; i < len; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

export class NetworkManager {
  constructor() {
    this.peer = null;
    this.role = null; // 'host' | 'guest' | null
    this.roomCode = null;
    this.myPeerId = null;

    // Host maintains map of guest peerId -> DataConnection
    this.guestConns = new Map();
    // Guest maintains single DataConnection to host
    this.hostConn = null;

    // Event callbacks
    this.onStatus = null;       // (state, text)
    this.onMessage = null;      // (msg, fromPeerId)
    this.onPeerConnected = null; // (peerId)
    this.onPeerLeft = null;     // (peerId)
  }

  get isOnline() {
    return this.role !== null;
  }

  get isHost() {
    return this.role === 'host';
  }

  get isGuest() {
    return this.role === 'guest';
  }

  _ensurePeerJS() {
    if (typeof window.Peer === 'undefined') {
      throw new Error('Library PeerJS belum termuat. Periksa koneksi internet Anda.');
    }
  }

  /**
   * Create a new WebRTC room as Host with a 4-char code.
   */
  createRoom(customCode = null) {
    this.disconnect();
    this._ensurePeerJS();

    const code = (customCode || generateRoomCode(4)).toUpperCase();
    const peerId = `${ROOM_PREFIX}${code}`;

    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          this.disconnect();
          reject(new Error('Waktu habis saat membuat room. Coba lagi.'));
        }
      }, 12000);

      const peer = new window.Peer(peerId, PEER_CONFIG);
      this.peer = peer;
      this.role = 'host';
      this.roomCode = code;

      peer.on('open', (id) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.myPeerId = id;
        this.onStatus?.('connected', `Room ${code} aktif`);
        resolve({ roomCode: code, peerId: id });
      });

      peer.on('connection', (conn) => {
        this._attachHostGuestConn(conn);
      });

      peer.on('error', (err) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          this.disconnect();
          if (err?.type === 'unavailable-id' && !customCode) {
            // Rare collision: retry with a fresh random code
            this.createRoom().then(resolve).catch(reject);
            return;
          }
          reject(new Error(err?.message || 'Gagal terhubung ke server signaling.'));
        } else {
          this.onStatus?.('error', 'Koneksi room mengalami gangguan');
        }
      });

      peer.on('disconnected', () => {
        if (this.peer && !this.peer.destroyed) {
          this.peer.reconnect();
        }
      });
    });
  }

  _attachHostGuestConn(conn) {
    conn.on('open', () => {
      this.guestConns.set(conn.peer, conn);
      this.onPeerConnected?.(conn.peer);
    });

    conn.on('data', (data) => {
      if (data && typeof data === 'object') {
        this.onMessage?.(data, conn.peer);
      }
    });

    const handleClose = () => {
      if (this.guestConns.has(conn.peer)) {
        this.guestConns.delete(conn.peer);
        this.onPeerLeft?.(conn.peer);
      }
    };
    conn.on('close', handleClose);
    conn.on('error', handleClose);
  }

  /**
   * Join an existing WebRTC room as Guest by 4-char code.
   */
  joinRoom(rawCode) {
    this.disconnect();
    this._ensurePeerJS();

    const code = String(rawCode || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    if (code.length < 4) {
      return Promise.reject(new Error('Masukkan kode room 4 karakter.'));
    }

    const hostPeerId = `${ROOM_PREFIX}${code}`;

    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          this.disconnect();
          reject(new Error(`Room "${code}" tidak ditemukan atau tidak merespons.`));
        }
      }, 12000);

      const peer = new window.Peer(undefined, PEER_CONFIG);
      this.peer = peer;
      this.role = 'guest';
      this.roomCode = code;

      peer.on('open', (id) => {
        this.myPeerId = id;
        const conn = peer.connect(hostPeerId, { reliable: true });
        this.hostConn = conn;

        conn.on('open', () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          this.onStatus?.('connected', `Terhubung ke Room ${code}`);
          resolve({ roomCode: code, peerId: id });
        });

        conn.on('data', (data) => {
          if (data && typeof data === 'object') {
            this.onMessage?.(data, hostPeerId);
          }
        });

        const handleDisconnect = () => {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            this.disconnect();
            reject(new Error(`Gagal masuk ke Room "${code}".`));
            return;
          }
          if (this.hostConn) {
            this.hostConn = null;
            this.onPeerLeft?.(hostPeerId);
          }
        };

        conn.on('close', handleDisconnect);
        conn.on('error', handleDisconnect);
      });

      peer.on('error', (err) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          this.disconnect();
          if (err?.type === 'peer-unavailable') {
            reject(new Error(`Room "${code}" tidak ditemukan. Cek kode dari Host.`));
          } else {
            reject(new Error(err?.message || 'Gagal menghubungkan ke room.'));
          }
        }
      });
    });
  }

  /**
   * Send message to a specific peer (Host -> Guest) or to Host (Guest -> Host).
   */
  sendTo(peerId, payload) {
    if (this.isHost) {
      const conn = this.guestConns.get(peerId);
      if (conn && conn.open) conn.send(payload);
    } else if (this.isGuest && this.hostConn && this.hostConn.open) {
      this.hostConn.send(payload);
    }
  }

  /**
   * Guest sends payload to Host.
   */
  sendToHost(payload) {
    if (this.isGuest && this.hostConn && this.hostConn.open) {
      this.hostConn.send(payload);
    }
  }

  /**
   * Host broadcasts payload to all connected Guests (optionally excluding one peerId).
   */
  broadcast(payload, excludePeerId = null) {
    if (!this.isHost) return;
    this.guestConns.forEach((conn, peerId) => {
      if (peerId !== excludePeerId && conn.open) {
        conn.send(payload);
      }
    });
  }

  getShareUrl() {
    const url = new URL(window.location.href);
    url.searchParams.set('room', this.roomCode || '');
    return url.toString();
  }

  disconnect() {
    this.guestConns.forEach((c) => {
      try { c.close(); } catch (_) {}
    });
    this.guestConns.clear();
    if (this.hostConn) {
      try { this.hostConn.close(); } catch (_) {}
      this.hostConn = null;
    }
    if (this.peer) {
      try { this.peer.destroy(); } catch (_) {}
      this.peer = null;
    }
    this.role = null;
    this.roomCode = null;
    this.myPeerId = null;
  }
}
