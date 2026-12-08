import React, { useMemo, useState } from 'react';
import { Building2, Copy, Check, Landmark, Search } from 'lucide-react';
import { Promotor } from '../types';
import { formatBRL, normalizeText, sumMoney } from '../utils/format';

interface TransferenciasTabProps {
  promotores: Promotor[];
}

export const TransferenciasTab: React.FC<TransferenciasTabProps> = ({
  promotores,
}) => {
  const [search, setSearch] = useState('');
  const [filterEmpresa, setFilterEmpresa] = useState('TODAS');
  const [filterRede, setFilterRede] = useState('TODAS');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Only active promoters where Pagador = "Empresa" and Valor > 0
  const transferencias = useMemo(
    () =>
      promotores.filter(
        (p) => p.status === 'Ativo' && p.pagador === 'Empresa' && p.pagamento > 0
      ),
    [promotores]
  );

  const empresas = useMemo(
    () =>
      Array.from(
        new Set(['Silvianópolis Filial', 'PHILAR', ...transferencias.map((p) => p.empresa).filter(Boolean)])
      ).sort(),
    [transferencias]
  );

  const redes = useMemo(
    () =>
      Array.from(new Set(transferencias.map((p) => p.rede).filter(Boolean))).sort(),
    [transferencias]
  );

  const filtered = useMemo(() => {
    const q = normalizeText(search);
    return transferencias.filter((p) => {
      if (filterEmpresa !== 'TODAS' && p.empresa !== filterEmpresa) return false;
      if (filterRede !== 'TODAS' && p.rede !== filterRede) return false;
      if (!q) return true;
      return (
        normalizeText(p.nome).includes(q) ||
        normalizeText(p.loja).includes(q) ||
        normalizeText(p.rede).includes(q) ||
        normalizeText(p.cpf).includes(q) ||
        normalizeText(p.banco).includes(q) ||
        normalizeText(p.vendedor).includes(q)
      );
    });
  }, [transferencias, search, filterEmpresa, filterRede]);

  const totalValue = useMemo(
    () => sumMoney(filtered.map((p) => p.pagamento)),
    [filtered]
  );

  const handleCopyBank = (p: Promotor) => {
    const text = `${p.nome} | CPF: ${p.cpf} | Banco: ${p.banco} | Ag: ${p.agencia} | ${p.tipoConta}: ${p.conta} | Valor: ${formatBRL(p.pagamento)}`;
    navigator.clipboard?.writeText(text);
    setCopiedId(p.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="rounded-xl border border-blue-200/80 bg-blue-50/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Transferências Diretas — Pagamento pela Empresa
            </h2>
            <p className="text-xs text-slate-600">
              Lista automática dos promotores ativos com <span className="font-semibold">Pagador = Empresa</span> e valor vigente maior que R$ 0,00.
            </p>
          </div>
        </div>
        <div className="text-left sm:text-right shrink-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-700">
            Total a Transferir ({filtered.length})
          </p>
          <p className="text-xl font-bold text-blue-950 tabular-nums">
            {formatBRL(totalValue)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por promotor, banco, CPF, loja ou rede..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterEmpresa}
              onChange={(e) => setFilterEmpresa(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-500 focus:bg-white focus:outline-none"
            >
              <option value="TODAS">Empresa Pagadora: Todas</option>
              {empresas.map((e) => (
                <option key={e} value={e}>
                  {e}
                </option>
              ))}
            </select>

            <select
              value={filterRede}
              onChange={(e) => setFilterRede(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-500 focus:bg-white focus:outline-none"
            >
              <option value="TODAS">Rede: Todas</option>
              {redes.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Favorecido / CPF</th>
                <th className="px-4 py-3">Dados Bancários</th>
                <th className="px-4 py-3">Empresa Pagadora</th>
                <th className="px-4 py-3">Rede & Loja</th>
                <th className="px-4 py-3 text-right">Valor Individual</th>
                <th className="px-4 py-3 text-right">Copiar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-sm text-slate-400"
                  >
                    Nenhuma transferência direta encontrada para os filtros atuais.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{p.nome}</p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {p.cpf || 'CPF não informado'}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-start gap-2">
                        <Landmark className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                        <div className="text-xs">
                          <p className="font-semibold text-slate-800">
                            {p.banco || 'Banco não informado'}
                          </p>
                          <p className="text-slate-600 tabular-nums">
                            Ag: {p.agencia || '—'} ·{' '}
                            <span className="font-medium text-slate-700">
                              {p.tipoConta || 'C/C'}
                            </span>
                            : {p.conta || '—'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-700">
                      {p.empresa || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 mb-0.5">
                        {p.rede || 'Sem Rede'}
                      </span>
                      <p className="text-xs text-slate-600">{p.loja || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900 tabular-nums">
                      {formatBRL(p.pagamento)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleCopyBank(p)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors cursor-pointer"
                        title="Copiar dados bancários para área de transferência"
                      >
                        {copiedId === p.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            <span className="text-emerald-700">Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {filtered.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-50 font-semibold text-slate-900">
                  <td colSpan={4} className="px-4 py-3 text-xs uppercase tracking-wider">
                    Total Programado — Transferências ({filtered.length} pagamento{filtered.length === 1 ? '' : 's'})
                  </td>
                  <td className="px-4 py-3 text-right text-sm font-bold text-blue-900 tabular-nums">
                    {formatBRL(totalValue)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};
