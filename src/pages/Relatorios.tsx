import { useState } from 'react'
import { caes, relatorios } from '../data'
import { MUNICIPIOS } from '../domain/types'
import { statusVacinas } from '../lib/regras'
import { useDados } from '../lib/useDados'
import { Carregando, Mascote, Titulo } from '../components/visuais'

interface Barra { rotulo: string; valor: number; dica: string }

/** Barras verticais de uma série só (sem legenda: o título nomeia a série). Tooltip no hover/foco. */
function BarrasVerticais({ dados, titulo }: { dados: Barra[]; titulo: string }) {
  const max = Math.max(...dados.map((d) => d.valor), 1)
  const topo = Math.ceil(max / 5) * 5
  const [ativo, setAtivo] = useState<number | null>(null)
  return (
    <figure>
      <figcaption className="sr-only">{titulo}</figcaption>
      <div className="relative h-56">
        {[0, 0.5, 1].map((t) => (
          <div key={t} className="absolute right-0 left-8 border-t border-borda" style={{ bottom: `${t * 100}%` }}>
            <span className="absolute -top-2.5 -left-8 w-6 text-right text-xs font-semibold text-suave">{Math.round(topo * t)}</span>
          </div>
        ))}
        <div className="absolute inset-0 left-8 flex items-end gap-[2px]">
          {dados.map((d, i) => (
            <button key={d.rotulo} type="button" className="group relative flex h-full flex-1 items-end justify-center focus:outline-none"
              onMouseEnter={() => setAtivo(i)} onMouseLeave={() => setAtivo(null)} onFocus={() => setAtivo(i)} onBlur={() => setAtivo(null)}
              aria-label={`${d.rotulo}: ${d.dica}`}>
              <span className={`block w-full max-w-9 rounded-t-[4px] transition ${ativo === i ? 'bg-caramelo-esc' : 'bg-caramelo-vivo'}`}
                style={{ height: `${(d.valor / topo) * 100}%` }} />
              {ativo === i && (
                <span className="pointer-events-none absolute bottom-full z-10 mb-1 whitespace-nowrap rounded-lg bg-tinta px-2.5 py-1.5 text-xs font-bold text-white shadow-alto"
                  style={{ bottom: `${(d.valor / topo) * 100}%` }}>
                  {d.rotulo} · {d.dica}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-2 ml-8 flex gap-[2px]">
        {dados.map((d) => <span key={d.rotulo} className="flex-1 text-center text-xs font-semibold text-suave">{d.rotulo}</span>)}
      </div>
    </figure>
  )
}

function BarrasHorizontais({ dados }: { dados: Barra[] }) {
  const max = Math.max(...dados.map((d) => d.valor), 1)
  return (
    <ul className="flex flex-col gap-2">
      {dados.map((d) => (
        <li key={d.rotulo} className="grid grid-cols-[150px_1fr_36px] items-center gap-3 text-sm" title={`${d.rotulo}: ${d.dica}`}>
          <span className="truncate font-semibold">{d.rotulo}</span>
          <span className="h-3.5 rounded-r-[4px] bg-caramelo-vivo" style={{ width: `${Math.max((d.valor / max) * 100, 2)}%` }} />
          <span className="text-right font-bold text-suave">{d.valor}</span>
        </li>
      ))}
    </ul>
  )
}

function Medidor({ rotulo, parte, total }: { rotulo: string; parte: number; total: number }) {
  const pct = total ? Math.round((parte / total) * 100) : 0
  return (
    <div className="card p-5">
      <p className="text-sm font-bold text-suave">{rotulo}</p>
      <p className="font-logo text-4xl font-extrabold">{pct}%</p>
      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-borda" role="img" aria-label={`${parte} de ${total}`}>
        <div className="h-full rounded-full bg-verde" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1 text-xs font-semibold text-suave">{parte} de {total} cães sob cuidado</p>
    </div>
  )
}

export function Relatorios() {
  const { dados: lista } = useDados(() => caes.listar({ incluirIndisponiveis: true }), [])
  const { dados: hist } = useDados(() => relatorios.adocoesHistoricas(), [])
  const [tabela, setTabela] = useState(false)
  if (!lista || !hist) return <Carregando />

  const sobCuidado = lista.filter((c) => c.situacao !== 'adotado')
  const adocoes = [
    ...hist.map((h) => ({ data: h.data, municipio: h.municipio, dias: h.diasAteAdocao })),
    ...lista.filter((c) => c.adotadoEm).map((c) => ({
      data: c.adotadoEm!, municipio: c.municipio,
      dias: Math.round((new Date(c.adotadoEm!).getTime() - new Date(c.cadastradoEm).getTime()) / 86_400_000),
    })),
  ]
  const tempoMedio = Math.round(adocoes.reduce((s, a) => s + a.dias, 0) / adocoes.length)

  const agora = new Date()
  const meses: Barra[] = Array.from({ length: 12 }, (_, i) => {
    const m = new Date(agora.getFullYear(), agora.getMonth() - 11 + i, 1)
    const n = adocoes.filter((a) => { const d = new Date(a.data); return d.getMonth() === m.getMonth() && d.getFullYear() === m.getFullYear() }).length
    const rot = m.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')
    return { rotulo: rot, valor: n, dica: `${n} ${n === 1 ? 'adoção' : 'adoções'}` }
  })
  const porMunicipio: Barra[] = MUNICIPIOS.map((m) => {
    const n = adocoes.filter((a) => a.municipio === m).length
    return { rotulo: m, valor: n, dica: `${n} adoções` }
  }).sort((a, b) => b.valor - a.valor)

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Titulo kicker="Gestão pública" titulo="Relatórios da região" texto="Números consolidados dos 9 municípios para prefeituras, consórcio e instituições. Dados fictícios.">
        <Mascote pose="pulando" className="hidden h-28 w-auto md:block" alt="" />
      </Titulo>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="card p-5">
          <p className="text-sm font-bold text-suave">Cães cadastrados</p>
          <p className="font-logo text-4xl font-extrabold">{lista.length + hist.length}</p>
          <p className="text-xs font-semibold text-suave">{sobCuidado.length} sob cuidado hoje</p>
        </div>
        <div className="card p-5">
          <p className="text-sm font-bold text-suave">Tempo médio até a adoção</p>
          <p className="font-logo text-4xl font-extrabold">{tempoMedio} <span className="text-xl">dias</span></p>
          <p className="text-xs font-semibold text-suave">{adocoes.length} adoções no período</p>
        </div>
        <Medidor rotulo="Vacinas em dia" parte={sobCuidado.filter((c) => statusVacinas(c.vacinas) === 'em_dia').length} total={sobCuidado.length} />
        <Medidor rotulo="Castrados" parte={sobCuidado.filter((c) => c.castrado).length} total={sobCuidado.length} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <section className="card p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2 className="text-xl font-extrabold">Adoções por mês</h2>
            <button className="text-sm font-bold text-caramelo underline underline-offset-2" onClick={() => setTabela(!tabela)}>
              {tabela ? 'Ver gráfico' : 'Ver tabela'}
            </button>
          </div>
          {tabela ? (
            <table className="w-full text-left text-sm">
              <thead><tr className="border-b-2 border-borda text-suave"><th className="py-1.5">Mês</th><th className="py-1.5 text-right">Adoções</th></tr></thead>
              <tbody>{meses.map((m) => <tr key={m.rotulo} className="border-b border-borda"><td className="py-1.5 font-semibold">{m.rotulo}</td><td className="py-1.5 text-right font-bold">{m.valor}</td></tr>)}</tbody>
            </table>
          ) : <BarrasVerticais dados={meses} titulo="Adoções por mês, últimos 12 meses" />}
        </section>
        <section className="card p-6">
          <h2 className="mb-5 text-xl font-extrabold">Adoções por município</h2>
          <BarrasHorizontais dados={porMunicipio} />
        </section>
      </div>
    </div>
  )
}
