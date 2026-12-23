// Termos de Uso, Política de Privacidade e Termo de Adoção (RASCUNHOS — revisão jurídica pendente).
// A versão exibida vem da API (/api/documentos/), a mesma gravada em cada aceite (Consentimento).
import type { ReactNode } from 'react'
import { FileWarning } from 'lucide-react'
import { documentos } from '../data'
import type { VersoesDocumentos } from '../domain/types'
import { POLITICA_PRIVACIDADE, TERMO_ADOCAO, TERMOS_USO, type SecaoDocumento } from '../lib/documentos'
import { useDados } from '../lib/useDados'
import { Titulo } from '../components/visuais'

function Pagina({ titulo, chave, secoes, children }: {
  titulo: string; chave: keyof VersoesDocumentos; secoes?: SecaoDocumento[]; children?: ReactNode
}) {
  const { dados: versoes } = useDados(() => documentos.versoes(), [])
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Titulo kicker="Documento" titulo={titulo} texto={versoes ? `Versão ${versoes[chave]}` : undefined} />
      <p className="mb-6 flex items-start gap-3 rounded-2xl border-2 border-amarelo bg-amarelo-claro px-4 py-3 font-bold">
        <FileWarning className="mt-0.5 shrink-0 text-caramelo-esc" aria-hidden />
        Rascunho para o piloto, ainda sem revisão jurídica. O texto final será publicado antes do lançamento.
      </p>
      <article className="card flex flex-col gap-6 p-6 md:p-8">
        {secoes?.map((s) => (
          <section key={s.titulo}>
            <h2 className="mb-2 text-xl font-extrabold">{s.titulo}</h2>
            {s.paragrafos.map((p) => <p key={p} className="mb-2 font-medium text-suave">{p}</p>)}
          </section>
        ))}
        {children}
      </article>
    </div>
  )
}

export function TermosUso() {
  return <Pagina titulo="Termos de Uso" chave="termosUso" secoes={TERMOS_USO} />
}

export function PoliticaPrivacidade() {
  return <Pagina titulo="Política de Privacidade" chave="politicaPrivacidade" secoes={POLITICA_PRIVACIDADE} />
}

export function TermoAdocao() {
  return (
    <Pagina titulo="Termo de Adoção Responsável" chave="termoAdocao">
      <p className="font-medium text-suave">Ao pedir a adoção e, de novo, ao retirar o cão, o adotante declara que vai:</p>
      <ul className="flex list-disc flex-col gap-2 pl-5 font-medium">{TERMO_ADOCAO.map((t) => <li key={t}>{t}</li>)}</ul>
    </Pagina>
  )
}
