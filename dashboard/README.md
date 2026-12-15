# ProAgncy Ads Live — Dashboard Meta Ads (Agência + Portal do Cliente)

Painel de acompanhamento **ao vivo** para contas de anúncios da **Meta Ads (Facebook & Instagram)**, com **zero dependências externas** (roda diretamente com Node.js nativo), streaming em tempo real via **Server-Sent Events (SSE)**, **Central de Alertas** automática e **Links Compartilháveis isolados por cliente**.

## Como iniciar

```powershell
cd dashboard
node server.js
```

Acesse no navegador:
- **Painel da Agência:** `http://127.0.0.1:3030`
- **Portal do Cliente:** gerado automaticamente em cada card de cliente (`/cliente/<slug>?k=<token-exclusivo>`)

> Opcional: copie `.env.example` para `.env` se preferir definir `PORT`, `META_ACCESS_TOKEN` ou `AGENCY_PIN` por variáveis de ambiente.

## Recursos incluídos

- **Painel Consolidado da Agência (`/`)**
  - KPIs globais em tempo real: Investimento, Receita Atribuída, ROAS Médio, Vendas, Leads, CPA/CPL, CTR, CPC, CPM e Saúde das Contas.
  - Gráfico interativo em SVG (Gasto × Receita, Gasto × Conversões, Cliques × CTR) com tooltip por data.
  - **Central de Alertas Automáticos**: detecta pagamento pendente/conta desativada, saldo baixo, ROAS abaixo da meta, CPA/CPL elevado, ritmo mensal (pacing) acelerado ou atrasado e fadiga de criativo (frequência alta).
  - **Feed ao Vivo (SSE)**: atualiza métricas e eventos sem recarregar a página.
  - Visão em **Cards com sparklines e barra de pacing mensal** ou **Tabela completa**, com busca, filtros e ordenação.
- **Visão Individual e Portal Compartilhável do Cliente (`/cliente/<slug>?k=<token>`)**
  - Cada cliente recebe um link único com token criptográfico (com opção de **revogar e gerar novo link** a qualquer momento).
  - Isolamento validado no servidor: o cliente vê **apenas a própria conta**, sem notas internas, sem outros clientes e sem acesso às credenciais da agência.
  - Inclui pacing mensal detalhado, gráfico diário, tabela de campanhas, top criativos e botão **Exportar PDF / Imprimir**.
- **Integração Real com Meta Marketing API (Graph API v21.0+)**
  - Clique em **Meta API** no topo do painel para colar seu **System User Token** do Meta Business Manager.
  - Botão **Testar Conexão & Listar Contas Meta**: valida o token na API oficial e permite **importar contas de anúncios com 1 clique**.
  - Funciona em **Modo Demonstração ao Vivo** imediatamente e permite alternar globalmente ou por conta individual (`inherit`, `live`, `demo`).

## Passo a passo para conectar a Meta Marketing API oficial

1. Acesse o **Meta Business Suite** → **Configurações do Negócio** → **Usuários** → **Usuários do Sistema**.
2. Crie um usuário do sistema (ex: `ProAgncy Dashboard`) como **Administrador** e atribua as Contas de Anúncios dos seus clientes em **Adicionar ativos**.
3. Clique em **Gerar novo token**, selecione seu aplicativo do [Meta for Developers](https://developers.facebook.com/) (com o produto *Marketing API* ativo) e marque:
   - `ads_read`
   - `read_insights`
   - `business_management` *(opcional, útil para listar todas as contas da BM)*
4. Cole o token na aba **Meta API** do dashboard (ou em `dashboard/.env` na variável `META_ACCESS_TOKEN`), clique em **Testar Conexão** e altere o modo para **Meta Marketing API Oficial**.

## Estrutura da pasta `dashboard/`

- `server.js` — Servidor HTTP, API REST, cache de rate-limit e streaming SSE
- `lib/store.js` — Persistência local em `data/store.json`, sanitização e tokens de compartilhamento
- `lib/metaApi.js` — Cliente oficial da Meta Graph API v21.0+ (`insights`, `campaigns`, `ads`, `me/adaccounts`)
- `lib/simulator.js` — Motor de telemetria ao vivo para o Modo Demonstração
- `lib/analytics.js` — Motor de métricas derivadas, pacing mensal e regras de alerta
- `public/` — Interface completa (`index.html`, `styles.css`, `charts.js`, `app.js`)
