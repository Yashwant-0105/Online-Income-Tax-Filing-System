/**
 * Unified Development Launcher (Backend + Frontend Vite Dev Server)
 * -----------------------------------------------------------------
 * Runs both backend (port 5000) and frontend (port 5173) from a single command.
 */

const { spawn } = require('child_process');
const path = require('path');

const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const backend = spawn(process.execPath, [path.join(__dirname, 'backend', 'server.js')], {
  stdio: 'inherit',
  cwd: __dirname,
});

const frontend = spawn(npmCmd, ['--prefix', 'frontend', 'run', 'dev'], {
  stdio: 'inherit',
  cwd: __dirname,
  shell: process.platform === 'win32',
});

function shutdown() {
  backend.kill();
  frontend.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

backend.on('exit', (code) => {
  if (code !== 0 && code !== null) {
    console.error(`Backend exited with code ${code}`);
    frontend.kill();
    process.exit(code);
  }
});
