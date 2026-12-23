// Implementação HTTP dos repositórios: fala com a API Django em /api (modo api).
//
// Como funciona a autenticação (docs/01-decisoes.md T03/T04):
//  - Sessão do Django em cookie HttpOnly: o JavaScript NUNCA vê nem guarda token.
//  - Toda requisição que altera dados manda o cabeçalho X-CSRFToken com o valor do cookie
//    "csrftoken" (que o Django entrega em GET /api/auth/csrf/).
//  - Front e API na MESMA origem: no desenvolvimento o Vite faz proxy de /api; em produção,
//    um proxy reverso. Por isso as URLs são relativas e não há CORS.
//
// A API fala snake_case (padrão Python); as telas usam camelCase. As funções camelizar e
// snakear convertem as CHAVES automaticamente, nos dois sentidos.
import type {
  Cao, Denuncia, Instituicao, MarcoAcompanhamento, Municipio, PedidoAdocao, VersoesDocumentos,
} from '../domain/types'
import {
  ErroDados,
  type AcompanhamentosRepository, type AuthRepository, type CaesRepository, type Conta, type DenunciasRepository,
  type DocumentosRepository, type InstituicoesRepository, type MunicipiosRepository, type PedidosRepository,
  type RelatoriosRepository,
} from './repositories'

const BASE = '/api'

// ---------------------------------------------------------------- conversões

const paraCamel = (k: string) => k.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase())
const paraSnake = (k: string) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)

// Datas puras ("2026-12-22") viram meio-dia local ("2026-12-22T12:00:00"). Sem isso,
// new Date("2026-12-22") é meia-noite UTC = dia 21 às 21h no Brasil, e a tela mostraria o dia errado.
const DATA_PURA = /^\d{4}-\d{2}-\d{2}$/
const MARCA_MEIO_DIA = 'T12:00:00'

function camelizar(v: unknown, chave = ''): unknown {
  if (Array.isArray(v)) return v.map((x) => camelizar(x))
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => {
      const ck = paraCamel(k)
      return [ck, camelizar(x, ck)]
    }))
  }
  // As telas tratam ids como texto (como no modo local).
  if (typeof v === 'number' && (chave === 'id' || chave.endsWith('Id'))) return String(v)
  if (typeof v === 'string' && DATA_PURA.test(v)) return `${v}${MARCA_MEIO_DIA}`
  return v
}

function snakear(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(snakear)
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [paraSnake(k), snakear(x)]))
  }
  // Desfaz a conversão de datas puras feita em camelizar.
  if (typeof v === 'string' && v.endsWith(MARCA_MEIO_DIA) && DATA_PURA.test(v.slice(0, 10)) && v.length === 19) return v.slice(0, 10)
  return v
}

// ---------------------------------------------------------------- requisições

function lerCookie(nome: string): string | undefined {
  return document.cookie.split('; ').find((c) => c.startsWith(`${nome}=`))?.split('=')[1]
}

let pedidoCsrf: Promise<unknown> | null = null
async function garantirCsrf() {
  if (lerCookie('csrftoken')) return
  pedidoCsrf ??= fetch(`${BASE}/auth/csrf/`, { credentials: 'same-origin' })
  await pedidoCsrf
  pedidoCsrf = null
}

/** Junta as mensagens de validação do DRF ({campo: [msgs]}, aninhadas ou em listas) num mapa plano. */
function achatarErros(v: unknown, prefixo = '', saida: Record<string, string[]> = {}) {
  if (Array.isArray(v) && v.every((x) => typeof x === 'string')) {
    saida[prefixo || 'geral'] = v as string[]
  } else if (Array.isArray(v)) {
    v.forEach((x, i) => achatarErros(x, `${prefixo}[${i}]`, saida))
  } else if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v)) achatarErros(x, prefixo ? `${prefixo}.${paraCamel(k)}` : paraCamel(k), saida)
  } else if (typeof v === 'string') {
    saida[prefixo || 'geral'] = [v]
  }
  return saida
}

function erroDaResposta(status: number, json: unknown): ErroDados {
  const corpo = (json ?? {}) as Record<string, unknown>
  if (typeof corpo.detail === 'string') {
    return new ErroDados(corpo.detail, status, {}, typeof corpo.codigo === 'string' ? corpo.codigo : undefined)
  }
  const campos = achatarErros(corpo)
  const primeira = Object.values(campos)[0]?.[0]
  const padrao = status >= 500 ? 'O servidor teve um problema. Tente de novo em instantes.' : 'Confira os dados informados.'
  return new ErroDados(primeira ?? padrao, status, campos)
}

