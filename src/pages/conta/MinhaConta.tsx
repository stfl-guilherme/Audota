// Área do cidadão (modo api): dados da conta, pedidos de adoção, acompanhamento pós-adoção e denúncias.
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Heart, Siren } from 'lucide-react'
import { auth, documentos, pedidos } from '../../data'
import type { PedidoAdocao } from '../../domain/types'
import { TERMO_ADOCAO } from '../../lib/documentos'
import { formatarTelefone } from '../../lib/cpf'
import { PEDIDO, fmtData, mensagemDeErro } from '../../lib/rotulos'
import { useDados } from '../../lib/useDados'
import { Alerta, SoModoApi } from '../../components/formulario'
import { Carregando, Mascote, Pill, RetratoCao, Titulo } from '../../components/visuais'
import { MeusAcompanhamentos } from './MeusAcompanhamentos'

export function MinhaConta() {
  return <SoModoApi><MinhaContaInterna /></SoModoApi>
}

function MinhaContaInterna() {
  const { dados: conta } = useDados(() => auth.eu(), [])
  const { dados: lista, erro } = useDados(() => pedidos.listar(), [])

  if (!conta || !lista) return erro ? <div className="mx-auto max-w-xl px-4 py-16"><Alerta>{mensagemDeErro(erro)}</Alerta></div> : <Carregando />

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <Titulo kicker="Minha conta" titulo={`Olá, ${conta.nome.split(' ')[0]}!`}
        texto="Acompanhe seus pedidos de adoção, envie as fotos do seu cão e veja o andamento das suas denúncias.">
        <Mascote pose="selfie" className="hidden h-28 w-auto md:block" alt="" />
      </Titulo>

      <section className="card mb-6 grid gap-4 p-6 sm:grid-cols-4">
        <Dado rotulo="E-mail">{conta.email}</Dado>
        <Dado rotulo="Telefone">{formatarTelefone(conta.telefone)}</Dado>
        <Dado rotulo="CPF">{conta.cpfMascarado}</Dado>
        <Dado rotulo="Verificação">{conta.nivelVerificacao === 'nenhum' ? 'Pendente' : 'E-mail, CPF e telefone'}</Dado>
      </section>

      <MeusAcompanhamentos />

      <section className="mb-8">
        <h2 className="mb-4 flex items-center gap-2 text-2xl font-extrabold"><Heart className="text-caramelo" aria-hidden /> Meus pedidos de adoção</h2>
        {lista.length === 0 ? (
          <div className="card flex flex-wrap items-center justify-between gap-4 p-6">
            <p className="font-semibold text-suave">Você ainda não fez nenhum pedido.</p>
            <Link to="/caes" className="btn-primario">Conhecer os cães</Link>
          </div>
        ) : (
          <ul className="flex flex-col gap-4">{lista.map((p) => <ItemPedido key={p.id} p={p} />)}</ul>
        )}
      </section>

      <section className="card flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-extrabold"><Siren className="text-vermelho" aria-hidden /> Minhas denúncias</h2>
          <p className="text-suave">Veja o andamento das denúncias que você fez.</p>
        </div>
        <div className="flex gap-2">
          <Link to="/denuncia/acompanhar" className="btn-secundario">Acompanhar</Link>
          <Link to="/denuncia" className="btn-perigo">Nova denúncia</Link>
        </div>
      </section>
    </div>
  )
}

function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-extrabold tracking-wider text-suave uppercase">{rotulo}</p>
      <p className="truncate font-bold">{children}</p>
    </div>
  )
}

function ItemPedido({ p }: { p: PedidoAdocao }) {
  const [vendoTermo, setVendoTermo] = useState(false)
  const [aceite, setAceite] = useState(false)
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const aberto = p.status === 'novo' || p.status === 'em_analise' || p.status === 'em_espera' || p.status === 'aprovado'

  async function rodar(acao: () => Promise<void>) {
    setOcupado(true); setErro('')
    try { await acao() } catch (e) { setErro(mensagemDeErro(e)) } finally { setOcupado(false) }
  }

  return (
    <li className={`card p-5 ${p.status === 'aprovado' ? 'border-verde/50' : ''}`}>
      <div className="grid gap-4 md:grid-cols-[auto_1fr_auto] md:items-center">
        {p.cao && <RetratoCao cao={{ nome: p.cao.nome, foto: p.cao.foto ?? undefined, pelagem: { cor: '', corHex: '#D98A3A', tipo: 'curta', queda: 'pouca' }, orelhas: 'caidas' }} className="h-20 w-20 rounded-2xl" />}
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Link to={`/caes/${p.cao?.codigo}`} className="font-logo text-2xl font-extrabold hover:text-caramelo">{p.cao?.nome}</Link>
            <Pill className={PEDIDO[p.status].cls}>{PEDIDO[p.status].texto}</Pill>
          </div>
          <p className="text-sm font-semibold text-suave">{p.protocolo} · enviado em {fmtData(p.criadoEm)}{p.status === 'concluido' ? ` · entregue em ${fmtData(p.dataEntrega ?? p.concluidoEm ?? undefined)}` : ''}</p>
          {p.status === 'recusado' && p.motivoRecusa && <p className="mt-1 text-sm font-semibold">Motivo: {p.motivoRecusa}</p>}
          {p.status === 'em_espera' && <p className="mt-1 font-bold text-suave">Em espera: há outro pedido em andamento para este cão.</p>}
          {p.status === 'aprovado' && <p className="mt-1 font-bold text-verde">Aprovado! Combine a retirada com a instituição. Ela registra a entrega no Audota e o acompanhamento começa a contar desse dia.</p>}
          {p.termoDesatualizado && (
            <p className="mt-1 font-bold text-caramelo-esc">O Termo de Adoção foi atualizado. Aceite a versão atual para a adoção poder ser concluída.</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {p.termoDesatualizado && !vendoTermo && <button className="btn-primario" onClick={() => setVendoTermo(true)}>Ler o termo atualizado</button>}
          {aberto && (
            <button className="btn-secundario text-vermelho" disabled={ocupado} onClick={() => rodar(() => pedidos.cancelar(p.id))}>Desistir</button>
          )}
        </div>
      </div>
      {vendoTermo && p.termoDesatualizado && (
        <div className="mt-4 rounded-2xl border-2 border-caramelo/40 bg-caramelo-claro/50 p-5">
          <p className="mb-2 font-extrabold">Termo de Adoção Responsável (versão atual)</p>
          <ul className="mb-4 flex list-disc flex-col gap-1.5 pl-5 text-sm font-medium">{TERMO_ADOCAO.map((t) => <li key={t}>{t}</li>)}</ul>
          <label className="flex cursor-pointer items-start gap-3 font-bold">
            <input type="checkbox" className="mt-1 h-5 w-5 accent-caramelo" checked={aceite} onChange={(e) => setAceite(e.target.checked)} />
            Li e aceito a versão atual do Termo de Adoção, inclusive o envio de fotos ou vídeos em 1 mês, 6 meses e 1 ano.
          </label>
          <div className="mt-4 flex gap-2">
            <button className="btn-primario" disabled={!aceite || ocupado}
              onClick={() => rodar(async () => { await pedidos.aceitarTermo(p.id, (await documentos.versoes()).termoAdocao); setVendoTermo(false) })}>
              Aceitar termo
            </button>
            <button className="btn-secundario" onClick={() => setVendoTermo(false)}>Agora não</button>
          </div>
        </div>
      )}
      {erro && <div className="mt-3"><Alerta>{erro}</Alerta></div>}
    </li>
  )
}
