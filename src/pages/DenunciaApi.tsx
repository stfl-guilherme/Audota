// Denúncia no sistema real (modo api). Regras do cliente: nunca anônima, exige login, foto e localização.
// A identidade de quem denuncia só aparece para a fiscalização (nunca para a ONG nem para o denunciado).
import { useState, type FormEvent } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { Check, ImagePlus, LocateFixed, LogIn, Phone, Search, ShieldAlert, UserPlus } from 'lucide-react'
import { useSessao } from '../auth/sessao'
import { denuncias } from '../data'
import type { Denuncia as TDenuncia, Municipio, TipoDenuncia } from '../domain/types'
import { ORDEM_DENUNCIA, STATUS_DENUNCIA, TIPO_DENUNCIA, fmtData, mensagemDeErro } from '../lib/rotulos'
import { useDados, useMunicipios } from '../lib/useDados'
import { Alerta, ErroCampo } from '../components/formulario'
import { Carregando, Mascote, Pill, Titulo } from '../components/visuais'
import { ErroDados } from '../data'

const LIMITE_FOTO_MB = 10
const MAX_FOTOS = 5

function AvisoEmergencia() {
  return (
    <div className="mb-6 flex flex-col items-center gap-4 rounded-3xl border-2 border-vermelho bg-vermelho-claro p-5 sm:flex-row">
      <ShieldAlert size={36} className="shrink-0 text-vermelho" aria-hidden />
      <p className="flex-1 font-bold">O animal está em perigo agora? Não espere a análise: ligue.</p>
      <div className="flex gap-2">
        <a href="tel:190" className="btn-perigo"><Phone size={18} aria-hidden /> 190 Polícia</a>
        <a href="tel:181" className="btn-perigo"><Phone size={18} aria-hidden /> 181 Disque-denúncia</a>
      </div>
    </div>
  )
}