/** Avisa as telas (useDados) que algo mudou, para recarregarem as listas. */
const avisarMudanca = () => window.dispatchEvent(new Event('audota:dados'))

async function req<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  let body: BodyInit | undefined
  if (metodo !== 'GET') {
    await garantirCsrf()
    headers['X-CSRFToken'] = lerCookie('csrftoken') ?? ''
  }
  if (corpo instanceof FormData) {
    body = corpo // o navegador define o Content-Type multipart com o boundary
  } else if (corpo !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(snakear(corpo))
  }
  let r: Response
  try {
    r = await fetch(`${BASE}${caminho}`, { method: metodo, headers, body, credentials: 'same-origin' })
  } catch {
    throw new ErroDados('Sem conexão com o servidor. Verifique a internet e tente de novo.')
  }
  if (r.status === 204) return undefined as T
  const json = await r.json().catch(() => null)
  if (!r.ok) throw erroDaResposta(r.status, json)
  return camelizar(json) as T
}

const get = <T,>(caminho: string) => req<T>('GET', caminho)
async function mudar<T>(metodo: 'POST' | 'PATCH' | 'DELETE', caminho: string, corpo?: unknown): Promise<T> {
  const r = await req<T>(metodo, caminho, corpo)
  avisarMudanca()
  return r
}

/** GET que devolve undefined quando o recurso não existe ou não é acessível (404/403). */
async function getOpcional<T>(caminho: string): Promise<T | undefined> {
  try {
    return await get<T>(caminho)
  } catch (e) {
    if (e instanceof ErroDados && (e.status === 404 || e.status === 403)) return undefined
    throw e
  }
}

function query(params: Record<string, string | undefined>) {
  const q = new URLSearchParams(Object.entries(params).filter((x): x is [string, string] => Boolean(x[1])))
  const s = q.toString()
  return s ? `?${s}` : ''
}

// ---------------------------------------------------------------- repositórios

export const caesHttp: CaesRepository = {
  listar(f = {}) {
    return get<Cao[]>(`/caes/${query({
      porte: f.porte, idade: f.idade, municipio: f.municipio, busca: f.busca, instituicao: f.instituicaoId,
      incluir_indisponiveis: f.incluirIndisponiveis ? '1' : undefined,
    })}`)
  },
  buscarPorCodigo(codigo) {
    return getOpcional<Cao>(`/caes/${encodeURIComponent(codigo)}/`)
  },
  async atualizarSituacao(id, situacao) {
    await mudar('PATCH', `/instituicao/caes/${id}/`, { situacao })
  },
  listarDaInstituicao() {
    return get<Cao[]>('/instituicao/caes/')
  },
  async buscarDaInstituicao(codigo) {
    const lista = await getOpcional<Cao[]>(`/instituicao/caes/${query({ codigo })}`)
    return lista?.[0]
  },
  salvar(dados, id) {
    return id ? mudar<Cao>('PATCH', `/instituicao/caes/${id}/`, dados) : mudar<Cao>('POST', '/instituicao/caes/', dados)
  },
  async enviarFoto(caoId, arquivo, posicao, principal) {
    const fd = new FormData()
    fd.append('arquivo', arquivo)
    fd.append('posicao', posicao)
    fd.append('principal', principal ? 'true' : 'false')
    await mudar('POST', `/instituicao/caes/${caoId}/fotos/`, fd)
  },
  async removerFoto(fotoId) {
    await mudar('DELETE', `/instituicao/fotos/${fotoId}/`)
  },
  async tornarFotoPrincipal(fotoId) {
    await mudar('PATCH', `/instituicao/fotos/${fotoId}/`, { principal: true })
  },
}

export const instituicoesHttp: InstituicoesRepository = {
  listar: () => get<Instituicao[]>('/instituicoes/'),
  buscar: (id) => getOpcional<Instituicao>(`/instituicoes/${id}/`),
}

const ACAO_PEDIDO = { em_analise: 'analisar', aprovado: 'aprovar', recusado: 'recusar' } as const

