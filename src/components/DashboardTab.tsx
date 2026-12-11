import React, { useMemo, useRef, useState } from 'react';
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
  Loader2,
  Percent,
  PieChart,
  Search,
  Store,
  TrendingUp,
  Upload,
  Users,
} from 'lucide-react';
import {
  FaturamentoEmpresaMap,
  FaturamentoPeriodSnapshot,
  FaturamentoRedesMap,
  ParsedFaturamentoWorkbook,
  Promotor,
} from '../types';
import {
  findFaturamentoForRede,
  formatBRL,
  formatPercent,
  formatSharePercent,
  normalizeText,
  parseMoneyValue,
  sumMoney,
} from '../utils/format';
import { parseFaturamentoRedesFile } from '../utils/excelParser';
import {
  FaturamentoLinkModal,
  FaturamentoLinkTarget,
} from './FaturamentoLinkModal';
import { InfoTooltip } from './InfoTooltip';

interface DashboardTabProps {
  promotores: Promotor[];
  isDark: boolean;
  faturamentoEmpresa: FaturamentoEmpresaMap;
  faturamentoRedes: FaturamentoRedesMap;
  faturamentoPeriods: Record<string, FaturamentoPeriodSnapshot>;
  selectedFaturamentoPeriod: string;
  onSelectFaturamentoPeriod: (period: string) => void;
  onUpdateFaturamentoEmpresa: (empresa: string, valor: number) => void;
  onUpdateFaturamentoRede: (key: string, valor: number) => void;
  onImportFaturamentoWorkbook: (parsed: ParsedFaturamentoWorkbook) => void;
}

const MONTH_ORDER: Record<string, number> = {
  janeiro: 1,
  jan: 1,
  fevereiro: 2,
  fev: 2,
  marco: 3,
  mar: 3,
  abril: 4,
  abr: 4,
  maio: 5,
  mai: 5,
  junho: 6,
  jun: 6,
  julho: 7,
  jul: 7,
  agosto: 8,
  ago: 8,
  setembro: 9,
  set: 9,
  outubro: 10,
  out: 10,
  novembro: 11,
  nov: 11,
  dezembro: 12,
  dez: 12,
};

function getPeriodSortWeight(label: string): number {
  const norm = normalizeText(label);
  if (norm.includes('media') || norm.includes('acumulado')) {
    return 999999; // Always last
  }
  // Extract optional year suffix like _26 or 2026
  const yearMatch = norm.match(/(?:20)?(\d{2})\b/);
  const year = yearMatch ? parseInt(yearMatch[1], 10) : 0;

  let month = 50;
  for (const [name, num] of Object.entries(MONTH_ORDER)) {
    if (norm.startsWith(name) || norm.includes(name)) {
      month = num;
      break;
    }
  }
  return year * 100 + month;
}

const BAR_COLORS = [
  '#3b82f6',
  '#2563eb',
  '#6366f1',
  '#4f46e5',
  '#0ea5e9',
  '#0284c7',
  '#14b8a6',
  '#0d9488',
  '#64748b',
  '#94a3b8',
];