export function DenunciaApi() {
  const { sessao, carregando } = useSessao()
  const { pathname } = useLocation()
  const municipios = useMunicipios()
  const [enviada, setEnviada] = useState<TDenuncia | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [erros, setErros] = useState<Record<string, string[]>>({})
  const [fotos, setFotos] = useState<File[]>([])
  const [localizando, setLocalizando] = useState(false)
  const [f, setF] = useState({
    tipo: 'abandono' as TipoDenuncia, municipio: '' as Municipio | '', endereco: '', referencia: '', descricao: '',
    latitude: '', longitude: '',
  })

  if (carregando) return <Carregando />

  const municipio = f.municipio || municipios[0] || ''

  function escolherFotos(lista: File[]) {
    const grande = lista.find((x) => x.size > LIMITE_FOTO_MB * 1024 * 1024)
    if (grande) return setErro(`"${grande.name}" passa de ${LIMITE_FOTO_MB} MB.`)
    if (lista.length > MAX_FOTOS) return setErro(`Envie no máximo ${MAX_FOTOS} fotos.`)
    setErro('')
    setFotos(lista)
  }

  function usarMinhaLocalizacao() {
    if (!navigator.geolocation) return setErro('Seu navegador não informa a localização. Preencha latitude e longitude.')
    setLocalizando(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setF((x) => ({ ...x, latitude: pos.coords.latitude.toFixed(6), longitude: pos.coords.longitude.toFixed(6) }))
        setLocalizando(false)
      },
      () => {
        setErro('Não conseguimos sua localização. Permita o acesso no navegador ou preencha os campos.')
        setLocalizando(false)
      },
      { enableHighAccuracy: true, timeout: 15000 },
    )
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!fotos.length) return setErro('Anexe pelo menos uma foto.')
    if (!f.latitude || !f.longitude) return setErro('Informe a localização (botão "Usar minha localização" ou os campos).')
    setEnviando(true); setErro(''); setErros({})
    try {
      setEnviada(await denuncias.criar({
        tipo: f.tipo, municipio: municipio as Municipio, endereco: f.endereco, referencia: f.referencia,
        descricao: f.descricao, latitude: f.latitude, longitude: f.longitude, anonima: false, arquivos: fotos,
      }))
    } catch (err) {
      if (err instanceof ErroDados) setErros(err.campos)
      setErro(mensagemDeErro(err))
    } finally {
      setEnviando(false)
    }
  }

  if (enviada) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="card flex flex-col items-center gap-4 px-6 py-10 text-center">
          <Mascote pose="saude" className="h-44 w-auto" />
          <h1 className="text-3xl font-extrabold">Denúncia registrada</h1>
          <p className="max-w-md text-suave">Ela foi encaminhada à fiscalização de <strong className="text-tinta">{enviada.municipio}</strong>. Você recebe um e-mail a cada atualização.</p>
          <p className="rounded-2xl bg-vermelho-claro px-6 py-3 font-mono text-2xl font-extrabold text-vermelho">{enviada.protocolo}</p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link to={`/denuncia/acompanhar?p=${enviada.protocolo}`} className="btn-primario">Acompanhar caso</Link>
            <Link to="/" className="btn-secundario">Voltar ao início</Link>
          </div>
        </div>
      </div>
    )
  }

  const precisaLogin = sessao.papel !== 'cidadao' || !sessao.verificado

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Titulo kicker="Denúncia" titulo="Maus-tratos ou abandono"
        texto="A denúncia vai direto para a fiscalização do município, que analisa, faz a vistoria e, se for crime, aciona a polícia.">
        <Link to="/denuncia/acompanhar" className="btn-secundario"><Search size={18} aria-hidden /> Minhas denúncias</Link>
      </Titulo>
      <AvisoEmergencia />

      {precisaLogin ? (
        <div className="card grid items-center gap-6 p-8 md:grid-cols-[auto_1fr]">
          <Mascote pose="alerta" className="mx-auto h-44 w-auto" />
          <div>
            <h2 className="text-2xl font-extrabold">Entre para denunciar</h2>
            <p className="mt-2 text-suave">
              Para evitar denúncias falsas, toda denúncia é feita por uma conta de cidadão verificada. <strong className="text-tinta">Seus dados ficam visíveis só para a fiscalização da prefeitura</strong>: a pessoa denunciada e a ONG não ficam sabendo quem denunciou.
            </p>
            {sessao.papel === 'visitante' && (
              <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                <Link className="btn-primario" to={`/entrar?proximo=${encodeURIComponent(pathname)}`}><LogIn size={20} aria-hidden /> Entrar</Link>
                <Link className="btn-secundario" to="/cadastro"><UserPlus size={20} aria-hidden /> Criar conta</Link>
              </div>
            )}
            {sessao.papel === 'cidadao' && <p className="mt-3 font-bold">Confirme seu e-mail pelo link que enviamos e entre de novo.</p>}
            {(sessao.papel === 'instituicao' || sessao.papel === 'fiscal') && <p className="mt-3 font-bold">Denúncias são feitas por contas de cidadão.</p>}
          </div>
        </div>
      ) : (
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
                <select id="mun" className="campo" value={municipio} onChange={(e) => setF({ ...f, municipio: e.target.value as Municipio })}>
                  {municipios.map((m) => <option key={m}>{m}</option>)}
                </select>
                <ErroCampo erros={erros} campo="municipio" />
              </div>
              <div>
                <label className="rotulo" htmlFor="end">Endereço ou localidade</label>
                <input id="end" required className="campo" placeholder="Rua, número ou linha/estrada" value={f.endereco} onChange={(e) => setF({ ...f, endereco: e.target.value })} />
                <ErroCampo erros={erros} campo="endereco" />
              </div>
            </div>
            <div>
              <label className="rotulo" htmlFor="ref">Ponto de referência (opcional)</label>
              <input id="ref" className="campo" placeholder="Ex.: ao lado do mercado, casa verde" value={f.referencia} onChange={(e) => setF({ ...f, referencia: e.target.value })} />
            </div>
            <fieldset className="rounded-2xl border-2 border-borda bg-creme p-4">
              <legend className="rotulo px-1">Localização (obrigatória)</legend>
              <button type="button" className="btn-secundario mb-3 py-2" onClick={usarMinhaLocalizacao} disabled={localizando}>
                <LocateFixed size={18} aria-hidden /> {localizando ? 'Localizando…' : 'Usar minha localização'}
              </button>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="rotulo" htmlFor="lat">Latitude</label>
                  <input id="lat" inputMode="decimal" className="campo font-mono" placeholder="-29.6600" value={f.latitude} onChange={(e) => setF({ ...f, latitude: e.target.value.replace(',', '.') })} />
                  <ErroCampo erros={erros} campo="latitude" />
                </div>
                <div>
                  <label className="rotulo" htmlFor="lng">Longitude</label>
                  <input id="lng" inputMode="decimal" className="campo font-mono" placeholder="-53.4500" value={f.longitude} onChange={(e) => setF({ ...f, longitude: e.target.value.replace(',', '.') })} />
                  <ErroCampo erros={erros} campo="longitude" />
                </div>
              </div>
              <p className="mt-2 text-xs font-semibold text-suave">Se não estiver no local, abra o endereço num mapa e copie as coordenadas.</p>
            </fieldset>
            <div>
              <label className="rotulo" htmlFor="desc">Descreva o que você viu</label>
              <textarea id="desc" required minLength={20} rows={4} className="campo" value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} />
              <ErroCampo erros={erros} campo="descricao" />
            </div>
            <div>
              <p className="rotulo">Fotos (obrigatório, até {MAX_FOTOS})</p>
              <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-borda bg-creme px-4 py-4 font-bold text-suave hover:border-vermelho/40">
                <ImagePlus aria-hidden /> {fotos.length ? `${fotos.length} foto(s) anexada(s)` : 'Anexar fotos (JPG, PNG ou WebP)'}
                <input type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => escolherFotos(Array.from(e.target.files ?? []))} />
              </label>
              <ErroCampo erros={erros} campo="fotos" />
            </div>
            <p className="rounded-2xl bg-amarelo-claro px-4 py-3 text-sm font-semibold">
              A denúncia é registrada em nome de <strong>{sessao.nome}</strong>. Só a fiscalização vê seus dados. Denúncia falsa pode ser crime.
            </p>
            {erro && <Alerta>{erro}</Alerta>}
            <button type="submit" disabled={enviando} className="btn-perigo self-start px-8 text-lg">{enviando ? 'Enviando…' : 'Enviar denúncia'}</button>
          </div>
          <aside className="hidden flex-col items-center gap-3 text-center md:flex">
            <Mascote pose="alerta" className="h-52 w-auto" alt="" />
            <p className="text-sm font-semibold text-suave">Você recebe um protocolo e um e-mail a cada atualização do caso.</p>
          </aside>
        </form>
      )}
    </div>
  )
}

