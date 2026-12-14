import type * as XLSXTypes from 'xlsx';
import {
  FaturamentoEmpresaMap,
  FaturamentoRedesMap,
  Promotor,
  RepresentanteBank,
} from '../types';
import {
  calculateConciliation,
  findFaturamentoForRede,
  findMatchingRepresentante,
  formatBRL,
  formatDateBR,
  formatSharePercent,
  sumMoney,
} from './format';
import {
  SAMPLE_FATURAMENTO_REDES,
  SAMPLE_PROMOTORES,
  SAMPLE_REPRESENTANTES,
} from './sampleData';

/**
 * Prevents Excel Formula Injection (CWE-1236) on user-supplied text cells.
 * Numeric values and empty strings are preserved untouched.
 */
function safeCell(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const trimmed = value.trimStart();
  if (
    trimmed.startsWith('=') ||
    trimmed.startsWith('+') ||
    trimmed.startsWith('-') ||
    trimmed.startsWith('@')
  ) {
    return `'${value}`;
  }
  return value;
}

function sanitizeRows(rows: unknown[][]): unknown[][] {
  return rows.map((row) => row.map(safeCell));
}

function autoFitColumns(rows: unknown[][]): { wch: number }[] {
  const colWidths: number[] = [];
  for (const row of rows) {
    row.forEach((cell, i) => {
      const len = cell !== null && cell !== undefined ? String(cell).length : 0;
      colWidths[i] = Math.max(colWidths[i] || 10, Math.min(len + 4, 42));
    });
  }
  return colWidths.map((wch) => ({ wch }));
}

function applyCurrencyFormat(
  XLSX: typeof XLSXTypes,
  ws: XLSXTypes.WorkSheet,
  colIndices: number[],
  startRow: number,
  endRow: number
) {
  for (let r = startRow; r <= endRow; r++) {
    for (const c of colIndices) {
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = ws[addr];
      if (cell && typeof cell.v === 'number') {
        cell.z = 'R$ #,##0.00';
      }
    }
  }
}

/**
 * Exports the 4-tab Financial Programming report (.xlsx):
 * 1. Resumo_Conciliacao
 * 2. Programacao_Transferencias
 * 3. Programacao_Representantes
 * 4. Base_Completa_Auditoria
 */
