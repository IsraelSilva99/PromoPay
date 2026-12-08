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
    <div className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md shadow-xs">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-2.5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
          {/* Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4 flex-1">
            {/* Base Ativa */}
            <div className="flex items-center gap-2.5 rounded-lg bg-slate-50 border border-slate-200/80 px-3 py-1.5">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-200/70 text-slate-700">
                <Wallet className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500 truncate">
                  Base Ativa ({ativosCount})
                </p>
                <p className="text-sm font-bold text-slate-900 tabular-nums">
                  {formatBRL(totalBaseAtiva)}
                </p>
              </div>
            </div>

            {/* Transferências (Empresa) */}
            <div className="flex items-center gap-2.5 rounded-lg bg-blue-50/50 border border-blue-200/60 px-3 py-1.5">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-blue-100 text-blue-700">
                <Building2 className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-wider text-blue-700/80 truncate">
                  Empresa ({transferenciasCount})
                </p>
                <p className="text-sm font-bold text-blue-950 tabular-nums">
                  {formatBRL(totalTransferencias)}
                </p>
              </div>
            </div>

            {/* Representantes (Repasse) */}
            <div className="flex items-center gap-2.5 rounded-lg bg-indigo-50/50 border border-indigo-200/60 px-3 py-1.5">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-indigo-100 text-indigo-700">
                <Users className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-wider text-indigo-700/80 truncate">
                  Representantes ({representantesBicosCount})
                </p>
                <p className="text-sm font-bold text-indigo-950 tabular-nums">
                  {formatBRL(totalRepresentantes)}
                </p>
              </div>
            </div>

            {/* Diferença */}
            <div
              className={`flex items-center gap-2.5 rounded-lg border px-3 py-1.5 ${
                conciliado
                  ? 'bg-emerald-50/60 border-emerald-200/70'
                  : 'bg-rose-50 border-rose-300'
              }`}
            >
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${
                  conciliado
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-rose-100 text-rose-700'
                }`}
              >
                <Scale className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p
                  className={`text-[11px] font-medium uppercase tracking-wider truncate ${
                    conciliado ? 'text-emerald-700/80' : 'text-rose-700'
                  }`}
                >
                  Diferença
                </p>
                <p
                  className={`text-sm font-bold tabular-nums ${
                    conciliado ? 'text-emerald-900' : 'text-rose-800'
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
