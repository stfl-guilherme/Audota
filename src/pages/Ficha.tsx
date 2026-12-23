import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft, Baby, Cat, Dog, Heart, Home as Casa, Lock, MapPin, Syringe, Zap,
} from 'lucide-react'
import { useSessao } from '../auth/sessao'
import { MODO, caes, instituicoes } from '../data'
import type { Cao } from '../domain/types'
import { dicasDeCuidado, idadeTexto, statusVacinas } from '../lib/regras'
import { CONVIVIO, PORTE, SITUACAO, VACINAS, fmtData } from '../lib/rotulos'
import { useDados } from '../lib/useDados'
import { Carregando, Mascote, Pill, RetratoCao, Vazio } from '../components/visuais'

type Aba = 'aparencia' | 'saude' | 'comportamento' | 'historico' | 'origem'

export function Ficha() {
  const { codigo = '' } = useParams()
  const { sessao } = useSessao()
  const { dados: cao, carregando } = useDados(() => caes.buscarPorCodigo(codigo), [codigo])
  const { dados: inst } = useDados(() => (cao ? instituicoes.buscar(cao.instituicaoId) : Promise.resolve(undefined)), [cao?.instituicaoId])
  const [aba, setAba] = useState<Aba>('aparencia')
  // Dados internos (aba Origem): só vêm se o cão for da instituição logada (a API confere).
  const ehInstituicao = sessao.papel === 'instituicao'
  const { dados: completo } = useDados(
    () => (ehInstituicao ? caes.buscarDaInstituicao(codigo) : Promise.resolve(undefined)), [codigo, ehInstituicao])

  if (carregando && !cao) return <Carregando />
  if (!cao) return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <Vazio titulo="Não achei essa ficha" texto={`O código ${codigo} não existe ou o cão foi removido.`}>
        <Link to="/caes" className="btn-primario">Ver cães disponíveis</Link>
      </Vazio>
    </div>
  )

  const vac = VACINAS[statusVacinas(cao.vacinas)]
  const podeAdotar = cao.situacao === 'disponivel' || cao.situacao === 'em_adocao'
  const ehDaInstituicao = sessao.papel === 'instituicao' && sessao.instituicaoId === cao.instituicaoId
  const abas: { id: Aba; txt: string }[] = [
    { id: 'aparencia', txt: 'Aparência' },
    { id: 'saude', txt: 'Saúde' },
    { id: 'comportamento', txt: 'Comportamento' },
    { id: 'historico', txt: 'Histórico' },
    { id: 'origem', txt: 'Origem' },
  ]

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Link to="/caes" className="mb-6 inline-flex items-center gap-1 font-bold text-suave hover:text-caramelo">
        <ArrowLeft size={18} aria-hidden /> Voltar para a vitrine
      </Link>

      {/* CABEÇALHO DA FICHA */}
      <div className="card grid overflow-hidden md:grid-cols-[380px_1fr]">
        <RetratoCao cao={cao} className="aspect-square w-full md:h-full" />
        <div className="flex flex-col gap-5 p-6 md:p-8">
          <div>
            <p className="font-mono text-sm font-bold text-suave">{cao.codigo}</p>
            <h1 className="font-logo text-5xl font-extrabold leading-none">{cao.nome}</h1>
            <p className="mt-2 text-lg font-semibold text-suave">{cao.racaProvavel}
              <span className="ml-2 text-sm">(estimativa do {cao.avaliadoPor === 'veterinario' ? 'veterinário' : 'cuidador'})</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Pill className={SITUACAO[cao.situacao].cls}>{SITUACAO[cao.situacao].texto}</Pill>
            <Pill className={vac.cls}><Syringe size={14} aria-hidden /> {vac.texto}</Pill>
            <Pill className={cao.castrado ? 'bg-verde-claro text-verde' : 'bg-amarelo-claro text-caramelo-esc'}>{cao.castrado ? 'Castrado' : 'Castração pendente'}</Pill>
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
            <Dado rotulo="Sexo">{cao.sexo === 'macho' ? 'Macho' : 'Fêmea'}</Dado>
            <Dado rotulo="Porte">{PORTE[cao.porte]}{cao.tamanhoAdultoEsperado && ` (adulto: ${PORTE[cao.tamanhoAdultoEsperado].toLowerCase()})`}</Dado>
            <Dado rotulo="Idade">{idadeTexto(cao.nascimento, cao.idadeAproximada)}</Dado>
            <Dado rotulo="Peso">{cao.pesoKg} kg</Dado>
            <Dado rotulo="Cidade"><MapPin size={15} className="mr-1 inline" aria-hidden />{cao.municipio}</Dado>
            <Dado rotulo="Responsável">{inst?.nome ?? '…'}</Dado>
          </dl>
          <div className="mt-auto flex flex-wrap items-center gap-3 border-t-2 border-borda pt-5">
            {podeAdotar ? (
              <Link to={`/caes/${cao.codigo}/adotar`} className="btn-primario px-6 text-lg"><Heart size={20} aria-hidden /> Quero adotar</Link>
            ) : (
              <p className="font-bold text-suave">{cao.situacao === 'adotado' ? `${cao.nome} já encontrou um lar 💛` : `${cao.nome} está em tratamento e logo volta para adoção.`}</p>
            )}
            {cao.situacao === 'em_adocao' && <p className="text-sm font-semibold text-suave">Já existe um pedido em análise, mas você ainda pode se candidatar.</p>}
            {MODO === 'api' && ehDaInstituicao && <Link to={`/instituicao/caes/${cao.codigo}/editar`} className="btn-secundario ml-auto">Editar ficha</Link>}
          </div>
        </div>
      </div>

      {/* ABAS */}
      <div className="mt-8 flex gap-1 overflow-x-auto border-b-2 border-borda" role="tablist">
        {abas.map((a) => (
          <button key={a.id} role="tab" aria-selected={aba === a.id} onClick={() => setAba(a.id)}
            className={`-mb-0.5 shrink-0 border-b-4 px-4 py-3 font-extrabold transition ${aba === a.id ? 'border-caramelo text-caramelo' : 'border-transparent text-suave hover:text-tinta'}`}>
            {a.txt}{a.id === 'origem' && <Lock size={14} className="ml-1 inline" aria-label="restrito" />}
          </button>
        ))}
      </div>

      <div className="pt-6">
        {aba === 'aparencia' && <AbaAparencia cao={cao} />}
        {aba === 'saude' && <AbaSaude cao={cao} />}
        {aba === 'comportamento' && <AbaComportamento cao={cao} />}
        {aba === 'historico' && <AbaHistorico cao={cao} />}
        {aba === 'origem' && <AbaOrigem cao={completo ?? cao} liberado={ehDaInstituicao && Boolean((completo ?? cao).interno)} />}
      </div>
    </div>
  )
}

