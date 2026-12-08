# PromoPay — Gestão & Pagamento de Promotores (Bicos)

Aplicação web completa para importação, auditoria, conciliação financeira e exportação da programação de pagamentos de promotores terceirizados (bicos).

## Funcionalidades

- **Importação Inteligente (`.xlsx`)**: Leitura das abas `PROMOTORES` (cabeçalho na linha 5), `Transferências` e `Dados Bancários (Representante)`, com detecção automática de cancelados e inferência de pagador (`Empresa` vs. `Representante`).
- **Semáforo de Conciliação Financeira**: Barra fixa no topo comparando Base Ativa, Transferências (Empresa), Representantes (Repasse) e Diferença em tempo real.
- **Dashboard & Indicadores**: Filtros por Rede e Empresa Pagadora (`Silvianópolis Filial`, `PHILAR`), KPIs, gráficos de barras horizontais e tabela analítica por Rede & Loja.
- **Gestão Completa**: Cadastro de novos bicos (`+ Novo Bico`), edição, cancelamento automático com motivo/data e reativação.
- **Exportação Financeira (`.xlsx`)**: Gera relatório formatado com 4 abas (`Resumo_Conciliacao`, `Programacao_Transferencias`, `Programacao_Representantes`, `Base_Completa_Auditoria`).
- **Persistência Local**: Salvamento automático via `localStorage`.

## Rodar localmente

```bash
npm install
npm run dev
```

## Build para produção (Vercel)

```bash
npm run build
```
