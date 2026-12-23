// Modelo de domínio do Audota. Espelha a ficha "RH do cão" do documento da ideia.
// É o contrato entre as telas e a camada de dados: o modo local (localStorage) e o modo api
// (Django, src/data/http.ts) devolvem estes mesmos tipos. Campos marcados como opcionais
// abaixo só existem no modo api (fotos reais, localização da denúncia, acompanhamento...).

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
  id?: string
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
  tipo: 'resgate' | 'entrada' | 'vacina' | 'vermifugo' | 'castracao' | 'tratamento' | 'situacao' | 'adocao' | 'devolucao' | 'acompanhamento'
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
  /** Todas as fotos (modo api). A principal também vem em `foto`. */
  fotos?: FotoCao[]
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
  /** Só vem para a instituição dona do cão. Na vitrine pública (modo api) não existe. */
  interno?: DadosInternos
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

export interface FotoCao {
  id: string
  arquivo: string
  posicao: string
  principal: boolean
}

// 'em_espera', 'cancelado' e 'concluido' existem só no fluxo real (modo api). Veja docs/05-fluxos.md.
export type StatusPedido = 'novo' | 'em_analise' | 'em_espera' | 'aprovado' | 'recusado' | 'cancelado' | 'concluido'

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
  // --- só no modo api
  motivoRecusa?: string
  decididoEm?: string | null
  concluidoEm?: string | null
  /** Dia em que a ONG entregou o cão à família; os marcos de acompanhamento contam daqui. */
  dataEntrega?: string | null
  /** Nome do membro da ONG que concluiu a adoção. */
  concluidoPor?: string | null
  /** Saiu de "em espera" e voltou para análise porque a adoção aprovada não se concretizou. */
  retornouDaEsperaEm?: string | null
  versaoTermoAceita?: string | null
  /** O Termo de Adoção mudou depois do aceite: a ONG só conclui depois do novo aceite do adotante. */
  termoDesatualizado?: boolean
  cao?: { codigo: string; nome: string; foto?: Cao['foto'] | null }
  /** Contato do adotante, visível só para a ONG. CPF sempre mascarado. */
  adotanteContato?: { nome: string; email: string; telefone: string; cpfMascarado: string }
}

export type TipoDenuncia = 'agressao' | 'abandono' | 'acorrentado' | 'sem_agua_comida' | 'outro'
// 'arquivada' (improcedente/falsa) existe só no fluxo real. Veja docs/01-decisoes.md T21.
export type StatusDenuncia = 'recebida' | 'em_analise' | 'vistoria' | 'resolvida' | 'arquivada'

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
  // --- só no modo api (denúncia nunca anônima, com foto e localização)
  latitude?: string
  longitude?: string
  /** URLs das fotos (servidas só para o denunciante e o fiscal). */
  fotos?: string[]
  /** Identidade do denunciante: vem SÓ para o fiscal, no detalhe, e o acesso fica registrado. */
  identidade?: { nome: string; email: string; telefone: string; cpf: string }
}

export type SituacaoMarco = 'aguardando' | 'pendente' | 'atrasado' | 'entregue'

/** Marco do acompanhamento pós-adoção (1º mês, 6º mês, 1 ano). Só no modo api. */
export interface MarcoAcompanhamento {
  id: string
  tipo: 'mes_1' | 'mes_6' | 'ano_1'
  tipoTexto: string
  previstoPara: string
  abreEm: string
  atrasaEm: string
  situacao: SituacaoMarco
  entregueEm: string | null
  relato: string
  adocao: {
    id: string
    protocolo: string
    concluidoEm: string
    adotante: string
    cao: { id: string; codigo: string; nome: string; foto?: Cao['foto'] | null }
  }
  midias: { id: string; tipo: 'imagem' | 'video'; url: string; tamanhoBytes: number }[]
}

/** Versões vigentes dos documentos aceitos (Termos, Privacidade, Termo de Adoção). */
export interface VersoesDocumentos {
  termosUso: string
  politicaPrivacidade: string
  termoAdocao: string
}

// 'cidadao' = pessoa com conta (adota e denuncia). No protótipo antigo se chamava 'adotante'.
export type Papel = 'visitante' | 'cidadao' | 'instituicao' | 'fiscal'
