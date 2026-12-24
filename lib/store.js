// Armazenamento compartilhado das funções serverless do Bolo da Hora.
// - Se KV_REST_API_URL + KV_REST_API_TOKEN (ou UPSTASH_REDIS_REST_URL/TOKEN) existirem,
//   usa Vercel KV / Upstash Redis via REST (persistente entre invocações na Vercel).
// - Caso contrário, usa arquivos JSON em /tmp/bolo-da-hora-store (apenas desenvolvimento
//   local; na Vercel sem KV os dados NÃO persistem entre invocações).
const fs = require('fs');
const path = require('path');
const os = require('os');

function kvConfig() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
  return { url, token };
}
function storageMode() {
  const { url, token } = kvConfig();
  return url && token ? 'kv' : 'local';
}
async function kvCommand(command) {
  const { url, token } = kvConfig();
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(command)
  });
  if (!res.ok) throw new Error('KV respondeu HTTP ' + res.status);
  const data = await res.json();
  if (data && data.error) throw new Error(String(data.error));
  return data ? data.result : null;
}
function localFile(name) {
  const dir = path.join(os.tmpdir(), 'bolo-da-hora-store');
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, name + '.json');
}
async function readCollection(name) {
  if (storageMode() === 'kv') {
    const raw = await kvCommand(['GET', 'bdh:' + name]);
    if (!raw) return [];
    try {
      const v = JSON.parse(raw);
      return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
  }
  try {
    const v = JSON.parse(fs.readFileSync(localFile(name), 'utf8'));
    return Array.isArray(v) ? v : [];
  } catch (e) { return []; }
}
async function writeCollection(name, items) {
  if (storageMode() === 'kv') {
    await kvCommand(['SET', 'bdh:' + name, JSON.stringify(items)]);
    return;
  }
  fs.writeFileSync(localFile(name), JSON.stringify(items));
}
function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}
function parseBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string' && req.body.trim()) {
    try { return JSON.parse(req.body); } catch (e) { return null; }
  }
  return {};
}
function checkAuth(req, res) {
  const token = process.env.ADMIN_TOKEN;
  if (!token) return true;
  const sent = req.headers && (req.headers['x-admin-token'] || req.headers['X-Admin-Token']);
  if (sent && String(sent) === String(token)) return true;
  sendJson(res, 401, { ok: false, erro: 'Token de administração ausente ou inválido (header X-Admin-Token).' });
  return false;
}
function newId(prefix) {
  return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
module.exports = { storageMode, readCollection, writeCollection, sendJson, parseBody, checkAuth, newId };
