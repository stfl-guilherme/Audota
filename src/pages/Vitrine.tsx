import { useSearchParams } from 'react-router-dom'
import { Search, X } from 'lucide-react'
import { caes } from '../data'
import type { Municipio, Porte } from '../domain/types'
import type { FaixaIdade } from '../lib/regras'
import { useDados, useMunicipios } from '../lib/useDados'
import { CaoCard } from '../components/CaoCard'
import { Carregando, Titulo, Vazio } from '../components/visuais'

export function Vitrine() {
  const [params, setParams] = useSearchParams()
  const filtros = {
    porte: (params.get('porte') || undefined) as Porte | undefined,
    idade: (params.get('idade') || undefined) as FaixaIdade | undefined,
    municipio: (params.get('municipio') || undefined) as Municipio | undefined,
    busca: params.get('q') || undefined,
  }
  const municipiosAtivos = useMunicipios()
  const chave = params.toString()
  const { dados, carregando } = useDados(() => caes.listar(filtros), [chave])

  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params)
    if (v) p.set(k, v); else p.delete(k)
    setParams(p, { replace: true })
  }
  const temFiltro = Boolean(chave)

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Titulo kicker="Adoção" titulo="Cães esperando um lar" texto="Sem login: qualquer pessoa pode conhecer os cães. Para adotar, você verifica sua identidade." />

      <div className="card mb-8 grid gap-4 p-5 md:grid-cols-[2fr_1fr_1fr_1.4fr_auto] md:items-end">
        <div>
          <label htmlFor="q" className="rotulo">Buscar</label>
          <div className="relative">
            <Search size={18} className="absolute top-1/2 left-3 -translate-y-1/2 text-suave" aria-hidden />
            <input id="q" className="campo pl-10" placeholder="Nome, raça, cor ou código" value={filtros.busca ?? ''} onChange={(e) => set('q', e.target.value)} />
          </div>
        </div>
        <div>
          <label htmlFor="porte" className="rotulo">Porte</label>
          <select id="porte" className="campo" value={filtros.porte ?? ''} onChange={(e) => set('porte', e.target.value)}>
            <option value="">Todos</option>
            <option value="pequeno">Pequeno</option>
            <option value="medio">Médio</option>
            <option value="grande">Grande</option>
          </select>
        </div>
        <div>
          <label htmlFor="idade" className="rotulo">Idade</label>
          <select id="idade" className="campo" value={filtros.idade ?? ''} onChange={(e) => set('idade', e.target.value)}>
            <option value="">Todas</option>
            <option value="filhote">Filhote (até 1 ano)</option>
            <option value="adulto">Adulto (1 a 7 anos)</option>
            <option value="idoso">Idoso (8+ anos)</option>
          </select>
        </div>
        <div>
          <label htmlFor="municipio" className="rotulo">Cidade</label>
          <select id="municipio" className="campo" value={filtros.municipio ?? ''} onChange={(e) => set('municipio', e.target.value)}>
            <option value="">{municipiosAtivos.length > 1 ? 'Toda a Quarta Colônia' : 'Todas'}</option>
            {municipiosAtivos.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <button className="btn-secundario" onClick={() => setParams({}, { replace: true })} disabled={!temFiltro}>
          <X size={18} aria-hidden /> Limpar
        </button>
      </div>

      {carregando && !dados ? (
        <Carregando />
      ) : dados && dados.length > 0 ? (
        <>
          <p className="mb-4 font-semibold text-suave">{dados.length} {dados.length === 1 ? 'cão encontrado' : 'cães encontrados'}</p>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {dados.map((c) => <CaoCard key={c.id} cao={c} />)}
          </div>
        </>
      ) : (
        <Vazio pose="lupa" titulo="Nenhum cão com esses filtros" texto="Tente outra cidade ou outro porte. Novos cães são cadastrados toda semana.">
          <button className="btn-primario" onClick={() => setParams({}, { replace: true })}>Ver todos os cães</button>
        </Vazio>
      )}
    </div>
  )
}
