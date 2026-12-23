// Regras de negócio puras (sem React, sem armazenamento) — fáceis de testar e de levar para o backend.
import type { Cao, Porte, StatusVacinas, Vacina } from '../domain/types'

const DIA = 86_400_000

export const hoje = () => new Date()
export const diasEntre = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / DIA)

/** Data relativa a hoje (usada no seed para os alertas sempre fazerem sentido). */
export const diasAPartirDeHoje = (n: number) => new Date(Date.now() + n * DIA).toISOString()

export function idadeTexto(nascimentoISO: string, aproximada: boolean): string {
  const meses = Math.max(0, Math.floor(diasEntre(new Date(nascimentoISO), hoje()) / 30.4))
  const prefixo = aproximada ? '~' : ''
  if (meses < 12) return `${prefixo}${meses} ${meses === 1 ? 'mês' : 'meses'}`
  const anos = Math.floor(meses / 12)
  return `${prefixo}${anos} ${anos === 1 ? 'ano' : 'anos'}`
}

export type FaixaIdade = 'filhote' | 'adulto' | 'idoso'
export function faixaIdade(nascimentoISO: string): FaixaIdade {
  const anos = diasEntre(new Date(nascimentoISO), hoje()) / 365
  if (anos < 1) return 'filhote'
  if (anos < 8) return 'adulto'
  return 'idoso'
}

export function statusVacinas(vacinas: Vacina[]): StatusVacinas {
  const agora = hoje()
  const atrasada = vacinas.some((v) => v.prevista && new Date(v.prevista) < agora)
  if (atrasada) return 'atrasada'
  const pendente = vacinas.some((v) => !v.aplicadaEm)
  return pendente ? 'incompleta' : 'em_dia'
}

/**
 * Próxima dose: o sistema sugere, o veterinário confirma.
 * Filhote (V8/V10): 3 doses com intervalo de ~21 dias; depois reforço anual.
 */
export function sugerirProximaDose(nome: string, doseAtual: number, aplicadaEm: Date): Date {
  const ehPolivalente = /v8|v10/i.test(nome)
  const intervaloDias = ehPolivalente && doseAtual < 3 ? 21 : 365
  return new Date(aplicadaEm.getTime() + intervaloDias * DIA)
}

/** Dicas automáticas a partir da raça provável, porte e sensibilidades. */
export function dicasDeCuidado(cao: Cao): string[] {
  const dicas: string[] = []
  const raca = cao.racaProvavel.toLowerCase()
  const porteAdulto: Porte = cao.tamanhoAdultoEsperado ?? cao.porte

  if (porteAdulto === 'grande' || /rottweiler|pastor|labrador|golden/.test(raca))
    dicas.push('Cães grandes podem ter problemas de quadril: vale acompanhamento veterinário e evitar sobrepeso.')
  if (/branc/.test(cao.pelagem.cor) || cao.sensibilidades.some((s) => /sol/i.test(s)))
    dicas.push('Pelagem clara: evite sol forte entre 10h e 16h e pergunte ao veterinário sobre protetor solar pet.')
  if (/pug|bulldog|shih|lhasa/.test(raca))
    dicas.push('Focinho curto: sensível ao calor. Passeios só nos horários frescos e água sempre à mão.')
  if (porteAdulto === 'pequeno')
    dicas.push('Porte pequeno costuma acumular tártaro: escovação ou petiscos dentais ajudam.')
  if (cao.pelagem.tipo === 'longa' || cao.pelagem.queda === 'muita')
    dicas.push('Pelagem longa ou com muita queda: escovar 2 a 3 vezes por semana.')
  if (cao.sensibilidades.some((s) => /fogos|barulho/i.test(s)))
    dicas.push('Medo de fogos: prepare um cantinho seguro e fechado para as festas de fim de ano.')
  if (cao.comportamento.energia === 3)
    dicas.push('Energia alta: precisa de pelo menos dois passeios por dia e brincadeiras.')
  return dicas
}

export type Alerta = {
  tipo: 'vacina_atrasada' | 'vacina_proxima' | 'vermifugo' | 'castracao' | 'pedido_novo' | 'pos_adocao' | 'pedido_retornou'
  gravidade: 'alta' | 'media'
  caoId?: string
  texto: string
}

/** Alertas automáticos do painel da instituição. */
export function gerarAlertas(caes: Cao[], pedidosNovos: { caoId: string; adotante: string }[]): Alerta[] {
  const agora = hoje()
  const alertas: Alerta[] = []
  for (const c of caes) {
    if (c.situacao === 'adotado') {
      const dias = c.adotadoEm ? diasEntre(new Date(c.adotadoEm), agora) : 0
      const teveAcompanhamento = c.historico.some((h) => h.tipo === 'acompanhamento')
      if (dias > 30 && !teveAcompanhamento)
        alertas.push({ tipo: 'pos_adocao', gravidade: 'media', caoId: c.id,
          texto: `${c.nome}: acompanhamento de 30 dias atrasado (adotado há ${dias} dias)` })
      continue
    }
    for (const v of c.vacinas) {
      if (!v.prevista) continue
      const d = diasEntre(agora, new Date(v.prevista))
      if (d < 0) alertas.push({ tipo: 'vacina_atrasada', gravidade: 'alta', caoId: c.id,
        texto: `${c.nome}: ${v.nome} (${v.dose}) atrasada há ${-d} dias` })
      else if (d <= 15) alertas.push({ tipo: 'vacina_proxima', gravidade: 'media', caoId: c.id,
        texto: `${c.nome}: ${v.nome} (${v.dose}) vence em ${d} dias` })
    }
    const dv = diasEntre(agora, new Date(c.vermifugo.proxima))
    if (dv <= 7) alertas.push({ tipo: 'vermifugo', gravidade: dv < 0 ? 'alta' : 'media', caoId: c.id,
      texto: dv < 0 ? `${c.nome}: vermífugo vencido há ${-dv} dias` : `${c.nome}: vermífugo vence em ${dv} dias` })
    if (!c.castrado && faixaIdade(c.nascimento) !== 'filhote')
      alertas.push({ tipo: 'castracao', gravidade: 'media', caoId: c.id,
        texto: `${c.nome}: castração pendente${c.castracao?.motivoPendente ? ` (${c.castracao.motivoPendente})` : ''}` })
  }
  for (const p of pedidosNovos) {
    const cao = caes.find((c) => c.id === p.caoId)
    alertas.push({ tipo: 'pedido_novo', gravidade: 'alta', caoId: p.caoId,
      texto: `Novo pedido de adoção para ${cao?.nome ?? 'um cão'} — ${p.adotante}` })
  }
  return alertas.sort((a, b) => (a.gravidade === b.gravidade ? 0 : a.gravidade === 'alta' ? -1 : 1))
}

export function gerarProtocolo(prefixo: 'ADO' | 'DEN', sequencia: number) {
  return `${prefixo}-${new Date().getFullYear()}-${String(sequencia).padStart(4, '0')}`
}
