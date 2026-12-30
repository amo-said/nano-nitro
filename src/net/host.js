import Peer from 'peerjs';

// Phones connect straight to the game screen (WebRTC, peer to peer).
// The public PeerJS server is only used to introduce them to each other.
export const PEER_PREFIX = 'pocketrockets-';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export class HostNet {
  constructor() {
    this.handlers = {};
    this.conns = new Map(); // clientId -> DataConnection
    this.peer = null;
    this.code = null;
  }

  on(event, fn) { this.handlers[event] = fn; }
  emit(event, ...args) { this.handlers[event]?.(...args); }

  /** Opens a room and resolves with its 4-letter code. */
  start() {
    return new Promise((resolve, reject) => {
      const open = (attempt) => {
        const code = Array.from({ length: 4 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('');
        const peer = new Peer(PEER_PREFIX + code, { debug: 1 });
        peer.on('open', () => {
          this.peer = peer;
          this.code = code;
          resolve(code);
        });
        peer.on('error', (err) => {
          if (!this.peer && err.type === 'unavailable-id' && attempt < 5) {
            peer.destroy();
            open(attempt + 1);
          } else if (!this.peer) {
            reject(err);
          } else {
            this.emit('error', err);
          }
        });
        peer.on('connection', (conn) => this.accept(conn));
        // Losing the matchmaking server doesn't drop connected phones; reconnect so new ones can join.
        peer.on('disconnected', () => { if (!peer.destroyed) setTimeout(() => peer.reconnect(), 1000); });
      };
      open(0);
    });
  }

  accept(conn) {
    let clientId = null;
    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.t === 'hello' && typeof msg.id === 'string') {
        clientId = msg.id.slice(0, 40);
        const old = this.conns.get(clientId);
        if (old && old !== conn) old.close();
        this.conns.set(clientId, conn);
        this.emit('join', clientId, String(msg.name || '').slice(0, 10));
      } else if (clientId) {
        this.emit('message', clientId, msg);
      }
    });
    conn.on('close', () => {
      if (clientId && this.conns.get(clientId) === conn) {
        this.conns.delete(clientId);
        this.emit('leave', clientId);
      }
    });
    conn.on('error', () => {});
  }

  send(clientId, msg) {
    const c = this.conns.get(clientId);
    if (c && c.open) c.send(msg);
  }

  kick(clientId) {
    this.conns.get(clientId)?.close();
    this.conns.delete(clientId);
  }
}
