import { Link } from 'react-router-dom'
import { AlertTriangle, Bell, ChevronRight, Inbox, PawPrint, Syringe } from 'lucide-react'
import { useSessao } from '../../auth/sessao'
import { caes, pedidos } from '../../data'
import { gerarAlertas, statusVacinas, type Alerta } from '../../lib/regras'
import { SITUACAO, VACINAS } from '../../lib/rotulos'
import { useDados } from '../../lib/useDados'
import { Carregando, Mascote, Pill, RetratoCao } from '../../components/visuais'

const ICONE_ALERTA: Record<Alerta['tipo'], typeof Bell> = {
  vacina_atrasada: Syringe, vacina_proxima: Syringe, vermifugo: AlertTriangle, castracao: PawPrint, pedido_novo: Inbox, pos_adocao: Bell,
}

export function PainelInstituicao() {
  const { sessao } = useSessao()
  const instituicaoId = sessao.instituicaoId!
  const { dados: lista } = useDados(() => caes.listar({ instituicaoId, incluirIndisponiveis: true }), [instituicaoId])
  const { dados: peds } = useDados(() => pedidos.listar({ instituicaoId }), [instituicaoId])

  if (!lista || !peds) return <Carregando />

  const novos = peds.filter((p) => p.status === 'novo')
  const alertas = gerarAlertas(lista, novos)
  const kpis = [
    { n: lista.filter((c) => c.situacao !== 'adotado').length, t: 'cães sob cuidado' },
    { n: lista.filter((c) => c.situacao === 'disponivel').length, t: 'disponíveis' },
    { n: novos.length, t: 'pedidos novos', destaque: novos.length > 0 },
    { n: alertas.filter((a) => a.gravidade === 'alta').length, t: 'alertas urgentes', perigo: true },
  ]

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-8 flex items-center gap-5 rounded-3xl bg-ceu px-6 py-5">
        <Mascote pose="prancheta" className="h-28 w-auto" alt="" />
        <div>
          <p className="kicker">Painel da instituição</p>
          <h1 className="text-3xl font-extrabold">Olá, {sessao.nome.split(' ')[0]}!</h1>
          <p className="font-semibold text-suave">{sessao.detalhe}</p>
        </div>
      </div>

      <div className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.t} className={`card p-5 ${k.perigo && k.n > 0 ? 'border-vermelho/40 bg-vermelho-claro' : k.destaque ? 'border-caramelo/40 bg-caramelo-claro' : ''}`}>
            <p className={`font-logo text-4xl font-extrabold ${k.perigo && k.n > 0 ? 'text-vermelho' : 'text-caramelo'}`}>{k.n}</p>
            <p className="text-sm font-bold text-suave">{k.t}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.3fr]">
        <section className="card p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-xl font-extrabold"><Bell size={20} aria-hidden /> Alertas automáticos</h2>
            <span className="pill bg-creme text-suave">{alertas.length}</span>
          </div>
          {alertas.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-6 text-center">
              <Mascote pose="pulando" className="h-28 w-auto" alt="" />
              <p className="font-bold">Tudo em dia por aqui!</p>
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {alertas.map((a, i) => {
                const Icone = ICONE_ALERTA[a.tipo]
                const cao = lista.find((c) => c.id === a.caoId)
                const destino = a.tipo === 'pedido_novo' ? '/instituicao/pedidos' : cao ? `/caes/${cao.codigo}` : '#'
                return (
                  <li key={i}>
                    <Link to={destino} className={`flex items-center gap-3 rounded-2xl px-4 py-3 font-semibold transition hover:brightness-95 ${a.gravidade === 'alta' ? 'bg-vermelho-claro' : 'bg-amarelo-claro'}`}>
                      <Icone size={18} className={`shrink-0 ${a.gravidade === 'alta' ? 'text-vermelho' : 'text-caramelo-esc'}`} aria-hidden />
                      <span className="flex-1 text-sm">{a.texto}</span>
                      <ChevronRight size={16} className="text-suave" aria-hidden />
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section className="card p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-extrabold">Cães da instituição</h2>
            <button className="btn-primario py-2 text-sm" disabled title="Fora do escopo da demonstração">+ Cadastrar cão</button>
          </div>
          <ul className="flex flex-col divide-y-2 divide-borda">
            {lista.map((c) => {
              const v = VACINAS[statusVacinas(c.vacinas)]
              return (
                <li key={c.id}>
                  <Link to={`/caes/${c.codigo}`} className="flex items-center gap-3 py-3 hover:bg-creme">
                    <RetratoCao cao={c} className="h-12 w-12 shrink-0 rounded-xl" />
                    <div className="min-w-0 flex-1">
                      <p className="font-extrabold">{c.nome} <span className="font-mono text-xs font-bold text-suave">{c.codigo}</span></p>
                      <p className="truncate text-sm text-suave">{c.interno.baia !== '—' ? `Baia ${c.interno.baia} · ` : ''}{c.racaProvavel}</p>
                    </div>
                    <div className="hidden flex-col items-end gap-1 sm:flex">
                      <Pill className={SITUACAO[c.situacao].cls}>{SITUACAO[c.situacao].texto}</Pill>
                      {c.situacao !== 'adotado' && <Pill className={v.cls}>{v.texto}</Pill>}
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      </div>
    </div>
  )
}
