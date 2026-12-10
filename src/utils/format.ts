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
 * Formats a percentage with adaptive precision so small non-zero shares
 * (e.g. 0,0033% of a R$ 20M revenue) never falsely display as 0,00%.
 */
export function formatSharePercent(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  if (safe === 0) return '0,00%';
  if (Math.abs(safe) < 0.01) {
    return `${safe.toFixed(4).replace('.', ',')}%`;
  }
  return `${safe.toFixed(2).replace('.', ',')}%`;
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

const REDE_DOMAIN_ALIASES: Record<string, string[]> = {
  acda: ['araujo ataca', 'araujo', 'aramix', 'arasuper', 'acda'],
  zaragoza: ['spani', 'zaragoza'],
  sendas: ['assai', 'sendas'],
  stock: ['stok', 'stock', 'stok center', 'stock center'],
  prezunic: ['prezunic', 'cencosud brasil comercial', 'cencosud'],
  giga: ['giga', 'giga atacado', 'cencosud brasil atacado', 'cencosud'],
  poupaki: ['poupaqui', 'poupa aqui', 'poupaki'],
  cholocandia: ['chocolandia'],
  chocolandia: ['chocolandia'],
  centrosul: ['centro sul', 'centrosul', 'centro-sul'],
  totalatacado: ['total', 'total atacado', 'total atacadao'],
  totalatacadao: ['total', 'total atacado', 'total atacadao'],
  olga: ['olga', 'supermercado olga'],
  vilasul: ['vila sul', 'vilasul', 'vila-sul'],
  zatsantos: ['zat', 'zat santos'],
};

/**
 * Smartly resolves monthly revenue for a Rede name against the imported
 * `faturamentoRedes` map, handling spacing differences ("CentroSul" vs "Centro Sul"),
 * prefixes ("Giga" vs "Giga Atacado"), domain aliases ("Zaragoza" -> "Spani"),
 * and minor typos ("Cholocandia" -> "Chocolandia").
 */
export function findFaturamentoForRede(
  rede: string,
  faturamentoRedes: Record<string, number>
): number {
  const norm = normalizeText(rede);
  if (!norm) return 0;

  // 1. Direct exact key match
  if (faturamentoRedes[norm] > 0) return faturamentoRedes[norm];

  // Collect only Rede-level keys (excluding "rede::loja")
  const redeKeys = Object.keys(faturamentoRedes).filter(
    (k) => !k.includes('::') && faturamentoRedes[k] > 0
  );
  if (redeKeys.length === 0) return 0;

  const compact = norm.replace(/\s+/g, '');

  // 2. Space-stripped exact match (e.g., "CentroSul" <-> "Centro Sul")
  for (const k of redeKeys) {
    if (k.replace(/\s+/g, '') === compact) {
      return faturamentoRedes[k];
    }
  }

  // 3. Domain aliases (checks specific aliases in order on Matriz keys first, then Cliente/Razão Social)
  const aliases = REDE_DOMAIN_ALIASES[compact] || REDE_DOMAIN_ALIASES[norm];
  if (aliases) {
    // 3a. Try matching Matriz keys (redeKeys) — check specific aliases first
    for (const alias of aliases) {
      const aliasCompact = alias.replace(/\s+/g, '');
      const matchedMatriz = redeKeys.filter(
        (k) =>
          k === alias ||
          k.replace(/\s+/g, '') === aliasCompact ||
          k.includes(alias) ||
          (k.length >= 4 && alias.includes(k))
      );
      if (matchedMatriz.length > 0) {
        return sumMoney(matchedMatriz.map((k) => faturamentoRedes[k]));
      }
    }

    // 3b. Try matching Cliente / Razão Social keys ("matriz::cliente") for each alias in priority order
    const clientKeys = Object.keys(faturamentoRedes).filter(
      (k) => k.includes('::') && faturamentoRedes[k] > 0
    );
    for (const alias of aliases) {
      const aliasCompact = alias.replace(/\s+/g, '');
      if (aliasCompact.length < 4) continue;
      const matchedClients = clientKeys.filter((k) => {
        const clientPart = k.split('::')[1] || '';
        return (
          clientPart.includes(alias) ||
          clientPart.replace(/\s+/g, '').includes(aliasCompact)
        );
      });
      if (matchedClients.length > 0) {
        return sumMoney(matchedClients.map((k) => faturamentoRedes[k]));
      }
    }
  }

  // 4. Prefix / word-boundary substring match (e.g., "Giga" <-> "Giga Atacado", "Zat Santos" <-> "Zat")
  const normTokens = norm.split(/\s+/).filter((t) => t.length >= 3);
  const substringMatches = redeKeys.filter((k) => {
    if (k.length < 3) return false;
    if (k.startsWith(norm) || norm.startsWith(k)) return true;
    const kTokens = k.split(/\s+/).filter((t) => t.length >= 3);
    return (
      normTokens.length > 0 &&
      kTokens.length > 0 &&
      normTokens[0] === kTokens[0]
    );
  });

  if (substringMatches.length === 1) {
    return faturamentoRedes[substringMatches[0]];
  }
  if (substringMatches.length > 1) {
    // Sum if multiple sub-matrices share the same prefix (e.g., "Giga SP", "Giga RJ")
    return sumMoney(substringMatches.map((k) => faturamentoRedes[k]));
  }

  // 5. Typo tolerance via Levenshtein distance (<= 2 for names >= 6 chars)
  if (compact.length >= 6) {
    let bestKey = '';
    let bestDist = 3;
    for (const k of redeKeys) {
      const kc = k.replace(/\s+/g, '');
      if (Math.abs(kc.length - compact.length) > 2) continue;
      const dist = levenshtein(compact, kc);
      if (dist < bestDist) {
        bestDist = dist;
        bestKey = k;
      }
    }
    if (bestKey) return faturamentoRedes[bestKey];
  }

  // 6. Fallback on Razão Social / Cliente keys ("matriz::cliente") from Volume de Venda
  // Useful when PROMOTORES.REDE uses the registered legal name (e.g. SENDAS, ACDA)
  // while Volume de Venda.Matriz uses the trade name (Nome Fantasia).
  if (compact.length >= 3) {
    const clientKeys = Object.keys(faturamentoRedes).filter(
      (k) => k.includes('::') && faturamentoRedes[k] > 0
    );
    const matchingClients = clientKeys.filter((k) => {
      const clientPart = k.split('::')[1] || '';
      if (!clientPart) return false;
      const clientCompact = clientPart.replace(/\s+/g, '');
      if (clientPart.includes(norm) || clientCompact.includes(compact)) {
        return true;
      }
      // If Rede has 2+ meaningful words (e.g. "Zat Santos"), require all tokens >= 3 chars
      if (normTokens.length >= 2) {
        return normTokens.every((t) => clientPart.includes(t));
      }
      return false;
    });

    if (matchingClients.length > 0) {
      return sumMoney(matchingClients.map((k) => faturamentoRedes[k]));
    }
  }

  return 0;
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
