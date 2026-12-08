import React, { useMemo, useState } from 'react';
import { Archive, RotateCcw, Search } from 'lucide-react';
import { Promotor } from '../types';
import { formatBRL, formatDateBR, normalizeText } from '../utils/format';

interface CanceladosTabProps {
  promotores: Promotor[];
  onReactivateRequest: (promotor: Promotor) => void;
}

export const CanceladosTab: React.FC<CanceladosTabProps> = ({
  promotores,
  onReactivateRequest,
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
      {/* Header Banner */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
            <Archive className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Promotores Cancelados / Inativos ({cancelados.length})
            </h2>
            <p className="text-xs text-slate-500">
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
            className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Promotor / CPF</th>
                <th className="px-4 py-3">Rede & Loja</th>
                <th className="px-4 py-3">Pagador / Rep.</th>
                <th className="px-4 py-3">Data Cancel.</th>
                <th className="px-4 py-3">Motivo</th>
                <th className="px-4 py-3 text-right">Valor Anterior</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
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
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-700">{p.nome}</p>
                      <p className="text-xs text-slate-400 tabular-nums">
                        {p.cpf || '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 mb-0.5">
                        {p.rede || 'Sem Rede'}
                      </span>
                      <p className="text-xs text-slate-500">{p.loja || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <p className="font-medium text-slate-700">
                        {p.pagador || 'Não definido'}
                      </p>
                      <p className="text-slate-400">{p.vendedor || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 tabular-nums">
                      {formatDateBR(p.dataCancelamento)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 max-w-xs truncate">
                      {p.motivoCancelamento || '—'}
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-medium text-slate-500 tabular-nums">
                      {p.valorAnterior ? formatBRL(p.valorAnterior) : 'R$ 0,00'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onReactivateRequest(p)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reativar
                      </button>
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
