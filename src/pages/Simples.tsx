import { Link } from 'react-router-dom'
import { Building2, HeartHandshake, Users } from 'lucide-react'
import { Mascote, Titulo, Vazio, type Pose } from '../components/visuais'
import { CREDITOS_FOTOS } from '../data/creditos'

export function NaoEncontrado() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <Vazio pose="dormindo" titulo="Essa página tirou uma soneca" texto="O endereço não existe ou mudou de lugar.">
        <Link to="/" className="btn-primario">Voltar ao início</Link>
      </Vazio>
    </div>
  )
}

const publico = [
  { icone: <Building2 aria-hidden />, titulo: 'Prefeituras, abrigos e ONGs', texto: 'Ganham organização: ficha completa de cada cão, alertas de vacina e castração, pedidos de adoção num lugar só e relatórios prontos.' },
  { icone: <HeartHandshake aria-hidden />, titulo: 'Quem quer adotar', texto: 'Ganha informação e segurança: sabe a saúde, o comportamento e a história do cão antes de levar para casa. Menos surpresa, menos devolução.' },
  { icone: <Users aria-hidden />, titulo: 'A comunidade', texto: 'Ajuda a denunciar maus-tratos e abandono, com protocolo para acompanhar o caso até a resolução.' },
]

const etapas: { pose: Pose; t: string; d: string }[] = [
  { pose: 'lupa', t: 'Encontre', d: 'Busca sem login, com filtros por porte, idade e cidade.' },
  { pose: 'prancheta', t: 'Conheça a ficha', d: 'Aparência, saúde, vacinas, castração, comportamento e linha do tempo.' },
  { pose: 'cracha', t: 'Verifique sua identidade', d: 'gov.br ou CPF + selfie, uma vez só. Maior de 18 anos.' },
  { pose: 'coracao', t: 'Faça o pedido', d: 'Responda algumas perguntas e aceite o termo de adoção responsável.' },
  { pose: 'pulando', t: 'Aprovação e retirada', d: 'A instituição analisa, conversa com você e registra a retirada.' },
  { pose: 'selfie', t: 'Acompanhamento', d: 'Aos 30 dias e aos 6 meses, o app pede uma foto e notícias.' },
]

export function ComoFunciona() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Titulo kicker="Como funciona" titulo="O RH dos cães, do resgate ao novo lar"
        texto="O Audota é público, gratuito e solidário. Os custos são cobertos pelos municípios, editais públicos, parcerias e doações." />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {etapas.map((e, i) => (
          <div key={e.t} className="card flex items-center gap-4 p-5">
            <Mascote pose={e.pose} className="h-24 w-auto shrink-0" alt="" />
            <div>
              <p className="text-sm font-extrabold text-caramelo">Etapa {i + 1}</p>
              <h3 className="text-lg font-extrabold">{e.t}</h3>
              <p className="text-sm text-suave">{e.d}</p>
            </div>
          </div>
        ))}
      </div>
      <h2 className="mt-16 mb-6 text-3xl font-extrabold tracking-tight">Para quem é</h2>
      <div className="grid gap-5 md:grid-cols-3">
        {publico.map((p) => (
          <div key={p.titulo} className="card p-6">
            <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-caramelo-claro text-caramelo">{p.icone}</div>
            <h3 className="text-xl font-extrabold">{p.titulo}</h3>
            <p className="mt-2 text-suave">{p.texto}</p>
          </div>
        ))}
      </div>
      <div className="mt-10 rounded-3xl border-2 border-vermelho/30 bg-vermelho-claro p-6 font-semibold">
        A venda de animais é proibida no Audota. Anúncios de venda são removidos e a conta é bloqueada.
      </div>
    </div>
  )
}

export function Creditos() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Titulo kicker="Créditos" titulo="Fotos dos cães"
        texto="Os cães do protótipo são fictícios: nomes, fichas e histórias foram inventados. As fotos são do Unsplash, usadas sob a Unsplash License." />
      <ul className="card divide-y-2 divide-borda">
        {CREDITOS_FOTOS.map((c) => (
          <li key={c.cao} className="flex items-center justify-between gap-4 px-5 py-3">
            <span className="font-extrabold">{c.cao}</span>
            <a href={c.url} target="_blank" rel="noreferrer" className="font-semibold text-caramelo underline underline-offset-2">
              Foto de @{c.autor} no Unsplash
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}
