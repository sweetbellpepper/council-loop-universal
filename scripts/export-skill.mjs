#!/usr/bin/env node
/**
 * Zero-dependency skill exporter & multi-agent MCP config generator for council-loop-universal.
 *
 * Usage:
 *   node scripts/export-skill.mjs [--target workbuddy|claude|codex|cursor|dist]
 *
 * Outputs:
 *   1. Self-contained skill directory (SKILL.md + prompts/*.md) in dist/council-loop-universal/
 *      (or directly copied into the chosen host's global skills folder when --target is passed).
 *   2. Upload-ready dist/council-loop-universal-skill.zip (ideal for WorkBuddy UI zip import).
 *   3. Copy-pasteable MCP configuration snippets for WorkBuddy, Claude Code, Codex, Cursor, and Windsurf/Cline.
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const skillSrc = path.join(repoRoot, 'skills', 'council-loop-universal');
const mcpEntry = path.join(repoRoot, 'mcp-server', 'index.mjs');
const nodeExe = process.execPath;

const args = process.argv.slice(2);
let target = 'dist';
const targetIdx = args.indexOf('--target');
if (targetIdx !== -1 && args[targetIdx + 1]) {
  target = args[targetIdx + 1].trim().toLowerCase();
}

const TARGET_PATHS = {
  dist: path.join(repoRoot, 'dist', 'council-loop-universal'),
  workbuddy: path.join(os.homedir(), '.workbuddy', 'skills', 'council-loop-universal'),
  claude: path.join(os.homedir(), '.claude', 'skills', 'council-loop-universal'),
  codex: path.join(os.homedir(), '.agents', 'skills', 'council-loop-universal'),
  cursor: path.join(os.homedir(), '.cursor', 'skills', 'council-loop-universal'),
};

if (!TARGET_PATHS[target]) {
  console.error(`Unknown --target "${target}". Supported: ${Object.keys(TARGET_PATHS).join(', ')}`);
  process.exit(2);
}

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

const outDir = TARGET_PATHS[target];
fs.rmSync(outDir, { recursive: true, force: true });
copyDir(skillSrc, outDir);
console.log(`[council-loop-universal] Exported self-contained skill to:\n  ${outDir}`);

// Build dist/council-loop-universal-skill.zip when exporting to dist (or always in dist/)
const distDir = path.join(repoRoot, 'dist');
const distSkillDir = TARGET_PATHS.dist;
if (target !== 'dist') {
  fs.rmSync(distSkillDir, { recursive: true, force: true });
  copyDir(skillSrc, distSkillDir);
}
const zipPath = path.join(distDir, 'council-loop-universal-skill.zip');
if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);

let zipCreated = false;
try {
  if (process.platform === 'win32') {
    execFileSync(
      'powershell',
      [
        '-NoProfile',
        '-ExecutionPolicy',
        'Bypass',
        '-Command',
        `Compress-Archive -Path '${distSkillDir.replace(/'/g, "''")}' -DestinationPath '${zipPath.replace(/'/g, "''")}' -Force`,
      ],
      { stdio: 'ignore' }
    );
    zipCreated = fs.existsSync(zipPath);
  } else {
    execFileSync('zip', ['-rq', zipPath, 'council-loop-universal'], { cwd: distDir, stdio: 'ignore' });
    zipCreated = fs.existsSync(zipPath);
  }
} catch {
  zipCreated = false;
}

if (zipCreated) {
  console.log(`[council-loop-universal] Created upload-ready ZIP (for WorkBuddy UI import):\n  ${zipPath}`);
} else {
  console.log('[council-loop-universal] Note: zip utility unavailable; use the exported folder directly.');
}

const jsonSnippet = JSON.stringify(
  {
    mcpServers: {
      'council-loop-universal': {
        command: nodeExe,
        args: [mcpEntry],
      },
    },
  },
  null,
  2
);

const tomlEntry = mcpEntry.replace(/\\/g, '/');
const tomlNode = nodeExe.replace(/\\/g, '/');

console.log('\n=== 1. MCP JSON (WorkBuddy / Cursor / Windsurf / Cline / Claude Code .mcp.json) ===');
console.log(jsonSnippet);

console.log('\n=== 2. Claude Code CLI One-Liner ===');
console.log(`claude mcp add --scope user council-loop-universal -- "${nodeExe}" "${mcpEntry}"`);

console.log('\n=== 3. OpenAI Codex (~/.codex/config.toml) ===');
console.log(`[mcp_servers.council-loop-universal]\ncommand = "${tomlNode}"\nargs = ["${tomlEntry}"]`);
