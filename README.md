# Bolo da Hora — Cardápio Digital + Painel (Vercel)

Cardápio digital do **Bolo da Hora** (Fortaleza/CE) em um único arquivo HTML estático (`public/index.html`), com painel administrativo e uma API serverless opcional para sincronizar os dados entre dispositivos.

## O que o projeto tem

- **Cardápio público:** busca, categorias, carrinho, pedido pelo WhatsApp e botões **"Pedir no iFood"** (topo e rodapé) com link externo configurável.
- **Painel administrativo** (login por PIN, padrão `1234`):
  - **Fluxo de caixa:** lançamentos de entradas/saídas, saldo, gráficos, filtros, dados de exemplo e exportação CSV.
  - **Desempenho da loja:** faturamento, pedidos, ticket médio, formas de pagamento, produtos mais vendidos, horários de pico e registro rápido de pedido.
  - **Fechamento de caixa:** abertura de caixa (saldo inicial, responsável, data/hora), movimentos do dia (suprimentos, sangrias, entradas e saídas do fluxo de caixa), conferência por forma de pagamento com diferença sobra/falta, fechamento com observação, histórico com detalhes, exclusão, exportação CSV, cópia do texto e impressão.
  - **Configurações:** link do iFood, troca de PIN e configuração do servidor (URL do backend e token admin opcional).
- **API serverless** em `api/` para fluxo de caixa, fechamentos e pedidos, com persistência em **Vercel KV / Upstash Redis** (via REST) ou fallback local em arquivo `/tmp` para desenvolvimento.
- **Funciona 100% offline:** sem backend configurado, todos os dados ficam no `localStorage` do navegador e a sincronização é opcional.

> Este projeto **não** possui integração com a API do iFood (sem OAuth, sem credenciais). O iFood aparece apenas como link externo ("Pedir no iFood").

## Estrutura

```
bolo-da-hora-vercel/
├── public/
│   └── index.html        # cardápio público + painel administrativo
├── api/
│   ├── caixa.js          # /api/caixa (lançamentos do fluxo de caixa)
│   ├── fechamentos.js    # /api/fechamentos (fechamentos de caixa)
│   ├── pedidos.js        # /api/pedidos (pedidos do desempenho)
│   └── hello.js          # /api/hello (status da API e modo de armazenamento)
├── lib/
│   └── store.js          # adaptador de armazenamento (KV REST ou /tmp local)
├── vercel.json           # funções api/*.js com maxDuration 10
├── package.json
├── .gitignore
└── README.md
```

## Como rodar localmente

1. Só abrir o HTML (funciona offline): abra `public/index.html` no navegador.
2. Simular a Vercel (para testar a API):

```bash
npm install -g vercel   # ou use npx vercel
npm run dev             # npx vercel dev
```

Acesse `http://localhost:3000`. Teste a API em `http://localhost:3000/api/hello`.

Sem variáveis de ambiente, a API grava em `/tmp/bolo-da-hora-store/*.json` (apenas local). Para usar o mesmo adaptador KV localmente, crie um `.env.local` com as variáveis abaixo.

## Persistência na Vercel (Vercel KV / Upstash)

**Importante:** na Vercel, arquivos em `/tmp` **não persistem** entre invocações. Para que fluxo de caixa, fechamentos e pedidos fiquem salvos de verdade, é preciso conectar um banco KV ao projeto:

1. No dashboard da Vercel, abra o projeto → **Storage** → **Create Database** → **KV** (Upstash Redis).
2. Conecte o KV ao projeto (Connect Project). A Vercel cria automaticamente as variáveis:
   - `KV_REST_API_URL`
   - `KV_REST_API_TOKEN`
3. Faça um novo deploy (Redeploy) para que as funções passem a usar o KV.
4. Verifique em `https://SEU-PROJETO.vercel.app/api/hello`: o campo `armazenamento` deve retornar `"kv"`.

O adaptador também aceita `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN`. Sem essas variáveis, `/api/hello` retorna `"armazenamento": "local"` e os dados **não persistem na Vercel** — servem apenas para teste local.

### Autenticação opcional da API

