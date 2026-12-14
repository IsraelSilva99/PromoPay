import type * as XLSXTypes from 'xlsx';
import {
  FaturamentoEmpresaMap,
  FaturamentoPeriodSnapshot,
  FaturamentoRedesMap,
  ImportSummary,
  PagadorType,
  ParsedFaturamentoWorkbook,
  Promotor,
  RepresentanteBank,
} from '../types';
import {
  findMatchingRepresentante,
  generateId,
  normalizeText,
  parseMoneyValue,
  roundMoney,
} from './format';

const MONTH_NAMES = [
  'janeiro',
  'fevereiro',
  'marco',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

function findSheetByKeywords(
  sheetNames: string[],
  keywords: string[]
): string | undefined {
  for (const kw of keywords) {
    const normKw = normalizeText(kw);
    const exact = sheetNames.find((s) => normalizeText(s) === normKw);
    if (exact) return exact;
  }
  for (const kw of keywords) {
    const normKw = normalizeText(kw);
    const partial = sheetNames.find((s) => normalizeText(s).includes(normKw));
    if (partial) return partial;
  }
  return undefined;
}

function getCellStr(row: unknown[], idx: number): string {
  if (idx < 0 || idx >= row.length) return '';
  const val = row[idx];
  if (val === null || val === undefined) return '';
  return String(val).trim();
}

function findColumnIndex(headers: string[], candidates: string[]): number {
  const normHeaders = headers.map((h) => normalizeText(h));
  for (const cand of candidates) {
    const nc = normalizeText(cand);
    const exact = normHeaders.findIndex((h) => h === nc);
    if (exact !== -1) return exact;
  }
  for (const cand of candidates) {
    const nc = normalizeText(cand);
    const partial = normHeaders.findIndex((h) => h.includes(nc));
    if (partial !== -1) return partial;
  }
  return -1;
}

function parseRepresentantesSheet(
  XLSX: typeof XLSXTypes,
  sheet: XLSXTypes.WorkSheet
): RepresentanteBank[] {
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    raw: true,
  });

  if (rows.length === 0) return [];

  // Detect header row within first 10 rows
  let headerRowIdx = 0;
  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const rowNorm = (rows[i] || []).map((c) => normalizeText(c));
    const hasNameCol = rowNorm.some(
      (c) =>
        c.includes('representante') ||
        c.includes('vendedor') ||
        c.includes('favorecido') ||
        c === 'nome' ||
        c.includes('razao')
    );
    const hasBankCol = rowNorm.some(
      (c) =>
        c.includes('banco') ||
        c.includes('agencia') ||
        c.includes('conta') ||
        c.includes('pix') ||
        c.includes('cnpj') ||
        c.includes('cpf')
    );
    if (hasNameCol && hasBankCol) {
      headerRowIdx = i;
      break;
    }
  }

  const headers = (rows[headerRowIdx] || []).map((c) => String(c ?? ''));
  const idxNome = findColumnIndex(headers, [
    'representante',
    'vendedor',
    'nome',
    'favorecido',
    'razao social',
    'titular',
  ]);
  const idxDoc = findColumnIndex(headers, [
    'cnpj/cpf',
    'cpf/cnpj',
    'cnpj',
    'cpf',
    'documento',
  ]);
  const idxBanco = findColumnIndex(headers, ['banco']);
  const idxAgencia = findColumnIndex(headers, ['agencia', 'ag']);
  const idxTipo = findColumnIndex(headers, ['cc/cp', 'tipo conta', 'tipo']);
  const idxConta = findColumnIndex(headers, ['conta', 'n conta', 'numero']);
  const idxPix = findColumnIndex(headers, ['pix', 'chave pix']);
  const idxApelido = findColumnIndex(headers, ['vendedor', 'apelido', 'responsavel']);

  const result: RepresentanteBank[] = [];

  for (let i = headerRowIdx + 1; i < rows.length; i++) {
    const row = rows[i] || [];
    const nome = getCellStr(row, idxNome !== -1 ? idxNome : 0);
    if (!nome) continue;

    const normNome = normalizeText(nome);
    if (normNome.startsWith('total') || normNome.startsWith('subtotal')) continue;

    const apelidoExtra =
      idxApelido !== -1 && idxApelido !== idxNome ? getCellStr(row, idxApelido) : '';

    const isJB =
      normNome.includes('jb intermediac') || normNome.includes('jb servic');

    const apelidos = nome
      .split(/[/\-()]/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);
    if (apelidoExtra && !apelidos.includes(apelidoExtra)) {
      apelidos.push(apelidoExtra);
    }
    if (isJB && !apelidos.some((a) => normalizeText(a) === 'gilter')) {
      apelidos.push('Gilter');
    }

    result.push({
      id: generateId('rep'),
      nome: isJB ? 'Gilter' : nome,
      favorecido: isJB ? nome : undefined,
      apelidos,
      documento: getCellStr(row, idxDoc),
      banco: getCellStr(row, idxBanco),
      agencia: getCellStr(row, idxAgencia),
      tipoConta: getCellStr(row, idxTipo) || 'C/C',
      conta: getCellStr(row, idxConta),
      pix: getCellStr(row, idxPix),
    });
  }

  return result;
}

