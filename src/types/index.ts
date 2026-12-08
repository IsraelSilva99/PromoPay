export type PagadorType = 'Empresa' | 'Representante' | '';

export type PromotorStatus = 'Ativo' | 'Cancelado';

export type TipoConta = 'C/C' | 'C/P' | 'PIX' | string;

export type TabId =
  | 'dashboard'
  | 'promotores'
  | 'transferencias'
  | 'representantes'
  | 'cancelados';

export interface Promotor {
  id: string;
  nome: string;
  cpf: string;
  banco: string;
  agencia: string;
  tipoConta: TipoConta;
  conta: string;
  vendedor: string;
  empresa: string; // e.g., 'Silvianópolis Filial' | 'PHILAR'
  telefone: string;
  loja: string;
  pagador: PagadorType;
  rede: string;
  pagamento: number;
  valorAnterior?: number; // Preserved when cancelled so reactivation restores it
  historicoMensal?: Record<string, number>;
  status: PromotorStatus;
  dataCancelamento?: string;
  motivoCancelamento?: string;
  pagadorInferido?: boolean;
}

export interface RepresentanteBank {
  id: string;
  nome: string; // e.g., 'JB Serviços / Gilter', 'Beatriz / Eugenio', 'Luzia', 'Hudson', 'Fernando Arantes'
  apelidos?: string[]; // Additional match keywords for vendedor column
  documento: string; // CPF ou CNPJ
  banco: string;
  agencia: string;
  tipoConta: TipoConta;
  conta: string;
  pix?: string;
  observacao?: string;
}

export interface ImportSummary {
  fileName: string;
  importedAt: string;
  totalRows: number;
  ativosCount: number;
  canceladosCount: number;
  representantesCount: number;
  transferenciasMatchCount: number;
  inferredEmpresaCount: number;
  inferredRepresentanteCount: number;
  unclassifiedCount: number;
  warnings: string[];
}

export interface ConciliationMetrics {
  totalBaseAtiva: number;
  totalTransferencias: number;
  totalRepresentantes: number;
  totalSemPagador: number;
  diferenca: number;
  conciliado: boolean;
  ativosCount: number;
  transferenciasCount: number;
  representantesBicosCount: number;
  semPagadorCount: number;
}