- Se a variável `ADMIN_TOKEN` **não** existir, a API fica aberta (modo desenvolvimento).
- Se `ADMIN_TOKEN` existir, todas as rotas exigem o header `X-Admin-Token: <valor>`. No painel, preencha o campo **Token admin** em **Configurações → Servidor**.
- Configure `ADMIN_TOKEN` em **Settings → Environment Variables** na Vercel quando quiser proteger a API.

## Rotas da API

Todas respondem JSON. Em caso de erro: `{ "ok": false, "erro": "..." }` com status HTTP adequado (400 validação, 401 token, 404 não encontrado, 405 método, 500 armazenamento).

### `/api/caixa` — lançamentos do fluxo de caixa

- `GET /api/caixa` → `{ ok: true, itens: [...], total }`
- `GET /api/caixa?id=...` → `{ ok: true, item }`
- `POST /api/caixa` → cria um lançamento (`date` AAAA-MM-DD, `type` `in`/`out`, `desc`, `amount` > 0, `cat`, `pay`)
- `POST /api/caixa` com `{ "itens": [...] }` → cria/atualiza em lote (usado pela sincronização do painel)
- `PUT /api/caixa` → atualiza pelo `id` no corpo
- `DELETE /api/caixa?id=...` → remove

### `/api/fechamentos` — fechamentos de caixa

- `GET /api/fechamentos` → `{ ok: true, itens: [...], total }`
- `GET /api/fechamentos?id=...` → `{ ok: true, item }`
- `POST /api/fechamentos` → cria um fechamento (`responsavel` obrigatório; `saldoInicial`, `totalContado`, `saldoFinalEsperado`, `diferenca`, `entradasPorForma`, `contadoPorForma`, `observacao`, `movimentos` etc.)
- `POST /api/fechamentos` com `{ "itens": [...] }` → cria/atualiza em lote
- `PUT /api/fechamentos` → atualiza pelo `id`
- `DELETE /api/fechamentos?id=...` → remove

### `/api/pedidos` — pedidos do desempenho

- `GET /api/pedidos` / `GET /api/pedidos?id=...`
- `POST /api/pedidos` (um pedido ou `{ "itens": [...] }`): `date`, `total` (>= 0), `client`, `channel`, `pay`, `items` (lista)
- `PUT /api/pedidos` / `DELETE /api/pedidos?id=...`

### `/api/hello`

- `GET /api/hello` → `{ ok: true, armazenamento: "kv" | "local", horario }`

## Por que os dados ficam só locais / como ativar persistência na Vercel

Se o painel mostra **"Local"** ou em **Configurações → Servidor** aparece *"armazenamento: local (NÃO persistente)"*, o site está salvando apenas no `localStorage` do navegador (ou em `/tmp` na Vercel, que não persiste). Isso acontece por dois motivos:

1. **O banco (Vercel KV) ainda não foi criado no projeto.** Sem `KV_REST_API_URL` e `KV_REST_API_TOKEN`, a API usa um arquivo temporário em `/tmp`, que some a cada invocação.
2. **A URL do backend está vazia e o site não está na Vercel**, ou a API não respondeu (rede/401).

Para ativar a persistência de verdade:

1. No dashboard da Vercel, abra o projeto → **Storage** → **Create Database** → **KV** (Upstash Redis).
2. Clique em **Connect Project** e selecione o projeto do Bolo da Hora. As variáveis `KV_REST_API_URL` e `KV_REST_API_TOKEN` são criadas automaticamente.
3. Faça **Redeploy** (Deployments → ⋯ → Redeploy) para as funções lerem as novas variáveis.
4. Abra o painel → **Configurações → Servidor** (ou clique em **Testar conexão**). A linha de status deve mostrar **"armazenamento: kv (persistente)"**. Também é possível conferir em `https://SEU-PROJETO.vercel.app/api/hello` (`"armazenamento": "kv"`).
5. A partir daí, **cada alteração no painel é enviada automaticamente ao servidor** (com atraso de ~600 ms para agrupar alterações rápidas), e o indicador no topo das abas mostra **Sincronizado**.

