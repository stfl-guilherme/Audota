import type { ReactNode } from 'react'
import type { Cao } from '../domain/types'

export const MASCOTE_NOME = 'Caramelo' // provisório — trocar quando a equipe decidir

export type Pose =
  | 'acenando' | 'prancheta' | 'lupa' | 'coracao' | 'cracha' | 'alerta'
  | 'dormindo' | 'pulando' | 'apontando' | 'selfie' | 'duvida' | 'saude'

export function Mascote({ pose, className = '', alt }: { pose: Pose; className?: string; alt?: string }) {
  return (
    <img
      src={`./mascote/caramelo-${pose}.png`}
      alt={alt ?? `${MASCOTE_NOME}, o mascote do Audota`}
      className={`pointer-events-none select-none ${className}`}
      draggable={false}
    />
  )
}

function misturar(hex: string, alvo: string, t: number) {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  const [a, b] = [p(hex), p(alvo)]
  return `#${a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('')}`
}

/**
 * Foto do cão quando existe; senão, retrato ilustrado gerado pela ficha (cor da pelagem e orelhas).
 */
export function RetratoCao({ cao, className = '' }: { cao: Pick<Cao, 'pelagem' | 'orelhas' | 'nome' | 'foto'>; className?: string }) {
  if (cao.foto) {
    return (
      <img src={cao.foto.arquivo} alt={`Foto de ${cao.nome}`} loading="lazy" draggable={false}
        className={`object-cover ${className}`} style={{ objectPosition: cao.foto.posicao, background: '#EDE4D3' }} />
    )
  }
  const pelo = cao.pelagem.corHex
  const claro = misturar(pelo, '#FFF8EE', 0.55)
  const escuro = misturar(pelo, '#142028', 0.3)
  const fundo = misturar(pelo, '#F8F4EA', 0.82)
  const contorno = '#142028'
  return (
    <div className={`grid place-items-center overflow-hidden ${className}`} style={{ background: fundo }}>
    <svg viewBox="0 0 200 200" className="h-full max-h-full w-full" role="img" aria-label={`Ilustração de ${cao.nome}`}>
      <rect width="200" height="200" fill={fundo} />
      <circle cx="100" cy="230" r="120" fill={misturar(pelo, '#F8F4EA', 0.65)} />
      {/* corpo */}
      <path d="M48 200 C52 160 70 148 100 148 C130 148 148 160 152 200 Z" fill={pelo} stroke={contorno} strokeWidth="4" />
      <path d="M80 200 C82 172 90 162 100 162 C110 162 118 172 120 200 Z" fill={claro} />
      {/* orelhas */}
      {cao.orelhas === 'caidas' ? (
        <>
          <path d="M52 78 C34 86 30 122 42 140 C54 146 64 128 66 104 Z" fill={escuro} stroke={contorno} strokeWidth="4" strokeLinejoin="round" />
          <path d="M148 78 C166 86 170 122 158 140 C146 146 136 128 134 104 Z" fill={escuro} stroke={contorno} strokeWidth="4" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <path d="M58 98 C40 78 36 46 50 34 C64 34 82 54 90 70 Z" fill={escuro} stroke={contorno} strokeWidth="4" strokeLinejoin="round" />
          <path d="M142 98 C160 78 164 46 150 34 C136 34 118 54 110 70 Z" fill={escuro} stroke={contorno} strokeWidth="4" strokeLinejoin="round" />
          <path d="M62 84 C52 70 50 52 55 44 C64 46 74 58 80 70 Z" fill="#C9705E" opacity=".5" />
          <path d="M138 84 C148 70 150 52 145 44 C136 46 126 58 120 70 Z" fill="#C9705E" opacity=".5" />
        </>
      )}
      {/* cabeça */}
      <ellipse cx="100" cy="104" rx="52" ry="50" fill={pelo} stroke={contorno} strokeWidth="4" />
      <ellipse cx="100" cy="130" rx="30" ry="22" fill={claro} />
      {/* olhos */}
      {[78, 122].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="98" rx="10" ry="11" fill="#fff" stroke={contorno} strokeWidth="3" />
          <circle cx={x + 1} cy="100" r="6" fill={contorno} />
          <circle cx={x + 3} cy="97" r="2" fill="#fff" />
        </g>
      ))}
      {/* focinho e boca */}
      <ellipse cx="100" cy="121" rx="11" ry="8" fill={contorno} />
      <ellipse cx="97" cy="118" rx="3.5" ry="2" fill="#fff" opacity=".7" />
      <path d="M100 129 L100 136 M86 136 C92 144 108 144 114 136" stroke={contorno} strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <path d="M95 141 C96 150 104 150 105 141 Z" fill="#E2604A" stroke={contorno} strokeWidth="2.5" />
    </svg>
    </div>
  )
}

export function Pill({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`pill ${className}`}>{children}</span>
}

export function Vazio({ pose = 'duvida', titulo, texto, children }: { pose?: Pose; titulo: string; texto?: string; children?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-10 text-center">
      <Mascote pose={pose} className="h-40 w-auto" />
      <h3 className="text-xl font-extrabold">{titulo}</h3>
      {texto && <p className="max-w-md text-suave">{texto}</p>}
      {children}
    </div>
  )
}

export function Carregando({ texto = 'Buscando os dados…' }: { texto?: string }) {
  return (
    <div className="flex flex-col items-center gap-2 py-16 text-suave" role="status">
      <Mascote pose="dormindo" className="flutua h-28 w-auto" alt="" />
      <p className="font-semibold">{texto}</p>
    </div>
  )
}

export function Titulo({ kicker, titulo, texto, children }: { kicker?: string; titulo: string; texto?: string; children?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-3xl">
        {kicker && <p className="kicker mb-2">{kicker}</p>}
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{titulo}</h1>
        {texto && <p className="mt-2 text-lg text-suave">{texto}</p>}
      </div>
      {children}
    </div>
  )
}
