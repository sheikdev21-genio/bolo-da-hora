// Rota /api/hello — teste de disponibilidade da API.
// Retorna o modo de armazenamento ativo: "kv" (Vercel KV/Upstash configurado)
// ou "local" (arquivo em /tmp, apenas desenvolvimento local — não persiste na Vercel).
const { storageMode, sendJson } = require('../lib/store');
module.exports = (req, res) => {
  sendJson(res, 200, {
    ok: true,
    mensagem: 'API do Bolo da Hora no ar.',
    armazenamento: storageMode(),
    horario: new Date().toISOString()
  });
};
