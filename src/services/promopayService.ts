import { supabase } from '../lib/supabase';
import {
  FaturamentoEmpresaMap,
  FaturamentoHistoryState,
  FaturamentoPeriodSnapshot,
  FaturamentoRedesMap,
  ImportSummary,
  PagadorType,
  Promotor,
  PromotorStatus,
  RepresentanteBank,
} from '../types';

interface PromotorRow {
  id: string;
  owner_id: string;
  nome: string;
  cpf: string;
  banco: string;
  agencia: string;
  tipo_conta: string;
  conta: string;
  vendedor: string;
  empresa: string;
  telefone: string;
  loja: string;
  pagador: string;
  rede: string;
  pagamento: number;
  valor_anterior: number | null;
  historico_mensal: Record<string, number> | null;
  status: string;
  data_cancelamento: string | null;
  motivo_cancelamento: string | null;
  pagador_inferido: boolean;
}

interface RepresentanteRow {
  id: string;
  owner_id: string;
  nome: string;
  apelidos: string[] | null;
  documento: string;
  banco: string;
  agencia: string;
  tipo_conta: string;
  conta: string;
  pix: string;
  observacao: string | null;
}

interface StoredImportSummaryEnvelope {
  __envelope?: true;
  summary?: ImportSummary | null;
  faturamentoHistory?: FaturamentoHistoryState | null;
}

interface AppSettingsRow {
  owner_id: string;
  faturamento_empresa: FaturamentoEmpresaMap | null;
  faturamento_redes: FaturamentoRedesMap | null;
  import_summary: (ImportSummary | StoredImportSummaryEnvelope) | null;
}

function compactFaturamentoHistory(
  history: FaturamentoHistoryState | null
): FaturamentoHistoryState | null {
  if (!history || Object.keys(history.periods).length === 0) return null;
  const compactPeriods: Record<string, FaturamentoPeriodSnapshot> = {};
  for (const [key, snap] of Object.entries(history.periods)) {
    // Store Rede-level keys (without ::loja) to keep JSONB payload compact and fast
    const redeOnly: FaturamentoRedesMap = {};
    for (const [rk, rv] of Object.entries(snap.faturamentoRedes)) {
      if (!rk.includes('::') && rv > 0) {
        redeOnly[rk] = rv;
      }
    }
    compactPeriods[key] = {
      label: snap.label,
      faturamentoEmpresa: snap.faturamentoEmpresa,
      faturamentoRedes: redeOnly,
    };
  }
  return {
    selectedPeriod: history.selectedPeriod,
    fileName: history.fileName,
    periods: compactPeriods,
  };
}

function rowToPromotor(row: PromotorRow): Promotor {
  return {
    id: row.id,
    nome: row.nome,
    cpf: row.cpf || '',
    banco: row.banco || '',
    agencia: row.agencia || '',
    tipoConta: row.tipo_conta || 'C/C',
    conta: row.conta || '',
    vendedor: row.vendedor || '',
    empresa: row.empresa || 'Silvianópolis Filial',
    telefone: row.telefone || '',
    loja: row.loja || '',
    pagador: (row.pagador || '') as PagadorType,
    rede: row.rede || '',
    pagamento: Number(row.pagamento) || 0,
    valorAnterior:
      row.valor_anterior !== null && row.valor_anterior !== undefined
        ? Number(row.valor_anterior)
        : undefined,
    historicoMensal: row.historico_mensal || undefined,
    status: (row.status === 'Cancelado' ? 'Cancelado' : 'Ativo') as PromotorStatus,
    dataCancelamento: row.data_cancelamento || undefined,
    motivoCancelamento: row.motivo_cancelamento || undefined,
    pagadorInferido: Boolean(row.pagador_inferido),
  };
}

function promotorToRow(ownerId: string, p: Promotor): PromotorRow {
  return {
    id: p.id,
    owner_id: ownerId,
    nome: p.nome,
    cpf: p.cpf || '',
    banco: p.banco || '',
    agencia: p.agencia || '',
    tipo_conta: p.tipoConta || 'C/C',
    conta: p.conta || '',
    vendedor: p.vendedor || '',
    empresa: p.empresa || 'Silvianópolis Filial',
    telefone: p.telefone || '',
    loja: p.loja || '',
    pagador: p.pagador || '',
    rede: p.rede || '',
    pagamento: Number(p.pagamento) || 0,
    valor_anterior: p.valorAnterior ?? null,
    historico_mensal: p.historicoMensal ?? null,
    status: p.status,
    data_cancelamento: p.dataCancelamento ?? null,
    motivo_cancelamento: p.motivoCancelamento ?? null,
    pagador_inferido: Boolean(p.pagadorInferido),
  };
}

