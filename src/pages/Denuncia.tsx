import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Check, ImagePlus, Phone, Search, ShieldAlert } from 'lucide-react'
import { MODO, denuncias } from '../data'
import { AcompanharDenunciaApi, DenunciaApi } from './DenunciaApi'
import { MUNICIPIOS, type Denuncia as TDenuncia, type Municipio, type TipoDenuncia } from '../domain/types'
import { ORDEM_DENUNCIA, STATUS_DENUNCIA, TIPO_DENUNCIA, fmtData } from '../lib/rotulos'
import { Mascote, Pill, Titulo } from '../components/visuais'

export function Denuncia() {
  // Sistema real: denúncia identificada, com login, foto e localização (DenunciaApi.tsx).
  return MODO === 'api' ? <DenunciaApi /> : <DenunciaDemonstracao />
}

/** Protótipo (modo local): denúncia anônima opcional, sem envio de arquivos. */
function DenunciaDemonstracao() {
  const [enviada, setEnviada] = useState<TDenuncia | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [fotos, setFotos] = useState<string[]>([])
  const [f, setF] = useState({
    tipo: 'abandono' as TipoDenuncia, municipio: 'São João do Polêsine' as Municipio, endereco: '', referencia: '',
    descricao: '', anonima: true, denunciante: '',
  })

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    const d = await denuncias.criar({
      tipo: f.tipo, municipio: f.municipio, endereco: f.endereco, referencia: f.referencia || undefined,
      descricao: f.descricao, anonima: f.anonima, denunciante: f.anonima ? undefined : f.denunciante,
    })
    setEnviada(d)
    setEnviando(false)
  }

  if (enviada) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="card flex flex-col items-center gap-4 px-6 py-10 text-center">
          <Mascote pose="saude" className="h-44 w-auto" />
          <h1 className="text-3xl font-extrabold">Denúncia registrada</h1>
          <p className="max-w-md text-suave">Ela foi encaminhada à fiscalização de <strong className="text-tinta">{enviada.municipio}</strong>. Guarde o protocolo para acompanhar o caso.</p>
          <p className="rounded-2xl bg-vermelho-claro px-6 py-3 font-mono text-2xl font-extrabold text-vermelho">{enviada.protocolo}</p>
          {enviada.anonima && <p className="text-sm font-semibold text-suave">Denúncia anônima: seu nome não foi registrado.</p>}
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link to={`/denuncia/acompanhar?p=${enviada.protocolo}`} className="btn-primario">Acompanhar caso</Link>
            <Link to="/" className="btn-secundario">Voltar ao início</Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Titulo kicker="Denúncia" titulo="Maus-tratos ou abandono"
        texto="A denúncia vai direto para a fiscalização do município, que analisa, faz a vistoria e, se for crime, aciona a polícia.">
        <Link to="/denuncia/acompanhar" className="btn-secundario"><Search size={18} aria-hidden /> Acompanhar protocolo</Link>
      </Titulo>

      <div className="mb-6 flex flex-col items-center gap-4 rounded-3xl border-2 border-vermelho bg-vermelho-claro p-5 sm:flex-row">
        <ShieldAlert size={36} className="shrink-0 text-vermelho" aria-hidden />
        <p className="flex-1 font-bold">O animal está em perigo agora? Não espere a análise: ligue.</p>
        <div className="flex gap-2">
          <a href="tel:190" className="btn-perigo"><Phone size={18} aria-hidden /> 190 Polícia</a>
          <a href="tel:181" className="btn-perigo"><Phone size={18} aria-hidden /> 181 Disque-denúncia</a>
        </div>
      </div>

      <form onSubmit={enviar} className="card grid gap-6 p-6 md:grid-cols-[1fr_220px] md:p-8">
        <div className="flex flex-col gap-6">
          <fieldset>
            <legend className="rotulo">O que está acontecendo?</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {(Object.keys(TIPO_DENUNCIA) as TipoDenuncia[]).map((t) => (
                <button type="button" key={t} aria-pressed={f.tipo === t} onClick={() => setF({ ...f, tipo: t })}
                  className={`rounded-xl border-2 px-3 py-3 text-left font-bold transition ${f.tipo === t ? 'border-vermelho bg-vermelho-claro text-vermelho' : 'border-borda bg-white hover:border-vermelho/40'}`}>
                  {TIPO_DENUNCIA[t]}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="rotulo" htmlFor="mun">Município</label>
              <select id="mun" className="campo" value={f.municipio} onChange={(e) => setF({ ...f, municipio: e.target.value as Municipio })}>
                {MUNICIPIOS.map((m) => <option key={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <label className="rotulo" htmlFor="end">Endereço ou localidade</label>
              <input id="end" required className="campo" placeholder="Rua, número ou linha/estrada" value={f.endereco} onChange={(e) => setF({ ...f, endereco: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="rotulo" htmlFor="ref">Ponto de referência (opcional)</label>
            <input id="ref" className="campo" placeholder="Ex.: ao lado do mercado, casa verde" value={f.referencia} onChange={(e) => setF({ ...f, referencia: e.target.value })} />
          </div>
          <div>
            <label className="rotulo" htmlFor="desc">Descreva o que você viu</label>
            <textarea id="desc" required minLength={10} rows={4} className="campo" value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} />
          </div>
          <div>
            <p className="rotulo">Fotos ou vídeos</p>
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-borda bg-creme px-4 py-4 font-bold text-suave hover:border-vermelho/40">
              <ImagePlus aria-hidden /> {fotos.length ? `${fotos.length} arquivo(s) anexado(s)` : 'Anexar fotos ou vídeos'}
              <input type="file" multiple accept="image/*,video/*" className="sr-only" onChange={(e) => setFotos(Array.from(e.target.files ?? []).map((x) => x.name))} />
            </label>
            <p className="mt-1 text-xs font-semibold text-suave">Na demonstração os arquivos não são enviados.</p>
          </div>
          <div className="rounded-2xl border-2 border-borda bg-creme p-4">
            <label className="flex cursor-pointer items-center gap-3 font-bold">
              <input type="checkbox" className="h-5 w-5 accent-caramelo" checked={f.anonima} onChange={(e) => setF({ ...f, anonima: e.target.checked })} />
              Fazer denúncia anônima
            </label>
            {!f.anonima && (
              <input className="campo mt-3" required placeholder="Seu nome" value={f.denunciante} onChange={(e) => setF({ ...f, denunciante: e.target.value })} />
            )}
          </div>
          <button type="submit" disabled={enviando} className="btn-perigo self-start px-8 text-lg">{enviando ? 'Enviando…' : 'Enviar denúncia'}</button>
        </div>
        <aside className="hidden flex-col items-center gap-3 text-center md:flex">
          <Mascote pose="alerta" className="h-52 w-auto" alt="" />
          <p className="text-sm font-semibold text-suave">Você recebe um número de protocolo para acompanhar o caso, mesmo se a denúncia for anônima.</p>
        </aside>
      </form>
    </div>
  )
}

export function AcompanharDenuncia() {
  return MODO === 'api' ? <AcompanharDenunciaApi /> : <AcompanharDenunciaDemonstracao />
}

function AcompanharDenunciaDemonstracao() {
  const [params, setParams] = useSearchParams()
  const [texto, setTexto] = useState(params.get('p') ?? '')
  const [res, setRes] = useState<TDenuncia | null | undefined>(undefined)

  async function buscar(p: string) {
    setParams(p ? { p } : {}, { replace: true })
    setRes((await denuncias.buscarPorProtocolo(p)) ?? null)
  }
  // busca automática quando chega com ?p= (ex.: depois de registrar a denúncia)
  useEffect(() => {
    const p = params.get('p')
    if (p) denuncias.buscarPorProtocolo(p).then((d) => setRes(d ?? null))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const idx = res ? ORDEM_DENUNCIA.indexOf(res.status) : -1

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Titulo kicker="Denúncia" titulo="Acompanhar protocolo" texto="Digite o número que você recebeu ao registrar a denúncia. Ex.: DEN-2026-0014" />
      <form onSubmit={(e) => { e.preventDefault(); buscar(texto) }} className="card mb-6 flex gap-3 p-4">
        <input className="campo font-mono uppercase" placeholder="DEN-2026-0000" value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Protocolo" />
        <button className="btn-primario" type="submit"><Search size={18} aria-hidden /> Buscar</button>
      </form>

      {res === null && <p className="card p-6 text-center font-bold text-suave">Nenhuma denúncia com esse protocolo.</p>}
      {res && (
        <div className="card p-6">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-mono text-sm font-bold text-suave">{res.protocolo}</p>
              <h2 className="text-2xl font-extrabold">{TIPO_DENUNCIA[res.tipo]} · {res.municipio}</h2>
            </div>
            <Pill className={STATUS_DENUNCIA[res.status].cls}>{STATUS_DENUNCIA[res.status].texto}</Pill>
          </div>
          <ol className="mb-8 grid grid-cols-4 gap-2">
            {ORDEM_DENUNCIA.map((s, i) => (
              <li key={s} className="flex flex-col items-center gap-2 text-center text-xs font-bold sm:text-sm">
                <span className={`grid h-9 w-9 place-items-center rounded-full ${i <= idx ? 'bg-verde text-white' : 'bg-borda text-suave'}`}>
                  {i <= idx ? <Check size={18} aria-hidden /> : i + 1}
                </span>
                <span className={i <= idx ? 'text-tinta' : 'text-suave'}>{STATUS_DENUNCIA[s].texto}</span>
              </li>
            ))}
          </ol>
          <ul className="flex flex-col gap-3">
            {[...res.historico].reverse().map((h, i) => (
              <li key={i} className="rounded-2xl bg-creme px-4 py-3">
                <p className="text-sm font-bold text-suave">{fmtData(h.data)} · {STATUS_DENUNCIA[h.status].texto}</p>
                <p className="font-semibold">{h.nota}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
