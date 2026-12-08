import React, { useEffect, useState } from 'react';
import { AlertTriangle, RotateCcw, X } from 'lucide-react';
import { Promotor } from '../types';
import { formatBRL, getTodayISO, parseMoneyValue } from '../utils/format';

interface CancelModalProps {
  promotor: Promotor | null;
  onClose: () => void;
  onConfirm: (id: string, dataCancelamento: string, motivo: string) => void;
}

export const CancelModal: React.FC<CancelModalProps> = ({
  promotor,
  onClose,
  onConfirm,
}) => {
  const [dataCancelamento, setDataCancelamento] = useState(getTodayISO());
  const [motivo, setMotivo] = useState('');

  useEffect(() => {
    if (promotor) {
      setDataCancelamento(getTodayISO());
      setMotivo('');
    }
  }, [promotor]);

  if (!promotor) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm(promotor.id, dataCancelamento, motivo.trim());
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 bg-rose-50/70 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-600 text-white">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Confirmar Cancelamento de Bico
              </h3>
              <p className="text-xs text-slate-600">
                O valor será zerado na programação vigente
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-rose-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1">
            <p className="font-bold text-slate-900 text-sm">{promotor.nome}</p>
            <p className="text-slate-600">
              {promotor.rede} · {promotor.loja || 'Sem loja'}
            </p>
            <p className="text-slate-600">
              Valor atual:{' '}
              <span className="font-bold text-rose-700 tabular-nums">
                {formatBRL(promotor.pagamento)}
              </span>{' '}
              ({promotor.pagador || 'Sem pagador'})
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Data do Cancelamento
            </label>
            <input
              type="date"
              value={dataCancelamento}
              onChange={(e) => setDataCancelamento(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-rose-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Motivo do Cancelamento (Opcional)
            </label>
            <textarea
              rows={2}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ex: Substituição de promotor, encerramento de loja..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-rose-500 focus:outline-none resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Voltar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-semibold text-white shadow-xs cursor-pointer"
            >
              Confirmar Cancelamento
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface ReactivateModalProps {
  promotor: Promotor | null;
  onClose: () => void;
  onConfirm: (id: string, novoValor: number) => void;
}

export const ReactivateModal: React.FC<ReactivateModalProps> = ({
  promotor,
  onClose,
  onConfirm,
}) => {
  const [valorStr, setValorStr] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (promotor) {
      setError('');
      const prev = promotor.valorAnterior || 0;
      setValorStr(prev > 0 ? prev.toFixed(2).replace('.', ',') : '');
    }
  }, [promotor]);

  if (!promotor) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseMoneyValue(valorStr);
    if (val <= 0) {
      setError('Informe um valor mensal maior que R$ 0,00 para reativar.');
      return;
    }
    onConfirm(promotor.id, val);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 bg-emerald-50/70 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <RotateCcw className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Reativar Promotor
              </h3>
              <p className="text-xs text-slate-600">
                O registro retornará para Promotores Ativos
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-emerald-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1">
            <p className="font-bold text-slate-900 text-sm">{promotor.nome}</p>
            <p className="text-slate-600">
              {promotor.rede} · {promotor.loja || 'Sem loja'}
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Valor Mensal para Reativação (R$) *
            </label>
            <input
              type="text"
              required
              value={valorStr}
              onChange={(e) => setValorStr(e.target.value)}
              placeholder="Ex: 600,00"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-900 tabular-nums focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-semibold text-white shadow-xs cursor-pointer"
            >
              Confirmar Reativação
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
