// Modelo de domínio do Audota. Espelha a ficha "RH do cão" do documento da ideia.
// Quando o backend Django existir, estes tipos viram o contrato da API.

export const MUNICIPIOS = [
  'Agudo',
  'Dona Francisca',
  'Faxinal do Soturno',
  'Ivorá',
  'Nova Palma',
  'Pinhal Grande',
  'Restinga Seca',
  'São João do Polêsine',
  'Silveira Martins',
] as const
export type Municipio = (typeof MUNICIPIOS)[number]

export type Porte = 'pequeno' | 'medio' | 'grande'
export type Sexo = 'macho' | 'femea'
export type Situacao = 'disponivel' | 'tratamento' | 'em_adocao' | 'adotado'
export type Convivio = 'sim' | 'nao' | 'nao_testado'
export type StatusVacinas = 'em_dia' | 'atrasada' | 'incompleta'

export interface Pelagem {
  cor: string        // texto exibido: "caramelo", "preta e branca"...
  corHex: string     // usada no avatar ilustrado
  tipo: 'curta' | 'longa' | 'dura' | 'encaracolada'
  queda: 'pouca' | 'media' | 'muita'
}

export interface Vacina {
  nome: string
  dose: string
  aplicadaEm?: string  // ISO
  prevista?: string    // ISO — próxima dose
  veterinario?: string
}

export interface Comportamento {
  temperamento: string[]
  criancas: Convivio
  caes: Convivio
  gatos: Convivio
  energia: 1 | 2 | 3
  moradia: 'apartamento' | 'quintal' | 'ambos'
  observacoes: string
}

export interface EventoHistorico {
  data: string
  tipo: 'resgate' | 'entrada' | 'vacina' | 'castracao' | 'tratamento' | 'adocao' | 'devolucao' | 'acompanhamento'
  descricao: string
  responsavel: string
}

/** Dados que só a instituição vê (LGPD). Nunca vão para a vitrine pública. */
export interface DadosInternos {
  comoChegou: 'resgatado_na_rua' | 'entregue_pelo_tutor' | 'transferido'
  localEncontrado: string
  resgatadoPor: string
  contatoResgate: string
  estadoChegada: 'saudavel' | 'machucado' | 'desnutrido'
  baia: string
  observacoesInternas: string
}

export interface Cao {
  id: string
  codigo: string          // CAO-2026-0042
  /** Foto de perfil. `posicao` = object-position CSS para o recorte (card 4:3 e ficha 1:1) não cortar a cabeça. */
  foto?: { arquivo: string; posicao: string }
  nome: string
  sexo: Sexo
  porte: Porte
  nascimento: string      // ISO
  idadeAproximada: boolean
  pesoKg: number
  microchip?: string
  racaProvavel: string
  avaliadoPor: 'cuidador' | 'veterinario'
  pelagem: Pelagem
  orelhas: 'em_pe' | 'caidas'
  cauda: 'longa' | 'curta'
  olhos: string
  sinaisParticulares?: string
  sensibilidades: string[]
  tamanhoAdultoEsperado?: Porte
  municipio: Municipio
  instituicaoId: string
  situacao: Situacao
  castrado: boolean
  castracao?: { data?: string; motivoPendente?: string }
  vacinas: Vacina[]
  vermifugo: { ultima: string; proxima: string }
  doencas: string[]
  cuidadosEspeciais?: string
  deficiencias?: string
  comportamento: Comportamento
  historico: EventoHistorico[]
  interno: DadosInternos
  cadastradoEm: string
  adotadoEm?: string
}

export interface Instituicao {
  id: string
  nome: string
  tipo: 'abrigo' | 'ong' | 'protetor' | 'prefeitura'
  municipio: Municipio
  responsavel: string
  telefone: string
}

export type StatusPedido = 'novo' | 'em_analise' | 'aprovado' | 'recusado'

export interface PedidoAdocao {
  id: string
  protocolo: string
  caoId: string
  adotante: string
  municipio: Municipio
  moradia: 'casa' | 'apartamento'
  imovel: 'proprio' | 'alugado'
  temQuintal: boolean
  outrosAnimais: string
  motivo: string
  criadoEm: string
  status: StatusPedido
}

export type TipoDenuncia = 'agressao' | 'abandono' | 'acorrentado' | 'sem_agua_comida' | 'outro'
export type StatusDenuncia = 'recebida' | 'em_analise' | 'vistoria' | 'resolvida'

export interface Denuncia {
  id: string
  protocolo: string
  tipo: TipoDenuncia
  municipio: Municipio
  endereco: string
  referencia?: string
  descricao: string
  anonima: boolean
  denunciante?: string
  criadoEm: string
  status: StatusDenuncia
  historico: { data: string; status: StatusDenuncia; nota: string }[]
}

export type Papel = 'visitante' | 'adotante' | 'instituicao' | 'fiscal'
