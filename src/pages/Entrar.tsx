import { useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { PERFIS_DEMO, useSessao } from '../auth/sessao'
import { Mascote, Titulo, type Pose } from '../components/visuais'

const opcoes: { chave: keyof typeof PERFIS_DEMO; pose: Pose; titulo: string; texto: string; destino: string }[] = [
  { chave: 'adotante', pose: 'coracao', titulo: 'Quero adotar', texto: 'Pessoa com identidade verificada pelo gov.br. Faz pedidos e manda fotos depois da adoção.', destino: '/caes' },
  { chave: 'instituicao', pose: 'prancheta', titulo: 'Sou instituição', texto: 'Abrigo, ONG, protetor ou prefeitura. Cadastra cães, recebe alertas e aprova adoções.', destino: '/instituicao' },
  { chave: 'fiscal', pose: 'alerta', titulo: 'Sou fiscal', texto: 'Fiscalização ambiental dos municípios. Recebe denúncias e atualiza o andamento.', destino: '/fiscal' },
]

export function Entrar() {
  const { entrar } = useSessao()
  const navigate = useNavigate()
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Titulo kicker="Demonstração" titulo="Entrar como…" texto="Escolha um perfil para conhecer o Audota por cada lado. Na versão real, cada perfil tem login próprio e verificação." />
      <div className="grid gap-5 md:grid-cols-3">
        {opcoes.map((o) => {
          const p = PERFIS_DEMO[o.chave]
          return (
            <button key={o.chave} onClick={() => { entrar(p); navigate(o.destino) }}
              className="card group flex flex-col items-center gap-3 p-7 text-center transition hover:-translate-y-1 hover:border-caramelo hover:shadow-alto">
              <Mascote pose={o.pose} className="h-40 w-auto" alt="" />
              <h2 className="text-2xl font-extrabold">{o.titulo}</h2>
              <p className="text-suave">{o.texto}</p>
              <p className="mt-auto rounded-xl bg-creme px-3 py-2 text-sm font-bold">{p.nome}<span className="block font-semibold text-suave">{p.detalhe}</span></p>
              <span className="btn-primario mt-2 w-full">Entrar <ArrowRight size={18} aria-hidden /></span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
