import React, { useEffect, useState } from 'react';
import { Building2, UserPlus, Users, X } from 'lucide-react';
import { PagadorType, Promotor, RepresentanteBank } from '../types';
import { generateId, parseMoneyValue } from '../utils/format';

interface BicoModalProps {
  isOpen: boolean;
  editingPromotor: Promotor | null;
  representantes: RepresentanteBank[];
  existingRedes: string[];
  onClose: () => void;
  onSave: (promotor: Promotor, newRep?: RepresentanteBank) => void;
}

export const BicoModal: React.FC<BicoModalProps> = ({
  isOpen,
  editingPromotor,
  representantes,
  existingRedes,
  onClose,
  onSave,
}) => {
  const [nome, setNome] = useState('');
  const [cpf, setCpf] = useState('');
  const [telefone, setTelefone] = useState('');
  const [banco, setBanco] = useState('');
  const [agencia, setAgencia] = useState('');
  const [tipoConta, setTipoConta] = useState('C/C');
  const [conta, setConta] = useState('');
  const [pagador, setPagador] = useState<PagadorType>('Empresa');
  const [vendedor, setVendedor] = useState('');
  const [isNewRep, setIsNewRep] = useState(false);
  const [newRepName, setNewRepName] = useState('');
  const [newRepDoc, setNewRepDoc] = useState('');
  const [newRepBanco, setNewRepBanco] = useState('');
  const [newRepAgencia, setNewRepAgencia] = useState('');
  const [newRepConta, setNewRepConta] = useState('');
  const [empresa, setEmpresa] = useState('Silvianópolis Filial');
  const [rede, setRede] = useState('');
  const [loja, setLoja] = useState('');
  const [pagamentoStr, setPagamentoStr] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setIsNewRep(false);
    setNewRepName('');
    setNewRepDoc('');
    setNewRepBanco('');
    setNewRepAgencia('');
    setNewRepConta('');

    if (editingPromotor) {
      setNome(editingPromotor.nome);
      setCpf(editingPromotor.cpf);
      setTelefone(editingPromotor.telefone);
      setBanco(editingPromotor.banco);
      setAgencia(editingPromotor.agencia);
      setTipoConta(editingPromotor.tipoConta || 'C/C');
      setConta(editingPromotor.conta);
      setPagador(editingPromotor.pagador || 'Empresa');
      setVendedor(editingPromotor.vendedor);
      setEmpresa(editingPromotor.empresa || 'Silvianópolis Filial');
      setRede(editingPromotor.rede);
      setLoja(editingPromotor.loja);
      setPagamentoStr(
        editingPromotor.pagamento > 0
          ? editingPromotor.pagamento.toFixed(2).replace('.', ',')
          : ''
      );
    } else {
      setNome('');
      setCpf('');
      setTelefone('');
      setBanco('');
      setAgencia('');
      setTipoConta('C/C');
      setConta('');
      setPagador('Empresa');
      setVendedor('Direto');
      setEmpresa('Silvianópolis Filial');
      setRede('');
      setLoja('');
      setPagamentoStr('');
    }
  }, [isOpen, editingPromotor]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!nome.trim()) {
      setError('Informe o nome completo do promotor.');
      return;
    }
    if (pagador !== 'Empresa' && pagador !== 'Representante') {
      setError('Selecione o Pagador (Empresa ou Representante).');
      return;
    }

    const valor = parseMoneyValue(pagamentoStr);
    if (valor <= 0) {
      setError('Informe um valor mensal de pagamento maior que R$ 0,00.');
      return;
    }

    let finalVendedor = vendedor.trim();
    let createdRep: RepresentanteBank | undefined;

    if (pagador === 'Representante') {
      if (isNewRep) {
        if (!newRepName.trim()) {
          setError('Informe o nome do novo representante.');
          return;
        }
        finalVendedor = newRepName.trim();
        createdRep = {
          id: generateId('rep'),
          nome: finalVendedor,
          apelidos: [finalVendedor],
          documento: newRepDoc.trim(),
          banco: newRepBanco.trim(),
          agencia: newRepAgencia.trim(),
          tipoConta: 'C/C',
          conta: newRepConta.trim(),
        };
      } else if (!finalVendedor || finalVendedor === 'Direto') {
        setError('Selecione ou cadastre o Representante responsável pelo repasse.');
        return;
      }
    }

    const promotor: Promotor = {
      ...(editingPromotor || {
        id: generateId('prm'),
        status: 'Ativo' as const,
      }),
      nome: nome.trim(),
      cpf: cpf.trim(),
      telefone: telefone.trim(),
      banco: banco.trim(),
      agencia: agencia.trim(),
      tipoConta,
      conta: conta.trim(),
      pagador,
      vendedor: finalVendedor || (pagador === 'Empresa' ? 'Direto' : ''),
      empresa: empresa.trim() || 'Silvianópolis Filial',
      rede: rede.trim() || 'Sem Rede',
      loja: loja.trim(),
      pagamento: valor,
      status: 'Ativo',
      pagadorInferido: false,
    };

    onSave(promotor, createdRep);
    onClose();
  };

  const inputClass =
    'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 dark:bg-black/70 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="my-8 w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden animate-toast-in">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
              <UserPlus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingPromotor ? 'Editar Promotor (Bico)' : 'Cadastrar Novo Bico'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                O registro será refletido imediatamente nos indicadores e abas financeiras
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/60 px-4 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {/* Pagador */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-2">
              Pagador (Obrigatório) *
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setPagador('Empresa');
                  setIsNewRep(false);
                  if (!vendedor) setVendedor('Direto');
                }}
                className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                  pagador === 'Empresa'
                    ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/50 ring-2 ring-blue-500/20'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    pagador === 'Empresa'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300'
                  }`}
                >
                  <Building2 className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Empresa
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Pagamento direto na conta do promotor
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPagador('Representante');
                  if (vendedor === 'Direto') setVendedor('');
                }}
                className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                  pagador === 'Representante'
                    ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/50 ring-2 ring-indigo-500/20'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    pagador === 'Representante'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300'
                  }`}
                >
                  <Users className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Representante
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Repasse agrupado via representante
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Dados Pessoais */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-800 pb-1">
              Dados do Promotor
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nome Completo *
                </label>
                <input
                  type="text"
                  required
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex: Maria Aparecida Silva"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  CPF / CNPJ <span className="font-normal text-slate-400">(Opcional)</span>
                </label>
                <input
                  type="text"
                  value={cpf}
                  onChange={(e) => setCpf(e.target.value)}
                  placeholder="000.000.000-00 (opcional)"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Telefone
                </label>
                <input
                  type="text"
                  value={telefone}
                  onChange={(e) => setTelefone(e.target.value)}
                  placeholder="(11) 99999-0000"
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          {/* Vínculo Comercial */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-800 pb-1">
              Vínculo Comercial & Valor Mensal
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Empresa Pagadora *
                </label>
                <select
                  value={empresa}
                  onChange={(e) => setEmpresa(e.target.value)}
                  className={inputClass}
                >
                  <option value="Silvianópolis Filial">Silvianópolis Filial</option>
                  <option value="PHILAR">PHILAR</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Valor Mensal do Pagamento (R$) *
                </label>
                <input
                  type="text"
                  required
                  value={pagamentoStr}
                  onChange={(e) => setPagamentoStr(e.target.value)}
                  placeholder="Ex: 650,00"
                  className={`${inputClass} font-semibold tabular-nums`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Vendedor / Representante Responsável {pagador === 'Representante' ? '*' : ''}
                </label>
                <select
                  value={isNewRep ? '__NOVO__' : vendedor}
                  onChange={(e) => {
                    if (e.target.value === '__NOVO__') {
                      setIsNewRep(true);
                      setVendedor('');
                    } else {
                      setIsNewRep(false);
                      setVendedor(e.target.value);
                    }
                  }}
                  className={inputClass}
                >
                  <option value="">Selecione...</option>
                  {pagador === 'Empresa' && (
                    <option value="Direto">Direto (Sem Representante)</option>
                  )}
                  {representantes.map((r) => (
                    <option key={r.id} value={r.nome}>
                      {r.nome}
                    </option>
                  ))}
                  {vendedor &&
                    vendedor !== 'Direto' &&
                    !representantes.some((r) => r.nome === vendedor) && (
                      <option value={vendedor}>{vendedor}</option>
                    )}
                  <option value="__NOVO__">+ Cadastrar novo representante...</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Rede
                </label>
                <input
                  type="text"
                  list="redes-datalist"
                  value={rede}
                  onChange={(e) => setRede(e.target.value)}
                  placeholder="Ex: Atacadão, Assaí, Giga..."
                  className={inputClass}
                />
                <datalist id="redes-datalist">
                  {existingRedes.map((r) => (
                    <option key={r} value={r} />
                  ))}
                </datalist>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Loja(s) Atendida(s)
                </label>
                <input
                  type="text"
                  value={loja}
                  onChange={(e) => setLoja(e.target.value)}
                  placeholder="Ex: Atacadão Marginal Tietê"
                  className={inputClass}
                />
              </div>
            </div>

            {isNewRep && (
              <div className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/40 p-4 space-y-3">
                <p className="text-xs font-bold text-indigo-900 dark:text-indigo-200">
                  Novo Representante (será salvo na tabela de Dados Bancários)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    placeholder="Nome / Razão Social *"
                    value={newRepName}
                    onChange={(e) => setNewRepName(e.target.value)}
                    className="rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="CNPJ / CPF"
                    value={newRepDoc}
                    onChange={(e) => setNewRepDoc(e.target.value)}
                    className="rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="Banco"
                    value={newRepBanco}
                    onChange={(e) => setNewRepBanco(e.target.value)}
                    className="rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Agência"
                      value={newRepAgencia}
                      onChange={(e) => setNewRepAgencia(e.target.value)}
                      className="rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      placeholder="Conta / PIX"
                      value={newRepConta}
                      onChange={(e) => setNewRepConta(e.target.value)}
                      className="rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Dados Bancários */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-800 pb-1">
              Dados Bancários do Promotor
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Banco
                </label>
                <input
                  type="text"
                  value={banco}
                  onChange={(e) => setBanco(e.target.value)}
                  placeholder="Ex: 341 - Itaú, Nubank..."
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Agência
                </label>
                <input
                  type="text"
                  value={agencia}
                  onChange={(e) => setAgencia(e.target.value)}
                  placeholder="0001"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Tipo de Conta
                </label>
                <select
                  value={tipoConta}
                  onChange={(e) => setTipoConta(e.target.value)}
                  className={inputClass}
                >
                  <option value="C/C">C/C</option>
                  <option value="C/P">C/P</option>
                  <option value="PIX">PIX</option>
                </select>
              </div>
              <div className="col-span-2 sm:col-span-4">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Número da Conta / Chave PIX
                </label>
                <input
                  type="text"
                  value={conta}
                  onChange={(e) => setConta(e.target.value)}
                  placeholder="Ex: 12345-6 ou chave PIX"
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 hover:bg-blue-700 px-5 py-2 text-sm font-semibold text-white shadow-xs transition-colors cursor-pointer"
            >
              {editingPromotor ? 'Salvar Alterações' : 'Cadastrar Bico'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
