// Pedido de adoção no sistema real (modo api). O fluxo do protótipo continua em QueroAdotar.tsx.
import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft, BadgeCheck, Check, LogIn, UserPlus } from 'lucide-react'
import { useSessao } from '../auth/sessao'
import { caes, documentos, pedidos } from '../data'
import type { Municipio, PedidoAdocao } from '../domain/types'
import { TERMO_ADOCAO } from '../lib/documentos'
import { mensagemDeErro } from '../lib/rotulos'
import { useDados, useMunicipios } from '../lib/useDados'
import { Alerta, Opcao } from '../components/formulario'
import { Carregando, Mascote, RetratoCao, Vazio } from '../components/visuais'

export function QueroAdotarApi({ codigo }: { codigo: string }) {
  const { sessao, carregando: carregandoSessao } = useSessao()
  const { pathname } = useLocation()
  const { dados: cao, carregando } = useDados(() => caes.buscarPorCodigo(codigo), [codigo])
  const { dados: versoes } = useDados(() => documentos.versoes(), [])
  const municipios = useMunicipios()
  const [enviado, setEnviado] = useState<PedidoAdocao | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [aceiteTermo, setAceiteTermo] = useState(false)
  const [aceitePrivacidade, setAceitePrivacidade] = useState(false)
  const [form, setForm] = useState({
    municipio: '' as Municipio | '', moradia: 'casa' as 'casa' | 'apartamento', imovel: 'proprio' as 'proprio' | 'alugado',
    temQuintal: true, outrosAnimais: '', motivo: '',
  })

  if ((carregando && !cao) || carregandoSessao) return <Carregando />
  if (!cao) return <div className="mx-auto max-w-xl px-4 py-16"><Vazio titulo="Cão não encontrado" /></div>

  const etapa = enviado ? 3 : sessao.papel === 'cidadao' && sessao.verificado ? 2 : 1
  const municipio = form.municipio || municipios[0] || ''

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!cao || !versoes || !municipio) return
    setEnviando(true)
    setErro('')
    try {
      setEnviado(await pedidos.criar({
        caoId: cao.id, adotante: sessao.nome, ...form, municipio: municipio as Municipio,
        aceiteTermoAdocao: versoes.termoAdocao, aceitePoliticaPrivacidade: versoes.politicaPrivacidade,
      }))
    } catch (err) {
      setErro(mensagemDeErro(err))
    } finally {
      setEnviando(false)
    }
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

      <ol className="mb-8 grid grid-cols-3 gap-2 text-sm font-bold">
        {['Sua conta', 'Perguntas e termo', 'Pedido enviado'].map((t, i) => {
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
            <h2 className="text-2xl font-extrabold">Primeiro, entre na sua conta</h2>
            {sessao.papel === 'visitante' && (
              <>
                <p className="mt-2 text-suave">Para proteger os animais, todo pedido é feito por uma conta de cidadão com e-mail confirmado, CPF e telefone. Você só faz isso uma vez.</p>
                <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                  <Link className="btn-primario" to={`/entrar?proximo=${encodeURIComponent(pathname)}`}><LogIn size={20} aria-hidden /> Entrar</Link>
                  <Link className="btn-secundario" to="/cadastro"><UserPlus size={20} aria-hidden /> Criar conta</Link>
                </div>
              </>
            )}
            {sessao.papel === 'cidadao' && !sessao.verificado && (
              <p className="mt-2 font-semibold text-suave">Sua conta ainda não está verificada. Confirme o e-mail pelo link que enviamos e entre de novo.</p>
            )}
            {(sessao.papel === 'instituicao' || sessao.papel === 'fiscal') && (
              <p className="mt-2 font-semibold text-suave">Você está como {sessao.nome}. Pedidos de adoção são feitos por contas de cidadão.</p>
            )}
          </div>
        </div>
      )}

      {etapa === 2 && (
        <form onSubmit={enviar} className="card flex flex-col gap-6 p-6 md:p-8">
          <p className="flex items-center gap-2 rounded-2xl bg-verde-claro px-4 py-3 font-bold text-verde">
            <BadgeCheck size={20} aria-hidden /> Conta verificada: {sessao.nome}
          </p>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="rotulo" htmlFor="municipio">Onde você mora?</label>
              <select id="municipio" className="campo" value={municipio} onChange={(e) => setForm({ ...form, municipio: e.target.value as Municipio })}>
                {municipios.map((m) => <option key={m}>{m}</option>)}
              </select>
              <p className="mt-1 text-xs font-semibold text-suave">No piloto, o Audota atende só os municípios listados.</p>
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
            <Alerta tipo="aviso">Os cuidadores indicam que {cao.nome} precisa de quintal. Você ainda pode enviar o pedido; a instituição vai conversar com você.</Alerta>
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
            <p className="mb-3 font-extrabold"><Link to="/termo-adocao" target="_blank" className="underline underline-offset-2 hover:text-caramelo">Termo de Adoção Responsável</Link> {versoes && <span className="text-sm font-semibold text-suave">(versão {versoes.termoAdocao})</span>}</p>
            <ul className="mb-4 flex list-disc flex-col gap-1.5 pl-5 text-sm font-medium text-suave">{TERMO_ADOCAO.map((t) => <li key={t}>{t}</li>)}</ul>
            <label className="flex cursor-pointer items-start gap-3 font-bold">
              <input type="checkbox" className="mt-1 h-5 w-5 accent-caramelo" checked={aceiteTermo} onChange={(e) => setAceiteTermo(e.target.checked)} />
              Li e aceito o Termo de Adoção Responsável.
            </label>
            <label className="mt-3 flex cursor-pointer items-start gap-3 font-bold">
              <input type="checkbox" className="mt-1 h-5 w-5 accent-caramelo" checked={aceitePrivacidade} onChange={(e) => setAceitePrivacidade(e.target.checked)} />
              <span>Concordo que a instituição veja meus dados de contato e as respostas deste pedido, conforme a <Link to="/privacidade" target="_blank" className="text-caramelo underline underline-offset-2">Política de Privacidade</Link>.</span>
            </label>
          </div>
          {erro && <Alerta>{erro}</Alerta>}
          <button type="submit" className="btn-primario self-start px-8 text-lg" disabled={!aceiteTermo || !aceitePrivacidade || enviando || !versoes}>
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
              ['1', 'A instituição analisa', 'Ela pode entrar em contato pelo telefone ou e-mail da sua conta.'],
              ['2', 'Aprovação e retirada', 'Aprovado o pedido, você busca o cão e confirma a adoção aceitando o termo em "Minha conta".'],
              ['3', 'Acompanhamento', `Com 1 mês, 6 meses e 1 ano, mande fotos ou vídeos de ${cao.nome}.`],
            ].map(([n, t, d]) => (
              <div key={n} className="rounded-2xl bg-creme p-4">
                <p className="font-extrabold text-caramelo">{n}. {t}</p>
                <p className="text-sm text-suave">{d}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <Link to="/minha-conta" className="btn-primario">Ver meus pedidos</Link>
            <Link to="/caes" className="btn-secundario">Voltar para a vitrine</Link>
          </div>
        </div>
      )}
    </div>
  )
}
