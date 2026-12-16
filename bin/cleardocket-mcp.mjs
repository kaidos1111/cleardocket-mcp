#!/usr/bin/env node
// ClearDocket MCP Stdio Server & CLI

import readline from 'node:readline';
import {
  callRemoteMcp,
  DEFAULT_MCP_URL,
  handleJsonRpcMessage
} from '../src/bridge.mjs';

function parseCliArgs(argv) {
  const opts = {
    help: false,
    listTools: false,
    tool: '',
    argsJson: '{}',
    endpointUrl: process.env.CLEARDOCKET_MCP_URL || DEFAULT_MCP_URL,
    apiKey: process.env.CLEARDOCKET_API_KEY || ''
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (arg === '--list-tools') {
      opts.listTools = true;
    } else if (arg === '--tool' && argv[i + 1]) {
      opts.tool = argv[++i];
    } else if (arg === '--args' && argv[i + 1]) {
      opts.argsJson = argv[++i];
    } else if (arg === '--endpoint' && argv[i + 1]) {
      opts.endpointUrl = argv[++i];
    }
  }
  return opts;
}

function printHelp() {
  process.stdout.write(
    [
      'cleardocket-mcp — FDA 510(k), Class I-III Recalls & MAUDE Trends MCP Bridge',
      '',
      'Usage:',
      '  cleardocket-mcp                                  Start MCP JSON-RPC 2.0 stdio server',
      '  cleardocket-mcp --list-tools                     List live MCP tools from ClearDocket',
      '  cleardocket-mcp --tool <name> --args <json>      Run an MCP tool and print JSON',
      '',
      'Environment:',
      '  CLEARDOCKET_API_KEY   Optional Team API key (Bearer cd_live_...) for 50-row responses',
      `  CLEARDOCKET_MCP_URL   Override remote MCP URL (default: ${DEFAULT_MCP_URL})`,
      ''
    ].join('\n')
  );
}

async function runStdioBridge({ endpointUrl, apiKey }) {
  const rl = readline.createInterface({
    input: process.stdin,
    crlfDelay: Infinity
  });

  for await (const rawLine of rl) {
    const line = rawLine.trim();
    if (!line) continue;

    let response;
    try {
      const msg = JSON.parse(line);
      response = await handleJsonRpcMessage(msg, { endpointUrl, apiKey });
    } catch {
      response = {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: 'Parse error' }
      };
    }

    if (response !== null) {
      process.stdout.write(`${JSON.stringify(response)}\n`);
    }
  }
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));

  if (opts.help) {
    printHelp();
    return;
  }

  if (opts.listTools) {
    const res = await callRemoteMcp({
      payload: { jsonrpc: '2.0', id: 1, method: 'tools/list' },
      endpointUrl: opts.endpointUrl,
      apiKey: opts.apiKey
    });
    process.stdout.write(`${JSON.stringify(res.result ?? res, null, 2)}\n`);
    return;
  }

  if (opts.tool) {
    let parsedArgs;
    try {
      parsedArgs = JSON.parse(opts.argsJson);
    } catch {
      throw new Error('Invalid JSON supplied to --args');
    }
    const res = await callRemoteMcp({
      payload: {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: opts.tool, arguments: parsedArgs }
      },
      endpointUrl: opts.endpointUrl,
      apiKey: opts.apiKey
    });
    if (res.error) {
      throw new Error(res.error.message || 'MCP tool call failed');
    }
    process.stdout.write(`${JSON.stringify(res.result?.structuredContent ?? res.result ?? res, null, 2)}\n`);
    return;
  }

  await runStdioBridge({ endpointUrl: opts.endpointUrl, apiKey: opts.apiKey });
}

main().catch((err) => {
  process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
