import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { MailCheck, UserPlus } from 'lucide-react'
import { ErroDados, auth, documentos } from '../../data'
import { mensagemDeErro } from '../../lib/rotulos'
import { useDados } from '../../lib/useDados'
import { Mascote, Titulo, Vazio } from '../../components/visuais'
import { ErroCampo, SoModoApi } from '../../components/formulario'
import { cpfValido, mascararCpfDigitando, mascararTelefone } from '../../lib/cpf'

export function Cadastro() {
  const { dados: versoes } = useDados(() => documentos.versoes(), [])
  const [f, setF] = useState({ nome: '', email: '', senha: '', cpf: '', telefone: '' })
  const [aceite, setAceite] = useState(false)
  const [erros, setErros] = useState<Record<string, string[]>>({})
  const [erroGeral, setErroGeral] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [pronto, setPronto] = useState('')

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!versoes) return
    // Conferimos o CPF aqui só para dar retorno rápido; quem decide é o backend.
    if (!cpfValido(f.cpf)) { setErros({ cpf: ['CPF inválido.'] }); return }
    setEnviando(true)
    setErros({})
    setErroGeral('')
    try {
      setPronto(await auth.cadastrar({
        ...f, aceiteTermosUso: versoes.termosUso, aceitePoliticaPrivacidade: versoes.politicaPrivacidade,
      }))
    } catch (e) {
      if (e instanceof ErroDados && Object.keys(e.campos).length) setErros(e.campos)
      setErroGeral(mensagemDeErro(e))
    } finally {
      setEnviando(false)
    }
  }

  if (pronto) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <div className="card flex flex-col items-center gap-4 px-6 py-10 text-center">
          <MailCheck size={40} className="text-verde" aria-hidden />
          <h1 className="text-3xl font-extrabold">Falta só confirmar o e-mail</h1>
          <p className="text-suave">{pronto} Abra o link enviado para <strong className="text-tinta">{f.email}</strong> para ativar a conta.</p>
          <Link to="/entrar" className="btn-secundario">Ir para o login</Link>
        </div>
      </div>
    )
  }

  return (
    <SoModoApi>
      <div className="mx-auto max-w-3xl px-4 py-10">
        <Titulo kicker="Sua conta" titulo="Criar conta de cidadão"
          texto="Com ela você pede adoção, acompanha o seu cão depois de adotar e faz denúncias. Pedimos CPF e telefone para evitar contas falsas." />
        <form onSubmit={enviar} className="card grid gap-5 p-6 md:grid-cols-2 md:p-8">
          <div className="md:col-span-2">
            <label className="rotulo" htmlFor="nome">Nome completo</label>
            <input id="nome" required minLength={3} autoComplete="name" className="campo" value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} />
            <ErroCampo erros={erros} campo="nome" />
          </div>
          <div>
            <label className="rotulo" htmlFor="email">E-mail</label>
            <input id="email" type="email" required autoComplete="email" className="campo" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
            <ErroCampo erros={erros} campo="email" />
          </div>
          <div>
            <label className="rotulo" htmlFor="senha">Senha</label>
            <input id="senha" type="password" required minLength={8} autoComplete="new-password" className="campo" value={f.senha} onChange={(e) => setF({ ...f, senha: e.target.value })} />
            <p className="mt-1 text-xs font-semibold text-suave">Pelo menos 8 caracteres, sem ser só números.</p>
            <ErroCampo erros={erros} campo="senha" />
          </div>
          <div>
            <label className="rotulo" htmlFor="cpf">CPF</label>
            <input id="cpf" required inputMode="numeric" placeholder="000.000.000-00" className="campo" value={f.cpf}
              onChange={(e) => setF({ ...f, cpf: mascararCpfDigitando(e.target.value) })} />
            <p className="mt-1 text-xs font-semibold text-suave">Fica protegido: aparece mascarado em todo o sistema.</p>
            <ErroCampo erros={erros} campo="cpf" />
          </div>
          <div>
            <label className="rotulo" htmlFor="tel">Telefone com DDD</label>
            <input id="tel" required inputMode="tel" autoComplete="tel" placeholder="(55) 99999-0000" className="campo" value={f.telefone}
              onChange={(e) => setF({ ...f, telefone: mascararTelefone(e.target.value) })} />
            <ErroCampo erros={erros} campo="telefone" />
          </div>
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-borda bg-creme p-4 font-semibold md:col-span-2">
            <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-caramelo" checked={aceite} onChange={(e) => setAceite(e.target.checked)} />
            <span>
              Li e aceito os <Link to="/termos" target="_blank" className="font-bold text-caramelo underline underline-offset-2">Termos de Uso</Link> e
              a <Link to="/privacidade" target="_blank" className="font-bold text-caramelo underline underline-offset-2">Política de Privacidade</Link>
              {versoes && <span className="text-suave"> (versão {versoes.termosUso})</span>}.
            </span>
          </label>
          {erroGeral && <p role="alert" className="rounded-2xl bg-vermelho-claro px-4 py-3 font-semibold text-vermelho md:col-span-2">{erroGeral}</p>}
          <div className="flex flex-wrap items-center gap-4 md:col-span-2">
            <button type="submit" className="btn-primario px-8" disabled={!aceite || enviando || !versoes}>
              <UserPlus size={18} aria-hidden /> {enviando ? 'Criando…' : 'Criar conta'}
            </button>
            <Link to="/entrar" className="font-bold text-suave underline underline-offset-2">Já tenho conta</Link>
          </div>
        </form>
      </div>
    </SoModoApi>
  )
}