function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-extrabold tracking-wider text-suave uppercase">{rotulo}</dt>
      <dd className="font-bold">{children}</dd>
    </div>
  )
}

function Bloco({ titulo, children, className = '' }: { titulo: string; children: ReactNode; className?: string }) {
  return (
    <section className={`card p-6 ${className}`}>
      <h2 className="mb-4 text-xl font-extrabold">{titulo}</h2>
      {children}
    </section>
  )
}

function AbaAparencia({ cao }: { cao: Cao }) {
  const dicas = dicasDeCuidado(cao)
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
      <Bloco titulo="Como ele é">
        <dl className="grid grid-cols-2 gap-4">
          <Dado rotulo="Pelagem">{cao.pelagem.cor}, {cao.pelagem.tipo}</Dado>
          <Dado rotulo="Queda de pelo">{cao.pelagem.queda === 'media' ? 'média' : cao.pelagem.queda}</Dado>
          <Dado rotulo="Orelhas">{cao.orelhas === 'em_pe' ? 'Em pé' : 'Caídas'}</Dado>
          <Dado rotulo="Cauda">{cao.cauda === 'longa' ? 'Longa' : 'Curta'}</Dado>
          <Dado rotulo="Olhos">{cao.olhos}</Dado>
          <Dado rotulo="Microchip">{cao.microchip ?? 'Não possui'}</Dado>
          {cao.sinaisParticulares && <div className="col-span-2"><Dado rotulo="Sinais particulares">{cao.sinaisParticulares}</Dado></div>}
        </dl>
        {cao.sensibilidades.length > 0 && (
          <div className="mt-5">
            <p className="mb-2 text-xs font-extrabold tracking-wider text-suave uppercase">Sensibilidades</p>
            <div className="flex flex-wrap gap-2">{cao.sensibilidades.map((s) => <Pill key={s} className="bg-amarelo-claro text-caramelo-esc">{s}</Pill>)}</div>
          </div>
        )}
      </Bloco>
      <section className="flex gap-4 rounded-3xl border-2 border-caramelo/25 bg-caramelo-claro p-6">
        <Mascote pose="apontando" className="h-36 w-auto shrink-0 self-end" alt="" />
        <div>
          <h2 className="text-xl font-extrabold">Dicas de cuidado</h2>
          <p className="mb-3 text-sm font-semibold text-suave">Geradas automaticamente pela raça provável, porte e sensibilidades.</p>
          {dicas.length ? (
            <ul className="flex list-disc flex-col gap-2 pl-5 font-medium">{dicas.map((d) => <li key={d}>{d}</li>)}</ul>
          ) : <p className="font-medium">Nenhum cuidado especial além do básico: carinho, vacinas e passeios.</p>}
        </div>
      </section>
    </div>
  )
}

