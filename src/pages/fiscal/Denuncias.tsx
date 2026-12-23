import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, MapPin } from 'lucide-react'
import { MODO, denuncias } from '../../data'
import { MUNICIPIOS, type Municipio, type StatusDenuncia } from '../../domain/types'
import { ORDEM_DENUNCIA, STATUS_DENUNCIA, TIPO_DENUNCIA, fmtData } from '../../lib/rotulos'
import { useDados } from '../../lib/useDados'
import { Carregando, Mascote, Pill, Titulo, Vazio } from '../../components/visuais'

const NOTA_PADRAO: Record<StatusDenuncia, string> = {
  recebida: 'Denúncia reaberta',
  em_analise: 'Fiscalização analisando o caso',
  vistoria: 'Vistoria realizada no local',
  resolvida: 'Caso resolvido',
  arquivada: 'Denúncia arquivada',
}

export function DenunciasFiscal() {
  const { dados } = useDados(() => denuncias.listar(), [])
  const [mun, setMun] = useState<Municipio | ''>('')
  const [so, setSo] = useState<'abertas' | 'todas'>('abertas')

  if (!dados) return <Carregando />
  const lista = dados.filter((d) => (!mun || d.municipio === mun) && (so === 'todas' || (d.status !== 'resolvida' && d.status !== 'arquivada')))
  const contagem = ORDEM_DENUNCIA.map((s) => ({ s, n: dados.filter((d) => d.status === s).length }))

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Titulo kicker="Fiscalização" titulo="Denúncias recebidas" texto="Casos de maus-tratos e abandono enviados pela comunidade, por município. Atualize o andamento: quem denunciou acompanha pelo protocolo.">
        <Mascote pose="alerta" className="hidden h-28 w-auto md:block" alt="" />
      </Titulo>

      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        {contagem.map(({ s, n }) => (
          <div key={s} className="card p-5">
            <p className="font-logo text-4xl font-extrabold text-tinta">{n}</p>
            <Pill className={STATUS_DENUNCIA[s].cls}>{STATUS_DENUNCIA[s].texto}</Pill>
          </div>
        ))}
      </div>

      <div className="card mb-6 flex flex-wrap items-end gap-4 p-4">
        {/* No sistema real o fiscal só recebe as denúncias do próprio município: o filtro não se aplica. */}
        <div className={`min-w-56 flex-1 ${MODO === 'api' ? 'hidden' : ''}`}>
          <label className="rotulo" htmlFor="m">Município</label>
          <select id="m" className="campo" value={mun} onChange={(e) => setMun(e.target.value as Municipio | '')}>
            <option value="">Todos os 9 municípios</option>
            {MUNICIPIOS.map((m) => <option key={m}>{m}</option>)}
          </select>
        </div>
        <div className="flex gap-2">
          {(['abertas', 'todas'] as const).map((x) => (
            <button key={x} onClick={() => setSo(x)} aria-pressed={so === x}
              className={`rounded-xl border-2 px-4 py-2.5 font-bold ${so === x ? 'border-caramelo bg-caramelo-claro text-caramelo-esc' : 'border-borda bg-white'}`}>
              {x === 'abertas' ? 'Em aberto' : 'Todas'}
            </button>
          ))}
        </div>
      </div>

      {lista.length === 0 ? (
        <Vazio pose="pulando" titulo="Nenhuma denúncia em aberto" texto="Bom sinal! Troque o filtro para ver as resolvidas." />
      ) : (
        <ul className="flex flex-col gap-4">
          {lista.map((d) => (
            <li key={d.id} className={`card grid gap-4 p-5 md:grid-cols-[1fr_260px] ${d.status === 'recebida' ? 'border-vermelho/40' : ''}`}>
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-bold text-suave">{d.protocolo}</span>
                  <Pill className={STATUS_DENUNCIA[d.status].cls}>{STATUS_DENUNCIA[d.status].texto}</Pill>
                  <Pill className="bg-vermelho-claro text-vermelho">{TIPO_DENUNCIA[d.tipo]}</Pill>
                </div>
                <p className="flex items-center gap-1 font-extrabold"><MapPin size={16} aria-hidden /> {d.municipio} — {d.endereco}{d.referencia ? ` (${d.referencia})` : ''}</p>
                <p className="font-medium">{d.descricao}</p>
                <p className="text-sm font-semibold text-suave">Recebida em {fmtData(d.criadoEm)} · {MODO === 'api' ? 'Identidade de quem denunciou: só no detalhe (acesso registrado)' : d.anonima ? 'Anônima' : `Denunciante: ${d.denunciante}`}</p>
              </div>
              {MODO === 'api' ? (
                <div className="flex flex-col justify-center gap-2 rounded-2xl bg-creme p-4">
                  <Link to={`/fiscal/denuncias/${d.id}`} className="btn-primario">Abrir caso <ChevronRight size={18} aria-hidden /></Link>
                  <p className="text-xs font-semibold text-suave">Fotos, localização, dados de quem denunciou e atualização do andamento.</p>
                </div>
              ) : (
              <div className="flex flex-col gap-2 rounded-2xl bg-creme p-4">
                <label className="rotulo" htmlFor={`st-${d.id}`}>Atualizar andamento</label>
                <select id={`st-${d.id}`} className="campo" value={d.status}
                  onChange={(e) => { const s = e.target.value as StatusDenuncia; denuncias.atualizarStatus(d.id, s, NOTA_PADRAO[s]) }}>
                  {ORDEM_DENUNCIA.map((s) => <option key={s} value={s}>{STATUS_DENUNCIA[s].texto}</option>)}
                </select>
                <p className="text-xs font-semibold text-suave">Se for crime, a fiscalização aciona a polícia. Animal resgatado ganha ficha nova no sistema.</p>
              </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
