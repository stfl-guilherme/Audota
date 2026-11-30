import type {
  Convivio, Porte, Situacao, StatusDenuncia, StatusPedido, StatusVacinas, TipoDenuncia,
} from '../domain/types'

export const fmtData = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—'

export const PORTE: Record<Porte, string> = { pequeno: 'Pequeno', medio: 'Médio', grande: 'Grande' }

export const SITUACAO: Record<Situacao, { texto: string; cls: string }> = {
  disponivel: { texto: 'Disponível', cls: 'bg-verde-claro text-verde' },
  tratamento: { texto: 'Em tratamento', cls: 'bg-amarelo-claro text-caramelo-esc' },
  em_adocao: { texto: 'Em processo de adoção', cls: 'bg-caramelo-claro text-caramelo-esc' },
  adotado: { texto: 'Adotado', cls: 'bg-ceu text-tinta' },
}

export const VACINAS: Record<StatusVacinas, { texto: string; cls: string }> = {
  em_dia: { texto: 'Vacinas em dia', cls: 'bg-verde-claro text-verde' },
  incompleta: { texto: 'Vacinação incompleta', cls: 'bg-amarelo-claro text-caramelo-esc' },
  atrasada: { texto: 'Vacina atrasada', cls: 'bg-vermelho-claro text-vermelho' },
}

export const CONVIVIO: Record<Convivio, { texto: string; cls: string }> = {
  sim: { texto: 'Sim', cls: 'text-verde' },
  nao: { texto: 'Não', cls: 'text-vermelho' },
  nao_testado: { texto: 'Não testado', cls: 'text-suave' },
}

export const PEDIDO: Record<StatusPedido, { texto: string; cls: string }> = {
  novo: { texto: 'Novo', cls: 'bg-caramelo-claro text-caramelo-esc' },
  em_analise: { texto: 'Em análise', cls: 'bg-amarelo-claro text-caramelo-esc' },
  aprovado: { texto: 'Aprovado', cls: 'bg-verde-claro text-verde' },
  recusado: { texto: 'Recusado', cls: 'bg-vermelho-claro text-vermelho' },
}

export const TIPO_DENUNCIA: Record<TipoDenuncia, string> = {
  agressao: 'Agressão',
  abandono: 'Abandono',
  acorrentado: 'Animal acorrentado',
  sem_agua_comida: 'Sem água ou comida',
  outro: 'Outro',
}

export const STATUS_DENUNCIA: Record<StatusDenuncia, { texto: string; cls: string }> = {
  recebida: { texto: 'Recebida', cls: 'bg-caramelo-claro text-caramelo-esc' },
  em_analise: { texto: 'Em análise', cls: 'bg-amarelo-claro text-caramelo-esc' },
  vistoria: { texto: 'Vistoria feita', cls: 'bg-ceu text-tinta' },
  resolvida: { texto: 'Resolvida', cls: 'bg-verde-claro text-verde' },
}

export const ORDEM_DENUNCIA: StatusDenuncia[] = ['recebida', 'em_analise', 'vistoria', 'resolvida']
