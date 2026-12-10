import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import {
  FaturamentoRedesMap,
  ImportSummary,
  Promotor,
  RepresentanteBank,
} from '../types';
import { parseExcelFile } from '../utils/excelParser';
import { downloadSampleTemplate } from '../utils/excelExporter';

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportSuccess: (
    promotores: Promotor[],
    representantes: RepresentanteBank[],
    faturamentoRedes: FaturamentoRedesMap,
    summary: ImportSummary
  ) => void;
  onLoadSampleData: () => void;
}

export const ImportModal: React.FC<ImportModalProps> = ({
  isOpen,
  onClose,
  onImportSuccess,
  onLoadSampleData,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const processFile = async (file: File) => {
    setError('');
    if (!file.name.match(/\.(xlsx|xls|xlsm)$/i)) {
      setError('Por favor, selecione um arquivo Excel válido (.xlsx ou .xls).');
      return;
    }

    setLoading(true);
    try {
      const result = await parseExcelFile(file);
      if (result.promotores.length === 0) {
        setError(
          'Nenhum registro de promotor foi encontrado na planilha. Verifique se o cabeçalho está na linha 5 da aba PROMOTORES.'
        );
        setLoading(false);
        return;
      }
      onImportSuccess(
        result.promotores,
        result.representantes,
        result.faturamentoRedes,
        result.summary
      );
      onClose();
    } catch (err) {
      console.error(err);
      setError(
        'Erro ao ler o arquivo Excel. Verifique se o arquivo não está corrompido ou protegido por senha.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 dark:bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden animate-toast-in">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Importar Planilha Base (.xlsx)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Leitura inteligente das abas PROMOTORES, Transferências e Dados Bancários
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

        <div className="p-6 space-y-5">
          {error && (
            <div className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/60 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
            className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-all cursor-pointer ${
              isDragging
                ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/40'
                : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 hover:border-blue-400 hover:bg-blue-50/30 dark:hover:bg-blue-950/30'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.xls,.xlsm"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) processFile(file);
                e.target.value = '';
              }}
            />

            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 mb-3">
              <Upload className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {loading
                ? 'Processando e conciliando planilha...'
                : 'Arraste e solte sua planilha .xlsx aqui'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              ou clique para selecionar o arquivo no seu computador
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 space-y-2 text-xs text-slate-600 dark:text-slate-400">
            <p className="font-bold text-slate-800 dark:text-slate-200">
              Regras automáticas aplicadas na importação:
            </p>
            <ul className="space-y-1.5">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                <span>
                  Ignora linhas de subtotais (linhas 1 a 4) e lê cabeçalho padrão na linha 5 da aba{' '}
                  <strong className="text-slate-800 dark:text-slate-200">PROMOTORES</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                <span>
                  Separa automaticamente registros com{' '}
                  <strong className="text-slate-800 dark:text-slate-200">(cancelado)</strong> ou pagamento zerado para a aba{' '}
                  <strong className="text-slate-800 dark:text-slate-200">Cancelados</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                <span>
                  Infere o <strong className="text-slate-800 dark:text-slate-200">Pagador</strong> automaticamente cruzando com{' '}
                  <strong className="text-slate-800 dark:text-slate-200">Transferências</strong> (Empresa) ou{' '}
                  <strong className="text-slate-800 dark:text-slate-200">Dados Bancários (Representante)</strong>.
                </span>
              </li>
            </ul>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => void downloadSampleTemplate()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Baixar Planilha Modelo (.xlsx)
            </button>

            <button
              type="button"
              onClick={() => {
                onLoadSampleData();
                onClose();
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 px-3.5 py-2 text-xs font-semibold text-blue-700 dark:text-blue-300 cursor-pointer"
            >
              <Database className="h-3.5 w-3.5" />
              Carregar Dados de Exemplo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
