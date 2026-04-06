/* eslint-disable no-console */
const os = require('os');
const { spawn } = require('child_process');

function isPrivateIpv4(ip) {
  if (!ip || typeof ip !== 'string') {
    return false;
  }

  if (ip.startsWith('10.')) {
    return true;
  }
  if (ip.startsWith('192.168.')) {
    return true;
  }
  if (ip.startsWith('172.')) {
    const second = Number(ip.split('.')[1]);
    return second >= 16 && second <= 31;
  }

  return false;
}

function isLinkLocal(ip) {
  return ip.startsWith('169.254.');
}

function scoreInterface(name) {
  const normalized = name.toLowerCase();
  if (normalized.includes('wi-fi') || normalized.includes('wifi') || normalized.includes('wlan')) {
    return 100;
  }
  if (normalized.includes('ethernet') || normalized.includes('eth')) {
    return 80;
  }
  return 10;
}

function detectLanIp() {
  const nets = os.networkInterfaces();
  const candidates = [];

  for (const [name, addresses] of Object.entries(nets)) {
    for (const entry of addresses || []) {
      if (entry.family !== 'IPv4' || entry.internal) {
        continue;
      }
      if (!isPrivateIpv4(entry.address) || isLinkLocal(entry.address)) {
        continue;
      }
      candidates.push({
        name,
        address: entry.address,
        score: scoreInterface(name),
      });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.address ?? null;
}

const lanIp = detectLanIp();
if (!lanIp) {
  console.error('[start-go-lan] No private LAN IPv4 detected. Connect to Wi-Fi/Ethernet and retry.');
  process.exit(1);
}

const env = {
  ...process.env,
  REACT_NATIVE_PACKAGER_HOSTNAME: lanIp,
};

const userArgs = process.argv.slice(2);
const args = ['expo', 'start', '--clear', '--go', '--host', 'lan', ...userArgs];
const command = process.platform === 'win32' ? 'npx' : 'npx';

console.log(`[start-go-lan] Using LAN host ${lanIp}`);

const child = spawn(command, args, {
  stdio: 'inherit',
  env,
  shell: process.platform === 'win32',
});

child.on('close', (code) => {
  process.exit(code ?? 1);
});
