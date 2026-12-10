import { ConciliationMetrics, Promotor, RepresentanteBank } from '../types';

/**
 * Rounds a number to 2 decimal places avoiding IEEE-754 drift.
 */
export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Safely sums monetary values using integer cents.
 */
export function sumMoney(values: number[]): number {
  const totalCents = values.reduce((acc, v) => acc + Math.round((v || 0) * 100), 0);
  return totalCents / 100;
}

/**
 * Formats a number as Brazilian Real (R$ 1.234,56).
 */
export function formatBRL(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

/**
 * Formats a percentage (e.g., 42,5%).
 */
export function formatPercent(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toFixed(1).replace('.', ',')}%`;
}

/**
 * Parses a localized currency/numeric cell from Excel or input string into a number.
 */
export function parseMoneyValue(raw: unknown): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? roundMoney(raw) : 0;
  }
  if (raw === null || raw === undefined) return 0;
  const str = String(raw).trim();
  if (!str) return 0;

  // Remove currency symbol and spaces
  let cleaned = str.replace(/R\$/gi, '').replace(/\s+/g, '');

  // Handle Brazilian format (1.234,56) vs US format (1,234.56)
  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');

  if (hasComma && hasDot) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      // 1.234,56 -> 1234.56
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      // 1,234.56 -> 1234.56
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    cleaned = cleaned.replace(',', '.');
  }

  cleaned = cleaned.replace(/[^0-9.-]/g, '');
  const parsed = parseFloat(cleaned);
  return Number.isFinite(parsed) ? roundMoney(parsed) : 0;
}

/**
 * Normalizes a string for accent-insensitive, case-insensitive comparison.
 */
export function normalizeText(text: unknown): string {
  if (text === null || text === undefined) return '';
  return String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Matches a promoter's `vendedor` field against a registered `RepresentanteBank`.
 * Includes automatic domain alias: "Gilter" <-> "JB Intermediações".
 */
export function findMatchingRepresentante(
  vendedor: string,
  representantes: RepresentanteBank[]
): RepresentanteBank | undefined {
  const normVendedor = normalizeText(vendedor);
  if (!normVendedor) return undefined;

  // Built-in domain mapping: Gilter <-> JB Intermediações
  if (normVendedor.includes('gilter')) {
    const jbRep = representantes.find((rep) => {
      const nr = normalizeText(rep.nome);
      return (
        nr.includes('jb intermediac') ||
        nr.includes('jb servic') ||
        nr.includes('gilter') ||
        rep.apelidos?.some((a) => normalizeText(a).includes('gilter'))
      );
    });
    if (jbRep) return jbRep;
  }

  // 1. Exact match on nome or apelidos
  for (const rep of representantes) {
    if (normalizeText(rep.nome) === normVendedor) return rep;
    if (rep.apelidos?.some((a) => normalizeText(a) === normVendedor)) return rep;
  }

  // 2. Token / substring match (e.g., "Eugenio" matches "Beatriz / Eugenio")
  const vendedorTokens = normVendedor
    .split(/[\s/\-,]+/)
    .filter((t) => t.length >= 3);

  for (const rep of representantes) {
    const normRep = normalizeText(rep.nome);
    if (normRep.includes(normVendedor) || normVendedor.includes(normRep)) {
      return rep;
    }
    const repTokens = normRep.split(/[\s/\-,]+/).filter((t) => t.length >= 3);
    if (
      vendedorTokens.some((vt) => repTokens.includes(vt)) ||
      rep.apelidos?.some((a) => {
        const na = normalizeText(a);
        return na && (normVendedor.includes(na) || na.includes(normVendedor));
      })
    ) {
      return rep;
    }
  }

  return undefined;
}

/**
 * Formats a percentage with 2 decimal places when < 10% (useful for revenue share like 0,45%)
 * or 1 decimal place otherwise.
 */
export function formatSharePercent(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  if (safe === 0) return '0,00%';
  return `${safe.toFixed(2).replace('.', ',')}%`;
}

/**
 * Computes real-time financial conciliation metrics across the entire active base.
 */
export function calculateConciliation(promotores: Promotor[]): ConciliationMetrics {
  const ativos = promotores.filter((p) => p.status === 'Ativo');
  const transferencias = ativos.filter((p) => p.pagador === 'Empresa');
  const representantes = ativos.filter((p) => p.pagador === 'Representante');
  const semPagador = ativos.filter(
    (p) => p.pagador !== 'Empresa' && p.pagador !== 'Representante'
  );

  const totalBaseAtiva = sumMoney(ativos.map((p) => p.pagamento));
  const totalTransferencias = sumMoney(transferencias.map((p) => p.pagamento));
  const totalRepresentantes = sumMoney(representantes.map((p) => p.pagamento));
  const totalSemPagador = sumMoney(semPagador.map((p) => p.pagamento));

  const diferenca = roundMoney(
    totalBaseAtiva - roundMoney(totalTransferencias + totalRepresentantes)
  );

  return {
    totalBaseAtiva,
    totalTransferencias,
    totalRepresentantes,
    totalSemPagador,
    diferenca,
    conciliado: Math.abs(diferenca) < 0.005,
    ativosCount: ativos.length,
    transferenciasCount: transferencias.length,
    representantesBicosCount: representantes.length,
    semPagadorCount: semPagador.length,
  };
}

/**
 * Generates a unique ID.
 */
export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Formats ISO date string (YYYY-MM-DD) to DD/MM/YYYY.
 */
export function formatDateBR(isoDate?: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('T')[0].split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
