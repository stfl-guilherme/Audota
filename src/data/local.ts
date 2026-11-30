// Implementação LOCAL dos repositórios: guarda tudo no localStorage do navegador.
// Serve para a demonstração. Cada navegador tem a sua cópia dos dados.
import type { Cao, Denuncia, PedidoAdocao } from '../domain/types'
import { faixaIdade, gerarProtocolo } from '../lib/regras'
import type {
  CaesRepository, DenunciasRepository, InstituicoesRepository, PedidosRepository, RelatoriosRepository,
} from './repositories'
import { adocoesHistoricas, caesSeed, denunciasSeed, instituicoesSeed, pedidosSeed } from './seed'

const CHAVE = 'audota:v1'

interface Banco {
  caes: Cao[]
  pedidos: PedidoAdocao[]
  denuncias: Denuncia[]
}

const seed = (): Banco => structuredClone({ caes: caesSeed, pedidos: pedidosSeed, denuncias: denunciasSeed })

function ler(): Banco {
  try {
    const bruto = localStorage.getItem(CHAVE)
    if (bruto) return JSON.parse(bruto) as Banco
  } catch { /* storage indisponível ou corrompido: volta ao seed */ }
  return seed()
}

function gravar(b: Banco) {
  try { localStorage.setItem(CHAVE, JSON.stringify(b)) } catch { /* modo privado: segue só em memória */ }
  window.dispatchEvent(new Event('audota:dados'))
}

/** Simula a latência de uma API para a UI já nascer com estados de carregamento. */
const atraso = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 120))

export function restaurarDemonstracao() {
  gravar(seed())
}

export const caesLocal: CaesRepository = {
  async listar(f = {}) {
    const termo = f.busca?.trim().toLowerCase()
    const lista = ler().caes.filter((c) =>
      (f.incluirIndisponiveis || c.situacao === 'disponivel' || c.situacao === 'em_adocao') &&
      (!f.porte || c.porte === f.porte) &&
      (!f.idade || faixaIdade(c.nascimento) === f.idade) &&
      (!f.municipio || c.municipio === f.municipio) &&
      (!f.instituicaoId || c.instituicaoId === f.instituicaoId) &&
      (!termo || `${c.nome} ${c.racaProvavel} ${c.pelagem.cor} ${c.codigo}`.toLowerCase().includes(termo)))
    return atraso(lista)
  },
  async buscarPorCodigo(codigo) {
    return atraso(ler().caes.find((c) => c.codigo === codigo))
  },
  async atualizarSituacao(id, situacao, nota, responsavel) {
    const b = ler()
    const c = b.caes.find((x) => x.id === id)
    if (!c) return
    c.situacao = situacao
    const agora = new Date().toISOString()
    if (situacao === 'adotado') c.adotadoEm = agora
    c.historico.push({ data: agora, tipo: situacao === 'adotado' ? 'adocao' : 'entrada', descricao: nota, responsavel })
    gravar(b)
  },
}

export const instituicoesLocal: InstituicoesRepository = {
  async listar() { return atraso(instituicoesSeed) },
  async buscar(id) { return atraso(instituicoesSeed.find((i) => i.id === id)) },
}

export const pedidosLocal: PedidosRepository = {
  async listar(f = {}) {
    const b = ler()
    const ids = f.instituicaoId ? new Set(b.caes.filter((c) => c.instituicaoId === f.instituicaoId).map((c) => c.id)) : null
    return atraso(b.pedidos.filter((p) => !ids || ids.has(p.caoId)).sort((x, y) => y.criadoEm.localeCompare(x.criadoEm)))
  },
  async criar(novo) {
    const b = ler()
    const seq = 30 + b.pedidos.length + 1
    const pedido: PedidoAdocao = {
      ...novo, id: crypto.randomUUID(), protocolo: gerarProtocolo('ADO', seq), criadoEm: new Date().toISOString(), status: 'novo',
    }
    b.pedidos.push(pedido)
    const cao = b.caes.find((c) => c.id === novo.caoId)
    if (cao && cao.situacao === 'disponivel') cao.situacao = 'em_adocao'
    gravar(b)
    return atraso(pedido)
  },
  async decidir(id, status, responsavel) {
    const b = ler()
    const p = b.pedidos.find((x) => x.id === id)
    if (!p) return
    p.status = status
    const cao = b.caes.find((c) => c.id === p.caoId)
    if (cao) {
      const agora = new Date().toISOString()
      if (status === 'aprovado') {
        cao.situacao = 'adotado'
        cao.adotadoEm = agora
        cao.historico.push({ data: agora, tipo: 'adocao', descricao: `Adoção aprovada (${p.protocolo}) — retirada registrada`, responsavel })
        // Os outros pedidos para o mesmo cão são encerrados.
        b.pedidos.filter((o) => o.caoId === cao.id && o.id !== id && o.status !== 'recusado').forEach((o) => (o.status = 'recusado'))
      } else if (status === 'recusado') {
        const aindaHaPedidos = b.pedidos.some((o) => o.caoId === cao.id && o.id !== id && (o.status === 'novo' || o.status === 'em_analise'))
        if (!aindaHaPedidos && cao.situacao === 'em_adocao') cao.situacao = 'disponivel'
      }
    }
    gravar(b)
  },
}

export const denunciasLocal: DenunciasRepository = {
  async listar() {
    return atraso([...ler().denuncias].sort((x, y) => y.criadoEm.localeCompare(x.criadoEm)))
  },
  async criar(nova) {
    const b = ler()
    const agora = new Date().toISOString()
    const den: Denuncia = {
      ...nova, id: crypto.randomUUID(), protocolo: gerarProtocolo('DEN', 16 + b.denuncias.length - denunciasSeed.length + 1),
      criadoEm: agora, status: 'recebida', historico: [{ data: agora, status: 'recebida', nota: 'Denúncia registrada pelo app' }],
    }
    b.denuncias.push(den)
    gravar(b)
    return atraso(den)
  },
  async buscarPorProtocolo(protocolo) {
    const alvo = protocolo.trim().toUpperCase()
    return atraso(ler().denuncias.find((x) => x.protocolo === alvo))
  },
  async atualizarStatus(id, status, nota) {
    const b = ler()
    const den = b.denuncias.find((x) => x.id === id)
    if (!den) return
    den.status = status
    den.historico.push({ data: new Date().toISOString(), status, nota })
    gravar(b)
  },
}

export const relatoriosLocal: RelatoriosRepository = {
  async adocoesHistoricas() { return atraso(adocoesHistoricas) },
}