export const DashboardTab: React.FC<DashboardTabProps> = ({
  promotores,
  isDark,
  faturamentoEmpresa,
  faturamentoRedes,
  faturamentoPeriods,
  selectedFaturamentoPeriod,
  onSelectFaturamentoPeriod,
  onUpdateFaturamentoEmpresa,
  onUpdateFaturamentoRede,
  onImportFaturamentoWorkbook,
}) => {
  const [selectedRede, setSelectedRede] = useState<string>('TODAS');
  const [selectedEmpresa, setSelectedEmpresa] = useState<string>('TODAS');
  const [tableSearch, setTableSearch] = useState('');
  const [expandedRedes, setExpandedRedes] = useState<Record<string, boolean>>({});
  const [viewMode, setViewMode] = useState<'rede' | 'loja'>('rede');
  const [linkTarget, setLinkTarget] = useState<FaturamentoLinkTarget | null>(
    null
  );
  const [importingFat, setImportingFat] = useState(false);
  const fatFileInputRef = useRef<HTMLInputElement | null>(null);

  // Local text drafts for company revenue inputs so typing is smooth
  const [empDrafts, setEmpDrafts] = useState<Record<string, string>>({});

  const sortedPeriodEntries = useMemo(() => {
    return Object.entries(faturamentoPeriods).sort(
      ([, a], [, b]) =>
        getPeriodSortWeight(a.label) - getPeriodSortWeight(b.label)
    );
  }, [faturamentoPeriods]);

  const ativosAll = useMemo(
    () => promotores.filter((p) => p.status === 'Ativo'),
    [promotores]
  );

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

  const filteredAtivos = useMemo(() => {
    return ativosAll.filter((p) => {
      if (selectedRede !== 'TODAS' && p.rede !== selectedRede) return false;
      if (selectedEmpresa !== 'TODAS' && p.empresa !== selectedEmpresa) return false;
      return true;
    });
  }, [ativosAll, selectedRede, selectedEmpresa]);

  // Active "Nosso Faturamento" denominator based on selectedEmpresa filter
  const nossoFaturamentoVigente = useMemo(() => {
    if (selectedEmpresa !== 'TODAS') {
      return faturamentoEmpresa[selectedEmpresa] || 0;
    }
    return sumMoney(empresasList.map((e) => faturamentoEmpresa[e] || 0));
  }, [selectedEmpresa, faturamentoEmpresa, empresasList]);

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
    const pctSobreNossoFat =
      nossoFaturamentoVigente > 0
        ? (totalGasto / nossoFaturamentoVigente) * 100
        : 0;

    return {
      totalGasto,
      qtdBicos,
      ticketMedio,
      totalEmpresa,
      totalRep,
      pctEmpresa,
      pctRep,
      pctSobreNossoFat,
      empresaCount: empresaBicos.length,
      repCount: repBicos.length,
    };
  }, [filteredAtivos, nossoFaturamentoVigente]);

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
      .map((item) => {
        const redeKey = normalizeText(item.rede);
        const faturamentoRede = findFaturamentoForRede(
          item.rede,
          faturamentoRedes
        );
        const pctFatRede =
          faturamentoRede > 0 ? (item.total / faturamentoRede) * 100 : 0;
        const pctNossoFat =
          nossoFaturamentoVigente > 0
            ? (item.total / nossoFaturamentoVigente) * 100
            : 0;

        return {
          rede: item.rede,
          redeKey,
          qtd: item.qtd,
          total: item.total,
          ticketMedio: item.qtd > 0 ? item.total / item.qtd : 0,
          participacao: totalGeral > 0 ? (item.total / totalGeral) * 100 : 0,
          faturamentoRede,
          pctFatRede,
          pctNossoFat,
          lojas: Array.from(item.lojas.values())
            .map((l) => {
              const lojaKey = `${redeKey}::${normalizeText(l.loja)}`;
              const fatLoja = faturamentoRedes[lojaKey] || 0;
              return {
                ...l,
                lojaKey,
                ticketMedio: l.qtd > 0 ? l.total / l.qtd : 0,
                participacao: totalGeral > 0 ? (l.total / totalGeral) * 100 : 0,
                faturamentoLoja: fatLoja,
                pctFatLoja: fatLoja > 0 ? (l.total / fatLoja) * 100 : 0,
                pctNossoFat:
                  nossoFaturamentoVigente > 0
                    ? (l.total / nossoFaturamentoVigente) * 100
                    : 0,
              };
            })
            .sort((a, b) => b.total - a.total),
        };
      })
      .sort((a, b) => b.total - a.total);
  }, [filteredAtivos, kpis.totalGasto, faturamentoRedes, nossoFaturamentoVigente]);

  const totalFatRedesVisiveis = useMemo(
    () => sumMoney(redeAnalytics.map((r) => r.faturamentoRede)),
    [redeAnalytics]
  );

  const topRedesByCost = useMemo(
    () => [...redeAnalytics].sort((a, b) => b.total - a.total).slice(0, 10),
    [redeAnalytics]
  );

  const topRedesByQty = useMemo(
    () => [...redeAnalytics].sort((a, b) => b.qtd - a.qtd).slice(0, 10),
    [redeAnalytics]
  );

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
      lojaKey: string;
      qtd: number;
      total: number;
      ticketMedio: number;
      participacao: number;
      faturamentoLoja: number;
      pctFatLoja: number;
      pctNossoFat: number;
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
            lojaKey: l.lojaKey,
            qtd: l.qtd,
            total: l.total,
            ticketMedio: l.ticketMedio,
            participacao: l.participacao,
            faturamentoLoja: l.faturamentoLoja,
            pctFatLoja: l.pctFatLoja,
            pctNossoFat: l.pctNossoFat,
          });
        }
      }
    }
    return rows.sort((a, b) => b.total - a.total);
  }, [redeAnalytics, tableSearch]);

  const toggleRede = (rede: string) => {
    setExpandedRedes((prev) => ({ ...prev, [rede]: !prev[rede] }));
  };

  const handleUploadFaturamentoFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportingFat(true);
    try {
      const parsed = await parseFaturamentoRedesFile(file);
      onImportFaturamentoWorkbook(parsed);
    } catch (err) {
      console.error(err);
    } finally {
      setImportingFat(false);
    }
  };

  const openLinkModal = (
    key: string,
    label: string,
    isLoja: boolean,
    currentValue: number
  ) => {
    setLinkTarget({ key, label, isLoja, currentValue });
  };

  const chartGridColor = isDark ? '#1e293b' : '#f1f5f9';
  const chartTickColor = isDark ? '#94a3b8' : '#64748b';
  const chartLabelColor = isDark ? '#e2e8f0' : '#334155';
  const tooltipStyle = {
    borderRadius: '0.75rem',
    borderColor: isDark ? '#334155' : '#e2e8f0',
    backgroundColor: isDark ? '#0f172a' : '#ffffff',
    color: isDark ? '#f1f5f9' : '#0f172a',
    fontSize: '12px',
  };

  return (
    <div className="space-y-6">
      {/* Global Filters */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100">
            <Filter className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <span>Filtros Globais do Painel</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label
                htmlFor="filter-rede"
                className="text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                Rede:
              </label>
              <select
                id="filter-rede"
                value={selectedRede}
                onChange={(e) => setSelectedRede(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm font-medium text-slate-800 dark:text-slate-100 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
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
                className="text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                Empresa Pagadora:
              </label>
              <select
                id="filter-empresa"
                value={selectedEmpresa}
                onChange={(e) => setSelectedEmpresa(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm font-medium text-slate-800 dark:text-slate-100 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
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
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 underline cursor-pointer"
              >
                Limpar filtros
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Faturamento Mensal (Importação Automática Volume de Vendas + Ajuste Manual) */}
      <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-white dark:bg-slate-900 p-4 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400">
              <Percent className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Faturamento Mensal (Empresa & Redes)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Importe a planilha <strong>Volume de Vendas (Consolidado)</strong> para preencher automaticamente PHILAR, Silvianópolis e todas as Redes.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {sortedPeriodEntries.length > 1 && (
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="fat-period-select"
                  className="text-xs font-medium text-slate-500 dark:text-slate-400"
                >
                  Período:
                </label>
                <select
                  id="fat-period-select"
                  value={selectedFaturamentoPeriod}
                  onChange={(e) => onSelectFaturamentoPeriod(e.target.value)}
                  className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/60 px-2.5 py-1.5 text-xs font-semibold text-emerald-900 dark:text-emerald-200 focus:border-emerald-500 focus:outline-none"
                >
                  {sortedPeriodEntries.map(([key, snap]) => (
                    <option key={key} value={key}>
                      {snap.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              disabled={importingFat}
              onClick={() => fatFileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
              title="Importar planilha Volume de Vendas (.xlsx) — preenche Empresa e Redes automaticamente"
            >
              {importingFat ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Lendo Volume de Vendas...
                </>
              ) : (
                <>
                  <Upload className="h-3.5 w-3.5" />
                  Importar Volume de Vendas (.xlsx)
                </>
              )}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-end gap-3">
            {empresasList.map((emp) => {
              const savedVal = faturamentoEmpresa[emp] || 0;
              const displayVal =
                empDrafts[emp] !== undefined
                  ? empDrafts[emp]
                  : savedVal > 0
                    ? savedVal.toLocaleString('pt-BR', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })
                    : '';
              return (
                <div key={emp} className="w-44">
                  <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1 truncate">
                    {emp} (R$)
                  </label>
                  <input
                    type="text"
                    value={displayVal}
                    onFocus={() =>
                      setEmpDrafts((prev) => ({
                        ...prev,
                        [emp]:
                          savedVal > 0
                            ? savedVal.toFixed(2).replace('.', ',')
                            : '',
                      }))
                    }
                    onChange={(e) =>
                      setEmpDrafts((prev) => ({ ...prev, [emp]: e.target.value }))
                    }
                    onBlur={() => {
                      if (empDrafts[emp] !== undefined) {
                        onUpdateFaturamentoEmpresa(
                          emp,
                          parseMoneyValue(empDrafts[emp])
                        );
                        setEmpDrafts((prev) => {
                          const next = { ...prev };
                          delete next[emp];
                          return next;
                        });
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        (e.target as HTMLInputElement).blur();
                      }
                    }}
                    placeholder="0,00"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              );
            })}
          </div>

          <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/70 dark:bg-emerald-950/40 px-4 py-2 text-right">
            <div className="flex items-center justify-end gap-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                Bicos s/ Nosso Fat. ({selectedEmpresa === 'TODAS' ? 'Geral' : selectedEmpresa})
              </p>
              <InfoTooltip
                align="right"
                text="Representa quanto o pagamento total de todos os bicos ativos equivale sobre o faturamento total da nossa empresa (PHILAR + Silvianópolis, ou da empresa filtrada)."
              />
            </div>
            <p className="text-base font-bold text-emerald-950 dark:text-emerald-100 tabular-nums">
              {nossoFaturamentoVigente > 0
                ? formatSharePercent(kpis.pctSobreNossoFat)
                : '—'}
              <span className="ml-1.5 text-[11px] font-normal text-emerald-700 dark:text-emerald-400">
                ({formatBRL(nossoFaturamentoVigente)})
              </span>
            </p>
          </div>
        </div>

        {/* Histórico de Meses Anteriores (1 clique para alternar mês) */}
        {sortedPeriodEntries.length > 1 && (
          <div className="pt-2.5 border-t border-slate-100">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Meses importados do Volume de Vendas (clique para consultar qualquer mês anterior):
            </p>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {sortedPeriodEntries.map(([key, snap]) => {
                const isSelected = key === selectedFaturamentoPeriod;
                const empSum =
                  selectedEmpresa !== 'TODAS'
                    ? snap.faturamentoEmpresa[selectedEmpresa] || 0
                    : sumMoney(Object.values(snap.faturamentoEmpresa));
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onSelectFaturamentoPeriod(key)}
                    className={`shrink-0 rounded-lg border px-3 py-1.5 text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-500/30'
                        : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <p className="text-[10px] font-bold uppercase tracking-wider opacity-75">
                      {snap.label}
                    </p>
                    <p className="text-xs font-bold tabular-nums">
                      {formatBRL(empSum)}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Gasto Total Mensal
              <InfoTooltip
                align="left"
                text="Soma dos pagamentos mensais vigentes de todos os promotores ativos conforme os filtros selecionados."
              />
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
              <DollarSign className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {formatBRL(kpis.totalGasto)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {nossoFaturamentoVigente > 0
              ? `${formatSharePercent(kpis.pctSobreNossoFat)} do nosso faturamento`
              : 'Programação ativa filtrada'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Bicos Ativos
              <InfoTooltip
                align="left"
                text="Quantidade total de promotores com status Ativo na programação filtrada."
              />
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {kpis.qtdBicos}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Em {redeAnalytics.length} rede(s) ativa(s)
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Ticket Médio por Bico
              <InfoTooltip
                align="center"
                text="Valor médio pago por promotor (Gasto Total Mensal dividido pela quantidade de Bicos Ativos)."
              />
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <TrendingUp className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {formatBRL(kpis.ticketMedio)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Média mensal por promotor
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Empresa vs. Representante
              <InfoTooltip
                align="right"
                text="Divisão do gasto total entre transferências diretas feitas pela Empresa e repasses consolidados via Representantes."
              />
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <PieChart className="h-5 w-5" />
            </div>
          </div>

          <div className="mt-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                <span className="h-2 w-2 rounded-full bg-blue-600" />
                Empresa ({kpis.empresaCount})
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {formatBRL(kpis.totalEmpresa)}{' '}
                <span className="text-slate-500 dark:text-slate-400 font-normal">
                  ({formatPercent(kpis.pctEmpresa)})
                </span>
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                <span className="h-2 w-2 rounded-full bg-indigo-500" />
                Repasse ({kpis.repCount})
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {formatBRL(kpis.totalRep)}{' '}
                <span className="text-slate-500 dark:text-slate-400 font-normal">
                  ({formatPercent(kpis.pctRep)})
                </span>
              </span>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800 flex">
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
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Top Redes por Custo Total (R$)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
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
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={chartGridColor}
                    horizontal={false}
                  />
                  <XAxis
                    type="number"
                    tickFormatter={(v) => `R$ ${Number(v).toLocaleString('pt-BR')}`}
                    tick={{ fontSize: 11, fill: chartTickColor }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="rede"
                    width={105}
                    tick={{ fontSize: 12, fill: chartLabelColor, fontWeight: 500 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value: number) => [formatBRL(value), 'Custo Total']}
                    contentStyle={tooltipStyle}
                    cursor={{
                      fill: isDark
                        ? 'rgba(51,65,85,0.35)'
                        : 'rgba(241,245,249,0.7)',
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

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Top Redes por Quantidade de Bicos
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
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
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={chartGridColor}
                    horizontal={false}
                  />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: chartTickColor }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="rede"
                    width={105}
                    tick={{ fontSize: 12, fill: chartLabelColor, fontWeight: 500 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value: number) => [`${value} bico(s)`, 'Quantidade']}
                    contentStyle={tooltipStyle}
                    cursor={{
                      fill: isDark
                        ? 'rgba(51,65,85,0.35)'
                        : 'rgba(241,245,249,0.7)',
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
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Tabela Analítica por Rede & Loja (com % sobre Faturamento)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Importe o faturamento das redes via planilha <code>.xlsx</code> ou clique no valor de faturamento para ajustar diretamente
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fatFileInputRef}
              type="file"
              accept=".xlsx,.xls,.xlsm"
              className="hidden"
              onChange={(e) => void handleUploadFaturamentoFile(e)}
            />
            <button
              type="button"
              onClick={() => fatFileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 transition-colors cursor-pointer"
              title="Importar planilha .xlsx com colunas REDE (ou LOJA) e FATURAMENTO"
            >
              <Upload className="h-3.5 w-3.5" />
              Importar Fat. Redes (.xlsx)
            </button>

            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5 text-xs font-medium">
              <button
                type="button"
                onClick={() => setViewMode('rede')}
                className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                  viewMode === 'rede'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                Por Rede
              </button>
              <button
                type="button"
                onClick={() => setViewMode('loja')}
                className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                  viewMode === 'loja'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                Por Loja
              </button>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                placeholder="Buscar rede ou loja..."
                className="w-44 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="px-4 py-3">
                  {viewMode === 'rede' ? 'Rede / Loja' : 'Rede'}
                </th>
                {viewMode === 'loja' && <th className="px-3 py-3">Loja</th>}
                <th className="px-3 py-3 text-right">Bicos</th>
                <th className="px-3 py-3 text-right">Gasto Bicos</th>
                <th className="px-3 py-3 text-right">Ticket Médio</th>
                <th className="px-3 py-3 text-right">Fat. Rede/Loja</th>
                <th className="px-3 py-3 text-right text-blue-700 dark:text-blue-400">
                  <span className="inline-flex items-center justify-end gap-1">
                    % s/ Fat. Rede
                    <InfoTooltip
                      align="right"
                      text="Percentual que o gasto com bicos desta rede (ou loja) representa sobre o faturamento dela."
                    />
                  </span>
                </th>
                <th className="px-3 py-3 text-right text-emerald-700 dark:text-emerald-400">
                  <span className="inline-flex items-center justify-end gap-1">
                    % s/ Nosso Fat.
                    <InfoTooltip
                      align="right"
                      text="Percentual que o gasto com bicos desta rede representa sobre o faturamento total da nossa empresa."
                    />
                  </span>
                </th>
                <th className="px-4 py-3 text-right">
                  <span className="inline-flex items-center justify-end gap-1">
                    % Orç.
                    <InfoTooltip
                      align="right"
                      text="Participação desta rede dentro do gasto total de todos os bicos ativos."
                    />
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {viewMode === 'rede' ? (
                filteredRedeTable.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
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
                        <tr className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                          <td
                            onClick={() => toggleRede(row.rede)}
                            className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
                          >
                            <div className="flex items-center gap-2">
                              {isOpen ? (
                                <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
                              ) : (
                                <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                              )}
                              <span>{row.rede}</span>
                              <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                {row.lojas.length} loja(s)
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                            {row.qtd}
                          </td>
                          <td className="px-3 py-3 text-right font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                            {formatBRL(row.total)}
                          </td>
                          <td className="px-3 py-3 text-right text-slate-600 dark:text-slate-400 tabular-nums">
                            {formatBRL(row.ticketMedio)}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums">
                            <button
                              type="button"
                              onClick={() =>
                                openLinkModal(
                                  row.redeKey,
                                  row.rede,
                                  false,
                                  row.faturamentoRede
                                )
                              }
                              title="Clique para vincular a uma Matriz do Volume de Vendas ou informar valor manual"
                              className="text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 underline decoration-dashed underline-offset-4 cursor-pointer"
                            >
                              {row.faturamentoRede > 0
                                ? formatBRL(row.faturamentoRede)
                                : 'Vincular / Informar'}
                            </button>
                          </td>
                          <td className="px-3 py-3 text-right font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                            {row.faturamentoRede > 0
                              ? formatSharePercent(row.pctFatRede)
                              : '—'}
                          </td>
                          <td className="px-3 py-3 text-right font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                            {nossoFaturamentoVigente > 0
                              ? formatSharePercent(row.pctNossoFat)
                              : '—'}
                          </td>
                          <td className="px-4 py-3 text-right font-medium text-slate-600 dark:text-slate-400 tabular-nums">
                            {formatPercent(row.participacao)}
                          </td>
                        </tr>
                        {isOpen &&
                          row.lojas.map((loja) => (
                            <tr
                              key={loja.lojaKey}
                              className="bg-slate-50/50 dark:bg-slate-950/40 text-xs"
                            >
                              <td className="pl-11 pr-4 py-2 text-slate-600 dark:text-slate-300">
                                <span className="inline-flex items-center gap-1.5">
                                  <Store className="h-3.5 w-3.5 text-slate-400" />
                                  {loja.loja}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-right text-slate-600 dark:text-slate-400 tabular-nums">
                                {loja.qtd}
                              </td>
                              <td className="px-3 py-2 text-right font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                                {formatBRL(loja.total)}
                              </td>
                              <td className="px-3 py-2 text-right text-slate-500 dark:text-slate-400 tabular-nums">
                                {formatBRL(loja.ticketMedio)}
                              </td>
                              <td className="px-3 py-2 text-right tabular-nums">
                                <button
                                  type="button"
                                  onClick={() =>
                                    openLinkModal(
                                      loja.lojaKey,
                                      `${row.rede} — ${loja.loja}`,
                                      true,
                                      loja.faturamentoLoja
                                    )
                                  }
                                  className="text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 underline decoration-dashed underline-offset-4 cursor-pointer"
                                >
                                  {loja.faturamentoLoja > 0
                                    ? formatBRL(loja.faturamentoLoja)
                                    : 'Vincular'}
                                </button>
                              </td>
                              <td className="px-3 py-2 text-right text-blue-600 dark:text-blue-400 tabular-nums">
                                {loja.faturamentoLoja > 0
                                  ? formatSharePercent(loja.pctFatLoja)
                                  : '—'}
                              </td>
                              <td className="px-3 py-2 text-right text-emerald-600 dark:text-emerald-400 tabular-nums">
                                {nossoFaturamentoVigente > 0
                                  ? formatSharePercent(loja.pctNossoFat)
                                  : '—'}
                              </td>
                              <td className="px-4 py-2 text-right text-slate-500 dark:text-slate-400 tabular-nums">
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
                    colSpan={9}
                    className="px-5 py-8 text-center text-sm text-slate-400"
                  >
                    Nenhum registro encontrado.
                  </td>
                </tr>
              ) : (
                flatLojaRows.map((row) => (
                  <tr
                    key={row.lojaKey}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="px-4 py-3 font-medium text-slate-700 dark:text-slate-300">
                      {row.rede}
                    </td>
                    <td className="px-3 py-3 font-semibold text-slate-900 dark:text-slate-100">
                      {row.loja}
                    </td>
                    <td className="px-3 py-3 text-right text-slate-700 dark:text-slate-300 tabular-nums">
                      {row.qtd}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {formatBRL(row.total)}
                    </td>
                    <td className="px-3 py-3 text-right text-slate-600 dark:text-slate-400 tabular-nums">
                      {formatBRL(row.ticketMedio)}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      <button
                        type="button"
                        onClick={() =>
                          openLinkModal(
                            row.lojaKey,
                            `${row.rede} — ${row.loja}`,
                            true,
                            row.faturamentoLoja
                          )
                        }
                        className="text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 underline decoration-dashed underline-offset-4 cursor-pointer"
                      >
                        {row.faturamentoLoja > 0
                          ? formatBRL(row.faturamentoLoja)
                          : 'Vincular / Informar'}
                      </button>
                    </td>
                    <td className="px-3 py-3 text-right font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                      {row.faturamentoLoja > 0
                        ? formatSharePercent(row.pctFatLoja)
                        : '—'}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {nossoFaturamentoVigente > 0
                        ? formatSharePercent(row.pctNossoFat)
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600 dark:text-slate-400 tabular-nums">
                      {formatPercent(row.participacao)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {filteredAtivos.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-semibold text-slate-900 dark:text-slate-100">
                  <td
                    colSpan={viewMode === 'loja' ? 2 : 1}
                    className="px-4 py-3 text-xs uppercase tracking-wider"
                  >
                    Total Geral Filtrado
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {kpis.qtdBicos}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {formatBRL(kpis.totalGasto)}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {formatBRL(kpis.ticketMedio)}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {totalFatRedesVisiveis > 0
                      ? formatBRL(totalFatRedesVisiveis)
                      : '—'}
                  </td>
                  <td className="px-3 py-3 text-right text-blue-700 dark:text-blue-400 tabular-nums">
                    {totalFatRedesVisiveis > 0
                      ? formatSharePercent(
                          (kpis.totalGasto / totalFatRedesVisiveis) * 100
                        )
                      : '—'}
                  </td>
                  <td className="px-3 py-3 text-right text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {nossoFaturamentoVigente > 0
                      ? formatSharePercent(kpis.pctSobreNossoFat)
                      : '—'}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">100,0%</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* 1-Click Revenue Linker Modal */}
      <FaturamentoLinkModal
        target={linkTarget}
        faturamentoRedes={faturamentoRedes}
        onSaveValue={onUpdateFaturamentoRede}
        onClose={() => setLinkTarget(null)}
      />
    </div>
  );
};
