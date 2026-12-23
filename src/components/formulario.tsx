import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { MODO } from '../data'
import { Vazio } from './visuais'

/** Envolve telas que só existem no sistema real: no modo local mostra um aviso. */
export function SoModoApi({ children }: { children: ReactNode }) {
  if (MODO === 'api') return <>{children}</>
  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <Vazio pose="duvida" titulo="Disponível no sistema real" texto="Esta é a demonstração local do Audota. Esta função existe no modo api (com o backend Django).">
        <Link to="/" className="btn-primario">Voltar ao início</Link>
      </Vazio>
    </div>
  )
}

/** Mensagem de erro de um campo, vinda da API. */
export function ErroCampo({ erros, campo }: { erros: Record<string, string[]>; campo: string }) {
  const m = erros[campo]
  return m ? <p className="mt-1 text-sm font-bold text-vermelho">{m.join(' ')}</p> : null
}

export function Alerta({ tipo = 'erro', children }: { tipo?: 'erro' | 'ok' | 'aviso'; children: ReactNode }) {
  const cls = { erro: 'bg-vermelho-claro text-vermelho', ok: 'bg-verde-claro text-verde', aviso: 'bg-amarelo-claro text-caramelo-esc' }[tipo]
  return <div role={tipo === 'erro' ? 'alert' : 'status'} className={`rounded-2xl px-4 py-3 font-semibold ${cls}`}>{children}</div>
}

/** Botão de opção (sim/não, casa/apartamento) no estilo do protótipo. */
export function Opcao({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={ativo}
      className={`flex-1 rounded-xl border-2 px-4 py-2.5 font-bold transition ${ativo ? 'border-caramelo bg-caramelo-claro text-caramelo-esc' : 'border-borda bg-white hover:border-caramelo/50'}`}>
      {children}
    </button>
  )
}
