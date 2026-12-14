# PromoPay — Gestão & Pagamento de Promotores (Bicos)

Aplicação web corporativa desenvolvida para **importar, auditar, conciliar, gerenciar e exportar** a programação mensal de pagamentos de promotores terceirizados (bicos), com indicadores financeiros em tempo real e arquitetura de **retenção zero de dados sensíveis (Zero-Retention)**.

---

## 1. Visão Geral do Fluxo Operacional

1. **Autenticação:** O operador acessa o sistema mediante login com e-mail e senha (autenticado via Supabase Auth).
2. **Importação da Planilha Base (`.xlsx`):** A aplicação inicia sempre **em branco** e lê localmente no navegador as 3 abas padrão (`PROMOTORES`, `Transferências` e `Dados Bancários (Representante)`).
3. **Importação do Volume de Vendas (`.xlsx`):** Opcionalmente, lê apenas a aba `Volume de Venda` da planilha consolidada de faturamento para calcular automaticamente o peso dos bicos sobre o faturamento de cada Rede e sobre o faturamento total da empresa (`PHILAR` e `Silvianópolis Filial`), com histórico cronológico de janeiro a dezembro.
4. **Auditoria & Gestão:** O operador acompanha o **Semáforo de Conciliação Financeira** em tempo real (`R$ 0,00` de diferença), cadastra novos bicos, edita dados, cancela/reativa ou exclui registros.
5. **Exportação Financeira (`.xlsx`):** Gera e baixa o arquivo final pronto para o setor Financeiro com 4 abas formatadas (`Resumo_Conciliacao`, `Programacao_Transferencias`, `Programacao_Representantes` e `Base_Completa_Auditoria`).
6. **Encerramento Seguro:** Ao clicar em **Sair** ou fechar a aba do navegador, a sessão é encerrada e todos os dados são apagados imediatamente da memória.

---

## 2. Funcionalidades Principais

- **Semáforo de Conciliação Financeira (fixo no topo):** compara em tempo real `Base Ativa` vs. `Transferências (Empresa) + Representantes (Repasse)` usando aritmética em centavos inteiros para evitar desvios de ponto flutuante.
- **Dashboard & Indicadores:**
  - Filtros globais por **Rede** e **Empresa Pagadora** (`Silvianópolis Filial` / `PHILAR`).
  - Cards de KPI com tooltips explicativos (`?`), gráficos horizontais (Top Redes por Custo Total e por Quantidade de Bicos) e tabela analítica por Rede & Loja.
  - Colunas de impacto financeiro (`Fat. Rede/Loja`, `% s/ Fat. Rede`, `% s/ Nosso Fat.` e `% Orç.`), com seletor de mês em ordem cronológica e modal de vínculo rápido por Nome Fantasia (`Matriz`) ou Razão Social (`Cliente`).
- **Promotores Ativos:** busca rápida, filtros por pagador/rede/empresa, visualização de histórico mensal (`Jan–Nov`), edição, cancelamento com motivo/data e exclusão definitiva com confirmação.
- **Transferências (Empresa):** lista automática de pagamentos diretos (`Pagador = Empresa`, valor > 0), auditoria de dados bancários incompletos e cópia rápida de dados para pagamento.
- **Representantes (Repasse Consolidado):** agrupamento automático por representante (ex.: `Gilter` com favorecido `JB Intermediações` nos dados bancários), acordeão **"Ver Bicos"** para auditoria individual e edição de contas bancárias/apelidos.
- **Cancelados:** controle dos registros zerados na programação vigente com opção de **Reativar** (preservando o valor anterior) ou **Excluir**.

---

## 3. Arquitetura e Camadas de Segurança (Documentação para Auditoria)

O PromoPay foi desenhado seguindo o princípio de **minimização de dados e exposição mínima (Defense in Depth)**:

