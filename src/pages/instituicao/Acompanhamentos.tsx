// Acompanhamento pós-adoção visto pela ONG (modo api): pendentes, atrasados e entregues, com as mídias.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Mail, Phone } from 'lucide-react'
import { acompanhamentos } from '../../data'
import type { MarcoAcompanhamento, SituacaoMarco } from '../../domain/types'
import { MARCO, fmtData } from '../../lib/rotulos'
import { useDados } from '../../lib/useDados'
import { SoModoApi } from '../../components/formulario'
import { Carregando, Pill, Titulo, Vazio } from '../../components/visuais'

const FILTROS: { id: SituacaoMarco | 'todos'; txt: string }[] = [
  { id: 'atrasado', txt: 'Atrasados' }, { id: 'pendente', txt: 'Pendentes' }, { id: 'entregue', txt: 'Entregues' },
  { id: 'aguardando', txt: 'Futuros' }, { id: 'todos', txt: 'Todos' },
]

export function AcompanhamentosInstituicao() {
  return <SoModoApi><Interno /></SoModoApi>
}

function Interno() {
  const { dados: marcos } = useDados(() => acompanhamentos.listar(), [])
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]['id']>('atrasado')
  if (!marcos) return <Carregando />

  const contagem = (s: SituacaoMarco) => marcos.filter((m) => m.situacao === s).length
  const visiveis = marcos.filter((m) => filtro === 'todos' || m.situacao === filtro)

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <Titulo kicker="Instituição" titulo="Acompanhamento pós-adoção"
        texto="Cada adoção tem 3 envios obrigatórios: 1º mês, 6º mês e 1 ano. A família recebe lembrete por e-mail quando a janela abre e outro se atrasar." />
      <div className="mb-6 flex flex-wrap gap-2">
        {FILTROS.map((f) => (
          <button key={f.id} onClick={() => setFiltro(f.id)} aria-pressed={filtro === f.id}
            className={`rounded-xl border-2 px-4 py-2 font-bold ${filtro === f.id ? 'border-caramelo bg-caramelo-claro text-caramelo-esc' : 'border-borda bg-white'}`}>
            {f.txt}{f.id !== 'todos' && ` (${contagem(f.id)})`}
          </button>
        ))}
      </div>
      {visiveis.length === 0 ? (
        <Vazio pose="dormindo" titulo="Nada por aqui" texto="Nenhum acompanhamento nesta situação." />
      ) : (
        <ul className="flex flex-col gap-4">{visiveis.map((m) => <Item key={m.id} m={m} />)}</ul>
      )}
    </div>
  )
}

function Item({ m }: { m: MarcoAcompanhamento }) {
  return (
    <li className={`card p-5 ${m.situacao === 'atrasado' ? 'border-vermelho/40' : ''}`}>
      <div className="flex flex-wrap items-center gap-2">
        <Link to={`/caes/${m.adocao.cao.codigo}`} className="font-logo text-2xl font-extrabold hover:text-caramelo">{m.adocao.cao.nome}</Link>
        <span className="font-bold">· {m.tipoTexto}</span>
        <Pill className={MARCO[m.situacao].cls}>{MARCO[m.situacao].texto}</Pill>
      </div>
      <p className="text-sm font-semibold text-suave">
        Família: {m.adocao.adotante} · {m.adocao.protocolo} · adoção em {fmtData(m.adocao.concluidoEm)} ·
        {' '}{m.entregueEm ? `enviado em ${fmtData(m.entregueEm)}` : `previsto para ${fmtData(m.previstoPara)} (prazo ${fmtData(m.atrasaEm)})`}
      </p>
      {m.situacao === 'atrasado' && (
        <p className="mt-2 flex flex-wrap items-center gap-3 text-sm font-bold text-vermelho">
          Entre em contato com a família: os dados estão no pedido de adoção.
          <Link to="/instituicao/pedidos" className="inline-flex items-center gap-1 underline"><Phone size={14} aria-hidden /><Mail size={14} aria-hidden /> Ver pedido</Link>
        </p>
      )}
      {m.relato && <p className="mt-3 rounded-2xl bg-creme px-4 py-3 font-medium">"{m.relato}"</p>}
      {m.midias.length > 0 && (
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {m.midias.map((x) => (
            <li key={x.id} className="overflow-hidden rounded-2xl border-2 border-borda bg-creme">
              {x.tipo === 'imagem'
                ? <a href={x.url} target="_blank" rel="noreferrer"><img src={x.url} alt={`Foto de ${m.adocao.cao.nome}`} className="aspect-square w-full object-cover" loading="lazy" /></a>
                : <video src={x.url} controls preload="metadata" className="aspect-square w-full bg-black object-contain" />}
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}
