import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  BarChart3,
  Building2,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Info,
  Plus,
  RotateCcw,
  Upload,
  Users,
  UserCheck,
  X,
} from 'lucide-react';
import {
  ImportSummary,
  Promotor,
  RepresentanteBank,
  TabId,
} from './types';
import { calculateConciliation } from './utils/format';
import { SAMPLE_PROMOTORES, SAMPLE_REPRESENTANTES } from './utils/sampleData';
import { exportFinancialReport } from './utils/excelExporter';
import { ConciliationBar } from './components/ConciliationBar';
import { DashboardTab } from './components/DashboardTab';
import { PromotoresTab } from './components/PromotoresTab';
import { TransferenciasTab } from './components/TransferenciasTab';
import { RepresentantesTab } from './components/RepresentantesTab';
import { CanceladosTab } from './components/CanceladosTab';
import { BicoModal } from './components/BicoModal';
import { CancelModal, ReactivateModal } from './components/CancelModal';
import { ImportModal } from './components/ImportModal';

const STORAGE_KEYS = {
  PROMOTORES: 'bicos_app_promotores_v1',
  REPRESENTANTES: 'bicos_app_representantes_v1',
  SUMMARY: 'bicos_app_import_summary_v1',
  IS_SAMPLE: 'bicos_app_is_sample_v1',
};

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function App() {
  const [promotores, setPromotores] = useState<Promotor[]>(() =>
    loadFromStorage<Promotor[]>(STORAGE_KEYS.PROMOTORES, SAMPLE_PROMOTORES)
  );
  const [representantes, setRepresentantes] = useState<RepresentanteBank[]>(() =>
    loadFromStorage<RepresentanteBank[]>(
      STORAGE_KEYS.REPRESENTANTES,
      SAMPLE_REPRESENTANTES
    )
  );
  const [importSummary, setImportSummary] = useState<ImportSummary | null>(() =>
    loadFromStorage<ImportSummary | null>(STORAGE_KEYS.SUMMARY, null)
  );
  const [isSampleData, setIsSampleData] = useState<boolean>(() =>
    loadFromStorage<boolean>(STORAGE_KEYS.IS_SAMPLE, true)
  );

  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [promotoresPagadorFilter, setPromotoresPagadorFilter] =
    useState<string>('TODOS');

  // Modals
  const [isBicoModalOpen, setIsBicoModalOpen] = useState(false);
  const [editingPromotor, setEditingPromotor] = useState<Promotor | null>(null);
  const [cancelingPromotor, setCancelingPromotor] = useState<Promotor | null>(
    null
  );
  const [reactivatingPromotor, setReactivatingPromotor] =
    useState<Promotor | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  // Toast
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  // Persist to localStorage automatically
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.PROMOTORES, JSON.stringify(promotores));
    } catch {
      // ignore quota errors
    }
  }, [promotores]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.REPRESENTANTES,
        JSON.stringify(representantes)
      );
    } catch {
      // ignore
    }
  }, [representantes]);

  useEffect(() => {
    try {
      if (importSummary) {
        localStorage.setItem(
          STORAGE_KEYS.SUMMARY,
          JSON.stringify(importSummary)
        );
      } else {
        localStorage.removeItem(STORAGE_KEYS.SUMMARY);
      }
      localStorage.setItem(STORAGE_KEYS.IS_SAMPLE, JSON.stringify(isSampleData));
    } catch {
      // ignore
    }
  }, [importSummary, isSampleData]);

  // Metrics & counts
  const conciliation = useMemo(
    () => calculateConciliation(promotores),
    [promotores]
  );

  const canceladosCount = useMemo(
    () => promotores.filter((p) => p.status === 'Cancelado').length,
    [promotores]
  );

  const existingRedes = useMemo(
    () =>
      Array.from(
        new Set(promotores.map((p) => p.rede).filter(Boolean))
      ).sort(),
    [promotores]
  );

  // Handlers
  const handleSaveBico = (promotor: Promotor, newRep?: RepresentanteBank) => {
    if (newRep) {
      setRepresentantes((prev) => [...prev, newRep]);
    }
    setPromotores((prev) => {
      const exists = prev.some((p) => p.id === promotor.id);
      if (exists) {
        return prev.map((p) => (p.id === promotor.id ? promotor : p));
      }
      return [promotor, ...prev];
    });
    showToast(
      editingPromotor
        ? `Promotor "${promotor.nome}" atualizado com sucesso.`
        : `Novo bico "${promotor.nome}" cadastrado e conciliado!`
    );
    setEditingPromotor(null);
  };

  const handleConfirmCancel = (
    id: string,
    dataCancelamento: string,
    motivo: string
  ) => {
    setPromotores((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        return {
          ...p,
          status: 'Cancelado',
          valorAnterior: p.pagamento > 0 ? p.pagamento : p.valorAnterior,
          pagamento: 0,
          dataCancelamento,
          motivoCancelamento: motivo || 'Cancelado pelo usuário',
        };
      })
    );
    showToast('Bico cancelado e movido para a aba Cancelados.');
  };

  const handleConfirmReactivate = (id: string, novoValor: number) => {
    setPromotores((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        return {
          ...p,
          status: 'Ativo',
          pagamento: novoValor,
          nome: p.nome.replace(/\s*\(cancelado\)/gi, '').trim(),
          loja: p.loja.replace(/\s*\(cancelado\)/gi, '').trim(),
          dataCancelamento: undefined,
          motivoCancelamento: undefined,
        };
      })
    );
    showToast('Promotor reativado com sucesso na programação vigente!');
  };

  const handleSaveRepresentante = (rep: RepresentanteBank) => {
    setRepresentantes((prev) => {
      const idx = prev.findIndex((r) => r.id === rep.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = rep;
        return next;
      }
      return [...prev, rep];
    });
    showToast(`Dados bancários de "${rep.nome}" salvos.`);
  };

  const handleImportSuccess = (
    newPromotores: Promotor[],
    newReps: RepresentanteBank[],
    summary: ImportSummary
  ) => {
    setPromotores(newPromotores);
    setRepresentantes(newReps);
    setImportSummary(summary);
    setIsSampleData(false);
    setActiveTab('dashboard');
    showToast(
      `Planilha "${summary.fileName}" importada: ${summary.ativosCount} ativos e ${summary.canceladosCount} cancelados.`
    );
  };

  const handleLoadSampleData = () => {
    setPromotores(SAMPLE_PROMOTORES);
    setRepresentantes(SAMPLE_REPRESENTANTES);
    setImportSummary(null);
    setIsSampleData(true);
    setActiveTab('dashboard');
    showToast('Dados de exemplo restaurados.');
  };

  const handleReset = () => {
    if (
      window.confirm(
        'Deseja limpar os dados atuais e abrir a janela de importação de planilha?'
      )
    ) {
      setPromotores([]);
      setRepresentantes([]);
      setImportSummary(null);
      setIsSampleData(false);
      setIsImportModalOpen(true);
    }
  };

  const handleExport = () => {
    exportFinancialReport(promotores, representantes);
    showToast('Programação Financeira (.xlsx) exportada com 4 abas!');
  };

  const tabs: {
    id: TabId;
    label: string;
    shortLabel: string;
    icon: React.ReactNode;
    badge?: number;
  }[] = [
    {
      id: 'dashboard',
      label: 'Dashboard & Indicadores',
      shortLabel: 'Dashboard',
      icon: <BarChart3 className="h-4 w-4" />,
    },
    {
      id: 'promotores',
      label: 'Promotores Ativos',
      shortLabel: 'Ativos',
      icon: <UserCheck className="h-4 w-4" />,
      badge: conciliation.ativosCount,
    },
    {
      id: 'transferencias',
      label: 'Transferências (Empresa)',
      shortLabel: 'Transferências',
      icon: <Building2 className="h-4 w-4" />,
      badge: conciliation.transferenciasCount,
    },
    {
      id: 'representantes',
      label: 'Representantes (Repasse)',
      shortLabel: 'Representantes',
      icon: <Users className="h-4 w-4" />,
      badge: conciliation.representantesBicosCount,
    },
    {
      id: 'cancelados',
      label: 'Cancelados',
      shortLabel: 'Cancelados',
      icon: <Archive className="h-4 w-4" />,
      badge: canceladosCount,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Application Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-3.5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Brand */}
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-sm">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 leading-tight">
                  PromoPay <span className="font-normal text-slate-400">|</span> Gestão & Pagamento de Promotores (Bicos)
                </h1>
                <p className="text-xs text-slate-500">
                  Auditoria financeira, conciliação e programação de repasses
                  {importSummary ? ` · Base: ${importSummary.fileName}` : ''}
                </p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingPromotor(null);
                  setIsBicoModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                + Novo Bico
              </button>

              <button
                type="button"
                onClick={() => setIsImportModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition-colors cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5 text-slate-500" />
                Importar Planilha
              </button>

              <button
                type="button"
                onClick={handleExport}
                disabled={promotores.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Exportar Programação (.xlsx)
              </button>

              <button
                type="button"
                onClick={handleReset}
                title="Resetar base atual e reimportar planilha"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-2 text-xs font-medium text-slate-600 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Resetar</span>
              </button>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="mt-4 -mb-3.5 flex items-center gap-1 overflow-x-auto pb-px">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    if (tab.id !== 'promotores') {
                      setPromotoresPagadorFilter('TODOS');
                    }
                  }}
                  className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? 'border-blue-600 text-blue-700'
                      : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
                  }`}
                >
                  {tab.icon}
                  <span className="hidden sm:inline">{tab.label}</span>
                  <span className="sm:hidden">{tab.shortLabel}</span>
                  {tab.badge !== undefined && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                        isActive
                          ? 'bg-blue-100 text-blue-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Fixed Top Financial Reconciliation Semaphore */}
      <ConciliationBar
        metrics={conciliation}
        onClickUnclassified={() => {
          setPromotoresPagadorFilter('SEM_PAGADOR');
          setActiveTab('promotores');
        }}
      />

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 sm:px-6 py-6 space-y-5">
        {/* Sample Data Notice Banner */}
        {isSampleData && (
          <div className="rounded-xl border border-blue-200/80 bg-blue-50/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-blue-900">
            <div className="flex items-center gap-2">
              <Info className="h-4 w-4 text-blue-600 shrink-0" />
              <span>
                <strong>Modo Demonstração:</strong> Você está visualizando dados de exemplo. Clique em{' '}
                <strong>Importar Planilha</strong> para carregar seu arquivo <code>.xlsx</code> real.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsImportModalOpen(true)}
              className="shrink-0 font-semibold text-blue-700 hover:text-blue-900 underline cursor-pointer"
            >
              Importar minha planilha agora →
            </button>
          </div>
        )}

        {/* Import Warnings Banner */}
        {importSummary && importSummary.warnings.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="font-bold">Avisos da última importação ({importSummary.fileName}):</p>
              <ul className="list-disc pl-4 space-y-0.5">
                {importSummary.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
            <button
              type="button"
              onClick={() =>
                setImportSummary({ ...importSummary, warnings: [] })
              }
              className="rounded p-1 text-amber-700 hover:bg-amber-100 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Active Tab View */}
        {activeTab === 'dashboard' && <DashboardTab promotores={promotores} />}

        {activeTab === 'promotores' && (
          <PromotoresTab
            promotores={promotores}
            initialFilterPagador={promotoresPagadorFilter}
            onEdit={(p) => {
              setEditingPromotor(p);
              setIsBicoModalOpen(true);
            }}
            onCancelRequest={(p) => setCancelingPromotor(p)}
            onNewBico={() => {
              setEditingPromotor(null);
              setIsBicoModalOpen(true);
            }}
          />
        )}

        {activeTab === 'transferencias' && (
          <TransferenciasTab promotores={promotores} />
        )}

        {activeTab === 'representantes' && (
          <RepresentantesTab
            promotores={promotores}
            representantes={representantes}
            onSaveRepresentante={handleSaveRepresentante}
          />
        )}

        {activeTab === 'cancelados' && (
          <CanceladosTab
            promotores={promotores}
            onReactivateRequest={(p) => setReactivatingPromotor(p)}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-3.5 text-center text-xs text-slate-500 space-y-1">
        <p>
          PromoPay — Gestão & Pagamento de Promotores (Bicos) · Persistência automática local via navegador
        </p>
        <p className="font-medium text-slate-600">
          Feito com <span className="text-rose-500">❤</span> para Angela
        </p>
      </footer>

      {/* Modals */}
      <BicoModal
        isOpen={isBicoModalOpen}
        editingPromotor={editingPromotor}
        representantes={representantes}
        existingRedes={existingRedes}
        onClose={() => {
          setIsBicoModalOpen(false);
          setEditingPromotor(null);
        }}
        onSave={handleSaveBico}
      />

      <CancelModal
        promotor={cancelingPromotor}
        onClose={() => setCancelingPromotor(null)}
        onConfirm={handleConfirmCancel}
      />

      <ReactivateModal
        promotor={reactivatingPromotor}
        onClose={() => setReactivatingPromotor(null)}
        onConfirm={handleConfirmReactivate}
      />

      <ImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImportSuccess={handleImportSuccess}
        onLoadSampleData={handleLoadSampleData}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl bg-slate-900 px-4 py-3 text-xs font-semibold text-white shadow-lg">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default App;