function rowToRepresentante(row: RepresentanteRow): RepresentanteBank {
  const normNome = (row.nome || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  const isLegacyJB =
    normNome.includes('jb intermediac') || normNome.includes('jb servic');

  return {
    id: row.id,
    nome: isLegacyJB ? 'Gilter' : row.nome,
    favorecido: row.observacao || (isLegacyJB ? row.nome : undefined),
    apelidos: row.apelidos || [],
    documento: row.documento || '',
    banco: row.banco || '',
    agencia: row.agencia || '',
    tipoConta: row.tipo_conta || 'C/C',
    conta: row.conta || '',
    pix: row.pix || '',
    observacao: row.observacao || undefined,
  };
}

function representanteToRow(
  ownerId: string,
  r: RepresentanteBank
): RepresentanteRow {
  return {
    id: r.id,
    owner_id: ownerId,
    nome: r.nome,
    apelidos: r.apelidos || [],
    documento: r.documento || '',
    banco: r.banco || '',
    agencia: r.agencia || '',
    tipo_conta: r.tipoConta || 'C/C',
    conta: r.conta || '',
    pix: r.pix || '',
    observacao: r.favorecido ?? r.observacao ?? null,
  };
}

export interface WorkspacePayload {
  promotores: Promotor[];
  representantes: RepresentanteBank[];
  faturamentoEmpresa: FaturamentoEmpresaMap;
  faturamentoRedes: FaturamentoRedesMap;
  faturamentoHistory: FaturamentoHistoryState | null;
  importSummary: ImportSummary | null;
  hasAnyCloudData: boolean;
}

export async function fetchWorkspaceData(
  ownerId: string
): Promise<WorkspacePayload> {
  if (!supabase) throw new Error('Supabase não configurado.');

  const [promRes, repRes, setRes] = await Promise.all([
    supabase
      .from('promotores')
      .select('*')
      .eq('owner_id', ownerId)
      .order('created_at', { ascending: false }),
    supabase
      .from('representantes')
      .select('*')
      .eq('owner_id', ownerId)
      .order('nome', { ascending: true }),
    supabase
      .from('app_settings')
      .select('*')
      .eq('owner_id', ownerId)
      .maybeSingle(),
  ]);

  if (promRes.error) throw promRes.error;
  if (repRes.error) throw repRes.error;
  if (setRes.error) throw setRes.error;

  const promotores = ((promRes.data || []) as PromotorRow[]).map(rowToPromotor);
  const representantes = ((repRes.data || []) as RepresentanteRow[]).map(
    rowToRepresentante
  );
  const settings = setRes.data as AppSettingsRow | null;

  const hasAnyCloudData =
    promotores.length > 0 || representantes.length > 0 || settings !== null;

  const rawSummary = settings?.import_summary || null;
  let importSummary: ImportSummary | null = null;
  let faturamentoHistory: FaturamentoHistoryState | null = null;

  if (rawSummary && typeof rawSummary === 'object') {
    if ('__envelope' in rawSummary && rawSummary.__envelope) {
      importSummary = rawSummary.summary || null;
      faturamentoHistory = rawSummary.faturamentoHistory || null;
    } else if ('fileName' in rawSummary) {
      importSummary = rawSummary as ImportSummary;
    }
  }

  return {
    promotores,
    representantes,
    faturamentoEmpresa: settings?.faturamento_empresa || {},
    faturamentoRedes: settings?.faturamento_redes || {},
    faturamentoHistory,
    importSummary,
    hasAnyCloudData,
  };
}

export async function upsertPromotorCloud(
  ownerId: string,
  promotor: Promotor
): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('promotores')
    .upsert(promotorToRow(ownerId, promotor), { onConflict: 'id' });
  if (error) throw error;
}

export async function deletePromotorCloud(
  ownerId: string,
  id: string
): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('promotores')
    .delete()
    .eq('owner_id', ownerId)
    .eq('id', id);
  if (error) throw error;
}

export async function upsertRepresentanteCloud(
  ownerId: string,
  rep: RepresentanteBank
): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('representantes')
    .upsert(representanteToRow(ownerId, rep), { onConflict: 'id' });
  if (error) throw error;
}

export async function saveSettingsCloud(
  ownerId: string,
  faturamentoEmpresa: FaturamentoEmpresaMap,
  faturamentoRedes: FaturamentoRedesMap,
  importSummary: ImportSummary | null,
  faturamentoHistory: FaturamentoHistoryState | null = null
): Promise<void> {
  if (!supabase) return;
  const envelope: StoredImportSummaryEnvelope = {
    __envelope: true,
    summary: importSummary,
    faturamentoHistory: compactFaturamentoHistory(faturamentoHistory),
  };
  const { error } = await supabase.from('app_settings').upsert(
    {
      owner_id: ownerId,
      faturamento_empresa: faturamentoEmpresa,
      faturamento_redes: faturamentoRedes,
      import_summary: envelope,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'owner_id' }
  );
  if (error) throw error;
}

export async function replaceWorkspaceCloud(
  ownerId: string,
  promotores: Promotor[],
  representantes: RepresentanteBank[],
  faturamentoEmpresa: FaturamentoEmpresaMap,
  faturamentoRedes: FaturamentoRedesMap,
  importSummary: ImportSummary | null,
  faturamentoHistory: FaturamentoHistoryState | null = null
): Promise<void> {
  if (!supabase) return;

  // 1. Clear existing rows for this owner
  const [delProm, delRep] = await Promise.all([
    supabase.from('promotores').delete().eq('owner_id', ownerId),
    supabase.from('representantes').delete().eq('owner_id', ownerId),
  ]);
  if (delProm.error) throw delProm.error;
  if (delRep.error) throw delRep.error;

  // 2. Insert representantes in batches
  if (representantes.length > 0) {
    const repRows = representantes.map((r) => representanteToRow(ownerId, r));
    for (let i = 0; i < repRows.length; i += 200) {
      const { error } = await supabase
        .from('representantes')
        .insert(repRows.slice(i, i + 200));
      if (error) throw error;
    }
  }

  // 3. Insert promotores in batches
  if (promotores.length > 0) {
    const promRows = promotores.map((p) => promotorToRow(ownerId, p));
    for (let i = 0; i < promRows.length; i += 200) {
      const { error } = await supabase
        .from('promotores')
        .insert(promRows.slice(i, i + 200));
      if (error) throw error;
    }
  }

  // 4. Save settings
  await saveSettingsCloud(
    ownerId,
    faturamentoEmpresa,
    faturamentoRedes,
    importSummary,
    faturamentoHistory
  );
}
