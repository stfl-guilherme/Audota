// Detalhe da denúncia para a fiscalização (modo api). É a ÚNICA tela que mostra quem denunciou,
// com CPF completo. Cada abertura fica registrada no log de auditoria (backend: AcessoDadosDenunciante).
import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Eye, MapPin } from 'lucide-react'
import { denuncias } from '../../data'
import type { StatusDenuncia } from '../../domain/types'
import { STATUS_DENUNCIA, TIPO_DENUNCIA, fmtData, mensagemDeErro } from '../../lib/rotulos'
import { formatarTelefone } from '../../lib/cpf'
import { useDados } from '../../lib/useDados'
import { Alerta, SoModoApi } from '../../components/formulario'
import { Carregando, Pill, Vazio } from '../../components/visuais'

const STATUS: StatusDenuncia[] = ['recebida', 'em_analise', 'vistoria', 'resolvida', 'arquivada']

export function DenunciaDetalhe() {
  return <SoModoApi><Interno /></SoModoApi>
}

function Interno() {
  const { id = '' } = useParams()
  const { dados: d, carregando } = useDados(() => denuncias.detalhar(id), [id])
  const [status, setStatus] = useState<StatusDenuncia | ''>('')
  const [nota, setNota] = useState('')
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')

  if (carregando && !d) return <Carregando />
  if (!d) return <div className="mx-auto max-w-xl px-4 py-16"><Vazio titulo="Denúncia não encontrada" texto="Ela não existe ou é de outro município." /></div>

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (!status) return
    setErro(''); setOk('')
    try {
      await denuncias.atualizarStatus(id, status, nota)
      setNota(''); setStatus('')
      setOk('Andamento atualizado. Quem denunciou recebe um e-mail.')
    } catch (err) {
      setErro(mensagemDeErro(err))
    }
  }

  const mapa = d.latitude && d.longitude
    ? `https://www.openstreetmap.org/?mlat=${d.latitude}&mlon=${d.longitude}#map=18/${d.latitude}/${d.longitude}` : ''

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <Link to="/fiscal" className="mb-6 inline-flex items-center gap-1 font-bold text-suave hover:text-caramelo">
        <ArrowLeft size={18} aria-hidden /> Voltar às denúncias
      </Link>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <h1 className="font-mono text-3xl font-extrabold">{d.protocolo}</h1>
        <Pill className={STATUS_DENUNCIA[d.status].cls}>{STATUS_DENUNCIA[d.status].texto}</Pill>
        <Pill className="bg-vermelho-claro text-vermelho">{TIPO_DENUNCIA[d.tipo]}</Pill>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="card flex flex-col gap-3 p-6">
          <p className="flex items-center gap-1 text-lg font-extrabold"><MapPin size={18} aria-hidden /> {d.municipio} — {d.endereco}</p>
          {d.referencia && <p className="font-semibold text-suave">Referência: {d.referencia}</p>}
          {mapa && <a href={mapa} target="_blank" rel="noreferrer" className="font-mono text-sm font-bold text-caramelo underline">{d.latitude}, {d.longitude} (abrir no mapa)</a>}
          <p className="rounded-2xl bg-creme px-4 py-3 font-medium whitespace-pre-line">{d.descricao}</p>
          <p className="text-sm font-semibold text-suave">Recebida em {fmtData(d.criadoEm)}</p>
          {d.fotos && d.fotos.length > 0 && (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {d.fotos.map((url, i) => (
                <li key={url}><a href={url} target="_blank" rel="noreferrer">
                  <img src={url} alt={`Foto ${i + 1} da denúncia`} className="aspect-square w-full rounded-2xl border-2 border-borda object-cover" loading="lazy" />
                </a></li>
              ))}
            </ul>
          )}
        </section>

        <div className="flex flex-col gap-6">
          {d.identidade && (
            <section className="card border-amarelo bg-amarelo-claro/50 p-6">
              <h2 className="mb-1 text-xl font-extrabold">Quem denunciou</h2>
              <p className="mb-3 flex items-center gap-1 text-xs font-bold text-suave"><Eye size={14} aria-hidden /> Dado sigiloso. Este acesso foi registrado em seu nome.</p>
              <dl className="grid gap-1 text-sm">
                <dt className="font-bold text-suave">Nome</dt><dd className="font-extrabold">{d.identidade.nome}</dd>
                <dt className="font-bold text-suave">E-mail</dt><dd className="font-semibold">{d.identidade.email}</dd>
                <dt className="font-bold text-suave">Telefone</dt><dd className="font-semibold">{formatarTelefone(d.identidade.telefone)}</dd>
                <dt className="font-bold text-suave">CPF</dt><dd className="font-mono font-semibold">{d.identidade.cpf}</dd>
              </dl>
              <p className="mt-3 text-xs font-semibold text-suave">Não repasse esses dados à pessoa denunciada nem à ONG.</p>
            </section>
          )}
          <form onSubmit={salvar} className="card flex flex-col gap-3 p-6">
            <h2 className="text-xl font-extrabold">Atualizar andamento</h2>
            <label className="rotulo" htmlFor="st">Novo status</label>
            <select id="st" required className="campo" value={status} onChange={(e) => setStatus(e.target.value as StatusDenuncia)}>
              <option value="">Escolha…</option>
              {STATUS.filter((s) => s !== d.status).map((s) => <option key={s} value={s}>{STATUS_DENUNCIA[s].texto}</option>)}
            </select>
            <label className="rotulo" htmlFor="nota">Nota (quem denunciou vê)</label>
            <textarea id="nota" required minLength={3} rows={3} className="campo" value={nota} onChange={(e) => setNota(e.target.value)} />
            {erro && <Alerta>{erro}</Alerta>}
            {ok && <Alerta tipo="ok">{ok}</Alerta>}
            <button className="btn-primario self-start" type="submit">Salvar</button>
          </form>
          <section className="card p-6">
            <h2 className="mb-3 text-xl font-extrabold">Histórico</h2>
            <ul className="flex flex-col gap-2">
              {[...d.historico].reverse().map((h, i) => (
                <li key={i} className="rounded-2xl bg-creme px-4 py-2">
                  <p className="text-sm font-bold text-suave">{fmtData(h.data)} · {STATUS_DENUNCIA[h.status].texto}</p>
                  <p className="font-semibold">{h.nota}</p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}
