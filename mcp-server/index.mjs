#!/usr/bin/env node
/**
 * council-loop-universal Local Stdio MCP Server (JSON-RPC 2.0, zero external dependencies).
 * Supports both standard MCP newline-delimited JSON messages and Content-Length framing.
 */

import {
  initRun,
  updateMindMap,
  addEvidence,
  saveDraft,
  prepareBlindPackage,
  logRuling,
  validateGate,
} from './core.mjs';

const SERVER_INFO = {
  name: 'council-loop-universal',
  version: '1.2.0',
};

const SUPPORTED_PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];

const TOOLS = [
  {
    name: 'init_run',
    description:
      'Initialize a new council-loop-universal task workspace (.council-loop-universal/<task-slug>/) with persistent progress.md ledger, mind_map.json, evidence_bank.json, and adaptive execution mode (lite / standard / deep).',
    inputSchema: {
      type: 'object',
      properties: {
        task_slug: {
          type: 'string',
          description: 'Short kebab-case slug identifying this proposal run (e.g. "ai-ticket-triage").',
        },
        raw_idea: {
          type: 'string',
          description: 'The user original vague idea verbatim.',
        },
        constraints: {
          oneOf: [
            { type: 'array', items: { type: 'string' } },
            { type: 'string' },
          ],
          description: 'Optional hard constraints provided by the user.',
        },
        mode: {
          type: 'string',
          enum: ['lite', 'standard', 'deep'],
          description:
            'Optional execution tier: "lite" (10-14 subagent turns, 2 perspectives), "standard" (default, 16-22 turns, 3 perspectives + fact-check reserve), or "deep" (22-28 turns, 4 perspectives).',
        },
        workspace_root: {
          type: 'string',
          description:
            'Optional absolute workspace directory where .council-loop-universal/<task-slug>/ should be created. Defaults to server working directory.',
        },
      },
      required: ['task_slug', 'raw_idea'],
    },
  },
  {
    name: 'update_mind_map',
    description:
      'Create or update a hierarchical node in mind_map.json with deduplicated perspective questions and verified findings.',
    inputSchema: {
      type: 'object',
      properties: {
        run_id: { type: 'string', description: 'Run ID returned by init_run.' },
        branch_path: {
          oneOf: [
            { type: 'string' },
            { type: 'array', items: { type: 'string' } },
          ],
          description: 'Slash-delimited path or array of segments (e.g. "Unit Economics/Pricing Strategy").',
        },
        questions: {
          type: 'array',
          items: { type: 'string' },
          description: 'Questions raised on this branch.',
        },
        findings: {
          type: 'array',
          items: { type: 'string' },
          description: 'Verified findings recorded on this branch.',
        },
      },
      required: ['run_id', 'branch_path', 'questions', 'findings'],
    },
  },
  {
    name: 'add_evidence',
    description:
      'Insert a verified fact into evidence_bank.json with strict URL validation, deterministic deduplication, and unified 1-based citation numbering ([1], [2], ...). Bare domains without full https:// URLs are rejected unless source_type="standard_offline".',
    inputSchema: {
      type: 'object',
      properties: {
        run_id: { type: 'string', description: 'Run ID returned by init_run.' },
        claim: { type: 'string', description: 'Verified factual claim or concrete benchmark.' },
        source_title: {
          type: 'string',
          description: 'Human-readable title of the primary source (e.g. "AWS EC2 Pricing Documentation").',
        },
        source_url: {
          type: 'string',
          description:
            'Exact clickable https:// URL verbatim from search_web, or local file path from read_file. Required unless source_type="standard_offline".',
        },
        source_type: {
          type: 'string',
          enum: ['web', 'local_file', 'standard_offline'],
          description:
            'Optional source type. Set "standard_offline" ONLY for published offline standards/codes without a public URL.',
        },
        sources: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              url: { type: 'string' },
              type: { type: 'string', enum: ['web', 'local_file', 'standard_offline'] },
            },
          },
          description: 'Optional list of multiple structured sources backing the same claim.',
        },
        source: {
          type: 'string',
          description:
            'Legacy shorthand string — MUST still contain a full https:// URL or local file path (e.g. "Title | https://...") unless source_type="standard_offline".',
        },
        category: {
          type: 'string',
          description: 'Category label (e.g. market, competitor, technical, pricing, regulation, risk, benchmark, workspace).',
        },
      },
      required: ['run_id', 'claim', 'category'],
    },
  },
  {
    name: 'save_draft',
    description:
      'Persist a proposal draft version (v1 saved as both drafts/v1.md and v1-storm-draft.md) while deterministically injecting a clickable Table of Contents, explicit section anchors, clickable inline citation links ([[N]](#ref-N)), and a verified Evidence References section from evidence_bank.json.',
    inputSchema: {
      type: 'object',
      properties: {
        run_id: { type: 'string', description: 'Run ID returned by init_run.' },
        version: {
          type: 'integer',
          minimum: 1,
          description: 'Draft version number (1 = STORM V1 baseline, 2 = Rewrite Round 1, 3 = Rewrite Round 2).',
        },
        content: {
          type: 'string',
          description:
            'Full Markdown content of the proposal draft using plain [1], [2] inline citations (do not manually author a TOC or trailing Evidence References section).',
        },
      },
      required: ['run_id', 'version', 'content'],
    },
  },
  {
    name: 'prepare_blind_package',
    description:
      'Physically sanitize and package a draft version for de-biased blind review (strips author/process comments, bundles raw request, locked assumptions, compact evidence summary, and clean candidate text with TOC).',
    inputSchema: {
      type: 'object',
      properties: {
        run_id: { type: 'string', description: 'Run ID returned by init_run.' },
        version: {
          type: 'integer',
          minimum: 1,
          description: 'Draft version to package for blind review.',
        },
      },
      required: ['run_id', 'version'],
    },
  },
  {
    name: 'log_ruling',
    description:
      'Persist an autonomous ruling, Stage 0 default assumption (round=0), or review conflict adjudication (round>=1) into state.json and progress.md.',
    inputSchema: {
      type: 'object',
      properties: {
        run_id: { type: 'string', description: 'Run ID returned by init_run.' },
        round: {
          type: 'integer',
          minimum: 0,
          description: '0 for Stage 0 default assumptions; 1 or 2 for adversarial review round rulings.',
        },
        decision: { type: 'string', description: 'Clear autonomous decision or locked default assumption.' },
        rationale: {
          type: 'string',
          description: 'Evidence-grounded rationale, accepted/rejected objection basis, and cost if wrong.',
        },
      },
      required: ['run_id', 'round', 'decision', 'rationale'],
    },
  },
  {
    name: 'validate_gate',
    description:
      'Run deterministic hard-gate validation: 6 required non-empty modules, zero placeholder regex scan, zero ghost citations, clickable TOC & evidence references check, zero blockers check, anti-V1-skip check, and 2-rewrite-round circuit breaker (returns PASS, RETRY, or FORCE_DELIVER).',
    inputSchema: {
      type: 'object',
      properties: {
        run_id: { type: 'string', description: 'Run ID returned by init_run.' },
        version: {
          type: 'integer',
          minimum: 1,
          description: 'Draft version to validate.',
        },
        blockers_count: {
          type: 'integer',
          minimum: 0,
          description: 'Number of unresolved BLOCKER findings remaining in this round.',
        },
      },
      required: ['run_id', 'version', 'blockers_count'],
    },
  },
];