export async function exportFinancialReport(
  promotores: Promotor[],
  representantes: RepresentanteBank[],
  faturamentoEmpresa: FaturamentoEmpresaMap = {},
  faturamentoRedes: FaturamentoRedesMap = {}
): Promise<void> {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  const now = new Date();
  const dataEmissao = now.toLocaleString('pt-BR');
  const metrics = calculateConciliation(promotores);

  const ativos = promotores.filter((p) => p.status === 'Ativo');
  const cancelados = promotores.filter((p) => p.status === 'Cancelado');

  // Totals by Empresa Pagadora
  const empresaMap = new Map<string, { count: number; total: number }>();
  for (const p of ativos) {
    const emp = p.empresa || 'Não Informada';
    const curr = empresaMap.get(emp) || { count: 0, total: 0 };
    curr.count += 1;
    curr.total = sumMoney([curr.total, p.pagamento]);
    empresaMap.set(emp, curr);
  }
  // Ensure Silvianópolis Filial and PHILAR appear explicitly
  if (!empresaMap.has('Silvianópolis Filial')) {
    empresaMap.set('Silvianópolis Filial', { count: 0, total: 0 });
  }
  if (!empresaMap.has('PHILAR')) {
    empresaMap.set('PHILAR', { count: 0, total: 0 });
  }

  // =========================================================================
  // ABA 1: Resumo_Conciliacao
  // =========================================================================
  const resumoRows: unknown[][] = [
    ['RELATÓRIO DE PROGRAMAÇÃO FINANCEIRA — GESTÃO DE PROMOTORES (BICOS)'],
    ['Data/Hora de Emissão:', dataEmissao],
    [
      'Status de Conciliação:',
      metrics.conciliado
        ? 'CONCILIADO (R$ 0,00 de diferença)'
        : `DIVERGÊNCIA DETECTADA (${formatBRL(metrics.diferenca)})`,
    ],
    [],
    ['1. CONCILIAÇÃO POR TIPO DE PAGADOR', 'QTD. BICOS', 'VALOR TOTAL (R$)', '% PARTICIPAÇÃO'],
    [
      'Total Base Ativa (Aba Promotores)',
      metrics.ativosCount,
      metrics.totalBaseAtiva,
      '100,0%',
    ],
    [
      'Transferências Diretas (Empresa)',
      metrics.transferenciasCount,
      metrics.totalTransferencias,
      metrics.totalBaseAtiva > 0
        ? `${((metrics.totalTransferencias / metrics.totalBaseAtiva) * 100).toFixed(1).replace('.', ',')}%`
        : '0,0%',
    ],
    [
      'Repasses Consolidados (Representantes)',
      metrics.representantesBicosCount,
      metrics.totalRepresentantes,
      metrics.totalBaseAtiva > 0
        ? `${((metrics.totalRepresentantes / metrics.totalBaseAtiva) * 100).toFixed(1).replace('.', ',')}%`
        : '0,0%',
    ],
    [
      'Diferença / Conciliação',
      metrics.semPagadorCount,
      metrics.diferenca,
      metrics.conciliado ? 'OK' : 'VERIFICAR',
    ],
    [],
    ['2. TOTAIS POR EMPRESA PAGADORA', 'QTD. BICOS', 'VALOR TOTAL (R$)', '% PARTICIPAÇÃO'],
  ];

  const empresaStartRow = resumoRows.length;
  for (const [emp, info] of empresaMap.entries()) {
    resumoRows.push([
      emp,
      info.count,
      info.total,
      metrics.totalBaseAtiva > 0
        ? `${((info.total / metrics.totalBaseAtiva) * 100).toFixed(1).replace('.', ',')}%`
        : '0,0%',
    ]);
  }
  const empresaEndRow = resumoRows.length - 1;

  const totalNossoFaturamento = sumMoney(Object.values(faturamentoEmpresa));
  const pctTotalNossoFat =
    totalNossoFaturamento > 0
      ? (metrics.totalBaseAtiva / totalNossoFaturamento) * 100
      : 0;

  resumoRows.push([]);
  resumoRows.push([
    '3. INDICADORES SOBRE FATURAMENTO',
    'FATURAMENTO (R$)',
    'GASTO BICOS (R$)',
    '% S/ FATURAMENTO',
  ]);
  const fatSummaryRow = resumoRows.length;
  resumoRows.push([
    'Nosso Faturamento Total (Manual)',
    totalNossoFaturamento,
    metrics.totalBaseAtiva,
    totalNossoFaturamento > 0 ? formatSharePercent(pctTotalNossoFat) : '—',
  ]);

  // Rede breakdown with % s/ Fat. Rede & % s/ Nosso Fat.
  const redeMap = new Map<string, { qtd: number; total: number }>();
  for (const p of ativos) {
    const r = p.rede || 'Sem Rede';
    const curr = redeMap.get(r) || { qtd: 0, total: 0 };
    curr.qtd += 1;
    curr.total = sumMoney([curr.total, p.pagamento]);
    redeMap.set(r, curr);
  }
  resumoRows.push([]);
  resumoRows.push([
    '4. ANÁLISE POR REDE',
    'QTD. BICOS',
    'GASTO BICOS (R$)',
    'FATURAMENTO REDE (R$)',
    '% S/ FAT. REDE',
    '% S/ NOSSO FAT.',
  ]);
  const redeStartRow = resumoRows.length;
  for (const [rede, info] of Array.from(redeMap.entries()).sort(
    (a, b) => b[1].total - a[1].total
  )) {
    const fatRede = findFaturamentoForRede(rede, faturamentoRedes);
    resumoRows.push([
      rede,
      info.qtd,
      info.total,
      fatRede,
      fatRede > 0 ? formatSharePercent((info.total / fatRede) * 100) : '—',
      totalNossoFaturamento > 0
        ? formatSharePercent((info.total / totalNossoFaturamento) * 100)
        : '—',
    ]);
  }
  const redeEndRow = resumoRows.length - 1;

  resumoRows.push([]);
  resumoRows.push(['5. AUDITORIA DA BASE', 'QUANTIDADE']);
  resumoRows.push(['Promotores Ativos', ativos.length]);
  resumoRows.push(['Promotores Cancelados', cancelados.length]);
  resumoRows.push(['Total de Registros na Base', promotores.length]);

  const wsResumo = XLSX.utils.aoa_to_sheet(resumoRows);
  wsResumo['!cols'] = autoFitColumns(resumoRows);
  applyCurrencyFormat(XLSX, wsResumo, [2], 5, 8);
  applyCurrencyFormat(XLSX, wsResumo, [2], empresaStartRow, empresaEndRow);
  applyCurrencyFormat(XLSX, wsResumo, [1, 2], fatSummaryRow, fatSummaryRow);
  if (redeEndRow >= redeStartRow) {
    applyCurrencyFormat(XLSX, wsResumo, [2, 3], redeStartRow, redeEndRow);
  }
  XLSX.utils.book_append_sheet(wb, wsResumo, 'Resumo_Conciliacao');

  // =========================================================================
  // ABA 2: Programacao_Transferencias (Empresa, Ativos, Valor > 0)
  // =========================================================================
  const transferencias = ativos
    .filter((p) => p.pagador === 'Empresa' && p.pagamento > 0)
    .sort((a, b) => a.empresa.localeCompare(b.empresa) || a.nome.localeCompare(b.nome));

  const totalTransf = sumMoney(transferencias.map((p) => p.pagamento));

  const transfRows: unknown[][] = [
    [
      'TOTAL TRANSFERÊNCIAS DIRETAS',
      `${transferencias.length} bico(s)`,
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      totalTransf,
    ],
    [],
    [
      'NOME',
      'CPF / CNPJ',
      'BANCO',
      'AGÊNCIA',
      'CC/CP',
      'CONTA',
      'EMPRESA PAGADORA',
      'REDE',
      'LOJA',
      'VALOR (R$)',
    ],
    ...transferencias.map((p) => [
      p.nome,
      p.cpf,
      p.banco,
      p.agencia,
      p.tipoConta,
      p.conta,
      p.empresa,
      p.rede,
      p.loja,
      p.pagamento,
    ]),
    [
      'TOTAL GERAL',
      `${transferencias.length} pagamento(s)`,
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      totalTransf,
    ],
  ];

  const wsTransf = XLSX.utils.aoa_to_sheet(sanitizeRows(transfRows));
  wsTransf['!cols'] = autoFitColumns(transfRows);
  applyCurrencyFormat(XLSX, wsTransf, [9], 0, transfRows.length - 1);
  XLSX.utils.book_append_sheet(wb, wsTransf, 'Programacao_Transferencias');

  // =========================================================================
  // ABA 3: Programacao_Representantes (Consolidado)
  // =========================================================================
  const repBicos = ativos.filter(
    (p) => p.pagador === 'Representante' && p.pagamento > 0
  );

  const groupedRep = new Map<
    string,
    {
      label: string;
      bank?: RepresentanteBank;
      bicos: Promotor[];
      total: number;
    }
  >();

  for (const bico of repBicos) {
    const matched = findMatchingRepresentante(bico.vendedor, representantes);
    const key = matched ? matched.id : `unmatched_${bico.vendedor || 'Sem Representante'}`;
    const label = matched ? matched.nome : bico.vendedor || 'Sem Representante Informado';

    const existing = groupedRep.get(key) || {
      label,
      bank: matched,
      bicos: [],
      total: 0,
    };
    existing.bicos.push(bico);
    existing.total = sumMoney([existing.total, bico.pagamento]);
    groupedRep.set(key, existing);
  }

  const repList = Array.from(groupedRep.values()).sort((a, b) => b.total - a.total);
  const totalRep = sumMoney(repList.map((r) => r.total));

  const repRows: unknown[][] = [
    [
      'TOTAL REPASSES REPRESENTANTES',
      `${repList.length} representante(s)`,
      '',
      '',
      '',
      '',
      '',
      '',
      repBicos.length,
      totalRep,
    ],
    [],
    [
      'REPRESENTANTE',
      'FAVORECIDO / TITULAR',
      'CPF / CNPJ',
      'BANCO',
      'AGÊNCIA',
      'CC/CP',
      'CONTA',
      'CHAVE PIX',
      'QTD. BICOS',
      'VALOR TOTAL REPASSE (R$)',
    ],
    ...repList.map((r) => [
      r.label,
      r.bank?.favorecido || r.label,
      r.bank?.documento || 'Não cadastrado',
      r.bank?.banco || 'Não cadastrado',
      r.bank?.agencia || '—',
      r.bank?.tipoConta || '—',
      r.bank?.conta || '—',
      r.bank?.pix || '—',
      r.bicos.length,
      r.total,
    ]),
    [
      'TOTAL GERAL',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      repBicos.length,
      totalRep,
    ],
  ];

  const wsRep = XLSX.utils.aoa_to_sheet(sanitizeRows(repRows));
  wsRep['!cols'] = autoFitColumns(repRows);
  applyCurrencyFormat(XLSX, wsRep, [9], 0, repRows.length - 1);
  XLSX.utils.book_append_sheet(wb, wsRep, 'Programacao_Representantes');

  // =========================================================================
  // ABA 4: Base_Completa_Auditoria
  // =========================================================================
  const auditRows: unknown[][] = [
    [
      'STATUS',
      'NOME',
      'CPF',
      'BANCO',
      'AGÊNCIA',
      'CC/CP',
      'CONTA',
      'VENDEDOR / REPRESENTANTE',
      'EMPRESA',
      'TELEFONE',
      'LOJA',
      'PAGADOR',
      'REDE',
      'PAGAMENTO VIGENTE (R$)',
      'VALOR ANTERIOR (R$)',
      'DATA CANCELAMENTO',
      'MOTIVO CANCELAMENTO',
    ],
    ...promotores.map((p) => [
      p.status,
      p.nome,
      p.cpf,
      p.banco,
      p.agencia,
      p.tipoConta,
      p.conta,
      p.vendedor,
      p.empresa,
      p.telefone,
      p.loja,
      p.pagador || 'Não Definido',
      p.rede,
      p.pagamento,
      p.valorAnterior ?? '',
      p.dataCancelamento ? formatDateBR(p.dataCancelamento) : '',
      p.motivoCancelamento || '',
    ]),
  ];

  const wsAudit = XLSX.utils.aoa_to_sheet(sanitizeRows(auditRows));
  wsAudit['!cols'] = autoFitColumns(auditRows);
  applyCurrencyFormat(XLSX, wsAudit, [13, 14], 1, auditRows.length - 1);
  XLSX.utils.book_append_sheet(wb, wsAudit, 'Base_Completa_Auditoria');

  const dateTag = now.toISOString().slice(0, 10);
  XLSX.writeFile(wb, `Programacao_Financeira_Promotores_${dateTag}.xlsx`);
}

