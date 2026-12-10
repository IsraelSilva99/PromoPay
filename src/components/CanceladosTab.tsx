import React, { useMemo, useState } from 'react';
import { Archive, RotateCcw, Search, Trash2 } from 'lucide-react';
import { Promotor } from '../types';
import { formatBRL, formatDateBR, normalizeText } from '../utils/format';

interface CanceladosTabProps {
  promotores: Promotor[];
  onReactivateRequest: (promotor: Promotor) => void;
  onDeleteRequest: (promotor: Promotor) => void;
}

export const CanceladosTab: React.FC<CanceladosTabProps> = ({
  promotores,
  onReactivateRequest,
  onDeleteRequest,
}) => {
  const [search, setSearch] = useState('');

  const cancelados = useMemo(
    () => promotores.filter((p) => p.status === 'Cancelado'),
    [promotores]
  );

  const filtered = useMemo(() => {
    const q = normalizeText(search);
    if (!q) return cancelados;
    return cancelados.filter(
      (p) =>
        normalizeText(p.nome).includes(q) ||
        normalizeText(p.loja).includes(q) ||
        normalizeText(p.rede).includes(q) ||
        normalizeText(p.vendedor).includes(q) ||
        normalizeText(p.motivoCancelamento).includes(q)
    );
  }, [cancelados, search]);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            <Archive className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Promotores Cancelados / Inativos ({cancelados.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Registros zerados na programação vigente. Você pode reativar qualquer bico a qualquer momento.
            </p>
          </div>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cancelado, loja, rede ou motivo..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3 py-2 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-none"
          />
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="px-4 py-3">Promotor / CPF</th>
                <th className="px-4 py-3">Rede & Loja</th>
                <th className="px-4 py-3">Pagador / Rep.</th>
                <th className="px-4 py-3">Data Cancel.</th>
                <th className="px-4 py-3">Motivo</th>
                <th className="px-4 py-3 text-right">Valor Anterior</th>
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
                    Nenhum promotor cancelado encontrado.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-700 dark:text-slate-200">
                        {p.nome}
                      </p>
                      <p className="text-xs text-slate-400 tabular-nums">
                        {p.cpf || '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-block rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-0.5">
                        {p.rede || 'Sem Rede'}
                      </span>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {p.loja || '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                      <p className="font-medium text-slate-700 dark:text-slate-300">
                        {p.pagador || 'Não definido'}
                      </p>
                      <p className="text-slate-400">{p.vendedor || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                      {formatDateBR(p.dataCancelamento)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400 max-w-xs truncate">
                      {p.motivoCancelamento || '—'}
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                      {p.valorAnterior ? formatBRL(p.valorAnterior) : 'R$ 0,00'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onReactivateRequest(p)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 transition-colors cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Reativar
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRequest(p)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 px-2.5 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 transition-colors cursor-pointer"
                          title="Excluir bico definitivamente"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Excluir
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