function parseTransferenciasNames(
  XLSX: typeof XLSXTypes,
  sheet: XLSXTypes.WorkSheet
): Set<string> {
  const names = new Set<string>();
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    raw: true,
  });

  if (rows.length === 0) return names;

  let headerRowIdx = -1;
  let nameColIdx = 0;

  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const rowNorm = (rows[i] || []).map((c) => normalizeText(c));
    const idx = rowNorm.findIndex(
      (c) =>
        c === 'nome' ||
        c.includes('promotor') ||
        c.includes('favorecido') ||
        c.includes('beneficiario')
    );
    if (idx !== -1) {
      headerRowIdx = i;
      nameColIdx = idx;
      break;
    }
  }

  const startRow = headerRowIdx !== -1 ? headerRowIdx + 1 : 1;
  for (let i = startRow; i < rows.length; i++) {
    const row = rows[i] || [];
    const rawName = getCellStr(row, nameColIdx);
    const norm = normalizeText(rawName);
    if (!norm || norm.startsWith('total') || norm.startsWith('subtotal')) continue;
    // Strip "(cancelado)" if present for matching
    const cleanName = norm.replace(/\(cancelado\)/g, '').trim();
    if (cleanName) names.add(cleanName);
  }

  return names;
}

function parseFaturamentoRedesSheet(
  XLSX: typeof XLSXTypes,
  sheet: XLSXTypes.WorkSheet
): FaturamentoRedesMap {
  const result: FaturamentoRedesMap = {};
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    raw: true,
  });

  if (rows.length === 0) return result;

  // Locate header row within first 10 rows
  let headerRowIdx = 0;
  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const rowNorm = (rows[i] || []).map((c) => normalizeText(c));
    const hasEntity = rowNorm.some(
      (c) =>
        c.includes('rede') ||
        c.includes('loja') ||
        c.includes('agencia') ||
        c.includes('cliente') ||
        c.includes('bandeira')
    );
    const hasVal = rowNorm.some(
      (c) =>
        c.includes('faturamento') ||
        c.includes('venda') ||
        c.includes('receita') ||
        c.includes('valor')
    );
    if (hasEntity && hasVal) {
      headerRowIdx = i;
      break;
    }
  }

  const headers = (rows[headerRowIdx] || []).map((c) => String(c ?? ''));
  const idxRede = findColumnIndex(headers, [
    'rede',
    'bandeira',
    'agencia',
    'cliente',
    'nome',
  ]);
  const idxLoja = findColumnIndex(headers, ['loja', 'filial', 'pdv', 'unidade']);
  const idxFat = findColumnIndex(headers, [
    'faturamento',
    'faturamento mensal',
    'faturamento rede',
    'receita',
    'vendas',
    'valor',
  ]);

  const effectiveEntityIdx = idxRede !== -1 ? idxRede : 0;
  const effectiveFatIdx = idxFat !== -1 ? idxFat : idxLoja !== -1 ? 2 : 1;

  for (let i = headerRowIdx + 1; i < rows.length; i++) {
    const row = rows[i] || [];
    const redeRaw = getCellStr(row, effectiveEntityIdx);
    const lojaRaw = idxLoja !== -1 && idxLoja !== effectiveEntityIdx ? getCellStr(row, idxLoja) : '';
    const normRede = normalizeText(redeRaw);

    if (!normRede || normRede.startsWith('total') || normRede.startsWith('subtotal')) {
      continue;
    }

    const val = parseMoneyValue(row[effectiveFatIdx]);
    if (val <= 0) continue;

    if (lojaRaw) {
      const normLoja = normalizeText(lojaRaw);
      const lojaKey = `${normRede}::${normLoja}`;
      result[lojaKey] = val;
      // Also accumulate into the rede total if not explicitly set
      result[normRede] = (result[normRede] || 0) + val;
    } else {
      result[normRede] = val;
    }
  }

  return result;
}

