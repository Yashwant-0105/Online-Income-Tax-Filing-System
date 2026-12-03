/**
 * Unified Single-Command Launcher for TaxEase (Backend + Connected Frontend)
 * -------------------------------------------------------------------------
 * Starts Express API + serves the built React frontend on http://localhost:5000,
 * and opens the application in Chrome (or the default system browser).
 * Set NO_OPEN=1 to start the server without opening a browser window.
 */

const fs = require('fs');
const path = require('path');
const { execSync, spawn } = require('child_process');
const { startServer } = require('./backend/server');

function openBrowser(url) {
  if (process.env.NO_OPEN === '1') return;

  try {
    if (process.platform === 'win32') {
      // Try Chrome first; fall back to default Windows browser via cmd start
      const chromePaths = [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
      ];
      const chromeExe = chromePaths.find((p) => p && fs.existsSync(p));
      if (chromeExe) {
        const child = spawn(chromeExe, [url], { detached: true, stdio: 'ignore' });
        child.unref();
      } else {
        const child = spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' });
        child.unref();
      }
    } else if (process.platform === 'darwin') {
      const child = spawn('open', [url], { detached: true, stdio: 'ignore' });
      child.unref();
    } else {
      const child = spawn('xdg-open', [url], { detached: true, stdio: 'ignore' });
      child.unref();
    }
  } catch {
    // Non-fatal if browser cannot be launched automatically
  }
}

async function main() {
  const distIndex = path.join(__dirname, 'frontend', 'dist', 'index.html');
  if (!fs.existsSync(distIndex)) {
    console.log('Frontend build not found. Building React frontend...');
    execSync('npm.cmd --prefix frontend run build', { stdio: 'inherit', cwd: __dirname });
  }

  await startServer();
  const url = `http://localhost:${process.env.PORT || 5000}`;
  console.log(`Open TaxEase in your browser: ${url}`);
  openBrowser(url);
}

main().catch((err) => {
  console.error('Failed to launch TaxEase:', err);
  process.exit(1);
});