const TOOL_HANDLERS = {
  init_run: initRun,
  update_mind_map: updateMindMap,
  add_evidence: addEvidence,
  save_draft: saveDraft,
  prepare_blind_package: prepareBlindPackage,
  log_ruling: logRuling,
  validate_gate: validateGate,
};

let responseFraming = 'newline'; // 'newline' (MCP stdio spec) or 'content-length'

function sendMessage(msg) {
  const json = JSON.stringify(msg);
  if (responseFraming === 'content-length') {
    const bytes = Buffer.byteLength(json, 'utf8');
    process.stdout.write(`Content-Length: ${bytes}\r\n\r\n${json}`);
  } else {
    process.stdout.write(json + '\n');
  }
}

function sendResult(id, result) {
  sendMessage({ jsonrpc: '2.0', id, result });
}

function sendError(id, code, message, data) {
  const error = { code, message };
  if (data !== undefined) error.data = data;
  sendMessage({ jsonrpc: '2.0', id: id ?? null, error });
}

function handleMessage(msg) {
  if (!msg || typeof msg !== 'object') {
    sendError(null, -32600, 'Invalid Request');
    return;
  }

  const { id, method, params } = msg;
  const isNotification = id === undefined;

  if (!method || typeof method !== 'string') {
    if (!isNotification) sendError(id, -32600, 'Invalid Request: missing method');
    return;
  }

  try {
    switch (method) {
      case 'initialize': {
        const requestedVersion = params?.protocolVersion;
        const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.includes(requestedVersion)
          ? requestedVersion
          : '2024-11-05';
        sendResult(id, {
          protocolVersion,
          capabilities: {
            tools: { listChanged: false },
          },
          serverInfo: SERVER_INFO,
        });
        return;
      }

      case 'notifications/initialized':
      case 'notifications/cancelled':
      case 'notifications/roots/list_changed':
        return;

      case 'ping':
        if (!isNotification) sendResult(id, {});
        return;

      case 'tools/list':
        sendResult(id, { tools: TOOLS });
        return;

      case 'tools/call': {
        const toolName = params?.name;
        const args = params?.arguments ?? {};
        const handler = TOOL_HANDLERS[toolName];
        if (!handler) {
          sendError(id, -32602, `Unknown tool: ${toolName}`);
          return;
        }
        try {
          const output = handler(args);
          sendResult(id, {
            content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
            isError: false,
          });
        } catch (toolErr) {
          sendResult(id, {
            content: [
              {
                type: 'text',
                text: JSON.stringify(
                  { error: toolErr?.message || String(toolErr) },
                  null,
                  2
                ),
              },
            ],
            isError: true,
          });
        }
        return;
      }

      default:
        if (!isNotification) {
          sendError(id, -32601, `Method not found: ${method}`);
        }
    }
  } catch (err) {
    if (!isNotification) {
      sendError(id, -32603, `Internal error: ${err?.message || String(err)}`);
    }
  }
}

