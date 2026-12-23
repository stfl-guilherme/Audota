import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { LogOut, Menu, RotateCcw, X } from 'lucide-react'
import { useSessao } from '../auth/sessao'
import { MODO, restaurarDemonstracao } from '../data'
import { Mascote } from './visuais'

export function Logo({ grande = false }: { grande?: boolean }) {
  return (
    <span className={`font-logo font-extrabold leading-none tracking-tight ${grande ? 'text-6xl' : 'text-3xl'}`}>
      <span className="text-caramelo">Au</span>dota
    </span>
  )
}

const linksPorPapel = {
  visitante: [{ to: '/caes', txt: 'Adotar' }, { to: '/denuncia', txt: 'Denunciar' }, { to: '/como-funciona', txt: 'Como funciona' }],
  cidadao: [{ to: '/caes', txt: 'Adotar' }, { to: '/denuncia', txt: 'Denunciar' }, ...(MODO === 'api' ? [{ to: '/minha-conta', txt: 'Minha conta' }] : []), { to: '/como-funciona', txt: 'Como funciona' }],
  instituicao: [{ to: '/instituicao', txt: 'Painel' }, { to: '/instituicao/pedidos', txt: 'Pedidos' },
    ...(MODO === 'api' ? [{ to: '/instituicao/acompanhamentos', txt: 'Acompanhamento' }] : []),
    { to: '/relatorios', txt: 'Relatórios' }, { to: '/caes', txt: 'Vitrine' }],
  fiscal: [{ to: '/fiscal', txt: 'Denúncias' }, { to: '/relatorios', txt: 'Relatórios' }, { to: '/caes', txt: 'Vitrine' }],
} satisfies Record<string, { to: string; txt: string }[]>

export function Layout() {
  const { sessao, sair } = useSessao()
  const navigate = useNavigate()
  const [aberto, setAberto] = useState(false)
  const links = linksPorPapel[sessao.papel]

  const navCls = ({ isActive }: { isActive: boolean }) =>
    `rounded-xl px-3 py-2 font-bold transition ${isActive ? 'bg-caramelo-claro text-caramelo-esc' : 'text-tinta hover:bg-areia'}`

  return (
    <div className="flex min-h-screen flex-col">
      <div className="bg-tinta px-4 py-1.5 text-center text-xs font-semibold text-white/85">
        {MODO === 'api' ? (
          <>Piloto em São João do Polêsine · versão de testes</>
        ) : (
          <>
            Protótipo acadêmico · FOIL IV · AMF — dados fictícios.{' '}
            <button
              onClick={() => { restaurarDemonstracao(); navigate('/') }}
              className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-amarelo"
            >
              <RotateCcw size={12} aria-hidden /> Restaurar dados da demonstração
            </button>
          </>
        )}
      </div>

      <header className="sticky top-0 z-30 border-b-2 border-borda bg-creme/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
          <Link to="/" className="flex items-center gap-2" aria-label="Audota — início">
            <Mascote pose="acenando" className="h-10 w-auto" alt="" />
            <Logo />
          </Link>

          <nav className="ml-6 hidden items-center gap-1 md:flex" aria-label="Principal">
            {links.map((l) => <NavLink key={l.to} to={l.to} end className={navCls}>{l.txt}</NavLink>)}
          </nav>

          <div className="ml-auto hidden items-center gap-3 md:flex">
            {sessao.papel === 'visitante' ? (
              <Link to="/entrar" className="btn-primario py-2">Entrar</Link>
            ) : (
              <>
                <div className="text-right leading-tight">
                  <p className="text-sm font-extrabold">{sessao.nome}</p>
                  <p className="text-xs font-semibold text-suave">{sessao.detalhe}</p>
                </div>
                <button onClick={async () => { await sair(); navigate('/') }} className="btn-secundario px-3 py-2" title="Sair">
                  <LogOut size={18} aria-hidden /><span className="sr-only">Sair</span>
                </button>
              </>
            )}
          </div>

          <button className="ml-auto rounded-xl p-2 md:hidden" onClick={() => setAberto(!aberto)} aria-label="Menu" aria-expanded={aberto}>
            {aberto ? <X /> : <Menu />}
          </button>
        </div>
        {aberto && (
          <nav className="flex flex-col gap-1 border-t-2 border-borda px-4 py-3 md:hidden" onClick={() => setAberto(false)}>
            {links.map((l) => <NavLink key={l.to} to={l.to} end className={navCls}>{l.txt}</NavLink>)}
            {sessao.papel === 'visitante'
              ? <Link to="/entrar" className="btn-primario mt-2">Entrar</Link>
              : <button onClick={async () => { await sair(); navigate('/') }} className="btn-secundario mt-2">Sair ({sessao.nome})</button>}
          </nav>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="mt-16 border-t-2 border-borda bg-areia/60">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <Mascote pose="coracao" className="h-20 w-auto" alt="" />
            <div>
              <Logo />
              <p className="mt-1 font-semibold text-suave">Conheça antes de adotar. Adote com segurança.</p>
            </div>
          </div>
          <div className="text-sm font-semibold text-suave md:text-right">
            <p>App público, gratuito e sem fins lucrativos · Quarta Colônia/RS</p>
            <p>A venda de animais é proibida na plataforma.</p>
            <p>
              <Link to="/termos" className="underline underline-offset-2 hover:text-caramelo">Termos de Uso</Link>
              {' · '}<Link to="/privacidade" className="underline underline-offset-2 hover:text-caramelo">Privacidade</Link>
              {' · '}<Link to="/termo-adocao" className="underline underline-offset-2 hover:text-caramelo">Termo de Adoção</Link>
              {' · '}<Link to="/creditos" className="underline underline-offset-2 hover:text-caramelo">Créditos das fotos</Link>
              {MODO === 'local' && ' · cães e dados fictícios'}
            </p>
            <p>Urgência: <a className="font-bold text-vermelho" href="tel:190">190</a> · Disque-denúncia <a className="font-bold text-vermelho" href="tel:181">181</a></p>
          </div>
        </div>
      </footer>
    </div>
  )
}
