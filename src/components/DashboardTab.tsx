import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Building2,
  ChevronDown,
  ChevronRight,
  DollarSign,
  Filter,
  PieChart,
  Search,
  Store,
  TrendingUp,
  Users,
} from 'lucide-react';
import { Promotor } from '../types';
import { formatBRL, formatPercent, normalizeText, sumMoney } from '../utils/format';

interface DashboardTabProps {
  promotores: Promotor[];
}

const BAR_COLORS = [
  '#2563eb',
  '#3b82f6',
  '#4f46e5',
  '#6366f1',
  '#0ea5e9',
  '#0284c7',
  '#0d9488',
  '#14b8a6',
  '#64748b',
  '#94a3b8',
];

export const DashboardTab: React.FC<DashboardTabProps> = ({ promotores }) => {
  const [selectedRede, setSelectedRede] = useState<string>('TODAS');
  const [selectedEmpresa, setSelectedEmpresa] = useState<string>('TODAS');
  const [tableSearch, setTableSearch] = useState('');
  const [expandedRedes, setExpandedRedes] = useState<Record<string, boolean>>({});
  const [viewMode, setViewMode] = useState<'rede' | 'loja'>('rede');

  const ativosAll = useMemo(
    () => promotores.filter((p) => p.status === 'Ativo'),
    [promotores]
  );

  // Dynamic filter options
  const redesList = useMemo(() => {
    const set = new Set<string>();
    ativosAll.forEach((p) => {
      if (p.rede) set.add(p.rede);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [ativosAll]);

  const empresasList = useMemo(() => {
    const set = new Set<string>(['Silvianópolis Filial', 'PHILAR']);
    ativosAll.forEach((p) => {
      if (p.empresa) set.add(p.empresa);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [ativosAll]);

  // Filtered active promoters
  const filteredAtivos = useMemo(() => {
    return ativosAll.filter((p) => {
      if (selectedRede !== 'TODAS' && p.rede !== selectedRede) return false;
      if (selectedEmpresa !== 'TODAS' && p.empresa !== selectedEmpresa) return false;
      return true;
    });
  }, [ativosAll, selectedRede, selectedEmpresa]);

  // KPIs
  const kpis = useMemo(() => {
    const totalGasto = sumMoney(filteredAtivos.map((p) => p.pagamento));
    const qtdBicos = filteredAtivos.length;
    const ticketMedio = qtdBicos > 0 ? totalGasto / qtdBicos : 0;

    const empresaBicos = filteredAtivos.filter((p) => p.pagador === 'Empresa');
    const repBicos = filteredAtivos.filter((p) => p.pagador === 'Representante');
    const totalEmpresa = sumMoney(empresaBicos.map((p) => p.pagamento));
    const totalRep = sumMoney(repBicos.map((p) => p.pagamento));

    const pctEmpresa = totalGasto > 0 ? (totalEmpresa / totalGasto) * 100 : 0;
    const pctRep = totalGasto > 0 ? (totalRep / totalGasto) * 100 : 0;

    return {
      totalGasto,
      qtdBicos,
      ticketMedio,
      totalEmpresa,
      totalRep,
      pctEmpresa,
      pctRep,
      empresaCount: empresaBicos.length,
      repCount: repBicos.length,
    };
  }, [filteredAtivos]);

  // Rede breakdown for charts and analytical table
  const redeAnalytics = useMemo(() => {
    const map = new Map<
      string,
      {
        rede: string;
        qtd: number;
        total: number;
        lojas: Map<string, { loja: string; qtd: number; total: number }>;
      }
    >();

    for (const p of filteredAtivos) {
      const rede = p.rede || 'Sem Rede';
      const loja = p.loja || 'Loja não informada';

      const entry = map.get(rede) || {
        rede,
        qtd: 0,
        total: 0,
        lojas: new Map(),
      };
      entry.qtd += 1;
      entry.total = sumMoney([entry.total, p.pagamento]);

      const lojaEntry = entry.lojas.get(loja) || { loja, qtd: 0, total: 0 };
      lojaEntry.qtd += 1;
      lojaEntry.total = sumMoney([lojaEntry.total, p.pagamento]);
      entry.lojas.set(loja, lojaEntry);

      map.set(rede, entry);
    }

    const totalGeral = kpis.totalGasto;

    return Array.from(map.values())
      .map((item) => ({
        rede: item.rede,
        qtd: item.qtd,
        total: item.total,
        ticketMedio: item.qtd > 0 ? item.total / item.qtd : 0,
        participacao: totalGeral > 0 ? (item.total / totalGeral) * 100 : 0,
        lojas: Array.from(item.lojas.values())
          .map((l) => ({
            ...l,
            ticketMedio: l.qtd > 0 ? l.total / l.qtd : 0,
            participacao: totalGeral > 0 ? (l.total / totalGeral) * 100 : 0,
          }))
          .sort((a, b) => b.total - a.total),
      }))
      .sort((a, b) => b.total - a.total);
  }, [filteredAtivos, kpis.totalGasto]);

  const topRedesByCost = useMemo(
    () => [...redeAnalytics].sort((a, b) => b.total - a.total).slice(0, 10),
    [redeAnalytics]
  );

  const topRedesByQty = useMemo(
    () => [...redeAnalytics].sort((a, b) => b.qtd - a.qtd).slice(0, 10),
    [redeAnalytics]
  );

  // Filtered analytical table rows
  const filteredRedeTable = useMemo(() => {
    const q = normalizeText(tableSearch);
    if (!q) return redeAnalytics;
    return redeAnalytics.filter(
      (r) =>
        normalizeText(r.rede).includes(q) ||
        r.lojas.some((l) => normalizeText(l.loja).includes(q))
    );
  }, [redeAnalytics, tableSearch]);

  const flatLojaRows = useMemo(() => {
    const q = normalizeText(tableSearch);
    const rows: {
      rede: string;
      loja: string;
      qtd: number;
      total: number;
      ticketMedio: number;
      participacao: number;
    }[] = [];

    for (const r of redeAnalytics) {
      for (const l of r.lojas) {
        if (
          !q ||
          normalizeText(r.rede).includes(q) ||
          normalizeText(l.loja).includes(q)
        ) {
          rows.push({
            rede: r.rede,
            loja: l.loja,
            qtd: l.qtd,
            total: l.total,
            ticketMedio: l.ticketMedio,
            participacao: l.participacao,
          });
        }
      }
    }
    return rows.sort((a, b) => b.total - a.total);
  }, [redeAnalytics, tableSearch]);

  const toggleRede = (rede: string) => {
    setExpandedRedes((prev) => ({ ...prev, [rede]: !prev[rede] }));
  };

  return (
    <div className="space-y-6">
      {/* Global Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <Filter className="h-4 w-4 text-blue-600" />
            <span>Filtros Globais do Painel</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label
                htmlFor="filter-rede"
                className="text-xs font-medium text-slate-500"
              >
                Rede:
              </label>
              <select
                id="filter-rede"
                value={selectedRede}
                onChange={(e) => setSelectedRede(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="TODAS">Todas as Redes ({redesList.length})</option>
                {redesList.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="filter-empresa"
                className="text-xs font-medium text-slate-500"
              >
                Empresa Pagadora:
              </label>
              <select
                id="filter-empresa"
                value={selectedEmpresa}
                onChange={(e) => setSelectedEmpresa(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="TODAS">Todas as Empresas</option>
                {empresasList.map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
              </select>
            </div>

            {(selectedRede !== 'TODAS' || selectedEmpresa !== 'TODAS') && (
              <button
                type="button"
                onClick={() => {
                  setSelectedRede('TODAS');
                  setSelectedEmpresa('TODAS');
                }}
                className="text-xs font-medium text-blue-600 hover:text-blue-800 underline cursor-pointer"
              >
                Limpar filtros
              </button>
            )}
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Gasto Total Mensal */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Gasto Total Mensal
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <DollarSign className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900 tabular-nums">
            {formatBRL(kpis.totalGasto)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Programação ativa filtrada
          </p>
        </div>

        {/* Quantidade de Bicos Ativos */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Bicos Ativos
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.qtdBicos}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Em {redeAnalytics.length} rede(s) ativa(s)
          </p>
        </div>

        {/* Ticket Médio Geral */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Ticket Médio por Bico
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <TrendingUp className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900 tabular-nums">
            {formatBRL(kpis.ticketMedio)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Média mensal por promotor
          </p>
        </div>

        {/* Divisão Empresa vs Representante */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Empresa vs. Representante
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <PieChart className="h-5 w-5" />
            </div>
          </div>

          <div className="mt-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                <span className="h-2 w-2 rounded-full bg-blue-600" />
                Empresa ({kpis.empresaCount})
              </span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {formatBRL(kpis.totalEmpresa)}{' '}
                <span className="text-slate-500 font-normal">
                  ({formatPercent(kpis.pctEmpresa)})
                </span>
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                <span className="h-2 w-2 rounded-full bg-indigo-500" />
                Repasse ({kpis.repCount})
              </span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {formatBRL(kpis.totalRep)}{' '}
                <span className="text-slate-500 font-normal">
                  ({formatPercent(kpis.pctRep)})
                </span>
              </span>
            </div>

            {/* Progress bar */}
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 flex">
              <div
                className="bg-blue-600 transition-all duration-300"
                style={{ width: `${kpis.pctEmpresa}%` }}
              />
              <div
                className="bg-indigo-500 transition-all duration-300"
                style={{ width: `${kpis.pctRep}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Horizontal Bar Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Redes por Custo Total (R$) */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Top Redes por Custo Total (R$)
              </h3>
              <p className="text-xs text-slate-500">
                Distribuição mensal do orçamento por bandeira/rede
              </p>
            </div>
            <Building2 className="h-4 w-4 text-slate-400" />
          </div>

          {topRedesByCost.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-sm text-slate-400">
              Sem dados ativos para os filtros selecionados.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topRedesByCost}
                  layout="vertical"
                  margin={{ top: 4, right: 24, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                  <XAxis
                    type="number"
                    tickFormatter={(v) => `R$ ${Number(v).toLocaleString('pt-BR')}`}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="rede"
                    width={105}
                    tick={{ fontSize: 12, fill: '#334155', fontWeight: 500 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value: number) => [formatBRL(value), 'Custo Total']}
                    contentStyle={{
                      borderRadius: '0.5rem',
                      borderColor: '#e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="total" radius={[0, 6, 6, 0]} barSize={20}>
                    {topRedesByCost.map((_, idx) => (
                      <Cell key={idx} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Top Redes por Quantidade de Bicos */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Top Redes por Quantidade de Bicos
              </h3>
              <p className="text-xs text-slate-500">
                Volume de promotores ativos alocados por rede
              </p>
            </div>
            <Store className="h-4 w-4 text-slate-400" />
          </div>

          {topRedesByQty.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-sm text-slate-400">
              Sem dados ativos para os filtros selecionados.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topRedesByQty}
                  layout="vertical"
                  margin={{ top: 4, right: 24, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="rede"
                    width={105}
                    tick={{ fontSize: 12, fill: '#334155', fontWeight: 500 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value: number) => [`${value} bico(s)`, 'Quantidade']}
                    contentStyle={{
                      borderRadius: '0.5rem',
                      borderColor: '#e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="qtd" radius={[0, 6, 6, 0]} barSize={20}>
                    {topRedesByQty.map((_, idx) => (
                      <Cell
                        key={idx}
                        fill={BAR_COLORS[(idx + 2) % BAR_COLORS.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Analytical Table by Rede & Loja */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Tabela Analítica por Rede & Loja
            </h3>
            <p className="text-xs text-slate-500">
              Clique em uma rede para expandir o detalhamento por loja ou alterne a visualização
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium">
              <button
                type="button"
                onClick={() => setViewMode('rede')}
                className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                  viewMode === 'rede'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Agrupado por Rede
              </button>
              <button
                type="button"
                onClick={() => setViewMode('loja')}
                className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                  viewMode === 'loja'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Lista por Loja
              </button>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                placeholder="Buscar rede ou loja..."
                className="w-48 rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">
                  {viewMode === 'rede' ? 'Rede / Loja' : 'Rede'}
                </th>
                {viewMode === 'loja' && <th className="px-4 py-3">Loja</th>}
                <th className="px-4 py-3 text-right">Qtd. Bicos</th>
                <th className="px-4 py-3 text-right">Gasto Total (R$)</th>
                <th className="px-4 py-3 text-right">Ticket Médio</th>
                <th className="px-5 py-3 text-right">% Orçamento</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {viewMode === 'rede' ? (
                filteredRedeTable.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-8 text-center text-sm text-slate-400"
                    >
                      Nenhum registro encontrado.
                    </td>
                  </tr>
                ) : (
                  filteredRedeTable.map((row) => {
                    const isOpen = !!expandedRedes[row.rede];
                    return (
                      <React.Fragment key={row.rede}>
                        <tr
                          onClick={() => toggleRede(row.rede)}
                          className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                        >
                          <td className="px-5 py-3 font-semibold text-slate-900">
                            <div className="flex items-center gap-2">
                              {isOpen ? (
                                <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
                              ) : (
                                <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                              )}
                              <span>{row.rede}</span>
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                                {row.lojas.length} loja(s)
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right font-medium text-slate-700 tabular-nums">
                            {row.qtd}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">
                            {formatBRL(row.total)}
                          </td>
                          <td className="px-4 py-3 text-right text-slate-600 tabular-nums">
                            {formatBRL(row.ticketMedio)}
                          </td>
                          <td className="px-5 py-3 text-right">
                            <div className="inline-flex items-center gap-2 justify-end">
                              <div className="hidden sm:block h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className="h-full rounded-full bg-blue-600"
                                  style={{ width: `${Math.min(row.participacao, 100)}%` }}
                                />
                              </div>
                              <span className="font-medium text-slate-700 tabular-nums w-12 text-right">
                                {formatPercent(row.participacao)}
                              </span>
                            </div>
                          </td>
                        </tr>
                        {isOpen &&
                          row.lojas.map((loja) => (
                            <tr
                              key={`${row.rede}_${loja.loja}`}
                              className="bg-slate-50/50 text-xs"
                            >
                              <td className="pl-12 pr-5 py-2 text-slate-600">
                                <span className="inline-flex items-center gap-1.5">
                                  <Store className="h-3.5 w-3.5 text-slate-400" />
                                  {loja.loja}
                                </span>
                              </td>
                              <td className="px-4 py-2 text-right text-slate-600 tabular-nums">
                                {loja.qtd}
                              </td>
                              <td className="px-4 py-2 text-right font-medium text-slate-800 tabular-nums">
                                {formatBRL(loja.total)}
                              </td>
                              <td className="px-4 py-2 text-right text-slate-500 tabular-nums">
                                {formatBRL(loja.ticketMedio)}
                              </td>
                              <td className="px-5 py-2 text-right text-slate-500 tabular-nums">
                                {formatPercent(loja.participacao)}
                              </td>
                            </tr>
                          ))}
                      </React.Fragment>
                    );
                  })
                )
              ) : flatLojaRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-8 text-center text-sm text-slate-400"
                  >
                    Nenhum registro encontrado.
                  </td>
                </tr>
              ) : (
                flatLojaRows.map((row) => (
                  <tr
                    key={`${row.rede}_${row.loja}`}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="px-5 py-3 font-medium text-slate-700">
                      {row.rede}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {row.loja}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-700 tabular-nums">
                      {row.qtd}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">
                      {formatBRL(row.total)}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600 tabular-nums">
                      {formatBRL(row.ticketMedio)}
                    </td>
                    <td className="px-5 py-3 text-right text-slate-700 tabular-nums">
                      {formatPercent(row.participacao)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {filteredAtivos.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-50 font-semibold text-slate-900">
                  <td
                    colSpan={viewMode === 'loja' ? 2 : 1}
                    className="px-5 py-3 text-xs uppercase tracking-wider"
                  >
                    Total Geral Filtrado
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {kpis.qtdBicos}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatBRL(kpis.totalGasto)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatBRL(kpis.ticketMedio)}
                  </td>
                  <td className="px-5 py-3 text-right tabular-nums">100,0%</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};
