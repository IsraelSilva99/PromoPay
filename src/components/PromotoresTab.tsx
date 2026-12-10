import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Ban,
  Building2,
  CalendarDays,
  Edit3,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { Promotor } from '../types';
import { formatBRL, normalizeText, sumMoney } from '../utils/format';

interface PromotoresTabProps {
  promotores: Promotor[];
  initialFilterPagador?: string;
  onEdit: (promotor: Promotor) => void;
  onCancelRequest: (promotor: Promotor) => void;
  onDeleteRequest: (promotor: Promotor) => void;
  onViewHistory: (promotor: Promotor) => void;
  onNewBico: () => void;
}

export const PromotoresTab: React.FC<PromotoresTabProps> = ({
  promotores,
  initialFilterPagador = 'TODOS',
  onEdit,
  onCancelRequest,
  onDeleteRequest,
  onViewHistory,
  onNewBico,
}) => {
  const [search, setSearch] = useState('');
  const [filterRede, setFilterRede] = useState('TODAS');
  const [filterEmpresa, setFilterEmpresa] = useState('TODAS');
  const [filterPagador, setFilterPagador] = useState(initialFilterPagador);

  React.useEffect(() => {
    setFilterPagador(initialFilterPagador);
  }, [initialFilterPagador]);

  const ativos = useMemo(
    () => promotores.filter((p) => p.status === 'Ativo'),
    [promotores]
  );

  const redes = useMemo(
    () => Array.from(new Set(ativos.map((p) => p.rede).filter(Boolean))).sort(),
    [ativos]
  );

  const empresas = useMemo(
    () =>
      Array.from(
        new Set([
          'Silvianópolis Filial',
          'PHILAR',
          ...ativos.map((p) => p.empresa).filter(Boolean),
        ])
      ).sort(),
    [ativos]
  );

  const filtered = useMemo(() => {
    const q = normalizeText(search);
    return ativos.filter((p) => {
      if (filterRede !== 'TODAS' && p.rede !== filterRede) return false;
      if (filterEmpresa !== 'TODAS' && p.empresa !== filterEmpresa) return false;
      if (filterPagador === 'SEM_PAGADOR') {
        if (p.pagador === 'Empresa' || p.pagador === 'Representante') return false;
      } else if (filterPagador !== 'TODOS' && p.pagador !== filterPagador) {
        return false;
      }

      if (!q) return true;
      return (
        normalizeText(p.nome).includes(q) ||
        normalizeText(p.loja).includes(q) ||
        normalizeText(p.rede).includes(q) ||
        normalizeText(p.vendedor).includes(q) ||
        normalizeText(p.cpf).includes(q)
      );
    });
  }, [ativos, search, filterRede, filterEmpresa, filterPagador]);

  const totalFiltered = useMemo(
    () => sumMoney(filtered.map((p) => p.pagamento)),
    [filtered]
  );

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por promotor, loja, rede, representante ou CPF..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3 py-2 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterPagador}
              onChange={(e) => setFilterPagador(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-blue-500 focus:outline-none"
            >
              <option value="TODOS">Pagador: Todos</option>
              <option value="Empresa">Pagador: Empresa</option>
              <option value="Representante">Pagador: Representante</option>
              <option value="SEM_PAGADOR">Sem Pagador Definido</option>
            </select>

            <select
              value={filterRede}
              onChange={(e) => setFilterRede(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-blue-500 focus:outline-none"
            >
              <option value="TODAS">Rede: Todas</option>
              {redes.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>

            <select
              value={filterEmpresa}
              onChange={(e) => setFilterEmpresa(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-blue-500 focus:outline-none"
            >
              <option value="TODAS">Empresa: Todas</option>
              {empresas.map((e) => (
                <option key={e} value={e}>
                  {e}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onNewBico}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3 py-2 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Novo Bico
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="px-4 py-3">Promotor / CPF</th>
                <th className="px-4 py-3">Rede & Loja</th>
                <th className="px-4 py-3">Empresa</th>
                <th className="px-4 py-3">Pagador</th>
                <th className="px-4 py-3">Representante / Vendedor</th>
                <th className="px-4 py-3 text-right">Pagamento (R$)</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-sm text-slate-400"
                  >
                    Nenhum promotor ativo encontrado com os filtros atuais.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const hasHistory =
                    p.historicoMensal && Object.keys(p.historicoMensal).length > 0;
                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {p.nome}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {p.cpf || 'CPF não informado'}
                          {p.telefone ? ` · ${p.telefone}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-block rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
                          {p.rede || 'Sem Rede'}
                        </span>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          {p.loja || '—'}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-700 dark:text-slate-300">
                        {p.empresa || '—'}
                      </td>
                      <td className="px-4 py-3">
                        {p.pagador === 'Empresa' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 px-2.5 py-0.5 text-xs font-semibold text-blue-700 dark:text-blue-300">
                            <Building2 className="h-3 w-3" />
                            Empresa
                          </span>
                        ) : p.pagador === 'Representante' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                            <Users className="h-3 w-3" />
                            Representante
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onEdit(p)}
                            className="inline-flex items-center gap-1 rounded-full bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/60 cursor-pointer"
                          >
                            <AlertCircle className="h-3 w-3" />
                            Definir Pagador
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                        {p.vendedor || '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                        {formatBRL(p.pagamento)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {hasHistory && (
                            <button
                              type="button"
                              onClick={() => onViewHistory(p)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 px-2 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                              title="Ver histórico mensal (Jan–Nov)"
                            >
                              <CalendarDays className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onEdit(p)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                            title="Editar promotor"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => onCancelRequest(p)}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/60 px-2.5 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 transition-colors cursor-pointer"
                            title="Cancelar bico e mover para Cancelados"
                          >
                            <Ban className="h-3.5 w-3.5" />
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteRequest(p)}
                            className="inline-flex items-center justify-center rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 p-1.5 text-rose-700 dark:text-rose-300 transition-colors cursor-pointer"
                            title="Excluir bico definitivamente"
                            aria-label="Excluir bico"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {filtered.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 font-semibold text-slate-900 dark:text-slate-100">
                  <td colSpan={5} className="px-4 py-3 text-xs uppercase tracking-wider">
                    Total exibido ({filtered.length} promotor{filtered.length === 1 ? '' : 'es'})
                  </td>
                  <td className="px-4 py-3 text-right text-sm font-bold tabular-nums">
                    {formatBRL(totalFiltered)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};
