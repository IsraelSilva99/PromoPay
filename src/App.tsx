import React, { useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  AlertTriangle,
  Archive,
  BarChart3,
  Building2,
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  FileSpreadsheet,
  Info,
  KeyRound,
  Loader2,
  LogOut,
  Plus,
  RotateCcw,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  FaturamentoEmpresaMap,
  FaturamentoHistoryState,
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
import {
  deletePromotorCloud,
  fetchWorkspaceData,
  replaceWorkspaceCloud,
  saveSettingsCloud,
  upsertPromotorCloud,
  upsertRepresentanteCloud,
} from './services/promopayService';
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

const STORAGE_KEYS = {
  PROMOTORES: 'bicos_app_promotores_v1',
  REPRESENTANTES: 'bicos_app_representantes_v1',
  FATURAMENTO_EMPRESA: 'bicos_app_fat_empresa_v1',
  FATURAMENTO_REDES: 'bicos_app_fat_redes_v1',
  FATURAMENTO_HISTORY: 'bicos_app_fat_history_v1',
  SUMMARY: 'bicos_app_import_summary_v1',
  IS_SAMPLE: 'bicos_app_is_sample_v1',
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

function clearSensitiveLocalStorage(): void {
  try {
    Object.values(STORAGE_KEYS).forEach((key) => {
      localStorage.removeItem(key);
    });
  } catch {
    // ignore
  }
}

export function App() {
  const isDark = false;

  // Supabase Auth state
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);
  const [cloudLoading, setCloudLoading] = useState<boolean>(false);
  const [cloudSyncing, setCloudSyncing] = useState<boolean>(false);
  const [cloudError, setCloudError] = useState<string | null>(null);

  // When Supabase is configured, NEVER load or persist sensitive PII/bank data in localStorage
  const [promotores, setPromotores] = useState<Promotor[]>(() =>
    isSupabaseConfigured
      ? []
      : loadFromStorage<Promotor[]>(STORAGE_KEYS.PROMOTORES, SAMPLE_PROMOTORES)
  );
  const [representantes, setRepresentantes] = useState<RepresentanteBank[]>(() =>
    isSupabaseConfigured
      ? []
      : loadFromStorage<RepresentanteBank[]>(
          STORAGE_KEYS.REPRESENTANTES,
          SAMPLE_REPRESENTANTES
        )
  );
  const [faturamentoEmpresa, setFaturamentoEmpresa] =
    useState<FaturamentoEmpresaMap>(() =>
      isSupabaseConfigured
        ? {}
        : loadFromStorage<FaturamentoEmpresaMap>(
            STORAGE_KEYS.FATURAMENTO_EMPRESA,
            SAMPLE_FATURAMENTO_EMPRESA
          )
    );
  const [faturamentoRedes, setFaturamentoRedes] = useState<FaturamentoRedesMap>(
    () =>
      isSupabaseConfigured
        ? {}
        : loadFromStorage<FaturamentoRedesMap>(
            STORAGE_KEYS.FATURAMENTO_REDES,
            SAMPLE_FATURAMENTO_REDES
          )
  );
  const [faturamentoPeriods, setFaturamentoPeriods] = useState<
    Record<string, FaturamentoPeriodSnapshot>
  >(() => {
    if (isSupabaseConfigured) return {};
    const saved = loadFromStorage<FaturamentoHistoryState | null>(
      STORAGE_KEYS.FATURAMENTO_HISTORY,
      null
    );
    return saved?.periods || {};
  });
  const [selectedFaturamentoPeriod, setSelectedFaturamentoPeriod] =
    useState<string>(() => {
      if (isSupabaseConfigured) return '';
      const saved = loadFromStorage<FaturamentoHistoryState | null>(
        STORAGE_KEYS.FATURAMENTO_HISTORY,
        null
      );
      return saved?.selectedPeriod || '';
    });
  const [importSummary, setImportSummary] = useState<ImportSummary | null>(() =>
    isSupabaseConfigured
      ? null
      : loadFromStorage<ImportSummary | null>(STORAGE_KEYS.SUMMARY, null)
  );
  const [isSampleData, setIsSampleData] = useState<boolean>(() =>
    isSupabaseConfigured
      ? false
      : loadFromStorage<boolean>(STORAGE_KEYS.IS_SAMPLE, true)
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

  // Ensure light mode is always active & purge legacy localStorage PII when using Supabase
  useEffect(() => {
    document.documentElement.classList.remove('dark');
    if (isSupabaseConfigured) {
      clearSensitiveLocalStorage();
    }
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
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Load workspace from Supabase when authenticated
  useEffect(() => {
    const userId = session?.user?.id;
    if (!supabase || !userId) return;

    let cancelled = false;
    setCloudLoading(true);
    setCloudError(null);

    fetchWorkspaceData(userId)
      .then((data) => {
        if (cancelled) return;
        if (data.hasAnyCloudData) {
          setPromotores(data.promotores);
          setRepresentantes(data.representantes);
          setFaturamentoEmpresa(data.faturamentoEmpresa);
          setFaturamentoRedes(data.faturamentoRedes);
          if (data.faturamentoHistory) {
            setFaturamentoPeriods(data.faturamentoHistory.periods || {});
            setSelectedFaturamentoPeriod(
              data.faturamentoHistory.selectedPeriod || ''
            );
          }
          setImportSummary(data.importSummary);
          setIsSampleData(false);
        } else {
          // Empty cloud DB: show sample demo until user imports their real spreadsheet
          setPromotores(SAMPLE_PROMOTORES);
          setRepresentantes(SAMPLE_REPRESENTANTES);
          setFaturamentoEmpresa(SAMPLE_FATURAMENTO_EMPRESA);
          setFaturamentoRedes(SAMPLE_FATURAMENTO_REDES);
          setImportSummary(null);
          setIsSampleData(true);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('Erro ao carregar dados do Supabase:', err);
        setCloudError(
          'Não foi possível ler as tabelas no Supabase. Verifique se o script supabase/schema.sql já foi executado no SQL Editor.'
        );
      })
      .finally(() => {
        if (!cancelled) setCloudLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [session?.user?.id]);

  // Persist locally ONLY when running offline without Supabase
  useEffect(() => {
    if (isSupabaseConfigured) return;
    try {
      localStorage.setItem(STORAGE_KEYS.PROMOTORES, JSON.stringify(promotores));
    } catch {
      // ignore
    }
  }, [promotores]);

  useEffect(() => {
    if (isSupabaseConfigured) return;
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
    if (isSupabaseConfigured) return;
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
    if (isSupabaseConfigured) return;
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
    if (isSupabaseConfigured) return;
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

  useEffect(() => {
    if (isSupabaseConfigured) return;
    try {
      if (Object.keys(faturamentoPeriods).length > 0) {
        const history: FaturamentoHistoryState = {
          selectedPeriod: selectedFaturamentoPeriod,
          periods: faturamentoPeriods,
        };
        localStorage.setItem(
          STORAGE_KEYS.FATURAMENTO_HISTORY,
          JSON.stringify(history)
        );
      }
    } catch {
      // ignore
    }
  }, [faturamentoPeriods, selectedFaturamentoPeriod]);

  const currentFatHistory: FaturamentoHistoryState | null = useMemo(
    () =>
      Object.keys(faturamentoPeriods).length > 0
        ? {
            selectedPeriod: selectedFaturamentoPeriod,
            periods: faturamentoPeriods,
          }
        : null,
    [faturamentoPeriods, selectedFaturamentoPeriod]
  );

  // Helper to run cloud sync with visual indicator
  const runCloudSync = async (task: () => Promise<void>) => {
    if (!supabase || !session?.user?.id) return;
    setCloudSyncing(true);
    setCloudError(null);
    try {
      await task();
    } catch (err) {
      console.error('Erro ao salvar no Supabase:', err);
      setCloudError('Falha ao sincronizar com a nuvem. Verifique sua conexão.');
      showToast(
        'Erro ao salvar na nuvem',
        'warning',
        'Verifique se as tabelas foram criadas no Supabase (supabase/schema.sql).'
      );
    } finally {
      setCloudSyncing(false);
    }
  };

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

  const userId = session?.user?.id;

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
    setIsSampleData(false);

    if (userId) {
      void runCloudSync(async () => {
        if (newRep) await upsertRepresentanteCloud(userId, newRep);
        await upsertPromotorCloud(userId, promotor);
      });
    }

    showToast(
      editingPromotor ? 'Promotor atualizado' : 'Novo bico cadastrado',
      'success',
      editingPromotor
        ? `"${promotor.nome}" foi salvo na nuvem.`
        : `"${promotor.nome}" foi cadastrado e salvo na nuvem.`
    );
    setEditingPromotor(null);
  };

  const handleConfirmCancel = (
    id: string,
    dataCancelamento: string,
    motivo: string
  ) => {
    let updatedPromotor: Promotor | undefined;
    setPromotores((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        updatedPromotor = {
          ...p,
          status: 'Cancelado',
          valorAnterior: p.pagamento > 0 ? p.pagamento : p.valorAnterior,
          pagamento: 0,
          dataCancelamento,
          motivoCancelamento: motivo || 'Cancelado pelo usuário',
        };
        return updatedPromotor;
      })
    );

    if (userId && updatedPromotor) {
      const target = updatedPromotor;
      void runCloudSync(() => upsertPromotorCloud(userId, target));
    }

    showToast(
      'Bico cancelado',
      'warning',
      'Registro movido para Cancelados e sincronizado na nuvem.'
    );
  };

  const handleConfirmReactivate = (id: string, novoValor: number) => {
    let updatedPromotor: Promotor | undefined;
    setPromotores((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        updatedPromotor = {
          ...p,
          status: 'Ativo',
          pagamento: novoValor,
          nome: p.nome.replace(/\s*\(cancelado\)/gi, '').trim(),
          loja: p.loja.replace(/\s*\(cancelado\)/gi, '').trim(),
          dataCancelamento: undefined,
          motivoCancelamento: undefined,
        };
        return updatedPromotor;
      })
    );

    if (userId && updatedPromotor) {
      const target = updatedPromotor;
      void runCloudSync(() => upsertPromotorCloud(userId, target));
    }

    showToast(
      'Promotor reativado',
      'success',
      'O registro retornou para Promotores Ativos e foi salvo na nuvem.'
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

    if (userId) {
      void runCloudSync(() => upsertRepresentanteCloud(userId, rep));
    }

    showToast(
      'Dados bancários salvos',
      'success',
      `Conta de "${rep.nome}" atualizada na nuvem.`
    );
  };

  const handleConfirmDelete = () => {
    if (!deletingPromotor) return;
    const removedId = deletingPromotor.id;
    const removedName = deletingPromotor.nome;
    setPromotores((prev) => prev.filter((p) => p.id !== removedId));
    setDeletingPromotor(null);

    if (userId) {
      void runCloudSync(() => deletePromotorCloud(userId, removedId));
    }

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
    const mergedFatRedes =
      Object.keys(newFatRedes).length > 0
        ? { ...faturamentoRedes, ...newFatRedes }
        : faturamentoRedes;

    setPromotores(newPromotores);
    setRepresentantes(newReps);
    setFaturamentoRedes(mergedFatRedes);
    setImportSummary(summary);
    setIsSampleData(false);
    setActiveTab('dashboard');

    if (userId) {
      void runCloudSync(() =>
        replaceWorkspaceCloud(
          userId,
          newPromotores,
          newReps,
          faturamentoEmpresa,
          mergedFatRedes,
          summary,
          currentFatHistory
        )
      );
    }

    showToast(
      'Planilha importada e salva na nuvem',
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
      'Visualização demonstrativa restaurada (não sobrescreve a nuvem até importar).'
    );
  };

  const handleUpdateFaturamentoEmpresa = (empresa: string, valor: number) => {
    const next = { ...faturamentoEmpresa, [empresa]: valor };
    setFaturamentoEmpresa(next);
    if (userId) {
      void runCloudSync(() =>
        saveSettingsCloud(
          userId,
          next,
          faturamentoRedes,
          importSummary,
          currentFatHistory
        )
      );
    }
  };

  const handleUpdateFaturamentoRede = (key: string, valor: number) => {
    const next = { ...faturamentoRedes, [key]: valor };
    setFaturamentoRedes(next);
    if (userId) {
      void runCloudSync(() =>
        saveSettingsCloud(
          userId,
          faturamentoEmpresa,
          next,
          importSummary,
          currentFatHistory
        )
      );
    }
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

    const nextHistory: FaturamentoHistoryState = {
      selectedPeriod: periodKey,
      fileName: parsed.fileName,
      periods: parsed.periods,
    };

    setFaturamentoPeriods(parsed.periods);
    setSelectedFaturamentoPeriod(periodKey);
    setFaturamentoEmpresa(nextEmpresa);
    setFaturamentoRedes(nextRedes);

    if (userId) {
      void runCloudSync(() =>
        saveSettingsCloud(
          userId,
          nextEmpresa,
          nextRedes,
          importSummary,
          nextHistory
        )
      );
    }

    showToast(
      parsed.isVolumeDeVenda
        ? `Volume de Vendas importado (${snap.label})`
        : 'Faturamento das redes salvo',
      'success',
      parsed.isVolumeDeVenda
        ? `${parsed.redesCount} redes + todos os meses salvos na nuvem!`
        : `${parsed.redesCount} rede(s) atualizada(s) na nuvem a partir de "${parsed.fileName}".`
    );
  };

  const handleSelectFaturamentoPeriod = (periodKey: string) => {
    const snap = faturamentoPeriods[periodKey];
    if (!snap) return;
    const nextHistory: FaturamentoHistoryState = {
      selectedPeriod: periodKey,
      periods: faturamentoPeriods,
    };
    setSelectedFaturamentoPeriod(periodKey);
    setFaturamentoEmpresa(snap.faturamentoEmpresa);
    setFaturamentoRedes(snap.faturamentoRedes);
    if (userId) {
      void runCloudSync(() =>
        saveSettingsCloud(
          userId,
          snap.faturamentoEmpresa,
          snap.faturamentoRedes,
          importSummary,
          nextHistory
        )
      );
    }
    showToast(
      `Período alterado: ${snap.label}`,
      'info',
      'Faturamento de Empresa e Redes atualizado e salvo na nuvem.'
    );
  };

  const handleConfirmReset = () => {
    setPromotores([]);
    setRepresentantes([]);
    setImportSummary(null);
    setIsSampleData(false);
    setIsImportModalOpen(true);

    if (userId) {
      void runCloudSync(() =>
        replaceWorkspaceCloud(
          userId,
          [],
          [],
          faturamentoEmpresa,
          faturamentoRedes,
          null
        )
      );
    }

    showToast(
      'Base limpa na nuvem',
      'info',
      'Importe sua nova planilha .xlsx para fixar os novos dados.'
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
    // Clear sensitive data from memory and browser storage immediately
    clearSensitiveLocalStorage();
    setPromotores([]);
    setRepresentantes([]);
    setFaturamentoEmpresa({});
    setFaturamentoRedes({});
    setFaturamentoPeriods({});
    setSelectedFaturamentoPeriod('');
    setImportSummary(null);
    setIsSampleData(false);
    if (!supabase) return;
    await supabase.auth.signOut();
    showToast('Sessão encerrada', 'info', 'Você saiu da sua conta com segurança.');
  };

  // Loading auth screen
  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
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
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-tight">
                    PromoPay{' '}
                    <span className="font-normal text-slate-400 dark:text-slate-600">
                      |
                    </span>{' '}
                    Gestão & Pagamento de Promotores
                  </h1>
                  {isSupabaseConfigured && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        cloudError
                          ? 'bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300'
                          : cloudSyncing || cloudLoading
                            ? 'bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300'
                            : 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {cloudError ? (
                        <>
                          <CloudOff className="h-3 w-3" />
                          Offline
                        </>
                      ) : cloudSyncing || cloudLoading ? (
                        <>
                          <Loader2 className="h-3 w-3 animate-spin" />
                          Sincronizando
                        </>
                      ) : (
                        <>
                          <Cloud className="h-3 w-3" />
                          Nuvem ativa
                        </>
                      )}
                    </span>
                  )}
                </div>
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
                Exportar (.xlsx)
              </button>

              <button
                type="button"
                onClick={() => setIsResetConfirmOpen(true)}
                title="Resetar base atual e reimportar planilha"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 px-2.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Resetar</span>
              </button>

              {/* Account actions when Supabase Auth is active */}
              {session && (
                <>
                  <button
                    type="button"
                    onClick={() => setIsPasswordModalOpen(true)}
                    title="Alterar senha"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    title="Sair da conta"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:border-rose-200 dark:hover:border-rose-800 hover:text-rose-600 dark:hover:text-rose-300 px-2.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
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
        {cloudError && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>{cloudError}</span>
          </div>
        )}

        {isSampleData && (
          <div className="rounded-xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-blue-900 dark:text-blue-200">
            <div className="flex items-center gap-2">
              <Info className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
              <span>
                <strong>Modo Demonstração:</strong> Ainda não há planilha salva na nuvem. Clique em{' '}
                <strong>Importar Planilha</strong> para carregar seu arquivo <code>.xlsx</code> e fixar os dados no Supabase.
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

        {cloudLoading ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-16 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
            <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
            <p className="text-sm font-medium">Carregando dados da nuvem...</p>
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
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-3.5 text-center text-xs text-slate-500 dark:text-slate-400 space-y-1 transition-colors">
        <p>
          PromoPay — Gestão & Pagamento de Promotores (Bicos) · Dados sincronizados na nuvem via Supabase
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
            ? `Tem certeza que deseja excluir "${deletingPromotor.nome}" (${deletingPromotor.rede || 'Sem Rede'})? Esta ação remove o registro permanentemente da nuvem e recalcula os totais. Para manter no histórico, use a opção Cancelar.`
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
        description="Todos os registros atuais salvos na nuvem serão limpos e a janela de importação será aberta para você carregar uma nova planilha .xlsx."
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
