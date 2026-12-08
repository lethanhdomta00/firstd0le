import { execSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const target = (process.argv[2] || 'web').toLowerCase();
const allowed = new Set(['web', 'yandex', 'crazygames', 'gd']);
if (!allowed.has(target)) {
  console.error(`Unknown platform target "${target}". Use: web | yandex | crazygames | gd`);
  process.exit(1);
}

const platformEnv = target === 'web' ? 'mock' : target;
const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const outDir = path.join(rootDir, 'releases');
const zipPath = path.join(outDir, `juicy-drop-${target}.zip`);

console.log(`\n[zip-build] Building target="${target}" (VITE_PLATFORM=${platformEnv})...`);
const tscBin = path.join(rootDir, 'node_modules', 'typescript', 'bin', 'tsc');
const viteBin = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');
execSync(`node "${tscBin}" --noEmit && node "${viteBin}" build`, {
  stdio: 'inherit',
  env: { ...process.env, VITE_PLATFORM: platformEnv },
});

const distHtmlPath = path.join(distDir, 'index.html');
let html = fs.readFileSync(distHtmlPath, 'utf8');

// Strip local test-ads script for all real platform builds
if (target !== 'web') {
  html = html.replace(/<script\s+src=["']\.\/juicy-drop-test-ads\.js["']><\/script>\s*/gi, '');
  const testAdsFile = path.join(distDir, 'juicy-drop-test-ads.js');
  if (fs.existsSync(testAdsFile)) {
    fs.unlinkSync(testAdsFile);
  }
}

// Inject platform SDK scripts for real platform builds
if (target === 'yandex' && !html.includes('/sdk.js')) {
  html = html.replace('</head>', '    <script src="/sdk.js"></script>\n  </head>');
}
if (target === 'crazygames' && !html.includes('crazygames-sdk-v3.js')) {
  html = html.replace(
    '</head>',
    '    <script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>\n  </head>',
  );
}

fs.writeFileSync(distHtmlPath, html, 'utf8');

// Compliance check: verify zero unexpected external http(s) links in built HTML
const externalLinks = (html.match(/https?:\/\/[^\s"'<>]+/g) || []).filter(
  (u) => !(target === 'crazygames' && u.startsWith('https://sdk.crazygames.com/')),
);
if (externalLinks.length > 0) {
  console.error('[zip-build] ERROR: Found external links in dist/index.html:', externalLinks);
  process.exit(1);
}

fs.mkdirSync(outDir, { recursive: true });
if (fs.existsSync(zipPath)) {
  fs.unlinkSync(zipPath);
}

if (process.platform === 'win32') {
  const psCmd = `Compress-Archive -Path "${distDir}\\*" -DestinationPath "${zipPath}" -Force`;
  const psRes = spawnSync('powershell.exe', ['-NoProfile', '-Command', psCmd], { stdio: 'inherit' });
  if (psRes.status !== 0) {
    process.exit(psRes.status ?? 1);
  }
  const kb = (fs.statSync(zipPath).size / 1024).toFixed(1);
  console.log(`Created ${zipPath} (${kb} KB)`);
} else {
  const pyScript = `
import os, zipfile
dist = ${JSON.stringify(distDir)}
dst = ${JSON.stringify(zipPath)}
with zipfile.ZipFile(dst, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
    for base, _, files in os.walk(dist):
        for fn in sorted(files):
            full = os.path.join(base, fn)
            rel = os.path.relpath(full, dist)
            zf.write(full, rel)
print(f"Created {dst} ({os.path.getsize(dst)/1024:.1f} KB)")
`;
  const res = spawnSync('python3', ['-c', pyScript], { stdio: 'inherit' });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}
