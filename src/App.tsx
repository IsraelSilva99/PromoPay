import React, { useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  AlertTriangle,
  Archive,
  BarChart3,
  Building2,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Info,
  KeyRound,
  Loader2,
  LogOut,
  Plus,
  RotateCcw,
  ShieldCheck,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  FaturamentoEmpresaMap,
  FaturamentoPeriodSnapshot,
  FaturamentoRedesMap,
  ImportSummary,
  ParsedFaturamentoWorkbook,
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
import { isSupabaseConfigured, supabase } from './lib/supabase';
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
import { LoginScreen } from './components/LoginScreen';
import { ChangePasswordModal } from './components/ChangePasswordModal';

const LEGACY_STORAGE_KEYS = [
  'bicos_app_promotores_v1',
  'bicos_app_representantes_v1',
  'bicos_app_fat_empresa_v1',
  'bicos_app_fat_redes_v1',
  'bicos_app_fat_history_v1',
  'bicos_app_import_summary_v1',
  'bicos_app_is_sample_v1',
  'promopay_theme_v1',
];

type ToastVariant = 'success' | 'info' | 'warning';

interface ToastState {
  id: number;
  title: string;
  message?: string;
  variant: ToastVariant;
}

function purgeBrowserStorage(): void {
  try {
    LEGACY_STORAGE_KEYS.forEach((key) => {
      localStorage.removeItem(key);
    });
  } catch {
    // ignore
  }
}

export function App() {
  const isDark = false;

  // Supabase Auth state (sessionStorage-backed: closing the tab ends the session)
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);

  // Ephemeral in-memory state ONLY (zero retention: starts blank on every new session/tab)
  const [promotores, setPromotores] = useState<Promotor[]>([]);
  const [representantes, setRepresentantes] = useState<RepresentanteBank[]>([]);
  const [faturamentoEmpresa, setFaturamentoEmpresa] =
    useState<FaturamentoEmpresaMap>({});
  const [faturamentoRedes, setFaturamentoRedes] = useState<FaturamentoRedesMap>(
    {}
  );
  const [faturamentoPeriods, setFaturamentoPeriods] = useState<
    Record<string, FaturamentoPeriodSnapshot>
  >({});
  const [selectedFaturamentoPeriod, setSelectedFaturamentoPeriod] =
    useState<string>('');
  const [importSummary, setImportSummary] = useState<ImportSummary | null>(
    null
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
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);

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
    }, 4200);
  };

  const resetAllMemoryState = () => {
    setPromotores([]);
    setRepresentantes([]);
    setFaturamentoEmpresa({});
    setFaturamentoRedes({});
    setFaturamentoPeriods({});
    setSelectedFaturamentoPeriod('');
    setImportSummary(null);
    setActiveTab('dashboard');
  };

  // Ensure light mode & purge any legacy browser storage on mount
  useEffect(() => {
    document.documentElement.classList.remove('dark');
    purgeBrowserStorage();
  }, []);

  // Listen to Supabase Auth session
  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      if (event === 'SIGNED_OUT' || !nextSession) {
        resetAllMemoryState();
        purgeBrowserStorage();
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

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

  const hasData = promotores.length > 0;

  // Handlers (100% in-memory ephemeral session)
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
        ? `"${promotor.nome}" foi atualizado nesta sessão.`
        : `"${promotor.nome}" foi adicionado e conciliado.`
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
      'Registro movido para Cancelados e valor zerado na programação.'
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
      'O registro retornou para Promotores Ativos.'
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
      'Dados bancários atualizados',
      'success',
      `Conta de "${rep.nome}" atualizada nesta sessão.`
    );
  };

  const handleConfirmDelete = () => {
    if (!deletingPromotor) return;
    const removedId = deletingPromotor.id;
    const removedName = deletingPromotor.nome;
    setPromotores((prev) => prev.filter((p) => p.id !== removedId));
    setDeletingPromotor(null);

    showToast(
      'Bico excluído',
      'warning',
      `"${removedName}" foi removido da programação atual.`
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
    setActiveTab('dashboard');
    showToast(
      'Dados de exemplo carregados',
      'info',
      'Visualização demonstrativa ativa apenas nesta aba.'
    );
  };

  const handleUpdateFaturamentoEmpresa = (empresa: string, valor: number) => {
    setFaturamentoEmpresa((prev) => ({ ...prev, [empresa]: valor }));
  };

  const handleUpdateFaturamentoRede = (key: string, valor: number) => {
    setFaturamentoRedes((prev) => ({ ...prev, [key]: valor }));
  };

  const handleImportFaturamentoWorkbook = (
    parsed: ParsedFaturamentoWorkbook
  ) => {
    const periodKey = parsed.defaultPeriod;
    const snap = parsed.periods[periodKey];
    if (!snap || parsed.redesCount === 0) {
      showToast(
        'Nenhum faturamento encontrado',
        'warning',
        `Verifique se "${parsed.fileName}" possui a aba "Volume de Venda" ou colunas REDE e FATURAMENTO.`
      );
      return;
    }

    const nextEmpresa =
      Object.keys(snap.faturamentoEmpresa).length > 0
        ? snap.faturamentoEmpresa
        : faturamentoEmpresa;
    const nextRedes = parsed.isVolumeDeVenda
      ? snap.faturamentoRedes
      : { ...faturamentoRedes, ...snap.faturamentoRedes };

    setFaturamentoPeriods(parsed.periods);
    setSelectedFaturamentoPeriod(periodKey);
    setFaturamentoEmpresa(nextEmpresa);
    setFaturamentoRedes(nextRedes);

    showToast(
      parsed.isVolumeDeVenda
        ? `Volume de Vendas importado (${snap.label})`
        : 'Faturamento das redes carregado',
      'success',
      parsed.isVolumeDeVenda
        ? `${parsed.redesCount} redes + todos os meses carregados nesta sessão.`
        : `${parsed.redesCount} rede(s) atualizada(s) a partir de "${parsed.fileName}".`
    );
  };

  const handleSelectFaturamentoPeriod = (periodKey: string) => {
    const snap = faturamentoPeriods[periodKey];
    if (!snap) return;
    setSelectedFaturamentoPeriod(periodKey);
    setFaturamentoEmpresa(snap.faturamentoEmpresa);
    setFaturamentoRedes(snap.faturamentoRedes);
    showToast(
      `Período alterado: ${snap.label}`,
      'info',
      'Faturamento de Empresa e Redes atualizado.'
    );
  };

  const handleConfirmReset = () => {
    resetAllMemoryState();
    setIsImportModalOpen(true);
    showToast(
      'Sessão limpa',
      'info',
      'Todos os dados em memória foram zerados.'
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

  const handleSignOut = async () => {
    resetAllMemoryState();
    purgeBrowserStorage();
    if (!supabase) return;
    await supabase.auth.signOut();
    showToast('Sessão encerrada', 'info', 'Todos os dados foram limpos com segurança.');
  };

  // Loading auth screen
  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3 text-slate-500">
        <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
        <p className="text-sm font-medium">Verificando sessão...</p>
      </div>
    );
  }

  // Require login whenever Supabase is configured
  if (isSupabaseConfigured && !session) {
    return <LoginScreen />;
  }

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
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 leading-tight">
                    PromoPay{' '}
                    <span className="font-normal text-slate-400">|</span>{' '}
                    Gestão & Pagamento de Promotores
                  </h1>
                  <span
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700"
                    title="Os dados ficam apenas em memória e são apagados automaticamente ao fechar a aba ou sair"
                  >
                    <ShieldCheck className="h-3 w-3" />
                    Sessão Segura
                  </span>
                </div>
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
                Novo Bico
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
                onClick={() => void handleExport()}
                disabled={!hasData}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Exportar (.xlsx)
              </button>

              {hasData && (
                <button
                  type="button"
                  onClick={() => setIsResetConfirmOpen(true)}
                  title="Limpar dados da sessão atual"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-2 text-xs font-medium text-slate-600 transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden xl:inline">Limpar</span>
                </button>
              )}

              {session && (
                <>
                  <button
                    type="button"
                    onClick={() => setIsPasswordModalOpen(true)}
                    title="Alterar senha"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    title="Sair e limpar todos os dados"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600 px-2.5 py-2 text-xs font-medium text-slate-600 transition-colors cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span className="hidden xl:inline">Sair</span>
                  </button>
                </>
              )}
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
        {importSummary && importSummary.warnings.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 flex items-start justify-between gap-3">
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
              className="rounded p-1 text-amber-700 hover:bg-amber-100 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Empty State (starts blank on every new tab/login for maximum security) */}
        {!hasData ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-10 sm:p-14 text-center shadow-xs">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 mb-4">
              <Upload className="h-7 w-7" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              Nenhuma planilha carregada nesta sessão
            </h2>
            <p className="mt-1.5 mx-auto max-w-md text-xs sm:text-sm text-slate-500 leading-relaxed">
              Por segurança, o sistema sempre inicia em branco e não guarda dados
              sensíveis após fechar a aba ou sair. Importe sua planilha{' '}
              <strong>.xlsx</strong> para começar.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setIsImportModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                Importar Planilha (.xlsx)
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingPromotor(null);
                  setIsBicoModalOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Cadastrar Bico Manualmente
              </button>
            </div>
          </div>
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <DashboardTab
                promotores={promotores}
                isDark={isDark}
                faturamentoEmpresa={faturamentoEmpresa}
                faturamentoRedes={faturamentoRedes}
                faturamentoPeriods={faturamentoPeriods}
                selectedFaturamentoPeriod={selectedFaturamentoPeriod}
                onSelectFaturamentoPeriod={handleSelectFaturamentoPeriod}
                onUpdateFaturamentoEmpresa={handleUpdateFaturamentoEmpresa}
                onUpdateFaturamentoRede={handleUpdateFaturamentoRede}
                onImportFaturamentoWorkbook={handleImportFaturamentoWorkbook}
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
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-3.5 text-center text-xs text-slate-500">
        <p>PromoPay — Gestão & Pagamento de Promotores</p>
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

      <ChangePasswordModal
        isOpen={isPasswordModalOpen}
        onClose={() => setIsPasswordModalOpen(false)}
        onSuccess={() =>
          showToast(
            'Senha alterada',
            'success',
            'Sua nova senha já está ativa para os próximos acessos.'
          )
        }
      />

      <ConfirmModal
        isOpen={Boolean(deletingPromotor)}
        title="Excluir bico definitivamente?"
        description={
          deletingPromotor
            ? `Tem certeza que deseja excluir "${deletingPromotor.nome}" (${deletingPromotor.rede || 'Sem Rede'})? Esta ação remove o registro da programação atual e recalcula os totais. Para manter no histórico, use a opção Cancelar.`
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
        title="Limpar dados da sessão?"
        description="Todos os registros carregados nesta aba serão apagados da memória e você poderá importar uma nova planilha .xlsx."
        confirmLabel="Sim, limpar tudo"
        cancelLabel="Voltar"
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
                ? 'border-emerald-200 bg-white/95'
                : toast.variant === 'warning'
                  ? 'border-amber-200 bg-white/95'
                  : 'border-blue-200 bg-white/95'
            }`}
          >
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                toast.variant === 'success'
                  ? 'bg-emerald-100 text-emerald-600'
                  : toast.variant === 'warning'
                    ? 'bg-amber-100 text-amber-600'
                    : 'bg-blue-100 text-blue-600'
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
              <p className="text-xs font-bold text-slate-900">{toast.title}</p>
              {toast.message && (
                <p className="mt-0.5 text-xs text-slate-600 leading-snug">
                  {toast.message}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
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
