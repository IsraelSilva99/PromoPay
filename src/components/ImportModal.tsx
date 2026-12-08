import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import { ImportSummary, Promotor, RepresentanteBank } from '../types';
import { parseExcelFile } from '../utils/excelParser';
import { downloadSampleTemplate } from '../utils/excelExporter';

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportSuccess: (
    promotores: Promotor[],
    representantes: RepresentanteBank[],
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
      onImportSuccess(result.promotores, result.representantes, result.summary);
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Importar Planilha Base (.xlsx)
              </h2>
              <p className="text-xs text-slate-500">
                Leitura inteligente das abas PROMOTORES, Transferências e Dados Bancários
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          {/* Drag and Drop Area */}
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
                ? 'border-blue-500 bg-blue-50/60'
                : 'border-slate-300 bg-slate-50/70 hover:border-blue-400 hover:bg-blue-50/30'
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

            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 text-blue-600 mb-3">
              <Upload className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-slate-800">
              {loading
                ? 'Processando e conciliando planilha...'
                : 'Arraste e solte sua planilha .xlsx aqui'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              ou clique para selecionar o arquivo no seu computador
            </p>
          </div>

          {/* Parsing Rules Summary */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2 text-xs text-slate-600">
            <p className="font-bold text-slate-800">
              Regras automáticas aplicadas na importação:
            </p>
            <ul className="space-y-1.5">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 mt-0.5 shrink-0" />
                <span>
                  Ignora linhas de subtotais (linhas 1 a 4) e lê cabeçalho padrão na linha 5 da aba{' '}
                  <strong>PROMOTORES</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 mt-0.5 shrink-0" />
                <span>
                  Separa automaticamente registros com <strong>(cancelado)</strong> ou pagamento zerado para a aba{' '}
                  <strong>Cancelados</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 mt-0.5 shrink-0" />
                <span>
                  Infere o <strong>Pagador</strong> automaticamente cruzando com <strong>Transferências</strong> (Empresa) ou{' '}
                  <strong>Dados Bancários (Representante)</strong>.
                </span>
              </li>
            </ul>
          </div>

          {/* Helper Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={downloadSampleTemplate}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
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
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 px-3.5 py-2 text-xs font-semibold text-blue-700 cursor-pointer"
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
