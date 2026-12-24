// Rota /api/fechamentos — fechamentos de caixa (listar, criar/atualizar, obter, excluir).
const { readCollection, writeCollection, sendJson, parseBody, checkAuth, newId } = require('../lib/store');

function num(v, fallback) {
  const n = Number(v);
  return isFinite(n) ? n : (fallback === undefined ? 0 : fallback);
}
function validate(item) {
  if (!item || typeof item !== 'object') return 'Fechamento inválido.';
  if (typeof item.responsavel !== 'string' || !item.responsavel.trim()) return 'Campo "responsavel" é obrigatório.';
  if (item.saldoInicial !== undefined && !isFinite(Number(item.saldoInicial))) return 'Campo "saldoInicial" deve ser numérico.';
  if (item.totalContado !== undefined && !isFinite(Number(item.totalContado))) return 'Campo "totalContado" deve ser numérico.';
  if (item.saldoFinalEsperado !== undefined && !isFinite(Number(item.saldoFinalEsperado))) return 'Campo "saldoFinalEsperado" deve ser numérico.';
  return null;
}
function normalize(item) {
  return {
    id: item.id ? String(item.id) : newId('fc'),
    date: item.date || new Date().toISOString().slice(0, 10),
    openedAt: item.openedAt || null,
    closedAt: item.closedAt || new Date().toISOString(),
    responsavel: String(item.responsavel).slice(0, 120),
    saldoInicial: Math.round(num(item.saldoInicial) * 100) / 100,
    entradasPorForma: item.entradasPorForma && typeof item.entradasPorForma === 'object' ? item.entradasPorForma : {},
    totalEntradas: Math.round(num(item.totalEntradas) * 100) / 100,
    totalSaidas: Math.round(num(item.totalSaidas) * 100) / 100,
    suprimentos: Math.round(num(item.suprimentos) * 100) / 100,
    sangrias: Math.round(num(item.sangrias) * 100) / 100,
    saldoFinalEsperado: Math.round(num(item.saldoFinalEsperado) * 100) / 100,
    contadoPorForma: item.contadoPorForma && typeof item.contadoPorForma === 'object' ? item.contadoPorForma : {},
    totalContado: Math.round(num(item.totalContado) * 100) / 100,
    diferenca: Math.round(num(item.diferenca) * 100) / 100,
    observacao: item.observacao ? String(item.observacao).slice(0, 600) : '',
    movimentos: Array.isArray(item.movimentos) ? item.movimentos : []
  };
}
module.exports = async (req, res) => {
  if (!checkAuth(req, res)) return;
  const method = req.method;
  try {
    if (method === 'GET') {
      const items = await readCollection('fechamentos');
      const id = req.query && req.query.id;
      if (id) {
        const found = items.find(x => x.id === String(id));
        if (!found) return sendJson(res, 404, { ok: false, erro: 'Fechamento não encontrado.' });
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
      const items = await readCollection('fechamentos');
      const map = new Map(items.map(x => [x.id, x]));
      for (const it of list) {
        const n = normalize(it);
        if (!it.id) n.id = newId('fc');
        map.set(n.id, n);
      }
      const next = [...map.values()].sort((a, b) => String(b.closedAt || '').localeCompare(String(a.closedAt || '')));
      await writeCollection('fechamentos', next);
      return sendJson(res, bulk ? 200 : 201, { ok: true, itens: next, salvos: list.length, total: next.length });
    }
    if (method === 'PUT') {
      const body = parseBody(req);
      if (!body || !body.id) return sendJson(res, 400, { ok: false, erro: 'Campo "id" é obrigatório.' });
      const err = validate(body);
      if (err) return sendJson(res, 400, { ok: false, erro: err });
      const items = await readCollection('fechamentos');
      const idx = items.findIndex(x => x.id === String(body.id));
      if (idx === -1) return sendJson(res, 404, { ok: false, erro: 'Fechamento não encontrado.' });
      const n = normalize(Object.assign({}, items[idx], body));
      items[idx] = n;
      await writeCollection('fechamentos', items);
      return sendJson(res, 200, { ok: true, item: n });
    }
    if (method === 'DELETE') {
      const id = req.query && req.query.id;
      if (!id) return sendJson(res, 400, { ok: false, erro: 'Informe ?id= do fechamento.' });
      const items = await readCollection('fechamentos');
      const next = items.filter(x => x.id !== String(id));
      if (next.length === items.length) return sendJson(res, 404, { ok: false, erro: 'Fechamento não encontrado.' });
      await writeCollection('fechamentos', next);
      return sendJson(res, 200, { ok: true, removidos: 1, total: next.length });
    }
    res.setHeader('Allow', 'GET, POST, PUT, DELETE');
    return sendJson(res, 405, { ok: false, erro: 'Método não permitido.' });
  } catch (e) {
    return sendJson(res, 500, { ok: false, erro: 'Erro no armazenamento: ' + (e && e.message ? e.message : 'desconhecido') });
  }
};
