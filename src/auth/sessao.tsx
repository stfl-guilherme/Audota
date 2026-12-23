// Sessão do usuário nas telas.
//
// Modo local (demonstração): escolher o papel com um clique (PERFIS_DEMO), guardado no localStorage.
// Modo api (sistema real): login com e-mail e senha. A sessão de verdade fica num cookie HttpOnly
// do Django; aqui guardamos só o resumo para a interface, buscado em /api/auth/eu/ ao abrir o site.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Papel } from '../domain/types'
import { MODO, auth, type Conta } from '../data'

export interface Sessao {
  papel: Papel
  nome: string
  detalhe?: string
  instituicaoId?: string
  verificado?: boolean
  email?: string
}

export const PERFIS_DEMO: Record<Exclude<Papel, 'visitante'>, Sessao> = {
  cidadao: { papel: 'cidadao', nome: 'Guilherme S.', detalhe: 'Cidadão · identidade verificada', verificado: true },
  instituicao: { papel: 'instituicao', nome: 'Ana Zanini', detalhe: 'Abrigo Patas da Colônia · Faxinal do Soturno', instituicaoId: 'i1' },
  fiscal: { papel: 'fiscal', nome: 'Fiscalização ambiental', detalhe: 'Consórcio Quarta Colônia · 9 municípios' },
}

/** Para onde cada papel vai depois de entrar (se não veio de uma página específica). */
export function destinoPadrao(s: Sessao) {
  if (s.papel === 'instituicao') return '/instituicao'
  if (s.papel === 'fiscal') return '/fiscal'
  // "Minha conta" só existe no sistema real; na demonstração o cidadão vai para a vitrine.
  if (s.papel === 'cidadao') return MODO === 'api' ? '/minha-conta' : '/caes'
  return '/'
}

const VISITANTE: Sessao = { papel: 'visitante', nome: 'Visitante' }
const CHAVE = 'audota:sessao'

/** Converte a conta da API no resumo usado pelas telas. */
function sessaoDaConta(c: Conta): Sessao {
  if (c.papel === 'instituicao') {
    return { papel: 'instituicao', nome: c.nome, email: c.email, instituicaoId: c.instituicao?.id,
      detalhe: c.instituicao ? `${c.instituicao.nome} · ${c.instituicao.municipio}` : 'Instituição' }
  }
  if (c.papel === 'fiscal') {
    return { papel: 'fiscal', nome: c.nome, email: c.email, detalhe: `Fiscalização · ${c.municipio ?? ''}` }
  }
  if (c.papel === 'cidadao') {
    const verificado = c.nivelVerificacao !== 'nenhum'
    return { papel: 'cidadao', nome: c.nome, email: c.email, verificado,
      detalhe: verificado ? 'Cidadão · conta verificada' : 'Cidadão · verificação pendente' }
  }
  // A equipe usa o Django Admin; no site ela navega como visitante.
  return { ...VISITANTE, nome: c.nome, detalhe: 'Equipe Audota (use o Admin)' }
}

interface Ctx {
  sessao: Sessao
  /** true enquanto descobre se há alguém logado (modo api) */
  carregando: boolean
  /** Só modo local: entra como um perfil de demonstração. */
  entrar: (s: Sessao) => void
  /** Só modo api: login real. Lança ErroDados em caso de erro. */
  login: (email: string, senha: string) => Promise<Sessao>
  sair: () => Promise<void>
}
const SessaoContext = createContext<Ctx | null>(null)

function lerSessaoLocal(): Sessao {
  try {
    const s = localStorage.getItem(CHAVE)
    if (s) {
      const sessao = JSON.parse(s) as Omit<Sessao, 'papel'> & { papel: string }
      if (sessao.papel === 'adotante') sessao.papel = 'cidadao' // nome antigo do papel no protótipo
      return sessao as Sessao
    }
  } catch { /* ignora */ }
  return VISITANTE
}

export function SessaoProvider({ children }: { children: ReactNode }) {
  const [sessao, setSessao] = useState<Sessao>(MODO === 'local' ? lerSessaoLocal : VISITANTE)
  const [carregando, setCarregando] = useState(MODO === 'api')

  useEffect(() => {
    if (MODO !== 'api') return
    auth.eu()
      .then((c) => setSessao(c ? sessaoDaConta(c) : VISITANTE))
      .catch(() => setSessao(VISITANTE))
      .finally(() => setCarregando(false))
  }, [])

  const salvarLocal = (s: Sessao) => {
    setSessao(s)
    try { localStorage.setItem(CHAVE, JSON.stringify(s)) } catch { /* ignora */ }
  }

  const login = useCallback(async (email: string, senha: string) => {
    const s = sessaoDaConta(await auth.entrar(email, senha))
    setSessao(s)
    return s
  }, [])

  const sair = useCallback(async () => {
    if (MODO === 'api') {
      try { await auth.sair() } catch { /* mesmo com erro de rede, limpa a tela */ }
      setSessao(VISITANTE)
    } else {
      salvarLocal(VISITANTE)
    }
  }, [])

  return (
    <SessaoContext.Provider value={{ sessao, carregando, entrar: salvarLocal, login, sair }}>
      {children}
    </SessaoContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSessao() {
  const ctx = useContext(SessaoContext)
  if (!ctx) throw new Error('useSessao fora do SessaoProvider')
  return ctx
}