/** Cidadão logado: lista das próprias denúncias (a API só devolve as dele). */
export function AcompanharDenunciaApi() {
  const { sessao, carregando } = useSessao()
  const [params] = useSearchParams()
  const { pathname, search } = useLocation()
  const logado = sessao.papel === 'cidadao'
  const { dados: lista, erro } = useDados(() => (logado ? denuncias.listar() : Promise.resolve([])), [logado])
  const destaque = params.get('p')?.toUpperCase()

  if (carregando || (logado && !lista && !erro)) return <Carregando />

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Titulo kicker="Denúncia" titulo="Minhas denúncias" texto="Veja o andamento das denúncias que você fez. Só você e a fiscalização têm acesso a elas." />
      {!logado ? (
        <div className="card flex flex-wrap items-center justify-between gap-4 p-6">
          <p className="font-semibold text-suave">Entre com a conta usada na denúncia para ver o andamento.</p>
          <Link className="btn-primario" to={`/entrar?proximo=${encodeURIComponent(pathname + search)}`}><LogIn size={18} aria-hidden /> Entrar</Link>
        </div>
      ) : erro ? (
        <Alerta>{mensagemDeErro(erro)}</Alerta>
      ) : lista!.length === 0 ? (
        <p className="card p-6 text-center font-bold text-suave">Você ainda não fez nenhuma denúncia.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {lista!.map((d) => <CartaoDenuncia key={d.id} d={d} destaque={d.protocolo === destaque} />)}
        </ul>
      )}
    </div>
  )
}

function CartaoDenuncia({ d, destaque }: { d: TDenuncia; destaque: boolean }) {
  const idx = ORDEM_DENUNCIA.indexOf(d.status)
  return (
    <li className={`card p-6 ${destaque ? 'border-caramelo' : ''}`}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-sm font-bold text-suave">{d.protocolo} · {fmtData(d.criadoEm)}</p>
          <h2 className="text-2xl font-extrabold">{TIPO_DENUNCIA[d.tipo]} · {d.municipio}</h2>
          <p className="text-sm font-semibold text-suave">{d.endereco}</p>
        </div>
        <Pill className={STATUS_DENUNCIA[d.status].cls}>{STATUS_DENUNCIA[d.status].texto}</Pill>
      </div>
      {d.status !== 'arquivada' && (
        <ol className="mb-6 grid grid-cols-4 gap-2">
          {ORDEM_DENUNCIA.map((s, i) => (
            <li key={s} className="flex flex-col items-center gap-2 text-center text-xs font-bold sm:text-sm">
              <span className={`grid h-9 w-9 place-items-center rounded-full ${i <= idx ? 'bg-verde text-white' : 'bg-borda text-suave'}`}>
                {i <= idx ? <Check size={18} aria-hidden /> : i + 1}
              </span>
              <span className={i <= idx ? 'text-tinta' : 'text-suave'}>{STATUS_DENUNCIA[s].texto}</span>
            </li>
          ))}
        </ol>
      )}
      <ul className="flex flex-col gap-3">
        {[...d.historico].reverse().map((h, i) => (
          <li key={i} className="rounded-2xl bg-creme px-4 py-3">
            <p className="text-sm font-bold text-suave">{fmtData(h.data)} · {STATUS_DENUNCIA[h.status].texto}</p>
            <p className="font-semibold">{h.nota}</p>
          </li>
        ))}
      </ul>
    </li>
  )
}
