import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  BarChart3,
  Building2,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Info,
  Moon,
  Plus,
  RotateCcw,
  Sun,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  FaturamentoEmpresaMap,
  FaturamentoRedesMap,
  ImportSummary,
  Promotor,
  RepresentanteBank,
  TabId,
} from './types';
import { calculateConciliation } from './utils/format';
import {
  SAMPLE_FATURAMENTO_EMPRESA,
  SAMPLE_FATURAMENTO_REDES,
  SAMPLE_PROMOTORES,
  SAMPLE_REPRESENTANTES,
} from './utils/sampleData';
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
import { ConfirmModal } from './components/ConfirmModal';
import { HistoryModal } from './components/HistoryModal';

const STORAGE_KEYS = {
  PROMOTORES: 'bicos_app_promotores_v1',
  REPRESENTANTES: 'bicos_app_representantes_v1',
  FATURAMENTO_EMPRESA: 'bicos_app_fat_empresa_v1',
  FATURAMENTO_REDES: 'bicos_app_fat_redes_v1',
  SUMMARY: 'bicos_app_import_summary_v1',
  IS_SAMPLE: 'bicos_app_is_sample_v1',
  THEME: 'promopay_theme_v1',
};

type ToastVariant = 'success' | 'info' | 'warning';

interface ToastState {
  id: number;
  title: string;
  message?: string;
  variant: ToastVariant;
}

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
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.THEME);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  const [promotores, setPromotores] = useState<Promotor[]>(() =>
    loadFromStorage<Promotor[]>(STORAGE_KEYS.PROMOTORES, SAMPLE_PROMOTORES)
  );
  const [representantes, setRepresentantes] = useState<RepresentanteBank[]>(() =>
    loadFromStorage<RepresentanteBank[]>(
      STORAGE_KEYS.REPRESENTANTES,
      SAMPLE_REPRESENTANTES
    )
  );
  const [faturamentoEmpresa, setFaturamentoEmpresa] =
    useState<FaturamentoEmpresaMap>(() =>
      loadFromStorage<FaturamentoEmpresaMap>(
        STORAGE_KEYS.FATURAMENTO_EMPRESA,
        SAMPLE_FATURAMENTO_EMPRESA
      )
    );
  const [faturamentoRedes, setFaturamentoRedes] = useState<FaturamentoRedesMap>(
    () =>
      loadFromStorage<FaturamentoRedesMap>(
        STORAGE_KEYS.FATURAMENTO_REDES,
        SAMPLE_FATURAMENTO_REDES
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
  const [deletingPromotor, setDeletingPromotor] = useState<Promotor | null>(
    null
  );
  const [reactivatingPromotor, setReactivatingPromotor] =
    useState<Promotor | null>(null);
  const [historyPromotor, setHistoryPromotor] = useState<Promotor | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);

  // Toast
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = (
    title: string,
    variant: ToastVariant = 'success',
    message?: string
  ) => {
    const id = Date.now();
    setToast({ id, title, message, variant });
    setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 4000);
  };

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(STORAGE_KEYS.THEME, isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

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
      localStorage.setItem(
        STORAGE_KEYS.FATURAMENTO_EMPRESA,
        JSON.stringify(faturamentoEmpresa)
      );
    } catch {
      // ignore
    }
  }, [faturamentoEmpresa]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.FATURAMENTO_REDES,
        JSON.stringify(faturamentoRedes)
      );
    } catch {
      // ignore
    }
  }, [faturamentoRedes]);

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
      editingPromotor ? 'Promotor atualizado' : 'Novo bico cadastrado',
      'success',
      editingPromotor
        ? `"${promotor.nome}" foi atualizado na base ativa.`
        : `"${promotor.nome}" foi adicionado e conciliado automaticamente.`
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
    showToast(
      'Bico cancelado',
      'warning',
      'Registro movido para a aba Cancelados e valor zerado na programação.'
    );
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
    showToast(
      'Promotor reativado',
      'success',
      'O registro retornou para Promotores Ativos e foi incluído nos cálculos.'
    );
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
    showToast(
      'Dados bancários salvos',
      'success',
      `Conta de "${rep.nome}" atualizada para repasse consolidado.`
    );
  };

  const handleConfirmDelete = () => {
    if (!deletingPromotor) return;
    const removedName = deletingPromotor.nome;
    setPromotores((prev) => prev.filter((p) => p.id !== deletingPromotor.id));
    setDeletingPromotor(null);
    showToast(
      'Bico excluído',
      'warning',
      `"${removedName}" foi removido definitivamente da base.`
    );
  };

  const handleImportSuccess = (
    newPromotores: Promotor[],
    newReps: RepresentanteBank[],
    newFatRedes: FaturamentoRedesMap,
    summary: ImportSummary
  ) => {
    setPromotores(newPromotores);
    setRepresentantes(newReps);
    if (Object.keys(newFatRedes).length > 0) {
      setFaturamentoRedes((prev) => ({ ...prev, ...newFatRedes }));
    }
    setImportSummary(summary);
    setIsSampleData(false);
    setActiveTab('dashboard');
    showToast(
      'Planilha importada com sucesso',
      'success',
      `${summary.fileName}: ${summary.ativosCount} ativos e ${summary.canceladosCount} cancelados.`
    );
  };

  const handleLoadSampleData = () => {
    setPromotores(SAMPLE_PROMOTORES);
    setRepresentantes(SAMPLE_REPRESENTANTES);
    setFaturamentoEmpresa(SAMPLE_FATURAMENTO_EMPRESA);
    setFaturamentoRedes(SAMPLE_FATURAMENTO_REDES);
    setImportSummary(null);
    setIsSampleData(true);
    setActiveTab('dashboard');
    showToast(
      'Dados de exemplo carregados',
      'info',
      'Base demonstrativa restaurada com sucesso.'
    );
  };

  const handleUpdateFaturamentoEmpresa = (empresa: string, valor: number) => {
    setFaturamentoEmpresa((prev) => ({ ...prev, [empresa]: valor }));
  };

  const handleUpdateFaturamentoRede = (key: string, valor: number) => {
    setFaturamentoRedes((prev) => ({ ...prev, [key]: valor }));
  };

  const handleImportFaturamentoRedes = (
    map: FaturamentoRedesMap,
    count: number,
    fileName: string
  ) => {
    if (Object.keys(map).length === 0) {
      showToast(
        'Nenhum faturamento encontrado',
        'warning',
        `Verifique se "${fileName}" possui colunas REDE (ou LOJA) e FATURAMENTO.`
      );
      return;
    }
    setFaturamentoRedes((prev) => ({ ...prev, ...map }));
    showToast(
      'Faturamento das redes importado',
      'success',
      `${count} rede(s) atualizada(s) a partir de "${fileName}".`
    );
  };

  const handleConfirmReset = () => {
    setPromotores([]);
    setRepresentantes([]);
    setImportSummary(null);
    setIsSampleData(false);
    setIsImportModalOpen(true);
    showToast(
      'Base limpa',
      'info',
      'Importe sua nova planilha .xlsx ou carregue os dados de exemplo.'
    );
  };

  const handleExport = async () => {
    await exportFinancialReport(
      promotores,
      representantes,
      faturamentoEmpresa,
      faturamentoRedes
    );
    showToast(
      'Relatório financeiro exportado',
      'success',
      'Arquivo .xlsx gerado com as 4 abas prontas para o Financeiro.'
    );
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
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors duration-200">
      {/* Top Application Header */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 transition-colors">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-3.5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Brand */}
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-sm">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-tight">
                  PromoPay{' '}
                  <span className="font-normal text-slate-400 dark:text-slate-600">
                    |
                  </span>{' '}
                  Gestão & Pagamento de Promotores (Bicos)
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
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
                Novo Bico
              </button>

              <button
                type="button"
                onClick={() => setIsImportModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-2xs transition-colors cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                Importar Planilha
              </button>

              <button
                type="button"
                onClick={() => void handleExport()}
                disabled={promotores.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Exportar Programação (.xlsx)
              </button>

              <button
                type="button"
                onClick={() => setIsResetConfirmOpen(true)}
                title="Resetar base atual e reimportar planilha"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 px-2.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Resetar</span>
              </button>

              {/* Theme Toggle */}
              <button
                type="button"
                onClick={() => setIsDark((prev) => !prev)}
                title={isDark ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
                aria-label="Alternar tema claro/escuro"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-amber-300 transition-colors cursor-pointer"
              >
                {isDark ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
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
                      ? 'border-blue-600 dark:border-blue-400 text-blue-700 dark:text-blue-400'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.icon}
                  <span className="hidden sm:inline">{tab.label}</span>
                  <span className="sm:hidden">{tab.shortLabel}</span>
                  {tab.badge !== undefined && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                        isActive
                          ? 'bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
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
        {isSampleData && (
          <div className="rounded-xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-blue-900 dark:text-blue-200">
            <div className="flex items-center gap-2">
              <Info className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
              <span>
                <strong>Modo Demonstração:</strong> Você está visualizando dados de exemplo. Clique em{' '}
                <strong>Importar Planilha</strong> para carregar seu arquivo <code>.xlsx</code> real.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsImportModalOpen(true)}
              className="shrink-0 font-semibold text-blue-700 dark:text-blue-300 hover:underline cursor-pointer"
            >
              Importar minha planilha agora →
            </button>
          </div>
        )}

        {importSummary && importSummary.warnings.length > 0 && (
          <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="font-bold">
                Avisos da última importação ({importSummary.fileName}):
              </p>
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
              className="rounded p-1 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/60 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {activeTab === 'dashboard' && (
          <DashboardTab
            promotores={promotores}
            isDark={isDark}
            faturamentoEmpresa={faturamentoEmpresa}
            faturamentoRedes={faturamentoRedes}
            onUpdateFaturamentoEmpresa={handleUpdateFaturamentoEmpresa}
            onUpdateFaturamentoRede={handleUpdateFaturamentoRede}
            onImportFaturamentoRedes={handleImportFaturamentoRedes}
          />
        )}

        {activeTab === 'promotores' && (
          <PromotoresTab
            promotores={promotores}
            initialFilterPagador={promotoresPagadorFilter}
            onEdit={(p) => {
              setEditingPromotor(p);
              setIsBicoModalOpen(true);
            }}
            onCancelRequest={(p) => setCancelingPromotor(p)}
            onDeleteRequest={(p) => setDeletingPromotor(p)}
            onViewHistory={(p) => setHistoryPromotor(p)}
            onNewBico={() => {
              setEditingPromotor(null);
              setIsBicoModalOpen(true);
            }}
          />
        )}

        {activeTab === 'transferencias' && (
          <TransferenciasTab
            promotores={promotores}
            onEdit={(p) => {
              setEditingPromotor(p);
              setIsBicoModalOpen(true);
            }}
          />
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
            onDeleteRequest={(p) => setDeletingPromotor(p)}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-3.5 text-center text-xs text-slate-500 dark:text-slate-400 space-y-1 transition-colors">
        <p>
          PromoPay — Gestão & Pagamento de Promotores (Bicos) · Persistência automática local via navegador
        </p>
        <p className="font-medium text-slate-600 dark:text-slate-300">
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

      <HistoryModal
        promotor={historyPromotor}
        onClose={() => setHistoryPromotor(null)}
      />

      <ImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImportSuccess={handleImportSuccess}
        onLoadSampleData={handleLoadSampleData}
      />

      <ConfirmModal
        isOpen={Boolean(deletingPromotor)}
        title="Excluir bico definitivamente?"
        description={
          deletingPromotor
            ? `Tem certeza que deseja excluir "${deletingPromotor.nome}" (${deletingPromotor.rede || 'Sem Rede'})? Esta ação remove o registro permanentemente da base e recalcula os totais. Para manter no histórico, use a opção Cancelar.`
            : ''
        }
        confirmLabel="Sim, excluir bico"
        cancelLabel="Voltar"
        variant="danger"
        onConfirm={handleConfirmDelete}
        onClose={() => setDeletingPromotor(null)}
      />

      <ConfirmModal
        isOpen={isResetConfirmOpen}
        title="Resetar base atual?"
        description="Todos os registros atuais salvos no navegador serão limpos e a janela de importação será aberta para você carregar uma nova planilha .xlsx."
        confirmLabel="Sim, limpar e reimportar"
        cancelLabel="Manter dados atuais"
        variant="danger"
        onConfirm={handleConfirmReset}
        onClose={() => setIsResetConfirmOpen(false)}
      />

      {/* Rich Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm w-[calc(100vw-2.5rem)] animate-toast-in">
          <div
            className={`flex items-start gap-3 rounded-2xl border p-4 shadow-xl backdrop-blur-md ${
              toast.variant === 'success'
                ? 'border-emerald-200 dark:border-emerald-800/80 bg-white/95 dark:bg-slate-900/95'
                : toast.variant === 'warning'
                  ? 'border-amber-200 dark:border-amber-800/80 bg-white/95 dark:bg-slate-900/95'
                  : 'border-blue-200 dark:border-blue-800/80 bg-white/95 dark:bg-slate-900/95'
            }`}
          >
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                toast.variant === 'success'
                  ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400'
                  : toast.variant === 'warning'
                    ? 'bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400'
                    : 'bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400'
              }`}
            >
              {toast.variant === 'success' ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : toast.variant === 'warning' ? (
                <AlertTriangle className="h-4 w-4" />
              ) : (
                <Info className="h-4 w-4" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                {toast.title}
              </p>
              {toast.message && (
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 leading-snug">
                  {toast.message}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
