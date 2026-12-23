// Cadastro e edição de cão pela ONG (modo api). Novo: /instituicao/caes/novo. Edição: /instituicao/caes/:codigo/editar.
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ImagePlus, Plus, Save, Star, Trash2 } from 'lucide-react'
import { ErroDados, caes, type CaoEntrada } from '../../data'
import type { Cao, Convivio, Vacina } from '../../domain/types'
import { sugerirProximaDose } from '../../lib/regras'
import { mensagemDeErro } from '../../lib/rotulos'
import { useMunicipios } from '../../lib/useDados'
import { Alerta, ErroCampo, SoModoApi } from '../../components/formulario'
import { Carregando, RetratoCao, Titulo, Vazio } from '../../components/visuais'

const dia = (iso?: string | null) => (iso ? iso.slice(0, 10) : '')
const hojeISO = () => new Date().toISOString().slice(0, 10)
const lista = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean)

function novoCao(): CaoEntrada {
  return {
    nome: '', sexo: 'macho', porte: 'medio', nascimento: '', idadeAproximada: true, pesoKg: 0, racaProvavel: 'SRD',
    avaliadoPor: 'cuidador', pelagem: { cor: '', corHex: '#D98A3A', tipo: 'curta', queda: 'pouca' }, orelhas: 'caidas',
    cauda: 'longa', olhos: '', sinaisParticulares: '', sensibilidades: [], situacao: 'disponivel', castrado: false,
    castracao: { data: undefined, motivoPendente: '' }, vacinas: [], vermifugo: { ultima: '', proxima: '' }, doencas: [],
    cuidadosEspeciais: '', deficiencias: '',
    comportamento: { temperamento: [], criancas: 'nao_testado', caes: 'nao_testado', gatos: 'nao_testado', energia: 2, moradia: 'ambos', observacoes: '' },
    interno: { comoChegou: 'resgatado_na_rua', localEncontrado: '', resgatadoPor: '', contatoResgate: '', estadoChegada: 'saudavel', baia: '', observacoesInternas: '' },
  }
}

/** Converte o cão vindo da API no estado do formulário (datas no formato do <input type="date">). */
function paraFormulario(c: Cao): CaoEntrada {
  const { id: _i, codigo: _c, historico: _h, cadastradoEm: _ce, adotadoEm: _a, foto: _f, fotos: _fs, instituicaoId: _ii, ...resto } = c
  return {
    ...resto,
    nascimento: dia(c.nascimento),
    castracao: { data: dia(c.castracao?.data) || undefined, motivoPendente: c.castracao?.motivoPendente ?? '' },
    vermifugo: { ultima: dia(c.vermifugo.ultima), proxima: dia(c.vermifugo.proxima) },
    vacinas: c.vacinas.map((v) => ({ ...v, aplicadaEm: dia(v.aplicadaEm) || undefined, prevista: dia(v.prevista) || undefined })),
    interno: c.interno ?? novoCao().interno,
  }
}

/** Monta o corpo enviado à API: campos vazios viram null (a API aceita datas nulas, não texto vazio). */
function paraApi(f: CaoEntrada): CaoEntrada {
  const ouNulo = (s?: string) => (s ? s : null) as unknown as string
  return {
    ...f,
    castracao: { data: f.castrado ? ouNulo(f.castracao?.data) : ouNulo(undefined), motivoPendente: f.castrado ? '' : f.castracao?.motivoPendente ?? '' },
    vermifugo: { ultima: ouNulo(f.vermifugo.ultima), proxima: ouNulo(f.vermifugo.proxima) },
    vacinas: f.vacinas.map(({ id: _id, ...v }) => ({ ...v, aplicadaEm: ouNulo(v.aplicadaEm), prevista: ouNulo(v.prevista), veterinario: v.veterinario ?? '' })),
  }
}

export function CaoForm() {
  return <SoModoApi><CaoFormInterno /></SoModoApi>
}