### 3.1. Retenção Zero de Dados Sensíveis (Zero-Retention / 100% Client-Side)
- **Nenhum dado de negócio ou PII sai do navegador do usuário:** nomes de promotores, CPFs, telefones, contas bancárias, valores de pagamento e dados de faturamento das planilhas `.xlsx` são processados **exclusivamente na memória RAM da aba do navegador** via SheetJS (`xlsx`).
- **Zero gravação em banco de dados:** o código de produção (`src/`) **não realiza nenhuma operação de leitura ou escrita em tabelas de banco de dados** (nenhuma chamada `.from(...)` ao Postgres). O Supabase é utilizado **unicamente para autenticação**.
- **Zero persistência em `localStorage`:** a aplicação não grava dados sensíveis em `localStorage` e executa limpeza proativa de chaves legadas (`purgeBrowserStorage()`) ao inicializar e ao encerrar a sessão.
- **Limpeza imediata ao sair ou fechar a aba:** ao clicar em **Sair** ou fechar a aba, todo o estado em memória é destruído (`resetAllMemoryState()`), garantindo que o próximo acesso sempre comece **100% em branco**.

### 3.2. Autenticação e Gestão de Sessão
- **Provedor:** Supabase Auth (autenticação baseada em JWT assinado sobre HTTPS/TLS).
- **Sessão restrita à aba (`window.sessionStorage`):** configurada em [`src/lib/supabase.ts`](src/lib/supabase.ts) para que o token de sessão seja descartado automaticamente ao fechar a aba ou o navegador, mitigando sequestro de sessão em computadores compartilhados.
- **Tela de Login sem exposição de credenciais:** o campo de e-mail inicia vazio (sem pré-preenchimento de usuário administrativo) e mensagens de erro não enumeram contas válidas.
- **Política de senha:** troca de senha autenticada disponível dentro do sistema ([`src/components/ChangePasswordModal.tsx`](src/components/ChangePasswordModal.tsx)) com exigência mínima de **8 caracteres**.

### 3.3. Gestão de Segredos e Higiene de Repositório
- **Apenas chave pública no frontend:** o build do Vite recebe exclusivamente `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` (chave pública de cliente). Nenhuma `service_role` ou `SUPABASE_SECRET_KEY` é utilizada ou exposta no código cliente ou nas variáveis de ambiente do Vercel.
- **Bloqueio via `.gitignore`:** arquivos `.env`, `.env.*`, planilhas `*.xlsx`/`*.xls` e capturas de tela (`Print/`, `prints/`) são explicitamente ignorados e **nunca** foram versionados no histórico do Git.

### 3.4. Cabeçalhos HTTP de Segurança (Vercel)
Configurados em [`vercel.json`](vercel.json) para todas as rotas:

| Cabeçalho | Valor | Proteção |
|---|---|---|
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` | Força HTTPS (HSTS) e previne downgrade SSL |
| `X-Content-Type-Options` | `nosniff` | Bloqueia MIME-type sniffing |
| `X-Frame-Options` | `DENY` | Bloqueia carregamento em `<iframe>` (anti-clickjacking) |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Evita vazamento de URL/parâmetros para origens externas |
| `Cross-Origin-Opener-Policy` | `same-origin` | Isola o contexto de janela contra ataques cross-origin |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` | Bloqueia acesso desnecessário a APIs de hardware |

### 3.5. Segurança de Código e Tratamento de Planilhas
- **Prevenção contra XSS:** React com escape nativo de DOM; ausência total de `dangerouslySetInnerHTML`, `innerHTML`, `eval()` ou `new Function()`.
- **Prevenção contra Excel Formula Injection (CWE-1236):** na exportação (`.xlsx`) em [`src/utils/excelExporter.ts`](src/utils/excelExporter.ts), toda célula textual iniciada por `=`, `+`, `-` ou `@` é sanitizada com apóstrofo prefixado (`'`), impedindo execução indevida de fórmulas no Excel do setor Financeiro.
- **Proteção contra arquivos abusivos:** validação de extensão (`.xlsx`, `.xls`, `.xlsm`) e limite máximo de **25 MB** por arquivo na importação ([`src/utils/excelParser.ts`](src/utils/excelParser.ts)).
- **Transparência sobre dependências (`xlsx@0.18.5`):** o pacote comunitário `xlsx` no npm possui avisos públicos conhecidos de Prototype Pollution / ReDoS (sem correção publicada no registro npm padrão). **Controles compensatórios adotados:** (1) execução 100% client-side no navegador do usuário autenticado (sem impacto em servidor/backend), (2) leitura restrita à aba necessária (`bookSheets` + `sheets`), (3) limite de 25 MB por arquivo e (4) uso restrito a planilhas corporativas internas.