/**
 * Downloads a ready-to-use 3-tab sample template (.xlsx) matching the expected import structure.
 */
export async function downloadSampleTemplate(): Promise<void> {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();

  // Tab 1: PROMOTORES (rows 1..4 summary, row 5 header)
  const totalAtivos = sumMoney(
    SAMPLE_PROMOTORES.filter((p) => p.status === 'Ativo').map((p) => p.pagamento)
  );
  const promotoresRows: unknown[][] = [
    ['CONTROLE DE PROMOTORES (BICOS) — PLANILHA BASE'],
    ['TOTAL GERAL ATIVO:', totalAtivos],
    ['OBS: Cabeçalho padrão na linha 5'],
    [],
    [
      'NOME',
      'CPF',
      'BANCO',
      'AGÊNCIA',
      'CC/CP',
      'CONTA',
      'VENDEDOR',
      'EMPRESA',
      'TELEFONE',
      'LOJA',
      'Pagador',
      'REDE',
      'JANEIRO',
      'FEVEREIRO',
      'MARÇO',
      'ABRIL',
      'MAIO',
      'JUNHO',
      'JULHO',
      'AGOSTO',
      'SETEMBRO',
      'OUTUBRO',
      'NOVEMBRO',
      'PAGAMENTO',
    ],
    ...SAMPLE_PROMOTORES.map((p) => [
      p.nome,
      p.cpf,
      p.banco,
      p.agencia,
      p.tipoConta,
      p.conta,
      p.vendedor,
      p.empresa,
      p.telefone,
      p.loja,
      p.pagador,
      p.rede,
      p.pagamento,
      p.pagamento,
      p.pagamento,
      p.pagamento,
      p.pagamento,
      p.pagamento,
      p.pagamento,
      p.pagamento,
      p.pagamento,
      p.pagamento,
      p.pagamento,
      p.pagamento,
    ]),
  ];

  const wsProm = XLSX.utils.aoa_to_sheet(promotoresRows);
  wsProm['!cols'] = autoFitColumns(promotoresRows);
  XLSX.utils.book_append_sheet(wb, wsProm, 'PROMOTORES');

  // Tab 2: Transferências
  const transfRows: unknown[][] = [
    ['NOME', 'CPF', 'BANCO', 'AGÊNCIA', 'CC/CP', 'CONTA', 'EMPRESA', 'LOJA', 'VALOR'],
    ...SAMPLE_PROMOTORES.filter(
      (p) => p.status === 'Ativo' && p.pagador === 'Empresa'
    ).map((p) => [
      p.nome,
      p.cpf,
      p.banco,
      p.agencia,
      p.tipoConta,
      p.conta,
      p.empresa,
      p.loja,
      p.pagamento,
    ]),
  ];
  const wsTransf = XLSX.utils.aoa_to_sheet(sanitizeRows(transfRows));
  wsTransf['!cols'] = autoFitColumns(transfRows);
  XLSX.utils.book_append_sheet(wb, wsTransf, 'Transferências');

  // Tab 3: Dados Bancários (Representante)
  const repRows: unknown[][] = [
    ['REPRESENTANTE', 'CNPJ/CPF', 'BANCO', 'AGÊNCIA', 'CC/CP', 'CONTA', 'PIX'],
    ...SAMPLE_REPRESENTANTES.map((r) => [
      r.nome,
      r.documento,
      r.banco,
      r.agencia,
      r.tipoConta,
      r.conta,
      r.pix || '',
    ]),
  ];
  const wsRep = XLSX.utils.aoa_to_sheet(sanitizeRows(repRows));
  wsRep['!cols'] = autoFitColumns(repRows);
  XLSX.utils.book_append_sheet(wb, wsRep, 'Dados Bancários (Representante)');

  // Tab 4 (optional): Faturamento_Redes
  const fatRedesRows: unknown[][] = [
    ['REDE', 'FATURAMENTO'],
    ...Object.entries(SAMPLE_FATURAMENTO_REDES).map(([redeKey, val]) => [
      redeKey.charAt(0).toUpperCase() + redeKey.slice(1),
      val,
    ]),
  ];
  const wsFat = XLSX.utils.aoa_to_sheet(fatRedesRows);
  wsFat['!cols'] = autoFitColumns(fatRedesRows);
  applyCurrencyFormat(XLSX, wsFat, [1], 1, fatRedesRows.length - 1);
  XLSX.utils.book_append_sheet(wb, wsFat, 'Faturamento_Redes');

  XLSX.writeFile(wb, 'Modelo_Planilha_Promotores_Bicos.xlsx');
}
