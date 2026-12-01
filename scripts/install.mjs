#!/usr/bin/env node
/**
 * Cross-platform installer for council-loop-universal into Google Antigravity
 * (~/.gemini/config/plugins/council-loop-universal).
 * For WorkBuddy, Claude Code, Codex, Cursor, Windsurf, or Cline, run:
 *   node scripts/export-skill.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const sourceDir = path.resolve(process.argv[2] || path.dirname(__dirname));
const targetDir = path.resolve(
  process.argv[3] || path.join(os.homedir(), '.gemini', 'config', 'plugins', 'council-loop-universal')
);

const nodeExe = process.execPath;

const RUNTIME_FILES = ['plugin.json', 'README.md', 'README.zh-CN.md', 'DESIGN.md', 'REFERENCE_MAPPING.md', 'LICENSE'];
const RUNTIME_DIRS = ['assets', 'rules', 'skills', 'mcp-server'];

function copyRecursive(src, dst, writtenRelPaths) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      if (entry === 'node_modules' || entry === '.git') continue;
      copyRecursive(path.join(src, entry), path.join(dst, entry), writtenRelPaths);
    }
  } else {
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
    writtenRelPaths.add(path.relative(targetDir, dst));
  }
}

function listFiles(dir, base = dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(full, base));
    else out.push(path.relative(base, full));
  }
  return out.sort();
}

function pruneStaleFiles(dir, keepRelSet) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      pruneStaleFiles(full, keepRelSet);
      try {
        if (fs.readdirSync(full).length === 0) fs.rmdirSync(full);
      } catch {
        // Ignore busy directory handles on Windows
      }
    } else {
      const rel = path.relative(targetDir, full);
      if (!keepRelSet.has(rel)) {
        try {
          fs.unlinkSync(full);
        } catch {
          // Ignore locked stale files
        }
      }
    }
  }
}

console.log(`[council-loop-universal] Installing Antigravity plugin from "${sourceDir}" to "${targetDir}"`);
console.log(`[council-loop-universal] Resolved Node.js runtime: ${nodeExe}`);

fs.mkdirSync(targetDir, { recursive: true });
const writtenRelPaths = new Set();

for (const file of RUNTIME_FILES) {
  const src = path.join(sourceDir, file);
  if (fs.existsSync(src)) {
    const dst = path.join(targetDir, file);
    fs.copyFileSync(src, dst);
    writtenRelPaths.add(path.relative(targetDir, dst));
  }
}

for (const dir of RUNTIME_DIRS) {
  const src = path.join(sourceDir, dir);
  if (fs.existsSync(src)) {
    copyRecursive(src, path.join(targetDir, dir), writtenRelPaths);
  }
}

const installedEntry = path.join(targetDir, 'mcp-server', 'index.mjs');
const mcpConfig = {
  mcpServers: {
    'council-loop-universal': {
      command: nodeExe,
      args: [installedEntry],
    },
  },
};
const mcpConfigPath = path.join(targetDir, 'mcp_config.json');
fs.writeFileSync(mcpConfigPath, JSON.stringify(mcpConfig, null, 2) + '\n', 'utf8');
writtenRelPaths.add(path.relative(targetDir, mcpConfigPath));

pruneStaleFiles(targetDir, writtenRelPaths);

console.log('[council-loop-universal] Installation complete. Installed files:');
for (const rel of listFiles(targetDir)) {
  console.log(`  - ${rel}`);
}
