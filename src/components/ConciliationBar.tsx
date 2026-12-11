import React from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Scale,
  Users,
  Wallet,
} from 'lucide-react';
import { ConciliationMetrics } from '../types';
import { formatBRL } from '../utils/format';
import { InfoTooltip } from './InfoTooltip';

interface ConciliationBarProps {
  metrics: ConciliationMetrics;
  onClickUnclassified?: () => void;
}

export const ConciliationBar: React.FC<ConciliationBarProps> = ({
  metrics,
  onClickUnclassified,
}) => {
  const {
    totalBaseAtiva,
    totalTransferencias,
    totalRepresentantes,
    diferenca,
    conciliado,
    ativosCount,
    transferenciasCount,
    representantesBicosCount,
    semPagadorCount,
  } = metrics;

  return (
    <div className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-xs transition-colors">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-2.5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
          {/* Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4 flex-1">
            {/* Base Ativa */}
            <div className="flex items-center gap-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 px-3 py-1.5">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-200/70 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                <Wallet className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                    Base Ativa ({ativosCount})
                  </p>
                  <InfoTooltip
                    align="left"
                    text="Soma total de todos os promotores ativos na aba Promotores Ativos."
                  />
                </div>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {formatBRL(totalBaseAtiva)}
                </p>
              </div>
            </div>

            {/* Transferências (Empresa) */}
            <div className="flex items-center gap-2.5 rounded-lg bg-blue-50/50 dark:bg-blue-950/40 border border-blue-200/60 dark:border-blue-900/60 px-3 py-1.5">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-blue-100 dark:bg-blue-900/70 text-blue-700 dark:text-blue-300">
                <Building2 className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-blue-700/80 dark:text-blue-400 truncate">
                    Empresa ({transferenciasCount})
                  </p>
                  <InfoTooltip
                    align="center"
                    text="Total pago diretamente pela empresa na conta bancária de cada promotor."
                  />
                </div>
                <p className="text-sm font-bold text-blue-950 dark:text-blue-100 tabular-nums">
                  {formatBRL(totalTransferencias)}
                </p>
              </div>
            </div>

            {/* Representantes (Repasse) */}
            <div className="flex items-center gap-2.5 rounded-lg bg-indigo-50/50 dark:bg-indigo-950/40 border border-indigo-200/60 dark:border-indigo-900/60 px-3 py-1.5">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-indigo-100 dark:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300">
                <Users className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-indigo-700/80 dark:text-indigo-400 truncate">
                    Representantes ({representantesBicosCount})
                  </p>
                  <InfoTooltip
                    align="center"
                    text="Total repassado de forma consolidada para os representantes."
                  />
                </div>
                <p className="text-sm font-bold text-indigo-950 dark:text-indigo-100 tabular-nums">
                  {formatBRL(totalRepresentantes)}
                </p>
              </div>
            </div>

            {/* Diferença */}
            <div
              className={`flex items-center gap-2.5 rounded-lg border px-3 py-1.5 ${
                conciliado
                  ? 'bg-emerald-50/60 dark:bg-emerald-950/40 border-emerald-200/70 dark:border-emerald-900/60'
                  : 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-800'
              }`}
            >
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${
                  conciliado
                    ? 'bg-emerald-100 dark:bg-emerald-900/70 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-100 dark:bg-rose-900/70 text-rose-700 dark:text-rose-300'
                }`}
              >
                <Scale className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <p
                    className={`text-[11px] font-medium uppercase tracking-wider truncate ${
                      conciliado
                        ? 'text-emerald-700/80 dark:text-emerald-400'
                        : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    Diferença
                  </p>
                  <InfoTooltip
                    align="right"
                    text="Base Ativa menos (Empresa + Representantes). Deve ser R$ 0,00 para estar 100% conciliado."
                  />
                </div>
                <p
                  className={`text-sm font-bold tabular-nums ${
                    conciliado
                      ? 'text-emerald-900 dark:text-emerald-100'
                      : 'text-rose-800 dark:text-rose-200'
                  }`}
                >
                  {formatBRL(diferenca)}
                </p>
              </div>
            </div>
          </div>

          {/* Status Semaphore Badge */}
          <div className="flex items-center shrink-0">
            {conciliado ? (
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span className="tabular-nums">
                  CONCILIADO (R$ 0,00 de diferença)
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={onClickUnclassified}
                className="inline-flex items-center gap-2 rounded-full bg-rose-600 hover:bg-rose-700 transition-colors px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs cursor-pointer"
                title="Clique para localizar bicos sem pagador definido"
              >
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span className="tabular-nums">
                  DIVERGÊNCIA: {formatBRL(diferenca)}
                  {semPagadorCount > 0 ? ` (${semPagadorCount} sem pagador)` : ''}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