export function ConfirmarEmail() {
  const [params] = useSearchParams()
  const [estado, setEstado] = useState<{ ok: boolean; texto: string } | null>(null)
  useEffect(() => {
    const token = params.get('token') ?? ''
    auth.confirmarEmail(token).then(
      (texto) => setEstado({ ok: true, texto }),
      (e) => setEstado({ ok: false, texto: mensagemDeErro(e) }),
    )
  }, [params])
  return (
    <SoModoApi>
      <div className="mx-auto max-w-xl px-4 py-16">
        <Vazio pose={estado?.ok ? 'pulando' : estado ? 'duvida' : 'dormindo'}
          titulo={estado ? (estado.ok ? 'Conta ativada!' : 'Não deu certo') : 'Confirmando…'} texto={estado?.texto}>
          {estado && <Link to="/entrar" className="btn-primario">Entrar</Link>}
        </Vazio>
      </div>
    </SoModoApi>
  )
}

export function EsqueciSenha() {
  const [email, setEmail] = useState('')
  const [msg, setMsg] = useState('')
  const [erro, setErro] = useState('')
  async function enviar(e: FormEvent) {
    e.preventDefault()
    try { setMsg(await auth.esqueciSenha(email)); setErro('') } catch (err) { setErro(mensagemDeErro(err)) }
  }
  return (
    <SoModoApi>
      <div className="mx-auto max-w-lg px-4 py-12">
        <form onSubmit={enviar} className="card flex flex-col gap-4 p-6 md:p-8">
          <Mascote pose="duvida" className="mx-auto h-32 w-auto" alt="" />
          <h1 className="text-2xl font-extrabold">Esqueci minha senha</h1>
          <p className="text-suave">Informe o e-mail da conta. Se ele existir, enviamos um link para criar uma senha nova.</p>
          <input type="email" required aria-label="E-mail" placeholder="seu@email.com" className="campo" value={email} onChange={(e) => setEmail(e.target.value)} />
          {msg && <p role="status" className="rounded-2xl bg-verde-claro px-4 py-3 font-semibold text-verde">{msg}</p>}
          {erro && <p role="alert" className="rounded-2xl bg-vermelho-claro px-4 py-3 font-semibold text-vermelho">{erro}</p>}
          <button className="btn-primario" type="submit">Enviar link</button>
        </form>
      </div>
    </SoModoApi>
  )
}

export function RedefinirSenha() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [msg, setMsg] = useState('')
  async function enviar(e: FormEvent) {
    e.preventDefault()
    try {
      setMsg(await auth.redefinirSenha(params.get('uid') ?? '', params.get('token') ?? '', senha))
      setErro('')
      setTimeout(() => navigate('/entrar'), 1500)
    } catch (err) { setErro(mensagemDeErro(err)) }
  }
  return (
    <SoModoApi>
      <div className="mx-auto max-w-lg px-4 py-12">
        <form onSubmit={enviar} className="card flex flex-col gap-4 p-6 md:p-8">
          <h1 className="text-2xl font-extrabold">Criar nova senha</h1>
          <input type="password" required minLength={8} autoComplete="new-password" aria-label="Nova senha" placeholder="Nova senha" className="campo" value={senha} onChange={(e) => setSenha(e.target.value)} />
          {msg && <p role="status" className="rounded-2xl bg-verde-claro px-4 py-3 font-semibold text-verde">{msg}</p>}
          {erro && <p role="alert" className="rounded-2xl bg-vermelho-claro px-4 py-3 font-semibold text-vermelho">{erro}</p>}
          <button className="btn-primario" type="submit">Salvar senha</button>
        </form>
      </div>
    </SoModoApi>
  )
}
