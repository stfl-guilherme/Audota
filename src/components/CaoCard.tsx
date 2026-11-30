import { Link } from 'react-router-dom'
import { MapPin } from 'lucide-react'
import type { Cao } from '../domain/types'
import { idadeTexto, statusVacinas } from '../lib/regras'
import { PORTE, SITUACAO, VACINAS } from '../lib/rotulos'
import { Pill, RetratoCao } from './visuais'

export function CaoCard({ cao }: { cao: Cao }) {
  const vac = VACINAS[statusVacinas(cao.vacinas)]
  return (
    <Link
      to={`/caes/${cao.codigo}`}
      className="card group flex flex-col overflow-hidden transition hover:-translate-y-1 hover:shadow-alto focus-visible:outline-3 focus-visible:outline-caramelo"
    >
      <div className="relative">
        <RetratoCao cao={cao} className="aspect-[4/3] w-full" />
        {cao.situacao !== 'disponivel' && (
          <Pill className={`absolute top-3 left-3 ${SITUACAO[cao.situacao].cls}`}>{SITUACAO[cao.situacao].texto}</Pill>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-logo text-2xl font-extrabold leading-none group-hover:text-caramelo">{cao.nome}</h3>
          <span className="text-sm font-bold text-suave">{cao.sexo === 'macho' ? '♂ Macho' : '♀ Fêmea'}</span>
        </div>
        <p className="text-sm font-semibold text-suave">
          {PORTE[cao.porte]} · {idadeTexto(cao.nascimento, cao.idadeAproximada)} · {cao.racaProvavel}
        </p>
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
          <Pill className={vac.cls}>{vac.texto}</Pill>
          <Pill className={cao.castrado ? 'bg-verde-claro text-verde' : 'bg-amarelo-claro text-caramelo-esc'}>
            {cao.castrado ? 'Castrado' : 'Não castrado'}
          </Pill>
        </div>
        <p className="flex items-center gap-1 text-sm font-semibold text-suave">
          <MapPin size={15} aria-hidden /> {cao.municipio}
        </p>
      </div>
    </Link>
  )
}