> Sem o KV, o site continua funcionando normalmente, mas os dados ficam apenas no navegador em que foram criados e não aparecem em outro celular/computador.

## Sincronização no painel (automática)

- Em **Configurações → Servidor (sincronização)**:
  - **URL do backend:** deixe vazio para usar a mesma origem (`/api` do próprio site) — na Vercel funciona automaticamente. Preencha apenas se o backend estiver em outro endereço.
  - **Token admin (opcional):** só se `ADMIN_TOKEN` estiver configurado na Vercel.
  - Botões **Salvar servidor** e **Testar conexão**; abaixo aparece o resultado de `/api/hello` com o modo de armazenamento (**kv** persistente ou **local** não persistente).
- **Auto-save:** ao criar/editar/excluir lançamento no Fluxo de caixa, registrar pedido rápido, abrir/fechar caixa, adicionar/remover suprimento ou sangria, remover dados de exemplo etc., o painel agenda um envio automático (debounce de ~600 ms) para `POST /api/caixa`, `POST /api/pedidos` ou `POST /api/fechamentos` com a lista completa de itens. O envio roda em segundo plano e não bloqueia a interface.
- **Ao abrir o painel:** é feita uma sincronização completa silenciosa (envia os dados locais, baixa o que existir no servidor e faz o merge por `id`).
- Os botões **Sincronizar com servidor** continuam disponíveis em **Fluxo de caixa**, **Desempenho da loja** e **Fechamento de caixa**, com indicador **Local / Sincronizado**.
- Se a API não responder (404, erro, sem rede ou 401), o indicador volta para **Local** e o painel **continua funcionando normalmente com os dados locais** (`localStorage`). Nada é perdido; o próximo envio bem-sucedido reenvia a lista completa.
- A sessão de caixa **aberta** (saldo inicial, responsável, movimentos e valores contados em andamento) fica no `localStorage`; o que é enviado ao servidor são os **fechamentos concluídos** (histórico).

## Como publicar na Vercel via GitHub

1. Crie o repositório no GitHub e envie o conteúdo desta pasta (branch `main`).
2. Em [vercel.com](https://vercel.com) → **Add New… → Project** → selecione o repositório.
3. Configurações: Framework `Other`, Root Directory `./`, Build Command vazio, Output Directory `public`.
4. Deploy. Depois crie o **KV** (seção acima) e faça Redeploy.
5. Cada `git push` na `main` publica automaticamente.

## Onde trocar o link do iFood

- **Pelo painel:** rodapé → **Área restrita · Painel administrativo** → PIN (padrão `1234`) → **Configurações** → **Link da loja no iFood** → **Salvar link**. Fica salvo no `localStorage` daquele navegador.
- **No código (vale para todos):** em `public/index.html`, no início do primeiro `<script>`:

```js
// CONFIGURE AQUI: link da sua loja no iFood.
const IFOOD_URL = "https://www.ifood.com.br/";
```

Troque pelo link real da loja. O valor atual é um placeholder genérico.

## Painel e PIN

- Acesso pelo botão no rodapé ou adicionando `#admin` à URL.
- PIN padrão: `1234`. Pode ser alterado em **Alterar PIN** (menu lateral) ou em **Configurações**. Fica salvo no navegador; para voltar ao padrão, limpe os dados do site.
- O **Fechamento de caixa** fica salvo no `localStorage` na chave `bdh_cash_close`.

## Como adicionar novas funções em `api/`

Cada arquivo `.js` em `api/` vira uma rota `/api/nome`. Use o helper `lib/store.js`:

```js
// api/exemplo.js
const { readCollection, writeCollection, sendJson, checkAuth } = require('../lib/store');
module.exports = async (req, res) => {
  if (!checkAuth(req, res)) return;
  if (req.method !== 'GET') return sendJson(res, 405, { ok: false, erro: 'Método não permitido.' });
  const itens = await readCollection('exemplo');
  sendJson(res, 200, { ok: true, itens });
};
```

Segredos devem ficar nas **Environment Variables** da Vercel, nunca no HTML nem no repositório.
