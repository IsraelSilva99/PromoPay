import React, { useEffect, useMemo, useState } from 'react';
import { Building2, Check, DollarSign, Link2, Search, Store, X } from 'lucide-react';
import { FaturamentoRedesMap } from '../types';
import { formatBRL, normalizeText, parseMoneyValue, sumMoney } from '../utils/format';

export interface FaturamentoLinkTarget {
  key: string; // normalized rede key or "rede::loja"
  label: string; // Display name of Rede or Loja
  isLoja: boolean;
  currentValue: number;
}

interface FaturamentoLinkModalProps {
  target: FaturamentoLinkTarget | null;
  faturamentoRedes: FaturamentoRedesMap;
  onSaveValue: (key: string, valor: number) => void;
  onClose: () => void;
}

function formatDisplayKey(raw: string): string {
  return raw
    .split(' ')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export const FaturamentoLinkModal: React.FC<FaturamentoLinkModalProps> = ({
  target,
  faturamentoRedes,
  onSaveValue,
  onClose,
}) => {
  const [search, setSearch] = useState('');
  const [scope, setScope] = useState<'matriz' | 'cliente'>('matriz');
  const [manualValue, setManualValue] = useState('');

  useEffect(() => {
    if (!target) return;
    setSearch('');
    setScope(target.isLoja ? 'cliente' : 'matriz');
    setManualValue(
      target.currentValue > 0
        ? target.currentValue.toFixed(2).replace('.', ',')
        : ''
    );
  }, [target]);

  const allMatchingOptions = useMemo(() => {
    if (!target) return [];
    const q = normalizeText(search);
    const items: { key: string; name: string; sub?: string; value: number }[] = [];

    for (const [k, val] of Object.entries(faturamentoRedes)) {
      if (!val || val <= 0) continue;
      const isClientEntry = k.includes('::');

      if (scope === 'matriz' && isClientEntry) continue;
      if (scope === 'cliente' && !isClientEntry) continue;

      if (isClientEntry) {
        const [mat, cli] = k.split('::');
        if (q && !normalizeText(cli).includes(q) && !normalizeText(mat).includes(q)) {
          continue;
        }
        items.push({
          key: k,
          name: formatDisplayKey(cli || k),
          sub: `Matriz: ${formatDisplayKey(mat || '')}`,
          value: val,
        });
      } else {
        if (q && !normalizeText(k).includes(q)) continue;
        items.push({
          key: k,
          name: formatDisplayKey(k),
          value: val,
        });
      }
    }

    return items.sort((a, b) => b.value - a.value);
  }, [target, faturamentoRedes, search, scope]);

  const options = useMemo(
    () => allMatchingOptions.slice(0, 60),
    [allMatchingOptions]
  );

  const sumMatchingValue = useMemo(
    () => sumMoney(allMatchingOptions.map((o) => o.value)),
    [allMatchingOptions]
  );

  if (!target) return null;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveValue(target.key, parseMoneyValue(manualValue));
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 dark:bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden animate-toast-in">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-5 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <Link2 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                Faturamento — {target.label}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Vincule a uma Matriz/Cliente do Volume de Vendas ou digite o valor
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Search & Toggle Scope */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Vincular do Volume de Vendas
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setScope('matriz')}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 transition-colors cursor-pointer ${
                    scope === 'matriz'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Building2 className="h-3 w-3" />
                  Matriz (Fantasia)
                </button>
                <button
                  type="button"
                  onClick={() => setScope('cliente')}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 transition-colors cursor-pointer ${
                    scope === 'cliente'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Store className="h-3 w-3" />
                  Cliente (Razão)
                </button>
              </div>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  scope === 'matriz'
                    ? 'Buscar Nome Fantasia (ex: Spani, Giga, Assai, Chocolandia)...'
                    : 'Buscar Razão Social / Loja (ex: Sendas, WMS, ACDA)...'
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            {/* Quick button to link the SUM of all matching rows (e.g. all Cencosud Brasil Atacado stores) */}
            {search.trim().length >= 2 && allMatchingOptions.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  onSaveValue(target.key, sumMatchingValue);
                  onClose();
                }}
                className="w-full flex items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 px-3.5 py-2.5 text-left transition-colors cursor-pointer"
              >
                <span className="text-xs font-bold text-emerald-900">
                  Vincular soma de todos os {allMatchingOptions.length} resultados de &quot;{search.trim()}&quot;
                </span>
                <span className="text-xs font-bold text-emerald-700 tabular-nums shrink-0">
                  {formatBRL(sumMatchingValue)}
                </span>
              </button>
            )}

            {/* Results List */}
            <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/80">
              {options.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-slate-400">
                  {Object.keys(faturamentoRedes).length === 0
                    ? 'Importe a planilha Volume de Vendas primeiro para ver as opções.'
                    : 'Nenhum resultado encontrado para essa busca.'}
                </div>
              ) : (
                options.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => {
                      onSaveValue(target.key, opt.value);
                      onClose();
                    }}
                    className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-emerald-50/70 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {opt.name}
                      </p>
                      {opt.sub && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {opt.sub}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {formatBRL(opt.value)}
                      </span>
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Manual Override */}
          <form
            onSubmit={handleManualSubmit}
            className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2"
          >
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Ou informar valor manual (R$)
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <DollarSign className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={manualValue}
                  onChange={(e) => setManualValue(e.target.value)}
                  placeholder="Ex: 150000,00"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-8 pr-3 py-2 text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums focus:border-blue-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
              >
                Salvar Manual
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
