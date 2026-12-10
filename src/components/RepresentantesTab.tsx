import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Edit3,
  Landmark,
  Search,
  Users,
  X,
} from 'lucide-react';
import { Promotor, RepresentanteBank } from '../types';
import {
  findMatchingRepresentante,
  formatBRL,
  generateId,
  normalizeText,
  sumMoney,
} from '../utils/format';

interface RepresentantesTabProps {
  promotores: Promotor[];
  representantes: RepresentanteBank[];
  onSaveRepresentante: (rep: RepresentanteBank) => void;
}

interface RepGroup {
  key: string;
  nome: string;
  bank?: RepresentanteBank;
  bicos: Promotor[];
  total: number;
}

export const RepresentantesTab: React.FC<RepresentantesTabProps> = ({
  promotores,
  representantes,
  onSaveRepresentante,
}) => {
  const [search, setSearch] = useState('');
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});
  const [editingBank, setEditingBank] = useState<RepresentanteBank | null>(null);

  const repBicos = useMemo(
    () =>
      promotores.filter(
        (p) =>
          p.status === 'Ativo' && p.pagador === 'Representante' && p.pagamento > 0
      ),
    [promotores]
  );

  const groups = useMemo<RepGroup[]>(() => {
    const map = new Map<string, RepGroup>();

    for (const bico of repBicos) {
      const matched = findMatchingRepresentante(bico.vendedor, representantes);
      const key = matched
        ? matched.id
        : `unmatched_${normalizeText(bico.vendedor) || 'sem_rep'}`;
      const nome = matched
        ? matched.nome
        : bico.vendedor || 'Representante Não Informado';

      const curr = map.get(key) || {
        key,
        nome,
        bank: matched,
        bicos: [],
        total: 0,
      };
      curr.bicos.push(bico);
      curr.total = sumMoney([curr.total, bico.pagamento]);
      map.set(key, curr);
    }

    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [repBicos, representantes]);

  const filteredGroups = useMemo(() => {
    const q = normalizeText(search);
    if (!q) return groups;
    return groups.filter(
      (g) =>
        normalizeText(g.nome).includes(q) ||
        normalizeText(g.bank?.documento).includes(q) ||
        normalizeText(g.bank?.banco).includes(q) ||
        g.bicos.some(
          (b) =>
            normalizeText(b.nome).includes(q) ||
            normalizeText(b.loja).includes(q) ||
            normalizeText(b.rede).includes(q)
        )
    );
  }, [groups, search]);

  const totalRepasse = useMemo(
    () => sumMoney(filteredGroups.map((g) => g.total)),
    [filteredGroups]
  );

  const totalBicos = useMemo(
    () => filteredGroups.reduce((acc, g) => acc + g.bicos.length, 0),
    [filteredGroups]
  );

  const toggleExpand = (key: string) => {
    setExpandedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const openBankEditor = (group: RepGroup) => {
    if (group.bank) {
      setEditingBank({ ...group.bank });
    } else {
      setEditingBank({
        id: generateId('rep'),
        nome: group.nome,
        apelidos: [group.nome],
        documento: '',
        banco: '',
        agencia: '',
        tipoConta: 'C/C',
        conta: '',
        pix: '',
      });
    }
  };

  const handleBankSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBank || !editingBank.nome.trim()) return;
    onSaveRepresentante({
      ...editingBank,
      nome: editingBank.nome.trim(),
    });
    setEditingBank(null);
  };

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/50 dark:bg-indigo-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Repasses Consolidados — Pagamento via Representante
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Agrupamento automático por representante com vínculo direto à tabela{' '}
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                Dados Bancários (Representante)
              </span>
              .
            </p>
          </div>
        </div>
        <div className="text-left sm:text-right shrink-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
            Total Consolidado ({filteredGroups.length} rep. · {totalBicos} bicos)
          </p>
          <p className="text-xl font-bold text-indigo-950 dark:text-indigo-100 tabular-nums">
            {formatBRL(totalRepasse)}
          </p>
        </div>
      </div>

      {/* Search Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar representante, promotor, loja, rede ou CNPJ/CPF..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3 py-2 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
      </div>

      {/* Representative Cards / Accordions */}
      {filteredGroups.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-400 shadow-xs">
          Nenhum repasse via representante encontrado.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredGroups.map((group) => {
            const isOpen = !!expandedKeys[group.key];
            const hasBank = Boolean(
              group.bank?.banco || group.bank?.conta || group.bank?.pix
            );

            return (
              <div
                key={group.key}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden transition-all"
              >
                <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                        {group.nome}
                      </h3>
                      <span className="rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 tabular-nums">
                        {group.bicos.length} bico{group.bicos.length === 1 ? '' : 's'}
                      </span>
                      {!hasBank && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                          <AlertTriangle className="h-3 w-3" />
                          Dados bancários pendentes
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                      {group.bank?.favorecido && (
                        <span className="inline-flex items-center gap-1.5">
                          <Landmark className="h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400" />
                          <strong className="text-slate-700 dark:text-slate-300">
                            Favorecido:
                          </strong>{' '}
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {group.bank.favorecido}
                          </span>
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1.5">
                        {!group.bank?.favorecido && (
                          <Landmark className="h-3.5 w-3.5 text-slate-400" />
                        )}
                        <strong className="text-slate-700 dark:text-slate-300">
                          CNPJ/CPF:
                        </strong>{' '}
                        <span className="tabular-nums">
                          {group.bank?.documento || 'Não cadastrado'}
                        </span>
                      </span>
                      <span>
                        <strong className="text-slate-700 dark:text-slate-300">
                          Banco:
                        </strong>{' '}
                        {group.bank?.banco || '—'}
                      </span>
                      <span className="tabular-nums">
                        <strong className="text-slate-700 dark:text-slate-300">
                          Ag:
                        </strong>{' '}
                        {group.bank?.agencia || '—'} ·{' '}
                        <strong className="text-slate-700 dark:text-slate-300">
                          {group.bank?.tipoConta || 'Conta'}:
                        </strong>{' '}
                        {group.bank?.conta || '—'}
                      </span>
                      {group.bank?.pix && (
                        <span>
                          <strong className="text-slate-700 dark:text-slate-300">
                            PIX:
                          </strong>{' '}
                          {group.bank.pix}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 border-t lg:border-t-0 border-slate-100 dark:border-slate-800 pt-3 lg:pt-0">
                    <div className="text-left lg:text-right mr-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Total do Repasse
                      </p>
                      <p className="text-lg font-bold text-indigo-900 dark:text-indigo-300 tabular-nums">
                        {formatBRL(group.total)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => openBankEditor(group)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      {hasBank ? 'Editar Conta' : 'Cadastrar Conta'}
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleExpand(group.key)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        isOpen
                          ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                          : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200 dark:border-indigo-800'
                      }`}
                    >
                      <span>Ver Bicos ({group.bicos.length})</span>
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200/80 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            <th className="px-5 py-2.5">Promotor</th>
                            <th className="px-4 py-2.5">CPF</th>
                            <th className="px-4 py-2.5">Rede</th>
                            <th className="px-4 py-2.5">Loja</th>
                            <th className="px-4 py-2.5">Empresa</th>
                            <th className="px-5 py-2.5 text-right">Valor (R$)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/70">
                          {group.bicos.map((b) => (
                            <tr
                              key={b.id}
                              className="hover:bg-white/80 dark:hover:bg-slate-900/60"
                            >
                              <td className="px-5 py-2.5 font-semibold text-slate-800 dark:text-slate-100">
                                {b.nome}
                              </td>
                              <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400 tabular-nums">
                                {b.cpf || '—'}
                              </td>
                              <td className="px-4 py-2.5">
                                <span className="rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 font-medium text-slate-700 dark:text-slate-300">
                                  {b.rede || '—'}
                                </span>
                              </td>
                              <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">
                                {b.loja || '—'}
                              </td>
                              <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">
                                {b.empresa || '—'}
                              </td>
                              <td className="px-5 py-2.5 text-right font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                                {formatBRL(b.pagamento)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="border-t border-slate-300 dark:border-slate-700 bg-indigo-50/60 dark:bg-indigo-950/40 font-bold text-indigo-950 dark:text-indigo-200">
                            <td colSpan={5} className="px-5 py-2.5 uppercase tracking-wider">
                              Subtotal — {group.nome}
                            </td>
                            <td className="px-5 py-2.5 text-right tabular-nums">
                              {formatBRL(group.total)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal to edit/register Representative Bank Details */}
      {editingBank && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 dark:bg-black/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden animate-toast-in">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Dados Bancários do Representante
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Conta vinculada para repasse consolidado e exportação financeira
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingBank(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleBankSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nome do Representante *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingBank.nome}
                    onChange={(e) =>
                      setEditingBank({ ...editingBank, nome: e.target.value })
                    }
                    placeholder="Ex: Gilter"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Favorecido / Titular da Conta (Dados Bancários)
                  </label>
                  <input
                    type="text"
                    value={editingBank.favorecido || ''}
                    onChange={(e) =>
                      setEditingBank({
                        ...editingBank,
                        favorecido: e.target.value,
                      })
                    }
                    placeholder="Ex: JB Intermediações"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    CNPJ / CPF
                  </label>
                  <input
                    type="text"
                    value={editingBank.documento}
                    onChange={(e) =>
                      setEditingBank({ ...editingBank, documento: e.target.value })
                    }
                    placeholder="00.000.000/0001-00"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Banco
                  </label>
                  <input
                    type="text"
                    value={editingBank.banco}
                    onChange={(e) =>
                      setEditingBank({ ...editingBank, banco: e.target.value })
                    }
                    placeholder="Ex: 341 - Itaú"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Agência
                  </label>
                  <input
                    type="text"
                    value={editingBank.agencia}
                    onChange={(e) =>
                      setEditingBank({ ...editingBank, agencia: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tipo
                  </label>
                  <select
                    value={editingBank.tipoConta}
                    onChange={(e) =>
                      setEditingBank({ ...editingBank, tipoConta: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="C/C">C/C</option>
                    <option value="C/P">C/P</option>
                    <option value="PIX">PIX</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Conta
                  </label>
                  <input
                    type="text"
                    value={editingBank.conta}
                    onChange={(e) =>
                      setEditingBank({ ...editingBank, conta: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Vendedores / Apelidos Vinculados (separados por vírgula)
                </label>
                <input
                  type="text"
                  value={(editingBank.apelidos || []).join(', ')}
                  onChange={(e) =>
                    setEditingBank({
                      ...editingBank,
                      apelidos: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  placeholder="Ex: Gilter, JB Intermediações"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Chave PIX (Opcional)
                </label>
                <input
                  type="text"
                  value={editingBank.pix || ''}
                  onChange={(e) =>
                    setEditingBank({ ...editingBank, pix: e.target.value })
                  }
                  placeholder="CNPJ, CPF, E-mail ou Celular"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingBank(null)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 hover:bg-indigo-700 px-4 py-2 text-xs font-semibold text-white shadow-xs cursor-pointer"
                >
                  Salvar Dados Bancários
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
