import React from 'react';
import { CalendarDays, X } from 'lucide-react';
import { Promotor } from '../types';
import { formatBRL, normalizeText, sumMoney } from '../utils/format';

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

function getMonthRank(label: string): number {
  const norm = normalizeText(label);
  for (const [k, v] of Object.entries(MONTH_ORDER)) {
    if (norm.startsWith(k) || norm.includes(k)) return v;
  }
  return 99;
}

interface HistoryModalProps {
  promotor: Promotor | null;
  onClose: () => void;
}

export const HistoryModal: React.FC<HistoryModalProps> = ({
  promotor,
  onClose,
}) => {
  if (!promotor) return null;

  const entries = Object.entries(promotor.historicoMensal || {}).sort(
    ([a], [b]) => getMonthRank(a) - getMonthRank(b)
  );
  const totalAcumulado = sumMoney(entries.map(([, v]) => v));
  const media = entries.length > 0 ? totalAcumulado / entries.length : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 dark:bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden animate-toast-in">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
              <CalendarDays className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Histórico Mensal de Pagamentos
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {promotor.nome} · {promotor.rede}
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
          {entries.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400 dark:text-slate-500">
              Nenhum histórico mensal importado para este promotor.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1">
                {entries.map(([mes, valor]) => (
                  <div
                    key={mes}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5"
                  >
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {mes}
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                      {formatBRL(valor)}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/40 p-3.5">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                    Acumulado ({entries.length} meses)
                  </p>
                  <p className="text-base font-bold text-blue-950 dark:text-blue-100 tabular-nums">
                    {formatBRL(totalAcumulado)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                    Média Mensal
                  </p>
                  <p className="text-base font-bold text-blue-950 dark:text-blue-100 tabular-nums">
                    {formatBRL(media)}
                  </p>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="flex justify-end border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 dark:hover:bg-slate-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