### 3.6. Governança Operacional Recomendada (Painéis Externos)
- **Supabase Dashboard:** manter *"Allow new users to sign up"* **desativado** em *Authentication → Sign In / Providers*, garantindo que apenas contas provisionadas internamente possam autenticar.
- **Credenciais:** utilizar senha forte (12+ caracteres) na conta de operação e rotacionar periodicamente via botão **Alterar Senha**.
- **GitHub:** manter o repositório configurado como **Privado** (o deploy contínuo no Vercel funciona normalmente em repositórios privados).
- **Schema SQL de referência:** o arquivo [`supabase/schema.sql`](supabase/schema.sql) contém o modelo relacional com **Row-Level Security (RLS)** habilitado por `owner_id = auth.uid()` e acesso `anon` bloqueado, mantido apenas como referência arquitetural caso a persistência em nuvem seja habilitada futuramente. No modo atual (**Zero-Retention**), nenhuma tabela de negócio é gravada.

---

## 4. Stack Tecnológica e Estrutura do Projeto

- **Frontend:** React 19, TypeScript (strict), Vite 6, Tailwind CSS v4
- **Gráficos & Ícones:** Recharts, Lucide React
- **Planilhas:** SheetJS (`xlsx`, carregado sob demanda via code-splitting)
- **Autenticação:** `@supabase/supabase-js` (versão fixa com `package-lock.json`)
- **Hospedagem:** Vercel

```text
├── public/favicon.svg          # Identidade visual do PromoPay
├── supabase/schema.sql         # Schema SQL de referência (com RLS)
├── vercel.json                 # Headers HTTP de segurança e rewrite SPA
├── .env.example                # Modelo de variáveis públicas do Vite
└── src/
    ├── lib/supabase.ts         # Cliente Supabase Auth (sessionStorage)
    ├── types/index.ts          # Tipagens TypeScript do domínio
    ├── utils/
    │   ├── format.ts           # Cálculos em centavos, conciliação e aliases
    │   ├── excelParser.ts      # Leitura inteligente de PROMOTORES e Volume de Venda
    │   ├── excelExporter.ts    # Exportação financeira (4 abas) com proteção CWE-1236
    │   └── sampleData.ts       # Dados demonstrativos opcionais
    └── components/
        ├── LoginScreen.tsx         # Autenticação por e-mail/senha
        ├── ChangePasswordModal.tsx # Troca segura de senha (mín. 8 caracteres)
        ├── ConciliationBar.tsx     # Semáforo financeiro fixo no topo
        ├── DashboardTab.tsx        # Indicadores, gráficos, faturamento e histórico
        ├── PromotoresTab.tsx       # Base ativa, busca, edição, cancelamento e exclusão
        ├── TransferenciasTab.tsx   # Pagamentos diretos pela Empresa
        ├── RepresentantesTab.tsx   # Repasses consolidados e dados bancários
        ├── CanceladosTab.tsx       # Histórico de cancelados e reativação
        ├── BicoModal.tsx           # Cadastro e edição de promotores
        ├── CancelModal.tsx         # Confirmação de cancelamento e reativação
        ├── ConfirmModal.tsx        # Modais de confirmação estilizados
        ├── ImportModal.tsx         # Upload drag-and-drop de planilhas .xlsx
        ├── FaturamentoLinkModal.tsx# Vínculo 1-clique por Matriz ou Razão Social
        ├── HistoryModal.tsx        # Histórico mensal individual do promotor
        └── InfoTooltip.tsx         # Tooltips explicativos nos indicadores
```

---

## 5. Como Executar Localmente e Deploy

### Variáveis de Ambiente
Crie um arquivo `.env` na raiz com base em [`.env.example`](.env.example):

```env
VITE_SUPABASE_URL=https://seu-projeto.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_sua_chave_aqui
```

### Desenvolvimento Local

```bash
npm install
npm run dev
```

### Build de Produção (Vercel)

```bash
npm run build
```

No **Vercel**, configure apenas `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` em *Settings → Environment Variables* (Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist`).
