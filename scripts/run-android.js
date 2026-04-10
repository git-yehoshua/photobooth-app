/* global __dirname */

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const projectRoot = path.resolve(__dirname, '..');

function resolveShortWindowsPath(rootPath) {
  if (process.platform !== 'win32') {
    return rootPath;
  }

  const candidates = ['C:\\pb', 'C:\\pb-app'];

  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        const candidateRealPath = fs.realpathSync.native(candidate);
        const projectRealPath = fs.realpathSync.native(rootPath);

        if (candidateRealPath.toLowerCase() === projectRealPath.toLowerCase()) {
          return candidate;
        }

        continue;
      }

      fs.symlinkSync(rootPath, candidate, 'junction');
      return candidate;
    } catch {
      continue;
    }
  }

  return rootPath;
}

function getExpoCommand() {
  return process.platform === 'win32' ? 'npx.cmd' : 'npx';
}

function quoteArg(value) {
  if (/^[A-Za-z0-9_./:\\-]+$/.test(value)) {
    return value;
  }

  return `"${value.replace(/"/g, '\\"')}"`;
}

function main() {
  const workingDirectory = resolveShortWindowsPath(projectRoot);
  const forwardedArgs = process.argv.slice(2);
  const command = getExpoCommand();
  const args = ['expo', 'run:android', ...forwardedArgs];

  if (workingDirectory !== projectRoot) {
    console.warn(`Using short Windows build path: ${workingDirectory}`);
  }

  const child =
    process.platform === 'win32'
      ? spawn([command, ...args].map(quoteArg).join(' '), {
          cwd: workingDirectory,
          env: process.env,
          stdio: 'inherit',
          shell: true,
        })
      : spawn(command, args, {
          cwd: workingDirectory,
          env: process.env,
          stdio: 'inherit',
          shell: false,
        });

  child.on('exit', (code, signal) => {
    if (signal) {
      process.kill(process.pid, signal);
      return;
    }

    process.exit(code ?? 1);
  });

  child.on('error', (error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}

main();