export interface ParseExcelResult {
  promotores: Promotor[];
  representantes: RepresentanteBank[];
  faturamentoRedes: FaturamentoRedesMap;
  summary: ImportSummary;
}

function mapVolumeEmpresaName(raw: string): string {
  const norm = normalizeText(raw);
  if (!norm) return 'Silvianópolis Filial';
  if (norm.includes('philar')) return 'PHILAR';
  if (norm.includes('silvianopolis') || norm.includes('silvian')) {
    return 'Silvianópolis Filial';
  }
  return raw.trim();
}

function parseVolumeDeVendaSheet(
  XLSX: typeof XLSXTypes,
  sheet: XLSXTypes.WorkSheet,
  fileName: string
): ParsedFaturamentoWorkbook {
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    raw: true,
  });

  // Locate header row (contains Cliente, Matriz, Empresa) within first 10 rows
  let headerRowIdx = 4;
  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const norm = (rows[i] || []).map((c) => normalizeText(c));
    if (norm.includes('matriz') && norm.includes('empresa')) {
      headerRowIdx = i;
      break;
    }
  }

  const periodRowIdx = Math.max(0, headerRowIdx - 1);
  const periodRow = (rows[periodRowIdx] || []).map((c) => String(c ?? '').trim());
  const headerRow = (rows[headerRowIdx] || []).map((c) => String(c ?? '').trim());

  const idxCliente = findColumnIndex(headerRow, ['cliente']);
  const idxMatriz = findColumnIndex(headerRow, ['matriz', 'rede']);
  const idxEmpresa = findColumnIndex(headerRow, ['empresa']);

  // Scan month/period blocks: each non-empty label in periodRow owns columns until next non-empty label
  const periodColumns: { label: string; valorColIdx: number; isAcumulado: boolean }[] = [];
  let currentLabel = '';
  for (let col = 0; col < Math.max(periodRow.length, headerRow.length); col++) {
    const pText = (periodRow[col] || '').trim();
    if (pText) {
      currentLabel = pText;
    }
    const hNorm = normalizeText(headerRow[col]);
    if (
      currentLabel &&
      (hNorm === 'valor produto' ||
        hNorm.includes('valor produto') ||
        hNorm === 'faturamento')
    ) {
      const isAcum = normalizeText(currentLabel).includes('acumulado');
      periodColumns.push({
        label: currentLabel,
        valorColIdx: col,
        isAcumulado: isAcum,
      });
    }
  }

  const monthCols = periodColumns.filter((p) => !p.isAcumulado);
  const acumCol = periodColumns.find((p) => p.isAcumulado);

  // Accumulators per period
  const periods: Record<string, FaturamentoPeriodSnapshot> = {};
  for (const pc of monthCols) {
    periods[pc.label] = {
      label: pc.label,
      faturamentoEmpresa: {},
      faturamentoRedes: {},
    };
  }

  const avgLabel =
    monthCols.length > 0
      ? `Média Mensal (${monthCols.length} meses)`
      : 'Média Mensal';
  if (acumCol || monthCols.length > 0) {
    periods[avgLabel] = {
      label: avgLabel,
      faturamentoEmpresa: {},
      faturamentoRedes: {},
    };
  }

  const uniqueRedes = new Set<string>();

  for (let r = headerRowIdx + 1; r < rows.length; r++) {
    const row = rows[r] || [];
    const matrizRaw = getCellStr(row, idxMatriz !== -1 ? idxMatriz : 2);
    const clienteRaw = getCellStr(row, idxCliente !== -1 ? idxCliente : 1);
    const empresaRaw = getCellStr(row, idxEmpresa !== -1 ? idxEmpresa : 6);

    const normMatriz = normalizeText(matrizRaw);
    if (
      !normMatriz ||
      normMatriz.startsWith('total') ||
      normMatriz.startsWith('subtotal')
    ) {
      continue;
    }

    uniqueRedes.add(normMatriz);
    const empresaMapped = mapVolumeEmpresaName(empresaRaw);
    const normCliente = normalizeText(clienteRaw);
    const lojaKey = normCliente ? `${normMatriz}::${normCliente}` : '';

    let rowSumMonths = 0;

    for (const pc of monthCols) {
      const val = parseMoneyValue(row[pc.valorColIdx]);
      if (val <= 0) continue;
      rowSumMonths += val;

      const snap = periods[pc.label];
      snap.faturamentoEmpresa[empresaMapped] = roundMoney(
        (snap.faturamentoEmpresa[empresaMapped] || 0) + val
      );
      snap.faturamentoRedes[normMatriz] = roundMoney(
        (snap.faturamentoRedes[normMatriz] || 0) + val
      );
      if (lojaKey) {
        snap.faturamentoRedes[lojaKey] = roundMoney(
          (snap.faturamentoRedes[lojaKey] || 0) + val
        );
      }
    }

    // Average monthly value (from Acumulado or sum of months)
    const totalAcum = acumCol ? parseMoneyValue(row[acumCol.valorColIdx]) : rowSumMonths;
    const divisor = Math.max(monthCols.length, 1);
    const avgVal = totalAcum > 0 ? roundMoney(totalAcum / divisor) : 0;
    if (avgVal > 0 && periods[avgLabel]) {
      const avgSnap = periods[avgLabel];
      avgSnap.faturamentoEmpresa[empresaMapped] = roundMoney(
        (avgSnap.faturamentoEmpresa[empresaMapped] || 0) + avgVal
      );
      avgSnap.faturamentoRedes[normMatriz] = roundMoney(
        (avgSnap.faturamentoRedes[normMatriz] || 0) + avgVal
      );
      if (lojaKey) {
        avgSnap.faturamentoRedes[lojaKey] = roundMoney(
          (avgSnap.faturamentoRedes[lojaKey] || 0) + avgVal
        );
      }
    }
  }

  // Pick the latest month with non-zero company revenue as default
  let defaultPeriod = avgLabel;
  for (let i = monthCols.length - 1; i >= 0; i--) {
    const label = monthCols[i].label;
    const snap = periods[label];
    const sumEmp = Object.values(snap.faturamentoEmpresa).reduce((a, b) => a + b, 0);
    if (sumEmp > 0) {
      defaultPeriod = label;
      break;
    }
  }

  return {
    fileName,
    isVolumeDeVenda: true,
    defaultPeriod,
    periods,
    redesCount: uniqueRedes.size,
  };
}

