// Rota /api/caixa — lançamentos do fluxo de caixa (CRUD + sincronização em lote).
// Métodos: GET (lista ou ?id=), POST (cria/atualiza um item ou lote {itens:[]}),
// PUT (atualiza por id no corpo), DELETE (?id=).
const { readCollection, writeCollection, sendJson, parseBody, checkAuth, newId } = require('../lib/store');

function validate(item) {
  if (!item || typeof item !== 'object') return 'Lançamento inválido.';
  if (typeof item.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(item.date)) return 'Campo "date" deve estar no formato AAAA-MM-DD.';
  if (item.type !== 'in' && item.type !== 'out') return 'Campo "type" deve ser "in" ou "out".';
  if (typeof item.desc !== 'string' || !item.desc.trim()) return 'Campo "desc" é obrigatório.';
  const amount = Number(item.amount);
  if (!isFinite(amount) || amount <= 0) return 'Campo "amount" deve ser um número maior que zero.';
  return null;
}
function normalize(item) {
  return {
    id: item.id ? String(item.id) : newId('cx'),
    date: item.date,
    desc: String(item.desc).slice(0, 200),
    cat: item.cat ? String(item.cat).slice(0, 80) : 'Outros',
    type: item.type,
    amount: Math.round(Number(item.amount) * 100) / 100,
    pay: item.pay ? String(item.pay).slice(0, 60) : 'Outros',
    orderId: item.orderId || null,
    created: item.created || Date.now()
  };
}
module.exports = async (req, res) => {
  if (!checkAuth(req, res)) return;
  const method = req.method;
  try {
    if (method === 'GET') {
      const items = await readCollection('caixa');
      const id = req.query && req.query.id;
      if (id) {
        const found = items.find(x => x.id === String(id));
        if (!found) return sendJson(res, 404, { ok: false, erro: 'Lançamento não encontrado.' });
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
      const items = await readCollection('caixa');
      const map = new Map(items.map(x => [x.id, x]));
      let saved = 0;
      for (const it of list) {
        const n = normalize(it);
        if (!it.id) n.id = newId('cx');
        map.set(n.id, n);
        saved++;
      }
      const next = [...map.values()];
      await writeCollection('caixa', next);
      return sendJson(res, bulk ? 200 : 201, { ok: true, itens: [...map.values()], salvos: saved, total: next.length });
    }
    if (method === 'PUT') {
      const body = parseBody(req);
      if (!body || !body.id) return sendJson(res, 400, { ok: false, erro: 'Campo "id" é obrigatório.' });
      const err = validate(body);
      if (err) return sendJson(res, 400, { ok: false, erro: err });
      const items = await readCollection('caixa');
      const idx = items.findIndex(x => x.id === String(body.id));
      if (idx === -1) return sendJson(res, 404, { ok: false, erro: 'Lançamento não encontrado.' });
      const n = normalize(Object.assign({}, items[idx], body));
      items[idx] = n;
      await writeCollection('caixa', items);
      return sendJson(res, 200, { ok: true, item: n });
    }
    if (method === 'DELETE') {
      const id = req.query && req.query.id;
      if (!id) return sendJson(res, 400, { ok: false, erro: 'Informe ?id= do lançamento.' });
      const items = await readCollection('caixa');
      const next = items.filter(x => x.id !== String(id));
      if (next.length === items.length) return sendJson(res, 404, { ok: false, erro: 'Lançamento não encontrado.' });
      await writeCollection('caixa', next);
      return sendJson(res, 200, { ok: true, removidos: 1, total: next.length });
    }
    res.setHeader('Allow', 'GET, POST, PUT, DELETE');
    return sendJson(res, 405, { ok: false, erro: 'Método não permitido.' });
  } catch (e) {
    return sendJson(res, 500, { ok: false, erro: 'Erro no armazenamento: ' + (e && e.message ? e.message : 'desconhecido') });
  }
};
