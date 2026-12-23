import { Link } from 'react-router-dom'
import { ArrowRight, ShieldCheck, Siren } from 'lucide-react'
import { MODO, caes, relatorios } from '../data'
import { useDados, useMunicipios } from '../lib/useDados'
import { CaoCard } from '../components/CaoCard'
import { Logo } from '../components/Layout'
import { Mascote, MASCOTE_NOME, type Pose } from '../components/visuais'

const passos: { pose: Pose; titulo: string; texto: string }[] = [
  { pose: 'lupa', titulo: 'Encontre', texto: 'Veja os cães da região sem precisar de login. Filtre por porte, idade e cidade.' },
  { pose: 'prancheta', titulo: 'Conheça', texto: 'Cada cão tem uma ficha completa: saúde, vacinas, comportamento e história.' },
  { pose: 'coracao', titulo: 'Adote', texto: 'Faça o pedido pelo app. Quem cuida do cão analisa e combina a visita com você.' },
  { pose: 'selfie', titulo: 'Acompanhe', texto: 'Depois de 30 dias e de 6 meses, mande uma foto contando como ele está.' },
]

export function Home() {
  const { dados: lista } = useDados(() => caes.listar(), [])
  // No modo api os relatórios são só para ONG e fiscal; a Home conta os cães adotados no último
  // ano a partir da vitrine (informação pública).
  const { dados: historico } = useDados(async () => {
    if (MODO === 'local') return relatorios.adocoesHistoricas()
    const umAnoAtras = Date.now() - 365 * 86_400_000
    return (await caes.listar({ incluirIndisponiveis: true }))
      .filter((c) => c.adotadoEm && new Date(c.adotadoEm).getTime() > umAnoAtras)
  }, [])
  const disponiveis = lista ?? [] // disponíveis + em processo de adoção
  const MUNICIPIOS = useMunicipios() // no modo api, só os ativos (piloto: São João do Polêsine)

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden bg-ceu">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-14 md:grid-cols-[1.1fr_1fr] md:py-20">
          <div className="sobe flex flex-col gap-6">
            <p className="kicker">Adoção responsável na Quarta Colônia</p>
            <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
              Conheça antes de adotar.<br />
              <span className="text-caramelo">Adote com segurança.</span>
            </h1>
            <p className="max-w-xl text-lg font-medium text-suave">
              O <Logo /> é o "RH dos cães": cada cachorro para adoção tem uma ficha completa, para você saber exatamente quem está levando para casa.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to="/caes" className="btn-primario px-6 py-3.5 text-lg">Quero adotar <ArrowRight size={20} aria-hidden /></Link>
              <Link to="/denuncia" className="btn-secundario px-6 py-3.5 text-lg"><Siren size={20} aria-hidden /> Denunciar maus-tratos</Link>
            </div>
          </div>
          <div className="relative flex justify-center">
            <div className="absolute inset-x-8 bottom-4 top-10 rounded-[48px] bg-white/60" aria-hidden />
            <Mascote pose="acenando" className="sobe relative h-72 w-auto drop-shadow-xl sm:h-96" />
            <div className="sobe absolute top-6 right-0 hidden max-w-[13rem] sm:block rounded-2xl border-2 border-borda bg-white px-4 py-3 text-sm font-bold shadow-card sm:right-4">
              Oi! Eu sou o {MASCOTE_NOME}. Bora conhecer quem tá esperando por você?
            </div>
          </div>
        </div>
      </section>

      {/* NÚMEROS */}
      <section className="mx-auto -mt-8 max-w-6xl px-4">
        <div className="card relative grid grid-cols-2 divide-borda md:grid-cols-4 md:divide-x-2">
          {[
            { n: disponiveis.length, t: 'cães esperando um lar' },
            { n: MUNICIPIOS.length || '—', t: MUNICIPIOS.length === 1 ? 'município atendido' : 'municípios atendidos' },
            { n: historico?.length ?? '—', t: 'adoções no último ano' },
            { n: '100%', t: 'gratuito, sem fins lucrativos' },
          ].map((x) => (
            <div key={x.t} className="px-6 py-6 text-center">
              <p className="font-logo text-4xl font-extrabold text-caramelo">{x.n}</p>
              <p className="text-sm font-bold text-suave">{x.t}</p>
            </div>
          ))}
        </div>
      </section>

      {/* COMO FUNCIONA */}
      <section className="mx-auto max-w-6xl px-4 pt-20">
        <p className="kicker mb-2">Como funciona</p>
        <h2 className="mb-8 text-3xl font-extrabold tracking-tight sm:text-4xl">Do primeiro olhar ao "ele tá ótimo, olha a foto!"</h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {passos.map((p, i) => (
            <div key={p.titulo} className="card sobe flex flex-col items-start gap-3 p-6" style={{ animationDelay: `${i * 90}ms` }}>
              <Mascote pose={p.pose} className="h-32 w-auto self-center" alt="" />
              <p className="text-sm font-extrabold text-caramelo">Passo {i + 1}</p>
              <h3 className="text-xl font-extrabold">{p.titulo}</h3>
              <p className="text-suave">{p.texto}</p>
            </div>
          ))}
        </div>
      </section>

      {/* DESTAQUES */}
      <section className="mx-auto max-w-6xl px-4 pt-20">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="kicker mb-2">Esperando por você</p>
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Alguns dos nossos cães</h2>
          </div>
          <Link to="/caes" className="btn-secundario">Ver todos <ArrowRight size={18} aria-hidden /></Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {disponiveis.slice(0, 4).map((c) => <CaoCard key={c.id} cao={c} />)}
        </div>
      </section>

      {/* SEGURANÇA + DENÚNCIA */}
      <section className="mx-auto grid max-w-6xl gap-5 px-4 pt-20 md:grid-cols-2">
        <div className="card flex items-center gap-5 p-7">
          <Mascote pose="saude" className="h-36 w-auto shrink-0" alt="" />
          <div>
            <h3 className="flex items-center gap-2 text-2xl font-extrabold"><ShieldCheck className="text-verde" aria-hidden /> Segurança para os dois lados</h3>
            <p className="mt-2 text-suave">
              Para adotar, a pessoa verifica a identidade (gov.br ou CPF + selfie) e assina o termo de adoção responsável.
              Endereços e contatos ficam protegidos pela LGPD.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-5 rounded-3xl border-2 border-vermelho/30 bg-vermelho-claro p-7">
          <Mascote pose="alerta" className="h-36 w-auto shrink-0" alt="" />
          <div>
            <h3 className="text-2xl font-extrabold">Viu maus-tratos ou abandono?</h3>
            <p className="mt-2 text-suave">A denúncia vai direto para a fiscalização do município, pode ser anônima e gera um protocolo para acompanhar.</p>
            <Link to="/denuncia" className="btn-perigo mt-4">Fazer denúncia</Link>
          </div>
        </div>
      </section>

      {/* REGIÃO */}
      <section className="mx-auto max-w-6xl px-4 pt-20">
        <div className="rounded-3xl bg-verde px-7 py-10 text-white md:px-12">
          <p className="text-sm font-extrabold tracking-[0.18em] text-amarelo uppercase">Feito para a nossa região</p>
          <h2 className="mt-2 max-w-3xl text-3xl font-extrabold tracking-tight">Um só app para os 9 municípios da Quarta Colônia</h2>
          <p className="mt-3 max-w-3xl font-medium text-verde-claro">
            Abrigos, ONGs, protetores independentes e prefeituras usando o mesmo cadastro, e as denúncias chegando à fiscalização do município certo.
          </p>
          <ul className="mt-6 flex flex-wrap gap-2">
            {MUNICIPIOS.map((m) => (
              <li key={m}><Link to={`/caes?municipio=${encodeURIComponent(m)}`} className="pill bg-white/15 text-white hover:bg-white/25">{m}</Link></li>
            ))}
          </ul>
        </div>
      </section>
    </>
  )
}
