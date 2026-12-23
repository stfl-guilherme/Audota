// Acompanhamento pós-adoção pelo adotante: os 3 marcos obrigatórios (1º mês, 6º mês, 1 ano).
import { useState, type FormEvent } from 'react'
import { Camera, CheckCircle2 } from 'lucide-react'
import { acompanhamentos } from '../../data'
import type { MarcoAcompanhamento } from '../../domain/types'
import { MARCO, fmtData, mensagemDeErro } from '../../lib/rotulos'
import { useDados } from '../../lib/useDados'
import { Alerta } from '../../components/formulario'
import { Pill } from '../../components/visuais'

// Mesmos limites do backend (AUDOTA_UPLOAD_MAX_*_MB). O backend é quem garante; aqui é só aviso rápido.
const LIMITE_IMAGEM_MB = 10
const LIMITE_VIDEO_MB = 50

export function MeusAcompanhamentos() {
  const { dados: marcos } = useDados(() => acompanhamentos.listar(), [])
  if (!marcos || marcos.length === 0) return null

  // Agrupa por adoção: cada cão adotado mostra seus 3 marcos.
  const porAdocao = new Map<string, MarcoAcompanhamento[]>()
  for (const m of marcos) porAdocao.set(m.adocao.id, [...(porAdocao.get(m.adocao.id) ?? []), m])

  return (
    <section className="mb-8">
      <h2 className="mb-1 flex items-center gap-2 text-2xl font-extrabold"><Camera className="text-caramelo" aria-hidden /> Acompanhamento pós-adoção</h2>
      <p className="mb-4 text-suave">Faz parte do termo de adoção: mande fotos ou vídeos com 1 mês, 6 meses e 1 ano. O envio abre uma semana antes da data.</p>
      <div className="flex flex-col gap-4">
        {[...porAdocao.values()].map((lista) => (
          <div key={lista[0].adocao.id} className="card p-5">
            <p className="mb-3 font-logo text-2xl font-extrabold">{lista[0].adocao.cao.nome} <span className="font-sans text-sm font-semibold text-suave">adotado em {fmtData(lista[0].adocao.concluidoEm)}</span></p>
            <ul className="grid gap-3 md:grid-cols-3">{lista.map((m) => <Marco key={m.id} m={m} />)}</ul>
          </div>
        ))}
      </div>
    </section>
  )
}

function Marco({ m }: { m: MarcoAcompanhamento }) {
  const [abrir, setAbrir] = useState(false)
  const [relato, setRelato] = useState('')
  const [arquivos, setArquivos] = useState<File[]>([])
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const podeEnviar = m.situacao === 'pendente' || m.situacao === 'atrasado'

  function escolher(lista: File[]) {
    const grande = lista.find((f) => f.size > (f.type.startsWith('video/') ? LIMITE_VIDEO_MB : LIMITE_IMAGEM_MB) * 1024 * 1024)
    setErro(grande ? `"${grande.name}" passa do limite (fotos até ${LIMITE_IMAGEM_MB} MB, vídeos até ${LIMITE_VIDEO_MB} MB).` : '')
    setArquivos(grande ? [] : lista)
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true); setErro('')
    try { await acompanhamentos.entregar(m.id, relato, arquivos) } catch (err) { setErro(mensagemDeErro(err)) } finally { setEnviando(false) }
  }

  return (
    <li className={`rounded-2xl border-2 p-4 ${m.situacao === 'atrasado' ? 'border-vermelho/40 bg-vermelho-claro/40' : 'border-borda bg-creme'}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="font-extrabold">{m.tipoTexto}</p>
        <Pill className={MARCO[m.situacao].cls}>{MARCO[m.situacao].texto}</Pill>
      </div>
      <p className="text-sm font-semibold text-suave">
        {m.entregueEm ? `Enviado em ${fmtData(m.entregueEm)}` : m.situacao === 'aguardando' ? `Abre em ${fmtData(m.abreEm)}` : `Prazo: ${fmtData(m.atrasaEm)}`}
      </p>
      {m.entregueEm && <p className="mt-2 flex items-center gap-1 text-sm font-bold text-verde"><CheckCircle2 size={16} aria-hidden /> Obrigado! A instituição já pode ver.</p>}
      {podeEnviar && !abrir && <button className="btn-primario mt-3 w-full py-2" onClick={() => setAbrir(true)}><Camera size={18} aria-hidden /> Enviar fotos</button>}
      {podeEnviar && abrir && (
        <form onSubmit={enviar} className="mt-3 flex flex-col gap-2">
          <textarea aria-label="Conte como ele está" placeholder="Conte como ele está (opcional)" rows={2} className="campo" value={relato} onChange={(e) => setRelato(e.target.value)} />
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border-2 border-dashed border-borda bg-white px-3 py-3 text-sm font-bold text-suave hover:border-caramelo/50">
            <Camera size={18} aria-hidden /> {arquivos.length ? `${arquivos.length} arquivo(s)` : 'Escolher fotos ou vídeos'}
            <input type="file" multiple accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm" className="sr-only" onChange={(e) => escolher(Array.from(e.target.files ?? []))} />
          </label>
          {erro && <Alerta>{erro}</Alerta>}
          <button type="submit" className="btn-primario py-2" disabled={!arquivos.length || enviando}>{enviando ? 'Enviando…' : 'Enviar'}</button>
        </form>
      )}
    </li>
  )
}
