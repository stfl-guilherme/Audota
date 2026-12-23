import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, LogIn } from 'lucide-react'
import { PERFIS_DEMO, destinoPadrao, useSessao } from '../auth/sessao'
import { ErroDados, MODO, auth } from '../data'
import { mensagemDeErro } from '../lib/rotulos'
import { Mascote, Titulo, type Pose } from '../components/visuais'

const opcoes: { chave: keyof typeof PERFIS_DEMO; pose: Pose; titulo: string; texto: string; destino: string }[] = [
  { chave: 'cidadao', pose: 'coracao', titulo: 'Quero adotar', texto: 'Pessoa com identidade verificada. Faz pedidos, denuncia e manda fotos depois da adoção.', destino: '/caes' },
  { chave: 'instituicao', pose: 'prancheta', titulo: 'Sou instituição', texto: 'Abrigo, ONG, protetor ou prefeitura. Cadastra cães, recebe alertas e aprova adoções.', destino: '/instituicao' },
  { chave: 'fiscal', pose: 'alerta', titulo: 'Sou fiscal', texto: 'Fiscalização ambiental dos municípios. Recebe denúncias e atualiza o andamento.', destino: '/fiscal' },
]

export function Entrar() {
  return MODO === 'api' ? <EntrarReal /> : <EntrarDemonstracao />
}

/** Modo local: um clique por papel (protótipo). */
function EntrarDemonstracao() {
  const { entrar } = useSessao()
  const navigate = useNavigate()
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Titulo kicker="Demonstração" titulo="Entrar como…" texto="Escolha um perfil para conhecer o Audota por cada lado. Na versão real, cada perfil tem login próprio e verificação." />
      <div className="grid gap-5 md:grid-cols-3">
        {opcoes.map((o) => {
          const p = PERFIS_DEMO[o.chave]
          return (
            <button key={o.chave} onClick={() => { entrar(p); navigate(o.destino) }}
              className="card group flex flex-col items-center gap-3 p-7 text-center transition hover:-translate-y-1 hover:border-caramelo hover:shadow-alto">
              <Mascote pose={o.pose} className="h-40 w-auto" alt="" />
              <h2 className="text-2xl font-extrabold">{o.titulo}</h2>
              <p className="text-suave">{o.texto}</p>
              <p className="mt-auto rounded-xl bg-creme px-3 py-2 text-sm font-bold">{p.nome}<span className="block font-semibold text-suave">{p.detalhe}</span></p>
              <span className="btn-primario mt-2 w-full">Entrar <ArrowRight size={18} aria-hidden /></span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Modo api: login de verdade com e-mail e senha. */
function EntrarReal() {
  const { login } = useSessao()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<{ texto: string; naoConfirmado?: boolean } | null>(null)
  const [aviso, setAviso] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setErro(null)
    try {
      const s = await login(email, senha)
      // "proximo" só aceita caminhos internos (evita redirecionar para outro site).
      const proximo = params.get('proximo')
      navigate(proximo?.startsWith('/') ? proximo : destinoPadrao(s), { replace: true })
    } catch (e) {
      setErro({ texto: mensagemDeErro(e), naoConfirmado: e instanceof ErroDados && e.codigo === 'email_nao_confirmado' })
    } finally {
      setEnviando(false)
    }
  }

  async function reenviar() {
    try { setAviso(await auth.reenviarConfirmacao(email)); setErro(null) } catch (e) { setErro({ texto: mensagemDeErro(e) }) }
  }

  return (
    <div className="mx-auto grid max-w-4xl items-center gap-8 px-4 py-10 md:grid-cols-[1fr_1.1fr]">
      <div className="hidden flex-col items-center gap-4 text-center md:flex">
        <Mascote pose="cracha" className="h-60 w-auto" />
        <p className="max-w-xs font-semibold text-suave">Uma conta só para adotar, acompanhar seu cão e fazer denúncias.</p>
      </div>
      <form onSubmit={enviar} className="card flex flex-col gap-5 p-6 md:p-8">
        <div>
          <p className="kicker mb-1">Sua conta</p>
          <h1 className="text-3xl font-extrabold">Entrar</h1>
        </div>
        <div>
          <label className="rotulo" htmlFor="email">E-mail</label>
          <input id="email" type="email" autoComplete="email" required className="campo" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label className="rotulo" htmlFor="senha">Senha</label>
          <input id="senha" type="password" autoComplete="current-password" required className="campo" value={senha} onChange={(e) => setSenha(e.target.value)} />
          <Link to="/esqueci-senha" className="mt-1 inline-block text-sm font-bold text-caramelo underline underline-offset-2">Esqueci minha senha</Link>
        </div>
        {erro && (
          <div role="alert" className="rounded-2xl bg-vermelho-claro px-4 py-3 font-semibold text-vermelho">
            {erro.texto}
            {erro.naoConfirmado && (
              <button type="button" onClick={reenviar} className="mt-1 block text-sm font-bold underline underline-offset-2">Reenviar o link de confirmação</button>
            )}
          </div>
        )}
        {aviso && <p role="status" className="rounded-2xl bg-verde-claro px-4 py-3 font-semibold text-verde">{aviso}</p>}
        <button type="submit" disabled={enviando} className="btn-primario"><LogIn size={18} aria-hidden /> {enviando ? 'Entrando…' : 'Entrar'}</button>
        <p className="text-center text-sm font-semibold text-suave">
          Ainda não tem conta? <Link to="/cadastro" className="font-bold text-caramelo underline underline-offset-2">Criar conta de cidadão</Link>
        </p>
        <p className="text-center text-xs font-semibold text-suave">Instituições e fiscais recebem o acesso da equipe Audota.</p>
      </form>
    </div>
  )
}
