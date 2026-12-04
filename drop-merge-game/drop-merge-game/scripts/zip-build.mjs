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
execSync('npx tsc --noEmit && npx vite build', {
  stdio: 'inherit',
  env: { ...process.env, VITE_PLATFORM: platformEnv },
});

// Compliance check: verify zero external http(s) links in built HTML/CSS
const html = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
const externalLinks = html.match(/https?:\/\/[^\s"'<>]+/g) || [];
if (externalLinks.length > 0) {
  console.error('[zip-build] ERROR: Found external links in dist/index.html:', externalLinks);
  process.exit(1);
}

fs.mkdirSync(outDir, { recursive: true });
if (fs.existsSync(zipPath)) {
  fs.unlinkSync(zipPath);
}

// Zip dist/ using Python's built-in zipfile module (cross-platform, zero extra deps)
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
