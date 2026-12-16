import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { handleJsonRpcMessage } from '../src/bridge.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BIN_PATH = path.resolve(__dirname, '../bin/cleardocket-mcp.mjs');

async function withStubServer(fn) {
  const captured = [];
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const bodyText = Buffer.concat(chunks).toString('utf8');
    const body = JSON.parse(bodyText);
    captured.push({ headers: req.headers, body });

    if (body.method === 'initialize') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ jsonrpc: '2.0', id: body.id, result: { protocolVersion: '2025-03-26' } }));
      return;
    }
    if (body.method === 'tools/list') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ jsonrpc: '2.0', id: body.id, result: { tools: [{ name: 'search_clearances' }] } }));
      return;
    }
    if (body.method === 'tools/call') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          jsonrpc: '2.0',
          id: body.id,
          result: { structuredContent: { echo: body.params, authed: Boolean(req.headers.authorization) } }
        })
      );
      return;
    }
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ jsonrpc: '2.0', id: body.id, error: { code: -32601, message: 'Method not found' } }));
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const endpointUrl = `http://127.0.0.1:${port}/mcp`;
  try {
    await fn({ endpointUrl, captured });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('handleJsonRpcMessage handles notifications, ping, auth headers, and upstream errors', async () => {
  await withStubServer(async ({ endpointUrl, captured }) => {
    const notifyRes = await handleJsonRpcMessage(
      { jsonrpc: '2.0', method: 'notifications/initialized' },
      { endpointUrl }
    );
    assert.equal(notifyRes, null);
    assert.equal(captured.length, 0);

    const pingRes = await handleJsonRpcMessage({ jsonrpc: '2.0', id: 7, method: 'ping' }, { endpointUrl });
    assert.deepEqual(pingRes, { jsonrpc: '2.0', id: 7, result: {} });

    const callRes = await handleJsonRpcMessage(
      {
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: { name: 'get_product_code_intel', arguments: { product_code: 'DZE' } }
      },
      { endpointUrl, apiKey: 'cd_live_test_secret_123' }
    );
    assert.equal(callRes.id, 2);
    assert.equal(callRes.result.structuredContent.authed, true);
    assert.equal(captured[0].headers.authorization, 'Bearer cd_live_test_secret_123');

    const badUpstream = await handleJsonRpcMessage(
      { jsonrpc: '2.0', id: 3, method: 'initialize' },
      {
        endpointUrl,
        fetchImpl: async () => new Response('<html>502 Bad Gateway</html>', { status: 502 })
      }
    );
    assert.equal(badUpstream.error.code, -32603);
  });
});

test('cleardocket-mcp stdio binary speaks clean newline-delimited JSON-RPC 2.0', async () => {
  await withStubServer(async ({ endpointUrl }) => {
    const child = spawn(process.execPath, [BIN_PATH], {
      env: { ...process.env, CLEARDOCKET_MCP_URL: endpointUrl },
      stdio: ['pipe', 'pipe', 'pipe']
    });

    const input = [
      JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
      JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
      JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' })
    ].join('\n') + '\n';

    child.stdin.write(input);
    child.stdin.end();

    const stdoutChunks = [];
    const stderrChunks = [];
    for await (const chunk of child.stdout) stdoutChunks.push(chunk);
    for await (const chunk of child.stderr) stderrChunks.push(chunk);

    const exitCode = await new Promise((resolve) => child.on('close', resolve));
    assert.equal(exitCode, 0);
    assert.equal(Buffer.concat(stderrChunks).toString('utf8'), '');

    const lines = Buffer.concat(stdoutChunks).toString('utf8').trim().split('\n');
    assert.equal(lines.length, 2);
    const first = JSON.parse(lines[0]);
    const second = JSON.parse(lines[1]);
    assert.equal(first.id, 1);
    assert.equal(first.result.protocolVersion, '2025-03-26');
    assert.equal(second.id, 2);
    assert.equal(second.result.tools[0].name, 'search_clearances');
  });
});
