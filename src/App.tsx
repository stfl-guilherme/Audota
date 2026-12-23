import { useEffect, type ReactNode } from 'react'
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { SessaoProvider, useSessao } from './auth/sessao'
import type { Papel } from './domain/types'
import { Layout } from './components/Layout'
import { Home } from './pages/Home'
import { Vitrine } from './pages/Vitrine'
import { Ficha } from './pages/Ficha'
import { QueroAdotar } from './pages/QueroAdotar'
import { Entrar } from './pages/Entrar'
import { Cadastro, ConfirmarEmail, EsqueciSenha, RedefinirSenha } from './pages/conta/Cadastro'
import { CaoForm } from './pages/instituicao/CaoForm'
import { AcompanhamentosInstituicao } from './pages/instituicao/Acompanhamentos'
import { MinhaConta } from './pages/conta/MinhaConta'
import { Carregando } from './components/visuais'
import { ComoFunciona, Creditos, NaoEncontrado } from './pages/Simples'
import { Denuncia, AcompanharDenuncia } from './pages/Denuncia'
import { PainelInstituicao } from './pages/instituicao/Painel'
import { Pedidos } from './pages/instituicao/Pedidos'
import { Relatorios } from './pages/Relatorios'
import { DenunciasFiscal } from './pages/fiscal/Denuncias'
import { DenunciaDetalhe } from './pages/fiscal/DenunciaDetalhe'
import { PoliticaPrivacidade, TermoAdocao, TermosUso } from './pages/Documentos'

/**
 * Protege rotas internas: sem o papel certo, manda para a tela de entrar (e volta depois).
 * É só conforto de navegação: quem protege os dados de verdade é a API (permissões por ator).
 */
function SoPara({ papeis, children }: { papeis: Papel[]; children: ReactNode }) {
  const { sessao, carregando } = useSessao()
  const { pathname, search } = useLocation()
  if (carregando) return <Carregando texto="Conferindo sua sessão…" />
  if (papeis.includes(sessao.papel)) return children
  return <Navigate to={`/entrar?proximo=${encodeURIComponent(pathname + search)}`} replace />
}

function RolarParaTopo() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

// HashRouter: funciona em qualquer hospedagem estática sem configurar rewrites.
export function App() {
  return (
    <SessaoProvider>
      <HashRouter>
        <RolarParaTopo />
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="caes" element={<Vitrine />} />
            <Route path="caes/:codigo" element={<Ficha />} />
            <Route path="caes/:codigo/adotar" element={<QueroAdotar />} />
            <Route path="como-funciona" element={<ComoFunciona />} />
            <Route path="denuncia" element={<Denuncia />} />
            <Route path="denuncia/acompanhar" element={<AcompanharDenuncia />} />
            <Route path="entrar" element={<Entrar />} />
            <Route path="cadastro" element={<Cadastro />} />
            <Route path="confirmar-email" element={<ConfirmarEmail />} />
            <Route path="esqueci-senha" element={<EsqueciSenha />} />
            <Route path="redefinir-senha" element={<RedefinirSenha />} />
            <Route path="creditos" element={<Creditos />} />
            <Route path="termos" element={<TermosUso />} />
            <Route path="privacidade" element={<PoliticaPrivacidade />} />
            <Route path="termo-adocao" element={<TermoAdocao />} />
            <Route path="instituicao" element={<SoPara papeis={['instituicao']}><PainelInstituicao /></SoPara>} />
            <Route path="instituicao/pedidos" element={<SoPara papeis={['instituicao']}><Pedidos /></SoPara>} />
            <Route path="minha-conta" element={<SoPara papeis={['cidadao']}><MinhaConta /></SoPara>} />
            <Route path="instituicao/acompanhamentos" element={<SoPara papeis={['instituicao']}><AcompanhamentosInstituicao /></SoPara>} />
            <Route path="instituicao/caes/novo" element={<SoPara papeis={['instituicao']}><CaoForm /></SoPara>} />
            <Route path="instituicao/caes/:codigo/editar" element={<SoPara papeis={['instituicao']}><CaoForm /></SoPara>} />
            <Route path="relatorios" element={<SoPara papeis={['instituicao', 'fiscal']}><Relatorios /></SoPara>} />
            <Route path="fiscal" element={<SoPara papeis={['fiscal']}><DenunciasFiscal /></SoPara>} />
            <Route path="fiscal/denuncias/:id" element={<SoPara papeis={['fiscal']}><DenunciaDetalhe /></SoPara>} />
            <Route path="*" element={<NaoEncontrado />} />
          </Route>
        </Routes>
      </HashRouter>
    </SessaoProvider>
  )
}
