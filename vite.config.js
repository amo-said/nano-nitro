import { defineConfig } from 'vite';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));

// Phones can't open "localhost" on the laptop, so find the laptop's Wi-Fi/LAN address
// for the QR code. Virtual adapters (VPN, Hyper-V, WSL, Docker…) are tried last.
function lanAddresses() {
  const found = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family === 'IPv4' && !a.internal) found.push({ name, ip: a.address });
    }
  }
  const score = ({ name, ip }) =>
    (/vethernet|virtual|vmware|vbox|hyper-v|wsl|docker|vpn|tailscale|zerotier|loopback/i.test(name) ? 10 : 0) +
    (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : ip.startsWith('172.') ? 2 : 3);
  return found.sort((a, b) => score(a) - score(b)).map((f) => f.ip);
}

export default defineConfig(({ command }) => ({
  base: './',
  server: { host: true, port: 5173 },
  define: {
    __LAN_IPS__: JSON.stringify(command === 'serve' ? lanAddresses() : []),
  },
  build: {
    // Older TV web engines (e.g. Fire OS 6 on the first Fire TV Stick 4K) need older JavaScript syntax
    target: ['es2020', 'chrome80'],
    rollupOptions: {
      input: {
        main: root + 'index.html',
        controller: root + 'controller.html',
      },
    },
  },
}));
