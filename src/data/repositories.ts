// CONTRATOS da camada de dados.
// As telas só conhecem estas interfaces. Hoje a implementação é local (localStorage);
// depois da banca, uma implementação HTTP (API Django) entra no lugar sem mexer nas telas.
import type {
  Cao, Denuncia, Instituicao, Municipio, PedidoAdocao, Porte, Situacao, StatusDenuncia, StatusPedido,
} from '../domain/types'
import type { FaixaIdade } from '../lib/regras'

export interface FiltrosCaes {
  porte?: Porte
  idade?: FaixaIdade
  municipio?: Municipio
  busca?: string
  incluirIndisponiveis?: boolean
  instituicaoId?: string
}

export interface CaesRepository {
  listar(filtros?: FiltrosCaes): Promise<Cao[]>
  buscarPorCodigo(codigo: string): Promise<Cao | undefined>
  atualizarSituacao(id: string, situacao: Situacao, nota: string, responsavel: string): Promise<void>
}

export interface InstituicoesRepository {
  listar(): Promise<Instituicao[]>
  buscar(id: string): Promise<Instituicao | undefined>
}

export type NovoPedido = Omit<PedidoAdocao, 'id' | 'protocolo' | 'criadoEm' | 'status'>

export interface PedidosRepository {
  listar(filtro?: { instituicaoId?: string }): Promise<PedidoAdocao[]>
  criar(pedido: NovoPedido): Promise<PedidoAdocao>
  decidir(id: string, status: StatusPedido, responsavel: string): Promise<void>
}

export type NovaDenuncia = Omit<Denuncia, 'id' | 'protocolo' | 'criadoEm' | 'status' | 'historico'>

export interface DenunciasRepository {
  listar(): Promise<Denuncia[]>
  criar(denuncia: NovaDenuncia): Promise<Denuncia>
  buscarPorProtocolo(protocolo: string): Promise<Denuncia | undefined>
  atualizarStatus(id: string, status: StatusDenuncia, nota: string): Promise<void>
}

export interface RelatoriosRepository {
  adocoesHistoricas(): Promise<{ data: string; municipio: Municipio; diasAteAdocao: number }[]>
}
