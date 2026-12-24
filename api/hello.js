// PLACEHOLDER: função serverless de exemplo da Vercel (Node.js).
// Este arquivo NÃO contém integração com iFood, OAuth ou banco de dados.
// Use-o como modelo para plugar o seu próprio backend: crie outros arquivos
// em api/ (ex.: api/pedidos.js) e cada um vira uma rota /api/pedidos.
//
// Teste local com `npm run dev` e acesse http://localhost:3000/api/hello
module.exports = (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.status(200).json({
    ok: true,
    mensagem: 'API do Bolo da Hora no ar.',
    horario: new Date().toISOString()
  });
};