const MAX_EXCEL_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB safety limit

function assertSafeExcelFile(file: File): void {
  if (file.size > MAX_EXCEL_FILE_SIZE_BYTES) {
    throw new Error(
      'Arquivo muito grande (limite máximo de 25 MB por segurança).'
    );
  }
}

export async function parseFaturamentoRedesFile(
  file: File
): Promise<ParsedFaturamentoWorkbook> {
  assertSafeExcelFile(file);
  const XLSX = await import('xlsx');
  const buffer = await file.arrayBuffer();

  // Fast peek at sheet names first so we NEVER parse a 90k-row Sku's sheet!
  const peek = XLSX.read(buffer, { type: 'array', bookSheets: true });
  const sheetNames = peek.SheetNames;

  const volumeSheetName = findSheetByKeywords(sheetNames, [
    'Volume de Venda',
    'Volume de Vendas',
  ]);

  if (volumeSheetName) {
    const wb = XLSX.read(buffer, {
      type: 'array',
      sheets: [volumeSheetName],
    });
    return parseVolumeDeVendaSheet(
      XLSX,
      wb.Sheets[volumeSheetName],
      file.name
    );
  }

  // Fallback: simple 2-column REDE/LOJA + FATURAMENTO sheet
  const targetSheetName =
    findSheetByKeywords(sheetNames, [
      'Faturamento_Redes',
      'Faturamento Redes',
      'Faturamento',
      'Redes',
      'Agencias',
    ]) || sheetNames[0];

  const wb = XLSX.read(buffer, {
    type: 'array',
    sheets: [targetSheetName],
  });

  const faturamentoRedes = parseFaturamentoRedesSheet(
    XLSX,
    wb.Sheets[targetSheetName]
  );
  const count = Object.keys(faturamentoRedes).filter((k) => !k.includes('::')).length;
  const label = 'Importado';
  const emptyEmpresa: FaturamentoEmpresaMap = {};

  return {
    fileName: file.name,
    isVolumeDeVenda: false,
    defaultPeriod: label,
    periods: {
      [label]: {
        label,
        faturamentoEmpresa: emptyEmpresa,
        faturamentoRedes,
      },
    },
    redesCount: count,
  };
}

