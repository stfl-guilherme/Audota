// CONTRATOS da camada de dados.
// As telas só conhecem estas interfaces. Existem duas implementações:
//   - ./local.ts  → localStorage (protótipo/demonstração, login por papel)
//   - ./http.ts   → API Django (sistema real do piloto)
// A escolha é feita em ./index.ts pela variável VITE_DATA_SOURCE.
//
// Métodos marcados "(api)" só funcionam de verdade no modo api; no modo local lançam
// ErroModoLocal com uma mensagem amigável (a tela mostra o aviso).
import type {
  Cao, Denuncia, Instituicao, MarcoAcompanhamento, Municipio, PedidoAdocao, Porte, Situacao, SituacaoMarco,
  StatusDenuncia, StatusPedido, VersoesDocumentos,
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

/** Dados que a ONG envia ao cadastrar/editar um cão (o resto é gerado pelo sistema). */
export type CaoEntrada = Omit<Cao, 'id' | 'codigo' | 'historico' | 'cadastradoEm' | 'adotadoEm' | 'foto' | 'fotos' |
  'instituicaoId' | 'municipio'> & { municipio?: Municipio }

export interface CaesRepository {
  listar(filtros?: FiltrosCaes): Promise<Cao[]>
  buscarPorCodigo(codigo: string): Promise<Cao | undefined>
  atualizarSituacao(id: string, situacao: Situacao, nota: string, responsavel: string): Promise<void>
  /** Versão completa (com `interno`) para a ONG dona do cão. Lista da instituição logada. */
  listarDaInstituicao(): Promise<Cao[]>
  /** Ficha completa (com `interno`) se o cão for da instituição logada; senão undefined. */
  buscarDaInstituicao(codigo: string): Promise<Cao | undefined>
  /** (api) Cria (sem id) ou atualiza (com id). */
  salvar(dados: CaoEntrada, id?: string): Promise<Cao>
  /** (api) */
  enviarFoto(caoId: string, arquivo: File, posicao: string, principal: boolean): Promise<void>
  /** (api) */
  removerFoto(fotoId: string): Promise<void>
  /** (api) */
  tornarFotoPrincipal(fotoId: string): Promise<void>
}

export interface InstituicoesRepository {
  listar(): Promise<Instituicao[]>
  buscar(id: string): Promise<Instituicao | undefined>
}

export type NovoPedido = Omit<PedidoAdocao, 'id' | 'protocolo' | 'criadoEm' | 'status'> & {
  /** Versões aceitas (api). No modo local são ignoradas. */
  aceiteTermoAdocao?: string
  aceitePoliticaPrivacidade?: string
}

export interface PedidosRepository {
  /** Instituição: pedidos dos seus cães. Cidadão (api): os próprios. */
  listar(filtro?: { instituicaoId?: string }): Promise<PedidoAdocao[]>
  criar(pedido: NovoPedido): Promise<PedidoAdocao>
  decidir(id: string, status: StatusPedido, responsavel: string, motivo?: string): Promise<void>
  /** (api) adotante desiste */
  cancelar(id: string): Promise<void>
  /** (api) a ONG registra a entrega do cão e conclui a adoção. `dataEntrega` = AAAA-MM-DD (padrão: hoje). */
  concluir(id: string, dataEntrega?: string): Promise<void>
  /** (api) adotante aceita a versão atual do Termo de Adoção (quando mudou depois do pedido) */
  aceitarTermo(id: string, versaoTermo: string): Promise<void>
}

export type NovaDenuncia = Omit<Denuncia, 'id' | 'protocolo' | 'criadoEm' | 'status' | 'historico' | 'fotos' | 'identidade'> & {
  /** (api) fotos obrigatórias */
  arquivos?: File[]
}

export interface DenunciasRepository {
  /** Fiscal: denúncias do município (sem identidade). Cidadão (api): as próprias. */
  listar(): Promise<Denuncia[]>
  criar(denuncia: NovaDenuncia): Promise<Denuncia>
  buscarPorProtocolo(protocolo: string): Promise<Denuncia | undefined>
  atualizarStatus(id: string, status: StatusDenuncia, nota: string): Promise<void>
  /** Detalhe. Para o fiscal (api) inclui `identidade` e o acesso fica registrado no log de auditoria. */
  detalhar(id: string): Promise<Denuncia | undefined>
}

export interface RelatoriosRepository {
  adocoesHistoricas(): Promise<{ data: string; municipio: Municipio; diasAteAdocao: number }[]>
}

export interface AcompanhamentosRepository {
  /** (api) Cidadão: os próprios marcos. Instituição: marcos das adoções dos seus cães. */
  listar(filtro?: { situacao?: SituacaoMarco }): Promise<MarcoAcompanhamento[]>
  /** (api) */
  entregar(id: string, relato: string, arquivos: File[]): Promise<void>
}

export interface MunicipiosRepository {
  /** Só os municípios ATIVOS (no piloto, São João do Polêsine). No modo local: os 9. */
  ativos(): Promise<Municipio[]>
}

export interface DocumentosRepository {
  versoes(): Promise<VersoesDocumentos>
}

/** Conta logada, no formato da API (/api/auth/eu/). */
export interface Conta {
  id: string
  nome: string
  email: string
  telefone: string
  cpfMascarado: string
  papel: 'cidadao' | 'instituicao' | 'fiscal' | 'equipe'
  nivelVerificacao: 'nenhum' | 'fraco' | 'forte'
  instituicao: { id: string; nome: string; municipio: Municipio } | null
  municipio: Municipio | null
}

export interface NovoCadastro {
  nome: string
  email: string
  senha: string
  cpf: string
  telefone: string
  aceiteTermosUso: string
  aceitePoliticaPrivacidade: string
}

/** (api) Autenticação real. No modo local o login é por papel (src/auth/sessao.tsx). */
export interface AuthRepository {
  eu(): Promise<Conta | null>
  entrar(email: string, senha: string): Promise<Conta>
  sair(): Promise<void>
  cadastrar(dados: NovoCadastro): Promise<string>
  confirmarEmail(token: string): Promise<string>
  reenviarConfirmacao(email: string): Promise<string>
  esqueciSenha(email: string): Promise<string>
  redefinirSenha(uid: string, token: string, senha: string): Promise<string>
}

/** Erro padronizado da camada de dados: `mensagem` pronta para a tela, `campos` por campo do formulário. */
export class ErroDados extends Error {
  mensagem: string
  campos: Record<string, string[]>
  status: number
  codigo?: string
  constructor(mensagem: string, status = 0, campos: Record<string, string[]> = {}, codigo?: string) {
    super(mensagem)
    this.mensagem = mensagem
    this.status = status
    this.campos = campos
    this.codigo = codigo
  }
}
