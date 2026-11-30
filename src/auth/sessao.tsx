// Login de DEMONSTRAÇÃO: escolher o papel com um clique.
// Na versão real, a identidade viria do gov.br (adotante) ou de cadastro aprovado (instituição/fiscal).
import { createContext, useContext, useState, type ReactNode } from 'react'
import type { Papel } from '../domain/types'

export interface Sessao {
  papel: Papel
  nome: string
  detalhe?: string
  instituicaoId?: string
  verificado?: boolean
}

export const PERFIS_DEMO: Record<Exclude<Papel, 'visitante'>, Sessao> = {
  adotante: { papel: 'adotante', nome: 'Guilherme S.', detalhe: 'Adotante · identidade verificada (gov.br)', verificado: true },
  instituicao: { papel: 'instituicao', nome: 'Ana Zanini', detalhe: 'Abrigo Patas da Colônia · Faxinal do Soturno', instituicaoId: 'i1' },
  fiscal: { papel: 'fiscal', nome: 'Fiscalização ambiental', detalhe: 'Consórcio Quarta Colônia · 9 municípios' },
}

const VISITANTE: Sessao = { papel: 'visitante', nome: 'Visitante' }
const CHAVE = 'audota:sessao'

interface Ctx { sessao: Sessao; entrar: (s: Sessao) => void; sair: () => void }
const SessaoContext = createContext<Ctx | null>(null)

function lerSessao(): Sessao {
  try {
    const s = localStorage.getItem(CHAVE)
    if (s) return JSON.parse(s) as Sessao
  } catch { /* ignora */ }
  return VISITANTE
}

export function SessaoProvider({ children }: { children: ReactNode }) {
  const [sessao, setSessao] = useState<Sessao>(lerSessao)
  const salvar = (s: Sessao) => {
    setSessao(s)
    try { localStorage.setItem(CHAVE, JSON.stringify(s)) } catch { /* ignora */ }
  }
  return (
    <SessaoContext.Provider value={{ sessao, entrar: salvar, sair: () => salvar(VISITANTE) }}>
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