export async function parseExcelFile(file: File): Promise<ParseExcelResult> {
  assertSafeExcelFile(file);
  const XLSX = await import('xlsx');
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetNames = workbook.SheetNames;
  const warnings: string[] = [];

  // 1. Locate sheets
  const promotoresSheetName =
    findSheetByKeywords(sheetNames, ['PROMOTORES', 'PROMOTOR', 'BASE']) ||
    sheetNames[0];
  const transferenciasSheetName = findSheetByKeywords(sheetNames, [
    'Transferências',
    'Transferencias',
    'Transferencia',
  ]);
  const representantesSheetName = findSheetByKeywords(sheetNames, [
    'Dados Bancários (Representante)',
    'Dados Bancarios (Representante)',
    'Dados Bancarios',
    'Representante',
    'Representantes',
  ]);
  const faturamentoSheetName = findSheetByKeywords(sheetNames, [
    'Faturamento_Redes',
    'Faturamento Redes',
    'Faturamento (Redes)',
    'Faturamento',
  ]);

  if (!transferenciasSheetName) {
    warnings.push(
      'Aba "Transferências" não encontrada; a inferência automática de pagador Empresa usará apenas a coluna Pagador.'
    );
  }
  if (!representantesSheetName) {
    warnings.push(
      'Aba "Dados Bancários (Representante)" não encontrada; você poderá cadastrar as contas bancárias manualmente na aba Representantes.'
    );
  }

  // 2. Parse Representantes bank accounts
  const representantes: RepresentanteBank[] = representantesSheetName
    ? parseRepresentantesSheet(XLSX, workbook.Sheets[representantesSheetName])
    : [];

  // 2b. Parse optional Faturamento Redes sheet
  const faturamentoRedes: FaturamentoRedesMap = faturamentoSheetName
    ? parseFaturamentoRedesSheet(XLSX, workbook.Sheets[faturamentoSheetName])
    : {};

  // 3. Parse Transferências names for cross-referencing
  const transferenciasNames = transferenciasSheetName
    ? parseTransferenciasNames(XLSX, workbook.Sheets[transferenciasSheetName])
    : new Set<string>();

  // 4. Parse PROMOTORES sheet (ignoring rows 1..4 totals/subtotals, header at row 5 = index 4)
  const promotoresSheet = workbook.Sheets[promotoresSheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(promotoresSheet, {
    header: 1,
    defval: '',
    raw: true,
  });

  // Default header at row 5 (index 4), but verify if NOME is in rows 4..8
  let headerRowIdx = 4;
  const checkHeaderAt = (idx: number): boolean => {
    if (idx < 0 || idx >= rows.length) return false;
    const norm = (rows[idx] || []).map((c) => normalizeText(c));
    return norm.includes('nome') && (norm.includes('pagamento') || norm.includes('loja') || norm.includes('cpf'));
  };

  if (!checkHeaderAt(4)) {
    let found = false;
    // First search rows 4..9 (after ignoring top totals 1..4)
    for (let i = 3; i < Math.min(rows.length, 10); i++) {
      if (checkHeaderAt(i)) {
        headerRowIdx = i;
        found = true;
        break;
      }
    }
    // Fallback: check rows 0..2 only if sheet has no top summary rows
    if (!found) {
      for (let i = 0; i < Math.min(rows.length, 3); i++) {
        if (checkHeaderAt(i)) {
          headerRowIdx = i;
          found = true;
          break;
        }
      }
    }
    if (!found) {
      warnings.push(
        `Cabeçalho padrão não detectado exatamente na linha 5 da aba "${promotoresSheetName}". Tentando leitura a partir da linha ${headerRowIdx + 1}.`
      );
    }
  }

  const headers = (rows[headerRowIdx] || []).map((c) => String(c ?? ''));

  const idxNome = findColumnIndex(headers, ['nome', 'promotor']);
  const idxCpf = findColumnIndex(headers, ['cpf', 'cpf/cnpj', 'documento']);
  const idxBanco = findColumnIndex(headers, ['banco']);
  const idxAgencia = findColumnIndex(headers, ['agencia', 'ag']);
  const idxTipoConta = findColumnIndex(headers, ['cc/cp', 'tipo conta', 'tipo']);
  const idxConta = findColumnIndex(headers, ['conta']);
  const idxVendedor = findColumnIndex(headers, ['vendedor', 'representante']);
  const idxEmpresa = findColumnIndex(headers, ['empresa', 'filial']);
  const idxTelefone = findColumnIndex(headers, ['telefone', 'celular', 'contato']);
  const idxLoja = findColumnIndex(headers, ['loja', 'lojas', 'pdv']);
  const idxPagador = findColumnIndex(headers, ['pagador', 'forma pagamento']);
  const idxRede = findColumnIndex(headers, ['rede', 'bandeira']);
  const idxPagamento = findColumnIndex(headers, ['pagamento', 'valor', 'valor mensal']);

  // Month columns
  const monthIndices: { name: string; idx: number }[] = [];
  headers.forEach((h, idx) => {
    const nh = normalizeText(h);
    if (MONTH_NAMES.some((m) => nh === m || nh.startsWith(m.slice(0, 3)))) {
      if (idx !== idxPagamento && idx !== idxPagador) {
        monthIndices.push({ name: h.trim(), idx });
      }
    }
  });

  const promotores: Promotor[] = [];
  let inferredEmpresaCount = 0;
  let inferredRepresentanteCount = 0;
  let transferenciasMatchCount = 0;

  for (let i = headerRowIdx + 1; i < rows.length; i++) {
    const row = rows[i] || [];
    const nome = getCellStr(row, idxNome !== -1 ? idxNome : 0);
    if (!nome) continue;

    const normNome = normalizeText(nome);
    if (
      normNome.startsWith('total') ||
      normNome.startsWith('subtotal') ||
      normNome === 'nome'
    ) {
      continue;
    }

    const loja = getCellStr(row, idxLoja);
    const vendedor = getCellStr(row, idxVendedor);
    const empresa = getCellStr(row, idxEmpresa) || 'Silvianópolis Filial';
    const rede = getCellStr(row, idxRede) || 'Sem Rede';

    const rawPagamentoCell = idxPagamento !== -1 ? row[idxPagamento] : 0;
    const rawPagamentoStr = normalizeText(rawPagamentoCell);
    const parsedPagamento = parseMoneyValue(rawPagamentoCell);

    // Parse monthly history
    const historicoMensal: Record<string, number> = {};
    let lastNonZeroMonth = 0;
    for (const m of monthIndices) {
      const mv = parseMoneyValue(row[m.idx]);
      if (mv > 0) {
        historicoMensal[m.name] = mv;
        lastNonZeroMonth = mv;
      }
    }

    // Detect cancelled records:
    // - "(cancelado)" in nome or loja
    // - OR pagamento is 0 / empty / inactive
    const hasCancelTag =
      normNome.includes('(cancelado)') ||
      normNome.includes('cancelado') ||
      normalizeText(loja).includes('(cancelado)') ||
      normalizeText(loja).includes('cancelado');

    const isZeroOrInactive =
      parsedPagamento <= 0 ||
      rawPagamentoStr === 'inativo' ||
      rawPagamentoStr === 'cancelado';

    const isCancelado = hasCancelTag || isZeroOrInactive;

    // Parse / infer Pagador
    const rawPagador = normalizeText(getCellStr(row, idxPagador));
    let pagador: PagadorType = '';
    let pagadorInferido = false;

    if (
      rawPagador.includes('empresa') ||
      rawPagador.includes('direto') ||
      rawPagador.includes('transfer')
    ) {
      pagador = 'Empresa';
    } else if (
      rawPagador.includes('representante') ||
      rawPagador.includes('repasse') ||
      rawPagador.includes('vendedor')
    ) {
      pagador = 'Representante';
    } else {
      // Infer automatically
      const cleanNome = normNome.replace(/\(cancelado\)/g, '').trim();
      if (transferenciasNames.has(cleanNome)) {
        pagador = 'Empresa';
        pagadorInferido = true;
        transferenciasMatchCount++;
        inferredEmpresaCount++;
      } else if (findMatchingRepresentante(vendedor, representantes)) {
        pagador = 'Representante';
        pagadorInferido = true;
        inferredRepresentanteCount++;
      } else if (
        vendedor &&
        normalizeText(vendedor) !== 'direto' &&
        normalizeText(vendedor) !== 'empresa' &&
        representantes.length === 0
      ) {
        // Only infer if we had no representantes tab; otherwise keep unclassified to flag for audit
        pagador = '';
      }
    }

    promotores.push({
      id: generateId('prm'),
      nome,
      cpf: getCellStr(row, idxCpf),
      banco: getCellStr(row, idxBanco),
      agencia: getCellStr(row, idxAgencia),
      tipoConta: getCellStr(row, idxTipoConta) || 'C/C',
      conta: getCellStr(row, idxConta),
      vendedor,
      empresa,
      telefone: getCellStr(row, idxTelefone),
      loja,
      pagador,
      rede,
      pagamento: isCancelado ? 0 : parsedPagamento,
      valorAnterior: isCancelado
        ? parsedPagamento > 0
          ? parsedPagamento
          : lastNonZeroMonth || undefined
        : undefined,
      historicoMensal: Object.keys(historicoMensal).length > 0 ? historicoMensal : undefined,
      status: isCancelado ? 'Cancelado' : 'Ativo',
      motivoCancelamento: isCancelado
        ? hasCancelTag
          ? 'Identificado como cancelado na planilha'
          : 'Valor de pagamento zerado/inativo na importação'
        : undefined,
      pagadorInferido,
    });
  }

  const ativosCount = promotores.filter((p) => p.status === 'Ativo').length;
  const canceladosCount = promotores.filter((p) => p.status === 'Cancelado').length;
  const unclassifiedCount = promotores.filter(
    (p) => p.status === 'Ativo' && p.pagador !== 'Empresa' && p.pagador !== 'Representante'
  ).length;

  if (unclassifiedCount > 0) {
    warnings.push(
      `${unclassifiedCount} promotor(es) ativo(s) ficaram sem Pagador definido. Edite-os na aba Promotores Ativos para conciliar 100%.`
    );
  }

  return {
    promotores,
    representantes,
    faturamentoRedes,
    summary: {
      fileName: file.name,
      importedAt: new Date().toISOString(),
      totalRows: promotores.length,
      ativosCount,
      canceladosCount,
      representantesCount: representantes.length,
      transferenciasMatchCount,
      inferredEmpresaCount,
      inferredRepresentanteCount,
      unclassifiedCount,
      faturamentoRedesCount: Object.keys(faturamentoRedes).filter(
        (k) => !k.includes('::')
      ).length,
      warnings,
    },
  };
}
