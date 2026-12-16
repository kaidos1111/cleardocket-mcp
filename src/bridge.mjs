// ClearDocket MCP Stdio Bridge & JSON-RPC Client (Zero external dependencies)

export const DEFAULT_MCP_URL = 'https://cleardocket.paran.app/mcp';

export async function callRemoteMcp({
  payload,
  endpointUrl = DEFAULT_MCP_URL,
  apiKey = '',
  fetchImpl = fetch
}) {
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json'
  };
  const cleanKey = String(apiKey || '').trim();
  if (cleanKey) {
    const parsedUrl = new URL(endpointUrl);
    const isLocal = parsedUrl.hostname === '127.0.0.1' || parsedUrl.hostname === 'localhost';
    if (parsedUrl.protocol !== 'https:' && !(isLocal && parsedUrl.protocol === 'http:')) {
      throw new Error('Refusing to send CLEARDOCKET_API_KEY over non-HTTPS endpoint');
    }
    headers.Authorization = `Bearer ${cleanKey}`;
  }

  const res = await fetchImpl(endpointUrl, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(30_000)
  });

  const text = await res.text();
  let parsed = null;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(`Upstream returned non-JSON response (HTTP ${res.status})`);
  }

  if (!res.ok && !parsed?.error) {
    throw new Error(`Upstream HTTP ${res.status}`);
  }
  return parsed;
}

export async function handleJsonRpcMessage(
  msg,
  { endpointUrl = DEFAULT_MCP_URL, apiKey = '', fetchImpl = fetch } = {}
) {
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) {
    return {
      jsonrpc: '2.0',
      id: null,
      error: { code: -32600, message: 'Invalid Request' }
    };
  }

  const hasId = Object.hasOwn(msg, 'id') && msg.id !== undefined;
  if (!hasId || String(msg.method || '').startsWith('notifications/')) {
    return null;
  }

  if (msg.method === 'ping') {
    return { jsonrpc: '2.0', id: msg.id, result: {} };
  }

  try {
    return await callRemoteMcp({ payload: msg, endpointUrl, apiKey, fetchImpl });
  } catch (err) {
    return {
      jsonrpc: '2.0',
      id: msg.id,
      error: {
        code: -32603,
        message: err instanceof Error ? err.message : 'Upstream MCP bridge error'
      }
    };
  }
}
