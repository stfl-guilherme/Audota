import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, BadgeCheck, Camera, Check } from 'lucide-react'
import { PERFIS_DEMO, useSessao } from '../auth/sessao'
import { MODO, caes, pedidos } from '../data'
import { QueroAdotarApi } from './QueroAdotarApi'
import { MUNICIPIOS, type Municipio, type PedidoAdocao } from '../domain/types'
import { useDados } from '../lib/useDados'
import { Carregando, Mascote, RetratoCao, Vazio } from '../components/visuais'

const TERMO = [
  'Cuidar do animal com alimentação, água, abrigo, vacinas e atendimento veterinário.',
  'Não vender, doar ou abandonar o animal. Se não puder mais ficar com ele, devolver pela plataforma.',
  'Manter o animal castrado (ou permitir a castração agendada, no caso de filhotes).',
  'Enviar fotos e notícias aos 30 dias e aos 6 meses após a adoção.',
  'Permitir visita de acompanhamento da instituição responsável, se necessário.',
]

export function QueroAdotar() {
  const { codigo = '' } = useParams()
  // No sistema real o fluxo é outro (login de verdade, consentimentos versionados).
  return MODO === 'api' ? <QueroAdotarApi codigo={codigo} /> : <QueroAdotarDemonstracao codigo={codigo} />
}