function CaoFormInterno() {
  const { codigo } = useParams()
  const navigate = useNavigate()
  const municipios = useMunicipios()
  const [original, setOriginal] = useState<Cao | null | undefined>(codigo ? undefined : null)
  const [f, setF] = useState<CaoEntrada>(novoCao)
  const [fotosNovas, setFotosNovas] = useState<File[]>([])
  const [erros, setErros] = useState<Record<string, string[]>>({})
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')
  const [salvando, setSalvando] = useState(false)

  // Carrega o cão (com dados internos) quando é edição. Recarrega após mudanças nas fotos.
  useEffect(() => {
    if (!codigo) return
    const carregar = () => caes.buscarDaInstituicao(codigo).then((c) => {
      setOriginal(c ?? null)
      if (c) setF(paraFormulario(c))
    })
    carregar()
    const recarregarFotos = () => caes.buscarDaInstituicao(codigo).then((c) => c && setOriginal(c))
    window.addEventListener('audota:dados', recarregarFotos)
    return () => window.removeEventListener('audota:dados', recarregarFotos)
  }, [codigo])

  if (original === undefined) return <Carregando />
  if (codigo && original === null) {
    return <div className="mx-auto max-w-xl px-4 py-16"><Vazio titulo="Cão não encontrado" texto="Ele não existe ou não é da sua instituição." /></div>
  }

  const set = <K extends keyof CaoEntrada>(k: K, v: CaoEntrada[K]) => setF((x) => ({ ...x, [k]: v }))
  const travada = original?.situacao === 'em_adocao' || original?.situacao === 'adotado'

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setSalvando(true); setErro(''); setErros({}); setOk('')
    try {
      const salvo = await caes.salvar(paraApi(f), original?.id)
      for (const [i, arq] of fotosNovas.entries()) {
        await caes.enviarFoto(salvo.id, arq, '50% 50%', i === 0 && !salvo.foto)
      }
      setFotosNovas([])
      if (!original) navigate(`/instituicao/caes/${salvo.codigo}/editar`, { replace: true })
      setOk(original ? 'Alterações salvas.' : `${salvo.nome} cadastrado com o código ${salvo.codigo}.`)
      window.scrollTo(0, 0)
    } catch (err) {
      if (err instanceof ErroDados) setErros(err.campos)
      setErro(mensagemDeErro(err))
      window.scrollTo(0, 0)
    } finally {
      setSalvando(false)
    }
  }

  function mudarVacina(i: number, v: Partial<Vacina>) {
    set('vacinas', f.vacinas.map((x, j) => (j === i ? { ...x, ...v } : x)))
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <Link to="/instituicao" className="mb-6 inline-flex items-center gap-1 font-bold text-suave hover:text-caramelo">
        <ArrowLeft size={18} aria-hidden /> Voltar ao painel
      </Link>
      <Titulo kicker="Instituição" titulo={original ? `Editar ${original.nome}` : 'Cadastrar cão'}
        texto={original ? `${original.codigo} · a linha do tempo registra sozinha vacinas novas, vermífugo, castração e mudanças de situação.`
          : 'Preencha a ficha "RH do cão". Depois de salvar, você pode ajustar as fotos.'}>
        {original && <Link to={`/caes/${original.codigo}`} className="btn-secundario">Ver ficha</Link>}
      </Titulo>

      <form onSubmit={salvar} className="flex flex-col gap-6">
        {erro && <Alerta>{erro}</Alerta>}
        {ok && <Alerta tipo="ok">{ok}</Alerta>}

        <Secao titulo="Identificação">
          <Campo rotulo="Nome" id="nome" erros={erros}>
            <input id="nome" required className="campo" value={f.nome} onChange={(e) => set('nome', e.target.value)} />
          </Campo>
          <Campo rotulo="Sexo" id="sexo">
            <select id="sexo" className="campo" value={f.sexo} onChange={(e) => set('sexo', e.target.value as Cao['sexo'])}>
              <option value="macho">Macho</option><option value="femea">Fêmea</option>
            </select>
          </Campo>
          <Campo rotulo="Porte" id="porte">
            <select id="porte" className="campo" value={f.porte} onChange={(e) => set('porte', e.target.value as Cao['porte'])}>
              <option value="pequeno">Pequeno</option><option value="medio">Médio</option><option value="grande">Grande</option>
            </select>
          </Campo>
          <Campo rotulo="Nascimento" id="nascimento" erros={erros}>
            <input id="nascimento" type="date" required max={hojeISO()} className="campo" value={f.nascimento} onChange={(e) => set('nascimento', e.target.value)} />
            <label className="mt-1 flex items-center gap-2 text-sm font-semibold">
              <input type="checkbox" className="accent-caramelo" checked={f.idadeAproximada} onChange={(e) => set('idadeAproximada', e.target.checked)} /> Data aproximada
            </label>
          </Campo>
          <Campo rotulo="Peso (kg)" id="pesoKg" erros={erros}>
            <input id="pesoKg" type="number" step="0.1" min="0.1" required className="campo" value={f.pesoKg || ''} onChange={(e) => set('pesoKg', Number(e.target.value))} />
          </Campo>
          <Campo rotulo="Raça provável" id="racaProvavel">
            <input id="racaProvavel" className="campo" value={f.racaProvavel} onChange={(e) => set('racaProvavel', e.target.value)} />
          </Campo>
          <Campo rotulo="Quem estimou a raça" id="avaliadoPor">
            <select id="avaliadoPor" className="campo" value={f.avaliadoPor} onChange={(e) => set('avaliadoPor', e.target.value as Cao['avaliadoPor'])}>
              <option value="cuidador">Cuidador</option><option value="veterinario">Veterinário</option>
            </select>
          </Campo>
          <Campo rotulo="Microchip" id="microchip">
            <input id="microchip" className="campo" value={f.microchip ?? ''} onChange={(e) => set('microchip', e.target.value)} />
          </Campo>
          <Campo rotulo="Situação" id="situacao" erros={erros}>
            <select id="situacao" className="campo" disabled={travada} value={f.situacao} onChange={(e) => set('situacao', e.target.value as Cao['situacao'])}>
              <option value="disponivel">Disponível</option><option value="tratamento">Em tratamento</option>
              {travada && <option value={f.situacao}>{f.situacao === 'adotado' ? 'Adotado' : 'Em processo de adoção'}</option>}
            </select>
            {travada && <p className="mt-1 text-xs font-semibold text-suave">Controlada pelos pedidos de adoção.</p>}
          </Campo>
          <Campo rotulo="Município" id="municipio" erros={erros}>
            <select id="municipio" className="campo" value={f.municipio ?? ''} onChange={(e) => set('municipio', (e.target.value || undefined) as CaoEntrada['municipio'])}>
              <option value="">O da instituição</option>
              {municipios.map((m) => <option key={m}>{m}</option>)}
            </select>
          </Campo>
        </Secao>

        <Secao titulo="Aparência">
          <Campo rotulo="Cor da pelagem" id="pelagem.cor" erros={erros}>
            <div className="flex gap-2">
              <input id="pelagem.cor" required className="campo" placeholder="Ex.: caramelo" value={f.pelagem.cor} onChange={(e) => set('pelagem', { ...f.pelagem, cor: e.target.value })} />
              <input type="color" aria-label="Cor para o retrato ilustrado" className="h-11 w-14 shrink-0 cursor-pointer rounded-xl border-2 border-borda" value={f.pelagem.corHex} onChange={(e) => set('pelagem', { ...f.pelagem, corHex: e.target.value.toUpperCase() })} />
            </div>
          </Campo>
          <Campo rotulo="Tipo de pelo" id="pelotipo">
            <select id="pelotipo" className="campo" value={f.pelagem.tipo} onChange={(e) => set('pelagem', { ...f.pelagem, tipo: e.target.value as Cao['pelagem']['tipo'] })}>
              <option value="curta">Curto</option><option value="longa">Longo</option><option value="dura">Duro</option><option value="encaracolada">Encaracolado</option>
            </select>
          </Campo>
          <Campo rotulo="Queda de pelo" id="queda">
            <select id="queda" className="campo" value={f.pelagem.queda} onChange={(e) => set('pelagem', { ...f.pelagem, queda: e.target.value as Cao['pelagem']['queda'] })}>
              <option value="pouca">Pouca</option><option value="media">Média</option><option value="muita">Muita</option>
            </select>
          </Campo>
          <Campo rotulo="Orelhas" id="orelhas">
            <select id="orelhas" className="campo" value={f.orelhas} onChange={(e) => set('orelhas', e.target.value as Cao['orelhas'])}>
              <option value="caidas">Caídas</option><option value="em_pe">Em pé</option>
            </select>
          </Campo>
          <Campo rotulo="Cauda" id="cauda">
            <select id="cauda" className="campo" value={f.cauda} onChange={(e) => set('cauda', e.target.value as Cao['cauda'])}>
              <option value="longa">Longa</option><option value="curta">Curta</option>
            </select>
          </Campo>
          <Campo rotulo="Olhos" id="olhos">
            <input id="olhos" className="campo" value={f.olhos} onChange={(e) => set('olhos', e.target.value)} />
          </Campo>
          <Campo rotulo="Sinais particulares" id="sinais" largo>
            <input id="sinais" className="campo" value={f.sinaisParticulares ?? ''} onChange={(e) => set('sinaisParticulares', e.target.value)} />
          </Campo>
          <Campo rotulo="Sensibilidades (separe por vírgula)" id="sens" largo>
            <input id="sens" className="campo" placeholder="Medo de fogos, Pele sensível ao sol" defaultValue={f.sensibilidades.join(', ')} onBlur={(e) => set('sensibilidades', lista(e.target.value))} />
          </Campo>
        </Secao>

        <Secao titulo="Saúde">
          <Campo rotulo="Castrado?" id="castrado">
            <select id="castrado" className="campo" value={f.castrado ? 'sim' : 'nao'} onChange={(e) => set('castrado', e.target.value === 'sim')}>
              <option value="nao">Não</option><option value="sim">Sim</option>
            </select>
          </Campo>
          {f.castrado ? (
            <Campo rotulo="Data da castração" id="castdata">
              <input id="castdata" type="date" max={hojeISO()} className="campo" value={f.castracao?.data ?? ''} onChange={(e) => set('castracao', { ...f.castracao, data: e.target.value || undefined })} />
            </Campo>
          ) : (
            <Campo rotulo="Por que ainda não?" id="castmotivo">
              <input id="castmotivo" className="campo" placeholder="Ex.: filhote — agendar aos 6 meses" value={f.castracao?.motivoPendente ?? ''} onChange={(e) => set('castracao', { ...f.castracao, motivoPendente: e.target.value })} />
            </Campo>
          )}
          <Campo rotulo="Vermífugo: última dose" id="vermu">
            <input id="vermu" type="date" max={hojeISO()} className="campo" value={f.vermifugo.ultima} onChange={(e) => set('vermifugo', { ...f.vermifugo, ultima: e.target.value })} />
          </Campo>
          <Campo rotulo="Vermífugo: próxima" id="vermp">
            <input id="vermp" type="date" className="campo" value={f.vermifugo.proxima} onChange={(e) => set('vermifugo', { ...f.vermifugo, proxima: e.target.value })} />
          </Campo>
          <Campo rotulo="Doenças (separe por vírgula)" id="doencas" largo>
            <input id="doencas" className="campo" defaultValue={f.doencas.join(', ')} onBlur={(e) => set('doencas', lista(e.target.value))} />
          </Campo>
          <Campo rotulo="Cuidados especiais" id="cuidados">
            <input id="cuidados" className="campo" value={f.cuidadosEspeciais ?? ''} onChange={(e) => set('cuidadosEspeciais', e.target.value)} />
          </Campo>
          <Campo rotulo="Deficiências" id="defic">
            <input id="defic" className="campo" value={f.deficiencias ?? ''} onChange={(e) => set('deficiencias', e.target.value)} />
          </Campo>

          <div className="sm:col-span-2 lg:col-span-3">
            <p className="rotulo">Carteira de vacinação</p>
            <ul className="flex flex-col gap-2">
              {f.vacinas.map((v, i) => (
                <li key={i} className="grid grid-cols-2 gap-2 rounded-2xl bg-creme p-3 md:grid-cols-[1fr_1fr_150px_150px_1fr_auto]">
                  <input aria-label="Vacina" required placeholder="Vacina (ex.: V10)" className="campo" value={v.nome} onChange={(e) => mudarVacina(i, { nome: e.target.value })} />
                  <input aria-label="Dose" required placeholder="Dose (ex.: 1ª dose)" className="campo" value={v.dose} onChange={(e) => mudarVacina(i, { dose: e.target.value })} />
                  <input aria-label="Aplicada em" title="Aplicada em" type="date" max={hojeISO()} className="campo" value={v.aplicadaEm ?? ''}
                    onChange={(e) => {
                      const aplicada = e.target.value || undefined
                      // Sugere a próxima dose (o veterinário confirma): regra de src/lib/regras.ts.
                      const n = Number(/(\d)/.exec(v.dose)?.[1] ?? 3)
                      const prevista = aplicada && !v.prevista ? sugerirProximaDose(v.nome, n, new Date(`${aplicada}T12:00:00`)).toISOString().slice(0, 10) : v.prevista
                      mudarVacina(i, { aplicadaEm: aplicada, prevista })
                    }} />
                  <input aria-label="Próxima dose" title="Próxima dose" type="date" className="campo" value={v.prevista ?? ''} onChange={(e) => mudarVacina(i, { prevista: e.target.value || undefined })} />
                  <input aria-label="Veterinário" placeholder="Veterinário" className="campo" value={v.veterinario ?? ''} onChange={(e) => mudarVacina(i, { veterinario: e.target.value })} />
                  <button type="button" className="btn-secundario px-3 text-vermelho" aria-label="Remover vacina" onClick={() => set('vacinas', f.vacinas.filter((_, j) => j !== i))}>
                    <Trash2 size={18} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" className="btn-secundario mt-2 py-2 text-sm" onClick={() => set('vacinas', [...f.vacinas, { nome: '', dose: '' }])}>
              <Plus size={16} aria-hidden /> Adicionar vacina
            </button>
            <p className="mt-1 text-xs font-semibold text-suave">Ao informar a data de aplicação, a próxima dose é sugerida. O veterinário confirma.</p>
          </div>
        </Secao>

        <Secao titulo="Comportamento">
          <Campo rotulo="Temperamento (separe por vírgula)" id="temp" largo>
            <input id="temp" className="campo" placeholder="calmo, carinhoso" defaultValue={f.comportamento.temperamento.join(', ')}
              onBlur={(e) => set('comportamento', { ...f.comportamento, temperamento: lista(e.target.value) })} />
          </Campo>
          {(['criancas', 'caes', 'gatos'] as const).map((k) => (
            <Campo key={k} rotulo={{ criancas: 'Convive com crianças', caes: 'Convive com cães', gatos: 'Convive com gatos' }[k]} id={k}>
              <select id={k} className="campo" value={f.comportamento[k]} onChange={(e) => set('comportamento', { ...f.comportamento, [k]: e.target.value as Convivio })}>
                <option value="sim">Sim</option><option value="nao">Não</option><option value="nao_testado">Não testado</option>
              </select>
            </Campo>
          ))}
          <Campo rotulo="Energia" id="energia">
            <select id="energia" className="campo" value={f.comportamento.energia} onChange={(e) => set('comportamento', { ...f.comportamento, energia: Number(e.target.value) as 1 | 2 | 3 })}>
              <option value={1}>Baixa</option><option value={2}>Média</option><option value={3}>Alta</option>
            </select>
          </Campo>
          <Campo rotulo="Moradia ideal" id="moradia">
            <select id="moradia" className="campo" value={f.comportamento.moradia} onChange={(e) => set('comportamento', { ...f.comportamento, moradia: e.target.value as Cao['comportamento']['moradia'] })}>
              <option value="ambos">Casa ou apartamento</option><option value="quintal">Casa com quintal</option><option value="apartamento">Apartamento</option>
            </select>
          </Campo>
          <Campo rotulo="Observações dos cuidadores (aparecem na ficha pública)" id="obs" largo>
            <textarea id="obs" rows={2} className="campo" value={f.comportamento.observacoes} onChange={(e) => set('comportamento', { ...f.comportamento, observacoes: e.target.value })} />
          </Campo>
        </Secao>

        <Secao titulo="Origem (só a sua instituição vê)" destaque>
          <Campo rotulo="Como chegou" id="como">
            <select id="como" className="campo" value={f.interno!.comoChegou} onChange={(e) => set('interno', { ...f.interno!, comoChegou: e.target.value as NonNullable<Cao['interno']>['comoChegou'] })}>
              <option value="resgatado_na_rua">Resgatado na rua</option><option value="entregue_pelo_tutor">Entregue pelo tutor</option><option value="transferido">Transferido de outro abrigo</option>
            </select>
          </Campo>
          <Campo rotulo="Estado na chegada" id="estado">
            <select id="estado" className="campo" value={f.interno!.estadoChegada} onChange={(e) => set('interno', { ...f.interno!, estadoChegada: e.target.value as NonNullable<Cao['interno']>['estadoChegada'] })}>
              <option value="saudavel">Saudável</option><option value="machucado">Machucado</option><option value="desnutrido">Desnutrido</option>
            </select>
          </Campo>
          <Campo rotulo="Baia / local" id="baia">
            <input id="baia" className="campo" value={f.interno!.baia} onChange={(e) => set('interno', { ...f.interno!, baia: e.target.value })} />
          </Campo>
          <Campo rotulo="Onde foi encontrado" id="local">
            <input id="local" className="campo" value={f.interno!.localEncontrado} onChange={(e) => set('interno', { ...f.interno!, localEncontrado: e.target.value })} />
          </Campo>
          <Campo rotulo="Quem resgatou/entregou" id="quem">
            <input id="quem" className="campo" value={f.interno!.resgatadoPor} onChange={(e) => set('interno', { ...f.interno!, resgatadoPor: e.target.value })} />
          </Campo>
          <Campo rotulo="Contato" id="contato">
            <input id="contato" className="campo" value={f.interno!.contatoResgate} onChange={(e) => set('interno', { ...f.interno!, contatoResgate: e.target.value })} />
          </Campo>
          <Campo rotulo="Observações internas" id="obsint" largo>
            <textarea id="obsint" rows={2} className="campo" value={f.interno!.observacoesInternas} onChange={(e) => set('interno', { ...f.interno!, observacoesInternas: e.target.value })} />
          </Campo>
        </Secao>

        <Secao titulo="Fotos">
          <div className="sm:col-span-2 lg:col-span-3">
            {original?.fotos && original.fotos.length > 0 && (
              <ul className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {original.fotos.map((foto) => (
                  <li key={foto.id} className={`overflow-hidden rounded-2xl border-2 ${foto.principal ? 'border-caramelo' : 'border-borda'}`}>
                    <RetratoCao cao={{ ...original, foto }} className="aspect-square w-full" />
                    <div className="flex gap-1 p-2">
                      {foto.principal ? <span className="pill bg-caramelo-claro text-xs text-caramelo-esc"><Star size={12} aria-hidden /> Principal</span>
                        : <button type="button" className="text-xs font-bold text-caramelo underline" onClick={() => caes.tornarFotoPrincipal(foto.id).catch((e) => setErro(mensagemDeErro(e)))}>Tornar principal</button>}
                      <button type="button" className="ml-auto text-vermelho" aria-label="Remover foto" onClick={() => caes.removerFoto(foto.id).catch((e) => setErro(mensagemDeErro(e)))}>
                        <Trash2 size={16} aria-hidden />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-borda bg-creme px-4 py-4 font-bold text-suave hover:border-caramelo/50">
              <ImagePlus aria-hidden /> {fotosNovas.length ? `${fotosNovas.length} foto(s) para enviar ao salvar` : 'Escolher fotos (JPG, PNG ou WebP, até 10 MB cada)'}
              <input type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => setFotosNovas(Array.from(e.target.files ?? []))} />
            </label>
          </div>
        </Secao>

        <div className="sticky bottom-4 z-10 flex justify-end">
          <button type="submit" disabled={salvando} className="btn-primario px-8 text-lg shadow-alto">
            <Save size={20} aria-hidden /> {salvando ? 'Salvando…' : original ? 'Salvar alterações' : 'Cadastrar cão'}
          </button>
        </div>
      </form>
    </div>
  )
}

function Secao({ titulo, children, destaque = false }: { titulo: string; children: ReactNode; destaque?: boolean }) {
  return (
    <fieldset className={`card grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-3 ${destaque ? 'border-amarelo bg-amarelo-claro/40' : ''}`}>
      <legend className="sr-only">{titulo}</legend>
      <h2 className="text-xl font-extrabold sm:col-span-2 lg:col-span-3">{titulo}</h2>
      {children}
    </fieldset>
  )
}

function Campo({ rotulo, id, children, erros, largo = false }: { rotulo: string; id: string; children: ReactNode; erros?: Record<string, string[]>; largo?: boolean }) {
  return (
    <div className={largo ? 'sm:col-span-2 lg:col-span-3' : ''}>
      <label className="rotulo" htmlFor={id}>{rotulo}</label>
      {children}
      {erros && <ErroCampo erros={erros} campo={id} />}
    </div>
  )
}
