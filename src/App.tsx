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
import { ComoFunciona, Creditos, NaoEncontrado } from './pages/Simples'
import { Denuncia, AcompanharDenuncia } from './pages/Denuncia'
import { PainelInstituicao } from './pages/instituicao/Painel'
import { Pedidos } from './pages/instituicao/Pedidos'
import { Relatorios } from './pages/Relatorios'
import { DenunciasFiscal } from './pages/fiscal/Denuncias'

/** Protege rotas internas: sem o papel certo, manda para a tela de entrar. */
function SoPara({ papeis, children }: { papeis: Papel[]; children: ReactNode }) {
  const { sessao } = useSessao()
  return papeis.includes(sessao.papel) ? children : <Navigate to="/entrar" replace />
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
            <Route path="creditos" element={<Creditos />} />
            <Route path="instituicao" element={<SoPara papeis={['instituicao']}><PainelInstituicao /></SoPara>} />
            <Route path="instituicao/pedidos" element={<SoPara papeis={['instituicao']}><Pedidos /></SoPara>} />
            <Route path="relatorios" element={<SoPara papeis={['instituicao', 'fiscal']}><Relatorios /></SoPara>} />
            <Route path="fiscal" element={<SoPara papeis={['fiscal']}><DenunciasFiscal /></SoPara>} />
            <Route path="*" element={<NaoEncontrado />} />
          </Route>
        </Routes>
      </HashRouter>
    </SessaoProvider>
  )
}