// Raw Buffer framing parser supporting both newline-delimited JSON and Content-Length headers.
let buffer = Buffer.alloc(0);

function processBuffer() {
  while (buffer.length > 0) {
    let start = 0;
    while (start < buffer.length && (buffer[start] === 0x0a || buffer[start] === 0x0d)) {
      start++;
    }
    if (start > 0) {
      buffer = buffer.subarray(start);
      if (buffer.length === 0) return;
    }

    const prefix = buffer.subarray(0, Math.min(buffer.length, 32)).toString('ascii');
    if (/^Content-Length:/i.test(prefix)) {
      responseFraming = 'content-length';
      const headerEnd = buffer.indexOf('\r\n\r\n');
      const altHeaderEnd = headerEnd === -1 ? buffer.indexOf('\n\n') : headerEnd;
      if (altHeaderEnd === -1) return;

      const sepLen = headerEnd !== -1 ? 4 : 2;
      const headerStr = buffer.subarray(0, altHeaderEnd).toString('ascii');
      const lenMatch = headerStr.match(/Content-Length:\s*(\d+)/i);
      if (!lenMatch) {
        sendError(null, -32700, 'Parse error: malformed Content-Length header');
        buffer = buffer.subarray(altHeaderEnd + sepLen);
        continue;
      }
      const contentLength = parseInt(lenMatch[1], 10);
      const bodyStart = altHeaderEnd + sepLen;
      if (buffer.length < bodyStart + contentLength) return;

      const bodyStr = buffer.subarray(bodyStart, bodyStart + contentLength).toString('utf8');
      buffer = buffer.subarray(bodyStart + contentLength);
      try {
        handleMessage(JSON.parse(bodyStr));
      } catch (e) {
        sendError(null, -32700, `Parse error: ${e.message}`);
      }
      continue;
    }

    const nlIdx = buffer.indexOf(0x0a);
    if (nlIdx === -1) return;

    const lineStr = buffer.subarray(0, nlIdx).toString('utf8').trim();
    buffer = buffer.subarray(nlIdx + 1);
    if (!lineStr) continue;

    responseFraming = 'newline';
    try {
      handleMessage(JSON.parse(lineStr));
    } catch (e) {
      sendError(null, -32700, `Parse error: ${e.message}`);
    }
  }
}

process.stdin.on('data', (chunk) => {
  buffer = Buffer.concat([buffer, chunk]);
  processBuffer();
});

process.stdin.on('end', () => {
  if (buffer.length > 0) {
    const trailing = buffer.toString('utf8').trim();
    if (trailing && trailing.startsWith('{')) {
      try {
        handleMessage(JSON.parse(trailing));
      } catch {
        // ignore incomplete trailing bytes on EOF
      }
    }
  }
  process.exit(0);
});

process.on('uncaughtException', (err) => {
  process.stderr.write(`[council-loop-universal-mcp] uncaughtException: ${err?.stack || err}\n`);
});
