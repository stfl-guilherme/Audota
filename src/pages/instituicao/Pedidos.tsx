import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, MessageCircle, X } from 'lucide-react'
import { useSessao } from '../../auth/sessao'
import { caes, pedidos } from '../../data'
import type { StatusPedido } from '../../domain/types'
import { PEDIDO, fmtData } from '../../lib/rotulos'
import { useDados } from '../../lib/useDados'
import { Carregando, Pill, RetratoCao, Titulo, Vazio } from '../../components/visuais'

const FILTROS: { id: 'abertos' | StatusPedido | 'todos'; txt: string }[] = [
  { id: 'abertos', txt: 'Em aberto' }, { id: 'aprovado', txt: 'Aprovados' }, { id: 'recusado', txt: 'Recusados' }, { id: 'todos', txt: 'Todos' },
]

export function Pedidos() {
  const { sessao } = useSessao()
  const instituicaoId = sessao.instituicaoId!
  const { dados: peds } = useDados(() => pedidos.listar({ instituicaoId }), [instituicaoId])
  const { dados: lista } = useDados(() => caes.listar({ instituicaoId, incluirIndisponiveis: true }), [instituicaoId])
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]['id']>('abertos')

  if (!peds || !lista) return <Carregando />

  const visiveis = peds.filter((p) =>
    filtro === 'todos' ? true : filtro === 'abertos' ? p.status === 'novo' || p.status === 'em_analise' : p.status === filtro)

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <Titulo kicker="Instituição" titulo="Pedidos de adoção" texto="Analise, converse com a pessoa e aprove ou recuse. Ao aprovar, o cão passa para adotado e a retirada fica registrada." />
      <div className="mb-6 flex flex-wrap gap-2">
        {FILTROS.map((f) => (
          <button key={f.id} onClick={() => setFiltro(f.id)} aria-pressed={filtro === f.id}
            className={`rounded-xl border-2 px-4 py-2 font-bold ${filtro === f.id ? 'border-caramelo bg-caramelo-claro text-caramelo-esc' : 'border-borda bg-white'}`}>
            {f.txt}
          </button>
        ))}
      </div>

      {visiveis.length === 0 ? (
        <Vazio pose="dormindo" titulo="Nenhum pedido aqui" texto="Quando alguém pedir para adotar um dos seus cães, aparece nesta lista." />
      ) : (
        <ul className="flex flex-col gap-4">
          {visiveis.map((p) => {
            const cao = lista.find((c) => c.id === p.caoId)
            const aberto = p.status === 'novo' || p.status === 'em_analise'
            return (
              <li key={p.id} className="card grid grid-cols-1 gap-5 p-5 md:grid-cols-[auto_1fr_auto]">
                {cao && <RetratoCao cao={cao} className="h-24 w-24 rounded-2xl" />}
                <div className="flex min-w-0 flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-extrabold">{p.adotante}</h2>
                    <span className="text-suave">quer adotar</span>
                    {cao && <Link to={`/caes/${cao.codigo}`} className="font-logo text-xl font-extrabold text-caramelo hover:underline">{cao.nome}</Link>}
                    <Pill className={PEDIDO[p.status].cls}>{PEDIDO[p.status].texto}</Pill>
                  </div>
                  <p className="text-sm font-semibold break-words text-suave">{p.protocolo} · enviado em {fmtData(p.criadoEm)} · identidade verificada</p>
                  <div className="flex flex-wrap gap-2 text-sm">
                    <Pill className="bg-creme">{p.municipio}</Pill>
                    <Pill className="bg-creme">{p.moradia === 'casa' ? 'Casa' : 'Apartamento'} {p.imovel === 'proprio' ? 'própria' : 'alugada'}</Pill>
                    <Pill className="bg-creme">{p.temQuintal ? 'Com quintal' : 'Sem quintal'}</Pill>
                    <Pill className="bg-creme">Outros animais: {p.outrosAnimais || 'nenhum'}</Pill>
                  </div>
                  <p className="rounded-2xl bg-creme px-4 py-3 font-medium break-words">"{p.motivo}"</p>
                </div>
                {aberto && (
                  <div className="flex flex-col gap-2 sm:flex-row md:flex-col">
                    <button className="btn-primario bg-verde hover:bg-verde/85" onClick={() => pedidos.decidir(p.id, 'aprovado', sessao.nome)}>
                      <Check size={18} aria-hidden /> Aprovar
                    </button>
                    {p.status === 'novo' && (
                      <button className="btn-secundario" onClick={() => pedidos.decidir(p.id, 'em_analise', sessao.nome)}>
                        <MessageCircle size={18} aria-hidden /> Conversar
                      </button>
                    )}
                    <button className="btn-secundario text-vermelho" onClick={() => pedidos.decidir(p.id, 'recusado', sessao.nome)}>
                      <X size={18} aria-hidden /> Recusar
                    </button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