/** Fluxo do protótipo (modo local), com verificação de identidade simulada. */
function QueroAdotarDemonstracao({ codigo }: { codigo: string }) {
  const { sessao, entrar } = useSessao()
  const { dados: cao, carregando } = useDados(() => caes.buscarPorCodigo(codigo), [codigo])
  const [enviado, setEnviado] = useState<PedidoAdocao | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [aceite, setAceite] = useState(false)
  const [form, setForm] = useState({
    municipio: 'Faxinal do Soturno' as Municipio, moradia: 'casa' as 'casa' | 'apartamento', imovel: 'proprio' as 'proprio' | 'alugado',
    temQuintal: true, outrosAnimais: '', motivo: '',
  })

  if (carregando && !cao) return <Carregando />
  if (!cao) return <div className="mx-auto max-w-xl px-4 py-16"><Vazio titulo="Cão não encontrado" /></div>

  const etapa = enviado ? 3 : sessao.papel === 'cidadao' ? 2 : 1

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!cao) return
    setEnviando(true)
    const p = await pedidos.criar({ caoId: cao.id, adotante: sessao.nome, ...form })
    setEnviado(p)
    setEnviando(false)
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <Link to={`/caes/${cao.codigo}`} className="mb-6 inline-flex items-center gap-1 font-bold text-suave hover:text-caramelo">
        <ArrowLeft size={18} aria-hidden /> Voltar para a ficha de {cao.nome}
      </Link>

      <div className="card mb-6 flex items-center gap-4 p-4">
        <RetratoCao cao={cao} className="h-20 w-20 rounded-2xl" />
        <div>
          <p className="kicker">Pedido de adoção</p>
          <h1 className="font-logo text-3xl font-extrabold leading-none">{cao.nome}</h1>
          <p className="text-sm font-semibold text-suave">{cao.codigo} · {cao.municipio}</p>
        </div>
      </div>

      {/* indicador de etapas */}
      <ol className="mb-8 grid grid-cols-3 gap-2 text-sm font-bold">
        {['Identidade', 'Perguntas e termo', 'Pedido enviado'].map((t, i) => {
          const n = i + 1
          const feito = etapa > n, atual = etapa === n
          return (
            <li key={t} className={`flex items-center gap-2 rounded-2xl border-2 px-3 py-2 ${atual ? 'border-caramelo bg-caramelo-claro text-caramelo-esc' : feito ? 'border-verde/30 bg-verde-claro text-verde' : 'border-borda bg-white text-suave'}`}>
              <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs ${atual ? 'bg-caramelo text-white' : feito ? 'bg-verde text-white' : 'bg-borda'}`}>
                {feito ? <Check size={14} aria-hidden /> : n}
              </span>
              <span className="truncate">{t}</span>
            </li>
          )
        })}
      </ol>

      {etapa === 1 && (
        <div className="card grid items-center gap-6 p-8 md:grid-cols-[auto_1fr]">
          <Mascote pose="cracha" className="mx-auto h-48 w-auto" />
          <div>
            <h2 className="text-2xl font-extrabold">Primeiro, confirme quem é você</h2>
            <p className="mt-2 text-suave">
              Para proteger os animais, todo adotante verifica a identidade antes do pedido. É rápido, e você só faz uma vez.
              {sessao.papel !== 'visitante' && <strong className="block pt-2 text-tinta">Você está como {sessao.nome}. Para adotar, entre como adotante.</strong>}
            </p>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <button className="btn-primario" onClick={() => entrar(PERFIS_DEMO.cidadao)}><BadgeCheck size={20} aria-hidden /> Entrar com gov.br</button>
              <button className="btn-secundario" onClick={() => entrar(PERFIS_DEMO.cidadao)}><Camera size={20} aria-hidden /> CPF + selfie</button>
            </div>
            <p className="mt-3 text-xs font-semibold text-suave">Demonstração: a verificação é simulada. Precisa ter 18 anos ou mais.</p>
          </div>
        </div>
      )}

      {etapa === 2 && (
        <form onSubmit={enviar} className="card flex flex-col gap-6 p-6 md:p-8">
          <p className="flex items-center gap-2 rounded-2xl bg-verde-claro px-4 py-3 font-bold text-verde">
            <BadgeCheck size={20} aria-hidden /> Identidade verificada: {sessao.nome}
          </p>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="rotulo" htmlFor="municipio">Onde você mora?</label>
              <select id="municipio" className="campo" value={form.municipio} onChange={(e) => setForm({ ...form, municipio: e.target.value as Municipio })}>
                {MUNICIPIOS.map((m) => <option key={m}>{m}</option>)}
              </select>
            </div>
            <fieldset>
              <legend className="rotulo">Tipo de moradia</legend>
              <div className="flex gap-2">
                {(['casa', 'apartamento'] as const).map((m) => (
                  <Opcao key={m} ativo={form.moradia === m} onClick={() => setForm({ ...form, moradia: m, temQuintal: m === 'casa' && form.temQuintal })}>{m === 'casa' ? 'Casa' : 'Apartamento'}</Opcao>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="rotulo">O imóvel é</legend>
              <div className="flex gap-2">
                {(['proprio', 'alugado'] as const).map((m) => (
                  <Opcao key={m} ativo={form.imovel === m} onClick={() => setForm({ ...form, imovel: m })}>{m === 'proprio' ? 'Próprio' : 'Alugado'}</Opcao>
                ))}
              </div>
              {form.imovel === 'alugado' && <p className="mt-2 text-sm font-semibold text-caramelo-esc">Confira se o contrato de aluguel permite animais.</p>}
            </fieldset>
            <fieldset>
              <legend className="rotulo">Tem quintal cercado?</legend>
              <div className="flex gap-2">
                <Opcao ativo={form.temQuintal} onClick={() => setForm({ ...form, temQuintal: true })}>Sim</Opcao>
                <Opcao ativo={!form.temQuintal} onClick={() => setForm({ ...form, temQuintal: false })}>Não</Opcao>
              </div>
            </fieldset>
          </div>
          {cao.comportamento.moradia === 'quintal' && !form.temQuintal && (
            <p className="rounded-2xl bg-amarelo-claro px-4 py-3 font-semibold text-caramelo-esc">
              Atenção: os cuidadores indicam que {cao.nome} precisa de quintal. Você ainda pode enviar o pedido; a instituição vai conversar com você.
            </p>
          )}
          <div>
            <label className="rotulo" htmlFor="outros">Outros animais em casa</label>
            <input id="outros" className="campo" placeholder="Ex.: um gato castrado de 3 anos" value={form.outrosAnimais} onChange={(e) => setForm({ ...form, outrosAnimais: e.target.value })} />
          </div>
          <div>
            <label className="rotulo" htmlFor="motivo">Por que você quer adotar {cao.nome}?</label>
            <textarea id="motivo" required minLength={10} rows={3} className="campo" value={form.motivo} onChange={(e) => setForm({ ...form, motivo: e.target.value })} />
          </div>
          <div className="rounded-2xl border-2 border-borda bg-creme p-5">
            <p className="mb-3 font-extrabold">Termo de adoção responsável</p>
            <ul className="mb-4 flex list-disc flex-col gap-1.5 pl-5 text-sm font-medium text-suave">{TERMO.map((t) => <li key={t}>{t}</li>)}</ul>
            <label className="flex cursor-pointer items-start gap-3 font-bold">
              <input type="checkbox" className="mt-1 h-5 w-5 accent-caramelo" checked={aceite} onChange={(e) => setAceite(e.target.checked)} />
              Li e aceito o termo de adoção responsável.
            </label>
          </div>
          <button type="submit" className="btn-primario self-start px-8 text-lg" disabled={!aceite || enviando}>
            {enviando ? 'Enviando…' : 'Enviar pedido'}
          </button>
        </form>
      )}

      {etapa === 3 && enviado && (
        <div className="card flex flex-col items-center gap-4 px-6 py-10 text-center">
          <Mascote pose="pulando" className="h-48 w-auto" />
          <h2 className="text-3xl font-extrabold">Pedido enviado!</h2>
          <p className="text-suave">Protocolo</p>
          <p className="rounded-2xl bg-caramelo-claro px-6 py-3 font-mono text-2xl font-extrabold text-caramelo-esc">{enviado.protocolo}</p>
          <div className="mt-2 grid max-w-2xl gap-3 text-left sm:grid-cols-3">
            {[
              ['1', 'A instituição analisa', 'Ela pode conversar com você pelo chat ou marcar uma visita.'],
              ['2', 'Aprovação', 'Você recebe a resposta pelo app e combina a retirada.'],
              ['3', 'Acompanhamento', `Aos 30 dias e aos 6 meses, mande uma foto de ${cao.nome}.`],
            ].map(([n, t, d]) => (
              <div key={n} className="rounded-2xl bg-creme p-4">
                <p className="font-extrabold text-caramelo">{n}. {t}</p>
                <p className="text-sm text-suave">{d}</p>
              </div>
            ))}
          </div>
          <Link to="/caes" className="btn-secundario mt-4">Voltar para a vitrine</Link>
        </div>
      )}
    </div>
  )
}

function Opcao({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={ativo}
      className={`flex-1 rounded-xl border-2 px-4 py-2.5 font-bold transition ${ativo ? 'border-caramelo bg-caramelo-claro text-caramelo-esc' : 'border-borda bg-white hover:border-caramelo/50'}`}>
      {children}
    </button>
  )
}
