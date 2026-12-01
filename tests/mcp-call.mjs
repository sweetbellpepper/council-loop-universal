#!/usr/bin/env node
/**
 * Minimal stdio JSON-RPC 2.0 client for driving the real council-loop MCP Server during E2E runs.
 * Usage: node tests/mcp-call.mjs <tool_name> <json_args_or_@filepath>
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_ENTRY = path.resolve(__dirname, '..', 'mcp-server', 'index.mjs');

const [, , toolName, rawArg] = process.argv;
if (!toolName) {
  console.error('Usage: node tests/mcp-call.mjs <tool_name> <json_or_@file>');
  process.exit(2);
}

let argsObj = {};
if (rawArg) {
  const jsonStr = rawArg.startsWith('@')
    ? fs.readFileSync(rawArg.slice(1), 'utf8')
    : rawArg;
  argsObj = JSON.parse(jsonStr);
}

const child = spawn(process.execPath, [SERVER_ENTRY], {
  env: process.env,
  stdio: ['pipe', 'pipe', 'inherit'],
});

let buf = '';
let step = 0;

child.stdout.setEncoding('utf8');
child.stdout.on('data', (chunk) => {
  buf += chunk;
  let idx;
  while ((idx = buf.indexOf('\n')) !== -1) {
    const line = buf.slice(0, idx).trim();
    buf = buf.slice(idx + 1);
    if (!line) continue;
    const msg = JSON.parse(line);
    if (step === 0 && msg.id === 1) {
      step = 1;
      child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
      child.stdin.write(
        JSON.stringify({
          jsonrpc: '2.0',
          id: 2,
          method: 'tools/call',
          params: { name: toolName, arguments: argsObj },
        }) + '\n'
      );
    } else if (step === 1 && msg.id === 2) {
      if (msg.error) {
        console.error(JSON.stringify(msg.error, null, 2));
        child.stdin.end();
        process.exit(1);
      }
      const text = msg.result?.content?.[0]?.text ?? JSON.stringify(msg.result);
      console.log(text);
      const isErr = Boolean(msg.result?.isError);
      child.stdin.end();
      process.exit(isErr ? 1 : 0);
    }
  }
});

child.stdin.write(
  JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'council-loop-e2e-driver', version: '1.0.0' },
    },
  }) + '\n'
);