function AbaSaude({ cao }: { cao: Cao }) {
  const st = statusVacinas(cao.vacinas)
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.4fr_1fr]">
      <Bloco titulo="Carteira de vacinação">
        <div className="mb-4"><Pill className={VACINAS[st].cls}>{VACINAS[st].texto}</Pill></div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b-2 border-borda text-xs tracking-wider text-suave uppercase">
                <th className="py-2 pr-3">Vacina</th><th className="py-2 pr-3">Dose</th><th className="py-2 pr-3">Aplicada</th><th className="py-2">Próxima</th>
              </tr>
            </thead>
            <tbody>
              {cao.vacinas.map((v, i) => {
                const atrasada = v.prevista && new Date(v.prevista) < new Date()
                return (
                  <tr key={i} className="border-b border-borda last:border-0">
                    <td className="py-2.5 pr-3 font-bold">{v.nome}</td>
                    <td className="py-2.5 pr-3">{v.dose}</td>
                    <td className="py-2.5 pr-3">{v.aplicadaEm ? fmtData(v.aplicadaEm) : <span className="text-suave">Pendente</span>}</td>
                    <td className={`py-2.5 font-semibold ${atrasada ? 'text-vermelho' : ''}`}>{v.prevista ? `${fmtData(v.prevista)}${atrasada ? ' · atrasada' : ''}` : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-sm text-suave">O sistema sugere a data da próxima dose; o calendário final é definido pelo veterinário.</p>
      </Bloco>
      <div className="flex flex-col gap-5">
        <Bloco titulo="Castração e vermífugo">
          <dl className="grid grid-cols-2 gap-4">
            <Dado rotulo="Castrado">{cao.castrado ? 'Sim' : 'Não'}</Dado>
            {!cao.castrado && <Dado rotulo="Motivo">{cao.castracao?.motivoPendente ?? '—'}</Dado>}
            <Dado rotulo="Vermífugo (última)">{fmtData(cao.vermifugo.ultima)}</Dado>
            <Dado rotulo="Vermífugo (próxima)">{fmtData(cao.vermifugo.proxima)}</Dado>
          </dl>
        </Bloco>
        <Bloco titulo="Doenças e cuidados">
          <ul className="flex flex-col gap-2 font-medium">
            {cao.doencas.length ? cao.doencas.map((d) => <li key={d}>• {d}</li>) : <li>Nenhuma doença registrada.</li>}
            {cao.deficiencias && <li>• Deficiência: {cao.deficiencias}</li>}
            {cao.cuidadosEspeciais && <li>• Cuidados especiais: {cao.cuidadosEspeciais}</li>}
          </ul>
        </Bloco>
      </div>
    </div>
  )
}

function AbaComportamento({ cao }: { cao: Cao }) {
  const c = cao.comportamento
  const conv = [
    { icone: <Baby aria-hidden />, txt: 'Crianças', v: c.criancas },
    { icone: <Dog aria-hidden />, txt: 'Outros cães', v: c.caes },
    { icone: <Cat aria-hidden />, txt: 'Gatos', v: c.gatos },
  ]
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Bloco titulo="Jeito de ser">
        <div className="mb-5 flex flex-wrap gap-2">{c.temperamento.map((t) => <Pill key={t} className="bg-caramelo-claro text-caramelo-esc">{t}</Pill>)}</div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs font-extrabold tracking-wider text-suave uppercase">Energia</p>
            <p className="mt-1 flex gap-1" aria-label={`Energia ${c.energia} de 3`}>
              {[1, 2, 3].map((n) => <Zap key={n} className={n <= c.energia ? 'fill-amarelo text-caramelo' : 'text-borda'} aria-hidden />)}
            </p>
          </div>
          <Dado rotulo="Moradia ideal"><Casa size={16} className="mr-1 inline" aria-hidden />
            {c.moradia === 'apartamento' ? 'Apartamento' : c.moradia === 'quintal' ? 'Casa com quintal' : 'Casa ou apartamento'}
          </Dado>
        </div>
        {c.observacoes && <p className="mt-5 rounded-2xl bg-creme p-4 font-medium">"{c.observacoes}" <span className="block pt-1 text-sm text-suave">— cuidadores</span></p>}
      </Bloco>
      <Bloco titulo="Convive bem com…">
        <ul className="flex flex-col gap-3">
          {conv.map((x) => (
            <li key={x.txt} className="flex items-center justify-between rounded-2xl bg-creme px-4 py-3">
              <span className="flex items-center gap-3 font-bold">{x.icone}{x.txt}</span>
              <span className={`font-extrabold ${CONVIVIO[x.v].cls}`}>{CONVIVIO[x.v].texto}</span>
            </li>
          ))}
        </ul>
      </Bloco>
    </div>
  )
}

function AbaHistorico({ cao }: { cao: Cao }) {
  return (
    <Bloco titulo="Linha do tempo">
      <ol className="relative ml-3 border-l-2 border-borda">
        {[...cao.historico].reverse().map((h, i) => (
          <li key={i} className="mb-6 ml-6 last:mb-0">
            <span className="absolute -left-[9px] mt-1.5 h-4 w-4 rounded-full border-2 border-white bg-caramelo" aria-hidden />
            <p className="text-sm font-bold text-suave">{fmtData(h.data)}</p>
            <p className="font-extrabold">{h.descricao}</p>
            <p className="text-sm text-suave">Responsável: {h.responsavel}</p>
          </li>
        ))}
      </ol>
    </Bloco>
  )
}

function AbaOrigem({ cao, liberado }: { cao: Cao; liberado: boolean }) {
  if (!liberado) {
    return (
      <div className="card flex flex-col items-center gap-3 px-6 py-10 text-center">
        <Mascote pose="cracha" className="h-36 w-auto" alt="" />
        <h2 className="flex items-center gap-2 text-xl font-extrabold"><Lock size={20} aria-hidden /> Dados protegidos pela LGPD</h2>
        <p className="max-w-lg text-suave">
          Onde o cão foi encontrado, endereço do tutor anterior, quem fez o resgate e observações internas
          ficam visíveis só para a instituição responsável.
        </p>
      </div>
    )
  }
  const i = cao.interno!
  const como = { resgatado_na_rua: 'Resgatado na rua', entregue_pelo_tutor: 'Entregue pelo tutor', transferido: 'Transferido de outro abrigo' }[i.comoChegou]
  const estado = { saudavel: 'Saudável', machucado: 'Machucado', desnutrido: 'Desnutrido' }[i.estadoChegada]
  return (
    <Bloco titulo="Origem e local atual (visível só para a sua instituição)">
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Dado rotulo="Como chegou">{como}</Dado>
        <Dado rotulo="Onde foi encontrado">{i.localEncontrado}</Dado>
        <Dado rotulo="Estado na chegada">{estado}</Dado>
        <Dado rotulo="Quem resgatou/entregou">{i.resgatadoPor}</Dado>
        <Dado rotulo="Contato">{i.contatoResgate}</Dado>
        <Dado rotulo="Baia / local">{i.baia}</Dado>
      </dl>
      {i.observacoesInternas && <p className="mt-5 rounded-2xl bg-amarelo-claro p-4 font-medium">{i.observacoesInternas}</p>}
    </Bloco>
  )
}