export const pedidosHttp: PedidosRepository = {
  listar: () => get<PedidoAdocao[]>('/pedidos/'),
  criar({ caoId, municipio, moradia, imovel, temQuintal, outrosAnimais, motivo, aceiteTermoAdocao, aceitePoliticaPrivacidade }) {
    return mudar<PedidoAdocao>('POST', '/pedidos/', {
      caoId, municipio, moradia, imovel, temQuintal, outrosAnimais, motivo, aceiteTermoAdocao, aceitePoliticaPrivacidade,
    })
  },
  async decidir(id, status, _responsavel, motivo) {
    const acao = ACAO_PEDIDO[status as keyof typeof ACAO_PEDIDO]
    if (!acao) throw new ErroDados('Ação não permitida.')
    await mudar('POST', `/pedidos/${id}/${acao}/`, acao === 'recusar' ? { motivo: motivo ?? '' } : {})
  },
  async cancelar(id) {
    await mudar('POST', `/pedidos/${id}/cancelar/`, {})
  },
  async concluir(id, dataEntrega) {
    await mudar('POST', `/pedidos/${id}/concluir/`, { dataEntrega })
  },
  async aceitarTermo(id, versaoTermo) {
    await mudar('POST', `/pedidos/${id}/aceitar-termo/`, { aceiteTermoAdocao: versaoTermo })
  },
}

/** A API manda `denunciante` (objeto) só para o fiscal; na tela isso vira `identidade`. Nunca é anônima. */
function adaptarDenuncia(d: Denuncia & { denunciante?: unknown }): Denuncia {
  const { denunciante, ...resto } = d
  return { ...resto, anonima: false, identidade: denunciante as Denuncia['identidade'] }
}

export const denunciasHttp: DenunciasRepository = {
  async listar() {
    return (await get<Denuncia[]>('/denuncias/')).map(adaptarDenuncia)
  },
  async criar(n) {
    const fd = new FormData()
    const campos: Record<string, string | undefined> = {
      tipo: n.tipo, municipio: n.municipio, endereco: n.endereco, referencia: n.referencia,
      latitude: n.latitude, longitude: n.longitude, descricao: n.descricao,
    }
    for (const [k, v] of Object.entries(campos)) if (v !== undefined) fd.append(k, v)
    for (const f of n.arquivos ?? []) fd.append('fotos', f)
    return adaptarDenuncia(await mudar<Denuncia>('POST', '/denuncias/', fd))
  },
  async buscarPorProtocolo(protocolo) {
    const lista = await get<Denuncia[]>(`/denuncias/${query({ protocolo: protocolo.trim().toUpperCase() })}`)
    return lista[0] ? adaptarDenuncia(lista[0]) : undefined
  },
  async atualizarStatus(id, status, nota) {
    await mudar('POST', `/denuncias/${id}/status/`, { status, nota })
  },
  async detalhar(id) {
    const d = await getOpcional<Denuncia>(`/denuncias/${id}/`)
    return d && adaptarDenuncia(d)
  },
}

export const relatoriosHttp: RelatoriosRepository = {
  adocoesHistoricas: () => get('/relatorios/adocoes/'),
}

export const acompanhamentosHttp: AcompanhamentosRepository = {
  listar: (f = {}) => get<MarcoAcompanhamento[]>(`/acompanhamentos/${query({ situacao: f.situacao })}`),
  async entregar(id, relato, arquivos) {
    const fd = new FormData()
    fd.append('relato', relato)
    for (const a of arquivos) fd.append('arquivos', a)
    await mudar('POST', `/acompanhamentos/${id}/entregar/`, fd)
  },
}

export const municipiosHttp: MunicipiosRepository = {
  async ativos() {
    return (await get<{ nome: Municipio }[]>('/municipios/')).map((m) => m.nome)
  },
}

let versoesCache: Promise<VersoesDocumentos> | null = null
export const documentosHttp: DocumentosRepository = {
  versoes() {
    versoesCache ??= get<VersoesDocumentos>('/documentos/').catch((e) => { versoesCache = null; throw e })
    return versoesCache
  },
}

const detalhe = (r: { detail: string }) => r.detail

export const authHttp: AuthRepository = {
  async eu() {
    try {
      return await get<Conta>('/auth/eu/')
    } catch (e) {
      if (e instanceof ErroDados && (e.status === 401 || e.status === 403)) return null
      throw e
    }
  },
  entrar: (email, senha) => mudar<Conta>('POST', '/auth/login/', { email, senha }),
  async sair() {
    await mudar('POST', '/auth/logout/', {})
  },
  cadastrar: async (dados) => detalhe(await req('POST', '/auth/cadastro/', dados)),
  confirmarEmail: async (token) => detalhe(await req('POST', '/auth/confirmar-email/', { token })),
  reenviarConfirmacao: async (email) => detalhe(await req('POST', '/auth/reenviar-confirmacao/', { email })),
  esqueciSenha: async (email) => detalhe(await req('POST', '/auth/senha/esqueci/', { email })),
  redefinirSenha: async (uid, token, senha) => detalhe(await req('POST', '/auth/senha/redefinir/', { uid, token, senha })),
}
