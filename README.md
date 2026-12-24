# Bolo da Hora — Cardápio Digital (Vercel)

Cardápio digital do **Bolo da Hora** (Fortaleza/CE), em um único arquivo HTML estático (`public/index.html`), com:

- Cardápio público com busca, categorias, carrinho e envio do pedido pelo WhatsApp;
- Botão **"Pedir no iFood"** no topo (hero) e no rodapé, apontando para o link externo da loja no iFood;
- Painel administrativo (área restrita) com login por PIN, abas **Fluxo de caixa**, **Desempenho da loja** e **Configurações** (link do iFood e troca de PIN);
- Exemplo mínimo de função serverless em `api/hello.js`, apenas como ponto de partida para o backend próprio.

> **Importante:** este projeto **não** possui integração com a API do iFood (sem OAuth, sem credenciais, sem backend antigo). O backend anterior com OAuth foi descontinuado e não faz parte deste repositório.

## Estrutura do projeto

```
bolo-da-hora-vercel/
├── public/
│   └── index.html      # site completo (cardápio público + painel administrativo)
├── api/
│   └── hello.js        # função serverless de exemplo (placeholder)
├── vercel.json         # configuração da Vercel (site estático + functions)
├── package.json        # scripts de desenvolvimento/deploy
├── .gitignore
└── README.md
```

## Como rodar localmente

Opção 1 — apenas abrir o HTML:

- Abra `public/index.html` diretamente no navegador (funciona offline, pois imagens, CSS e JS estão embutidos).

Opção 2 — simular a Vercel (recomendado para testar `api/`):

```bash
npm install -g vercel   # ou use npx vercel
npm run dev             # equivale a: npx vercel dev
```

Depois acesse `http://localhost:3000`. A função de exemplo fica em `http://localhost:3000/api/hello`.

Também é possível servir apenas o estático com:

```bash
npm start               # equivale a: npx serve public
```

## Como publicar na Vercel via GitHub

1. Crie um repositório novo no GitHub (ex.: `bolo-da-hora`) e envie o conteúdo desta pasta:

   ```bash
   git init
   git add .
   git commit -m "Projeto Bolo da Hora para Vercel"
   git branch -M main
   git remote add origin https://github.com/SEU-USUARIO/bolo-da-hora.git
   git push -u origin main
   ```

2. Acesse [vercel.com](https://vercel.com) → **Add New… → Project**.
3. Conecte sua conta do GitHub e selecione o repositório `bolo-da-hora`.
4. Configurações do projeto:
   - **Framework Preset:** `Other`;
   - **Root Directory:** `./` (raiz do repositório);
   - **Build Command:** deixe vazio (não há build);
   - **Output Directory:** `public` (ou deixe o padrão — a Vercel detecta a pasta `public`).
5. Clique em **Deploy**. O site ficará disponível em `https://SEU-PROJETO.vercel.app`.
6. A cada `git push` na branch `main`, a Vercel publica automaticamente uma nova versão.

Não é necessário configurar variáveis de ambiente, banco de dados ou segredos.

## Onde trocar o link do iFood

Há duas formas — as duas alteram o destino dos botões **"Pedir no iFood"** do cardápio público:

1. **Pelo painel administrativo (mais fácil, sem mexer no código):**
   - No rodapé do cardápio, clique em **"Área restrita · Painel administrativo"**;
   - Entre com o PIN (padrão **1234**);
   - Abra a aba **Configurações**;
   - Cole o link da sua loja no iFood (ex.: `https://www.ifood.com.br/delivery/fortaleza-ce/bolo-da-hora-.../`) e clique em **Salvar link**.
   - O link fica salvo no `localStorage` do navegador e passa a valer imediatamente naquele navegador. Use **Restaurar padrão** para voltar ao link genérico.

2. **Direto no código (vale para todos os visitantes):**
   - Abra `public/index.html`;
   - No início do primeiro `<script>` (parte pública), procure:

     ```js
     // CONFIGURE AQUI: link da sua loja no iFood.
     const IFOOD_URL = "https://www.ifood.com.br/";
     ```

   - Troque o valor de `IFOOD_URL` pelo link real da loja no iFood.
   - O valor atual é apenas um **placeholder** (site genérico do iFood); o botão funciona, mas ainda não leva à loja.

## Painel administrativo e PIN

- Acesso: botão **"Área restrita · Painel administrativo"** no rodapé, ou adicionando `#admin` ao final da URL.
- **PIN padrão: `1234`**. O PIN pode ser alterado em **Alterar PIN** (menu lateral) ou na aba **Configurações**.
- O PIN alterado e o link do iFood ficam salvos no `localStorage` do navegador (não há servidor/banco). Para voltar ao PIN padrão, limpe os dados do site no navegador.
- Abas disponíveis:
  - **Fluxo de caixa:** lançamentos de entradas/saídas, saldo, gráfico, filtros, dados de exemplo, exportação CSV;
  - **Desempenho da loja:** faturamento, pedidos, ticket médio, formas de pagamento, produtos mais vendidos, horários de pico e registro rápido de pedido;
  - **Configurações:** edição do link do iFood e troca de PIN.

## Como adicionar novas funções em `api/`

Cada arquivo `.js` dentro de `api/` vira uma rota serverless na Vercel:

- `api/hello.js` → `https://SEU-PROJETO.vercel.app/api/hello`
- `api/pedidos.js` → `https://SEU-PROJETO.vercel.app/api/pedidos`

Modelo mínimo (CommonJS, Node.js):

```js
// api/pedidos.js
module.exports = async (req, res) => {
  if (req.method === 'GET') {
    return res.status(200).json({ ok: true, pedidos: [] });
  }
  if (req.method === 'POST') {
    const body = req.body; // JSON enviado pelo cliente
    return res.status(201).json({ ok: true, recebido: body });
  }
  res.setHeader('Allow', 'GET, POST');
  return res.status(405).json({ ok: false, erro: 'Método não permitido.' });
};
```

- Não é necessário configurar rotas manualmente; o `vercel.json` já aplica `maxDuration: 10` para `api/*.js`.
- Para testar localmente, rode `npm run dev` e acesse `/api/nome-da-funcao`.
- Segredos (chaves de API, tokens) devem ficar em **Environment Variables** no painel da Vercel — nunca no HTML nem no repositório.
- Se precisar de dependências, adicione-as em `dependencies` no `package.json`.
