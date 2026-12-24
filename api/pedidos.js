// Rota /api/pedidos — pedidos da loja para o Desempenho (CRUD + sincronização em lote).
const { readCollection, writeCollection, sendJson, parseBody, checkAuth, newId } = require('../lib/store');

function validate(item) {
  if (!item || typeof item !== 'object') return 'Pedido inválido.';
  if (typeof item.date !== 'string' || !item.date) return 'Campo "date" é obrigatório.';
  const total = Number(item.total);
  if (!isFinite(total) || total < 0) return 'Campo "total" deve ser numérico e maior ou igual a zero.';
  if (item.items !== undefined && !Array.isArray(item.items)) return 'Campo "items" deve ser uma lista.';
  return null;
}
function normalize(item) {
  return {
    id: item.id ? String(item.id) : newId('pd'),
    num: item.num !== undefined ? Number(item.num) : undefined,
    date: String(item.date),
    client: item.client ? String(item.client).slice(0, 120) : 'Cliente balcão',
    channel: item.channel ? String(item.channel).slice(0, 60) : 'WhatsApp',
    pay: item.pay ? String(item.pay).slice(0, 60) : 'Outros',
    items: Array.isArray(item.items) ? item.items.map(x => ({
      name: String(x.name || '').slice(0, 160),
      qty: Number(x.qty) || 0,
      price: Number(x.price) || 0
    })) : [],
    total: Math.round(Number(item.total) * 100) / 100,
    seed: !!item.seed,
    cashLaunched: item.cashLaunched !== false,
    source: item.source ? String(item.source) : 'manual'
  };
}
module.exports = async (req, res) => {
  if (!checkAuth(req, res)) return;
  const method = req.method;
  try {
    if (method === 'GET') {
      const items = await readCollection('pedidos');
      const id = req.query && req.query.id;
      if (id) {
        const found = items.find(x => x.id === String(id));
        if (!found) return sendJson(res, 404, { ok: false, erro: 'Pedido não encontrado.' });
        return sendJson(res, 200, { ok: true, item: found });
      }
      return sendJson(res, 200, { ok: true, itens: items, total: items.length });
    }
    if (method === 'POST') {
      const body = parseBody(req);
      if (body === null) return sendJson(res, 400, { ok: false, erro: 'JSON inválido no corpo da requisição.' });
      const bulk = Array.isArray(body.itens);
      const list = bulk ? body.itens : [body];
      for (const it of list) {
        const err = validate(it);
        if (err) return sendJson(res, 400, { ok: false, erro: err });
      }
      const items = await readCollection('pedidos');
      const map = new Map(items.map(x => [x.id, x]));
      for (const it of list) {
        const n = normalize(it);
        if (!it.id) n.id = newId('pd');
        map.set(n.id, n);
      }
      const next = [...map.values()];
      await writeCollection('pedidos', next);
      return sendJson(res, bulk ? 200 : 201, { ok: true, itens: next, salvos: list.length, total: next.length });
    }
    if (method === 'PUT') {
      const body = parseBody(req);
      if (!body || !body.id) return sendJson(res, 400, { ok: false, erro: 'Campo "id" é obrigatório.' });
      const err = validate(body);
      if (err) return sendJson(res, 400, { ok: false, erro: err });
      const items = await readCollection('pedidos');
      const idx = items.findIndex(x => x.id === String(body.id));
      if (idx === -1) return sendJson(res, 404, { ok: false, erro: 'Pedido não encontrado.' });
      const n = normalize(Object.assign({}, items[idx], body));
      items[idx] = n;
      await writeCollection('pedidos', items);
      return sendJson(res, 200, { ok: true, item: n });
    }
    if (method === 'DELETE') {
      const id = req.query && req.query.id;
      if (!id) return sendJson(res, 400, { ok: false, erro: 'Informe ?id= do pedido.' });
      const items = await readCollection('pedidos');
      const next = items.filter(x => x.id !== String(id));
      if (next.length === items.length) return sendJson(res, 404, { ok: false, erro: 'Pedido não encontrado.' });
      await writeCollection('pedidos', next);
      return sendJson(res, 200, { ok: true, removidos: 1, total: next.length });
    }
    res.setHeader('Allow', 'GET, POST, PUT, DELETE');
    return sendJson(res, 405, { ok: false, erro: 'Método não permitido.' });
  } catch (e) {
    return sendJson(res, 500, { ok: false, erro: 'Erro no armazenamento: ' + (e && e.message ? e.message : 'desconhecido') });
  }
};
