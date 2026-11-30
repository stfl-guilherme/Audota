// Dados FICTÍCIOS para a demonstração. Instituições, pessoas e cães são inventados.
// As datas são relativas a "hoje" para os alertas sempre fazerem sentido na apresentação.
import type { Cao, Denuncia, Instituicao, Municipio, PedidoAdocao } from '../domain/types'
import { MUNICIPIOS } from '../domain/types'
import { diasAPartirDeHoje as d } from '../lib/regras'

export const instituicoesSeed: Instituicao[] = [
  { id: 'i1', nome: 'Abrigo Patas da Colônia', tipo: 'abrigo', municipio: 'Faxinal do Soturno', responsavel: 'Ana Zanini', telefone: '(55) 9 0000-0001' },
  { id: 'i2', nome: 'ONG Focinho Amigo', tipo: 'ong', municipio: 'Agudo', responsavel: 'Carlos Kroth', telefone: '(55) 9 0000-0002' },
  { id: 'i3', nome: 'Protetora independente · Marta R.', tipo: 'protetor', municipio: 'Nova Palma', responsavel: 'Marta R.', telefone: '(55) 9 0000-0003' },
  { id: 'i4', nome: 'Canil Municipal de Restinga Seca', tipo: 'prefeitura', municipio: 'Restinga Seca', responsavel: 'Setor de Meio Ambiente', telefone: '(55) 9 0000-0004' },
]

const muni = (id: string) => instituicoesSeed.find((i) => i.id === id)!.municipio

/** Linha do tempo padrão: resgate → entrada → vacinas → castração (o que se aplicar). */
function historicoBase(c: { cadastradoHaDias: number; castradoHaDias?: number; resgate: string; responsavel: string }) {
  const h: Cao['historico'] = [
    { data: d(-c.cadastradoHaDias - 1), tipo: 'resgate', descricao: c.resgate, responsavel: c.responsavel },
    { data: d(-c.cadastradoHaDias), tipo: 'entrada', descricao: 'Entrada no abrigo e primeira avaliação', responsavel: c.responsavel },
    { data: d(-c.cadastradoHaDias + 3), tipo: 'vacina', descricao: 'Vacinação e vermifugação de entrada', responsavel: 'Dra. Júlia (vet.)' },
  ]
  if (c.castradoHaDias) h.push({ data: d(-c.castradoHaDias), tipo: 'castracao', descricao: 'Castração realizada', responsavel: 'Dra. Júlia (vet.)' })
  return h
}

const comportamentoPadrao: Cao['comportamento'] = {
  temperamento: ['calmo'], criancas: 'sim', caes: 'sim', gatos: 'nao_testado', energia: 2, moradia: 'ambos', observacoes: '',
}

type Base = Omit<Cao, 'municipio' | 'historico' | 'cadastradoEm' | 'comportamento' | 'interno'> & {
  cadastradoHaDias: number
  castradoHaDias?: number
  comportamento?: Partial<Cao['comportamento']>
  interno?: Partial<Cao['interno']>
  historicoExtra?: Cao['historico']
}

function cao(b: Base): Cao {
  const { cadastradoHaDias, castradoHaDias, historicoExtra, ...resto } = b
  const resgate = b.interno?.comoChegou === 'entregue_pelo_tutor' ? 'Entregue pelo tutor anterior' : 'Resgatado na rua'
  return {
    ...resto,
    municipio: muni(b.instituicaoId),
    cadastradoEm: d(-cadastradoHaDias),
    comportamento: { ...comportamentoPadrao, ...b.comportamento },
    interno: {
      comoChegou: 'resgatado_na_rua', localEncontrado: 'Não informado', resgatadoPor: 'Equipe do abrigo',
      contatoResgate: '(55) 9 0000-0000', estadoChegada: 'saudavel', baia: '—', observacoesInternas: '',
      ...b.interno,
    },
    historico: [
      ...historicoBase({ cadastradoHaDias, castradoHaDias, resgate, responsavel: instituicoesSeed.find((i) => i.id === b.instituicaoId)!.responsavel }),
      ...(historicoExtra ?? []),
    ].sort((x, y) => x.data.localeCompare(y.data)),
  }
}

const vacinasEmDia = (): Cao['vacinas'] => [
  { nome: 'V10', dose: 'Reforço anual', aplicadaEm: d(-120), prevista: d(245), veterinario: 'Dra. Júlia' },
  { nome: 'Antirrábica', dose: 'Reforço anual', aplicadaEm: d(-118), prevista: d(247), veterinario: 'Dra. Júlia' },
]

export const caesSeed: Cao[] = [
  cao({
    id: 'c1', foto: { arquivo: './caes/pacoca.jpg', posicao: '50% 8%' }, codigo: 'CAO-2026-0012', nome: 'Paçoca', sexo: 'femea', porte: 'medio', nascimento: d(-760), idadeAproximada: true,
    pesoKg: 14, racaProvavel: 'SRD (vira-lata caramelo)', avaliadoPor: 'veterinario',
    pelagem: { cor: 'caramelo', corHex: '#D98A3A', tipo: 'curta', queda: 'media' }, orelhas: 'caidas', cauda: 'longa', olhos: 'castanhos',
    sinaisParticulares: 'Mancha clara no peito', sensibilidades: ['Medo de fogos'], instituicaoId: 'i1', situacao: 'em_adocao',
    castrado: true, vacinas: vacinasEmDia(), vermifugo: { ultima: d(-40), proxima: d(50) }, doencas: [],
    comportamento: { temperamento: ['calma', 'carinhosa'], criancas: 'sim', caes: 'sim', gatos: 'sim', energia: 2, moradia: 'ambos',
      observacoes: 'Adora colo e anda bem na guia. Dorme a noite toda.' },
    cadastradoHaDias: 95, castradoHaDias: 80,
    interno: { localEncontrado: 'Praça central de Faxinal do Soturno', resgatadoPor: 'Morador (João P.)', baia: 'B-03' },
  }),
  cao({
    id: 'c2', foto: { arquivo: './caes/neve.jpg', posicao: '50% 40%' }, codigo: 'CAO-2026-0042', nome: 'Neve', sexo: 'femea', porte: 'grande', nascimento: d(-1100), idadeAproximada: true,
    pesoKg: 29, racaProvavel: 'SRD, parece mistura de Dogo Argentino', avaliadoPor: 'cuidador',
    pelagem: { cor: 'branca', corHex: '#F4EFE6', tipo: 'curta', queda: 'pouca' }, orelhas: 'caidas', cauda: 'longa', olhos: 'castanho-claros',
    sinaisParticulares: 'Manchas escuras no focinho e orelhas rosadas', sensibilidades: ['Pele sensível ao sol', 'Medo de fogos'],
    instituicaoId: 'i1', situacao: 'em_adocao', castrado: true, vacinas: vacinasEmDia(),
    vermifugo: { ultima: d(-80), proxima: d(5) }, doencas: ['Doença do carrapato (tratada em 2025)'],
    comportamento: { temperamento: ['tranquila', 'protetora'], criancas: 'sim', caes: 'nao', gatos: 'nao_testado', energia: 2, moradia: 'quintal',
      observacoes: 'Prefere ser a única cachorra da casa. Muito obediente.' },
    cadastradoHaDias: 210, castradoHaDias: 190,
    interno: { comoChegou: 'entregue_pelo_tutor', localEncontrado: 'Endereço do tutor anterior (restrito)', resgatadoPor: 'Tutor anterior', baia: 'A-01',
      observacoesInternas: 'Tutor mudou para apartamento. Pedir que não tente reaver o animal.' },
  }),
  cao({
    id: 'c3', foto: { arquivo: './caes/trovao.jpg', posicao: '50% 30%' }, codigo: 'CAO-2026-0051', nome: 'Trovão', sexo: 'macho', porte: 'grande', nascimento: d(-1500), idadeAproximada: true,
    pesoKg: 34, racaProvavel: 'Pastor Alemão (provável, sem pedigree)', avaliadoPor: 'veterinario',
    pelagem: { cor: 'preta e marrom', corHex: '#3A2A20', tipo: 'curta', queda: 'muita' }, orelhas: 'em_pe', cauda: 'longa', olhos: 'castanhos',
    sensibilidades: ['Sensível ao calor'], instituicaoId: 'i2', situacao: 'disponivel', castrado: true,
    vacinas: [
      { nome: 'V10', dose: 'Reforço anual', aplicadaEm: d(-200), prevista: d(165), veterinario: 'Dr. Paulo' },
      { nome: 'Antirrábica', dose: 'Reforço anual', aplicadaEm: d(-375), prevista: d(-10), veterinario: 'Dr. Paulo' },
    ],
    vermifugo: { ultima: d(-30), proxima: d(60) }, doencas: [],
    comportamento: { temperamento: ['brincalhão', 'agitado'], criancas: 'nao_testado', caes: 'sim', gatos: 'nao', energia: 3, moradia: 'quintal',
      observacoes: 'Precisa de espaço e de alguém com tempo para passeios longos.' },
    cadastradoHaDias: 400, castradoHaDias: 380,
    interno: { localEncontrado: 'Beira da RS-287, perto do trevo de Agudo', resgatadoPor: 'Voluntária (Elisa K.)', estadoChegada: 'desnutrido', baia: 'Canil 2' },
  }),
  cao({
    id: 'c4', foto: { arquivo: './caes/pipoca.jpg', posicao: '50% 40%' }, codigo: 'CAO-2026-0077', nome: 'Pipoca', sexo: 'macho', porte: 'pequeno', nascimento: d(-125), idadeAproximada: true,
    pesoKg: 5, racaProvavel: 'SRD', avaliadoPor: 'veterinario', tamanhoAdultoEsperado: 'medio',
    pelagem: { cor: 'caramelo e branca', corHex: '#E3A35A', tipo: 'curta', queda: 'pouca' }, orelhas: 'caidas', cauda: 'curta', olhos: 'castanhos',
    sensibilidades: [], instituicaoId: 'i3', situacao: 'disponivel', castrado: false,
    castracao: { motivoPendente: 'filhote — agendar aos 6 meses' },
    vacinas: [
      { nome: 'V10', dose: '1ª dose', aplicadaEm: d(-60), veterinario: 'Dra. Júlia' },
      { nome: 'V10', dose: '2ª dose', aplicadaEm: d(-39), veterinario: 'Dra. Júlia' },
      { nome: 'V10', dose: '3ª dose', prevista: d(10) },
      { nome: 'Antirrábica', dose: '1ª dose', prevista: d(12) },
    ],
    vermifugo: { ultima: d(-20), proxima: d(10) }, doencas: [],
    comportamento: { temperamento: ['brincalhão', 'curioso'], criancas: 'sim', caes: 'sim', gatos: 'sim', energia: 3, moradia: 'ambos',
      observacoes: 'Filhote cheio de energia, aprendendo a fazer as necessidades no jornal.' },
    cadastradoHaDias: 65,
    interno: { localEncontrado: 'Caixa de papelão na frente da igreja', resgatadoPor: 'Marta R.', baia: 'Lar temporário' },
  }),
  cao({
    id: 'c5', foto: { arquivo: './caes/bolacha.jpg', posicao: '45% 35%' }, codigo: 'CAO-2026-0019', nome: 'Bolacha', sexo: 'macho', porte: 'pequeno', nascimento: d(-3400), idadeAproximada: true,
    pesoKg: 9, racaProvavel: 'SRD, parece mistura de Beagle', avaliadoPor: 'cuidador',
    pelagem: { cor: 'marrom', corHex: '#8A4E2A', tipo: 'curta', queda: 'pouca' }, orelhas: 'caidas', cauda: 'longa', olhos: 'castanho-escuros',
    sinaisParticulares: 'Focinho grisalho',
    sensibilidades: ['Sensível ao frio'], instituicaoId: 'i4', situacao: 'disponivel', castrado: true, vacinas: vacinasEmDia(),
    vermifugo: { ultima: d(-50), proxima: d(40) }, doencas: ['Artrose leve'], cuidadosEspeciais: 'Ração para cães idosos; evitar escadas',
    comportamento: { temperamento: ['calmo', 'dorminhoco'], criancas: 'sim', caes: 'sim', gatos: 'sim', energia: 1, moradia: 'apartamento',
      observacoes: 'Ideal para quem quer companhia tranquila. Ótimo para apartamento.' },
    cadastradoHaDias: 300, castradoHaDias: 290,
  }),
  cao({
    id: 'c6', foto: { arquivo: './caes/chimarrao.jpg', posicao: '15% 50%' }, codigo: 'CAO-2026-0058', nome: 'Chimarrão', sexo: 'macho', porte: 'medio', nascimento: d(-3300), idadeAproximada: true,
    pesoKg: 18, racaProvavel: 'SRD', avaliadoPor: 'cuidador',
    pelagem: { cor: 'rajada', corHex: '#6B4A2E', tipo: 'curta', queda: 'media' }, orelhas: 'em_pe', cauda: 'longa', olhos: 'âmbar', sinaisParticulares: 'Focinho grisalho',
    sensibilidades: ['Sensível ao frio'], instituicaoId: 'i1', situacao: 'disponivel', castrado: true, vacinas: vacinasEmDia(),
    vermifugo: { ultima: d(-60), proxima: d(30) }, doencas: [],
    comportamento: { temperamento: ['tímido', 'tranquilo', 'leal'], criancas: 'nao_testado', caes: 'sim', gatos: 'nao_testado', energia: 1, moradia: 'ambos',
      observacoes: 'Desconfiado no início; depois que pega confiança, não sai do lado. Adora um piso fresquinho para cochilar.' },
    cadastradoHaDias: 150, castradoHaDias: 140, interno: { baia: 'B-07' },
  }),
  cao({
    id: 'c7', foto: { arquivo: './caes/luna.jpg', posicao: '60% 30%' }, codigo: 'CAO-2026-0081', nome: 'Luna', sexo: 'femea', porte: 'medio', nascimento: d(-420), idadeAproximada: true,
    pesoKg: 12, racaProvavel: 'SRD', avaliadoPor: 'veterinario',
    pelagem: { cor: 'branca com manchas pretas', corHex: '#F2EEE8', tipo: 'curta', queda: 'pouca' }, orelhas: 'caidas', cauda: 'longa', olhos: 'castanhos',
    sensibilidades: ['Pele sensível'], instituicaoId: 'i2', situacao: 'tratamento', castrado: false,
    castracao: { motivoPendente: 'aguardando fim do tratamento de pele' },
    vacinas: [
      { nome: 'V10', dose: '1ª dose (adulto)', aplicadaEm: d(-25), veterinario: 'Dr. Paulo' },
      { nome: 'V10', dose: 'Reforço', prevista: d(-3) },
      { nome: 'Antirrábica', dose: 'Dose única', aplicadaEm: d(-25), prevista: d(340), veterinario: 'Dr. Paulo' },
    ],
    vermifugo: { ultima: d(-25), proxima: d(-2) }, doencas: ['Sarna (em tratamento)'], cuidadosEspeciais: 'Banho medicamentoso 2x por semana',
    comportamento: { temperamento: ['inteligente', 'agitada'], criancas: 'sim', caes: 'sim', gatos: 'nao', energia: 3, moradia: 'quintal',
      observacoes: 'Muito esperta, aprende comandos rápido. Precisa de atividade.' },
    cadastradoHaDias: 28,
    interno: { localEncontrado: 'Interior de Agudo, Linha dos Pomeranos', resgatadoPor: 'Carlos Kroth', estadoChegada: 'machucado', baia: 'Isolamento' },
    historicoExtra: [{ data: d(-20), tipo: 'tratamento', descricao: 'Início do tratamento para sarna', responsavel: 'Dr. Paulo (vet.)' }],
  }),
  cao({
    id: 'c8', foto: { arquivo: './caes/feijao.jpg', posicao: '60% 40%' }, codigo: 'CAO-2026-0033', nome: 'Feijão', sexo: 'macho', porte: 'pequeno', nascimento: d(-800), idadeAproximada: true,
    pesoKg: 7, racaProvavel: 'SRD, parece mistura de Dachshund (salsicha)', avaliadoPor: 'cuidador',
    pelagem: { cor: 'preta e marrom', corHex: '#1E1E22', tipo: 'curta', queda: 'pouca' }, orelhas: 'caidas', cauda: 'longa', olhos: 'castanhos',
    sensibilidades: ['Medo de barulho'], instituicaoId: 'i4', situacao: 'disponivel',
    castrado: true, vacinas: vacinasEmDia(), vermifugo: { ultima: d(-10), proxima: d(80) }, doencas: [],
    comportamento: { temperamento: ['carinhoso', 'sensível'], criancas: 'sim', caes: 'sim', gatos: 'sim', energia: 2, moradia: 'apartamento',
      observacoes: 'Pequeno no tamanho, gigante na curiosidade: adora farejar o pátio e pedir carinho.' },
    cadastradoHaDias: 240, castradoHaDias: 230,
  }),
  cao({
    id: 'c9', foto: { arquivo: './caes/mel.jpg', posicao: '62% 40%' }, codigo: 'CAO-2026-0066', nome: 'Mel', sexo: 'femea', porte: 'medio', nascimento: d(-2300), idadeAproximada: true,
    pesoKg: 17, racaProvavel: 'SRD de pelo longo', avaliadoPor: 'veterinario',
    pelagem: { cor: 'caramelo com preto', corHex: '#B9773A', tipo: 'longa', queda: 'muita' }, orelhas: 'caidas', cauda: 'longa', olhos: 'castanhos',
    sensibilidades: ['Sensível ao calor'], instituicaoId: 'i3', situacao: 'em_adocao', castrado: true, vacinas: vacinasEmDia(),
    vermifugo: { ultima: d(-15), proxima: d(75) }, doencas: [],
    comportamento: { temperamento: ['dócil', 'carinhosa'], criancas: 'sim', caes: 'sim', gatos: 'sim', energia: 2, moradia: 'quintal',
      observacoes: 'Companheira para toda a família. Adora água.' },
    cadastradoHaDias: 120, castradoHaDias: 110,
  }),
  cao({
    id: 'c10', foto: { arquivo: './caes/bisteca.jpg', posicao: '50% 12%' }, codigo: 'CAO-2026-0024', nome: 'Bisteca', sexo: 'macho', porte: 'grande', nascimento: d(-2600), idadeAproximada: true,
    pesoKg: 24, racaProvavel: 'SRD, parece mistura de Galgo', avaliadoPor: 'cuidador',
    pelagem: { cor: 'rajada', corHex: '#5A4A3A', tipo: 'curta', queda: 'pouca' }, orelhas: 'caidas', cauda: 'longa', olhos: 'castanho-claros',
    sinaisParticulares: 'Peito branco e focinho grisalho', sensibilidades: ['Sensível ao frio'], instituicaoId: 'i1', situacao: 'adotado', castrado: true, vacinas: vacinasEmDia(),
    vermifugo: { ultima: d(-70), proxima: d(20) }, doencas: [], adotadoEm: d(-45),
    comportamento: { temperamento: ['brincalhão'], criancas: 'sim', caes: 'sim', gatos: 'nao_testado', energia: 2, moradia: 'ambos', observacoes: '' },
    cadastradoHaDias: 180, castradoHaDias: 170,
    historicoExtra: [{ data: d(-45), tipo: 'adocao', descricao: 'Adotado — retirada registrada', responsavel: 'Ana Zanini' }],
  }),
  cao({
    id: 'c11', foto: { arquivo: './caes/tobias.jpg', posicao: '50% 40%' }, codigo: 'CAO-2026-0070', nome: 'Tobias', sexo: 'macho', porte: 'medio', nascimento: d(-200), idadeAproximada: true,
    pesoKg: 11, racaProvavel: 'SRD, parece mistura de Pastor Australiano', avaliadoPor: 'veterinario', tamanhoAdultoEsperado: 'medio',
    pelagem: { cor: 'tricolor (marrom, caramelo e branco)', corHex: '#7A4528', tipo: 'longa', queda: 'muita' }, orelhas: 'caidas', cauda: 'longa', olhos: 'azuis',
    sensibilidades: ['Estômago sensível'], instituicaoId: 'i2', situacao: 'disponivel', castrado: false,
    castracao: { motivoPendente: 'filhote — castração agendada para dezembro' }, vacinas: vacinasEmDia(),
    vermifugo: { ultima: d(-45), proxima: d(45) }, doencas: [], cuidadosEspeciais: 'Ração hipoalergênica',
    comportamento: { temperamento: ['brincalhão', 'esperto'], criancas: 'sim', caes: 'sim', gatos: 'nao_testado', energia: 3, moradia: 'quintal',
      observacoes: 'Aprende tudo rápido e não para quieto. Precisa de brincadeiras, passeios e pátio bem cercado.' },
    cadastradoHaDias: 75,
  }),
  cao({
    id: 'c12', foto: { arquivo: './caes/amora.jpg', posicao: '30% 40%' }, codigo: 'CAO-2026-0015', nome: 'Amora', sexo: 'femea', porte: 'pequeno', nascimento: d(-2600), idadeAproximada: true,
    pesoKg: 8, racaProvavel: 'SRD, parece mistura de Jack Russell', avaliadoPor: 'cuidador',
    pelagem: { cor: 'branca', corHex: '#F5F1EA', tipo: 'curta', queda: 'pouca' }, orelhas: 'caidas', cauda: 'longa', olhos: 'castanho-escuros',
    sensibilidades: ['Pele sensível ao sol'], instituicaoId: 'i1', situacao: 'disponivel', castrado: false,
    castracao: { motivoPendente: 'aguardando avaliação cardíaca' },
    vacinas: vacinasEmDia(), vermifugo: { ultima: d(-87), proxima: d(3) }, doencas: ['Sopro cardíaco leve (em avaliação)'],
    comportamento: { temperamento: ['calma', 'independente'], criancas: 'nao_testado', caes: 'sim', gatos: 'sim', energia: 1, moradia: 'apartamento',
      observacoes: 'Tranquila, gosta de tomar sol na janela.' },
    cadastradoHaDias: 330, interno: { baia: 'B-01' },
  }),
]

export const pedidosSeed: PedidoAdocao[] = [
  { id: 'p1', protocolo: 'ADO-2026-0031', caoId: 'c1', adotante: 'Renata M.', municipio: 'Faxinal do Soturno', moradia: 'casa', imovel: 'proprio',
    temQuintal: true, outrosAnimais: 'Um gato castrado', motivo: 'Moramos perto do abrigo e nos apaixonamos pela Paçoca na feira de adoção.',
    criadoEm: d(-1), status: 'novo' },
  { id: 'p2', protocolo: 'ADO-2026-0032', caoId: 'c2', adotante: 'Diego F.', municipio: 'Dona Francisca', moradia: 'casa', imovel: 'alugado',
    temQuintal: true, outrosAnimais: 'Nenhum', motivo: 'Tenho pátio grande e trabalho em casa.', criadoEm: d(0), status: 'novo' },
  { id: 'p3', protocolo: 'ADO-2026-0029', caoId: 'c9', adotante: 'Família Dalla Corte', municipio: 'Nova Palma', moradia: 'casa', imovel: 'proprio',
    temQuintal: true, outrosAnimais: 'Uma cadela idosa', motivo: 'Queremos uma companheira para a nossa cachorra.', criadoEm: d(-6), status: 'em_analise' },
]

export const denunciasSeed: Denuncia[] = [
  { id: 'd1', protocolo: 'DEN-2026-0014', tipo: 'acorrentado', municipio: 'Restinga Seca', endereco: 'Rua fictícia, 100 — Centro',
    descricao: 'Cachorro preso em corrente curta o dia todo, sem sombra.', anonima: true, criadoEm: d(-5), status: 'vistoria',
    historico: [
      { data: d(-5), status: 'recebida', nota: 'Denúncia registrada pelo app' },
      { data: d(-4), status: 'em_analise', nota: 'Encaminhada ao setor de meio ambiente de Restinga Seca' },
      { data: d(-2), status: 'vistoria', nota: 'Vistoria realizada; tutor orientado e notificado' },
    ] },
  { id: 'd2', protocolo: 'DEN-2026-0016', tipo: 'abandono', municipio: 'Ivorá', endereco: 'Estrada geral, próximo à ponte',
    referencia: 'Perto da parada de ônibus', descricao: 'Três filhotes deixados em uma caixa na beira da estrada.', anonima: false,
    denunciante: 'Lucas T.', criadoEm: d(-1), status: 'recebida',
    historico: [{ data: d(-1), status: 'recebida', nota: 'Denúncia registrada pelo app' }] },
  { id: 'd3', protocolo: 'DEN-2026-0011', tipo: 'sem_agua_comida', municipio: 'Silveira Martins', endereco: 'Rua fictícia, 45',
    descricao: 'Cão magro em terreno sem água.', anonima: true, criadoEm: d(-12), status: 'resolvida',
    historico: [
      { data: d(-12), status: 'recebida', nota: 'Denúncia registrada pelo app' },
      { data: d(-11), status: 'em_analise', nota: 'Encaminhada à fiscalização municipal' },
      { data: d(-9), status: 'vistoria', nota: 'Vistoria realizada' },
      { data: d(-7), status: 'resolvida', nota: 'Animal recolhido e cadastrado no sistema' },
    ] },
  { id: 'd4', protocolo: 'DEN-2026-0015', tipo: 'agressao', municipio: 'Agudo', endereco: 'Bairro fictício',
    descricao: 'Vizinho agredindo o cachorro com frequência.', anonima: true, criadoEm: d(-3), status: 'em_analise',
    historico: [
      { data: d(-3), status: 'recebida', nota: 'Denúncia registrada pelo app' },
      { data: d(-2), status: 'em_analise', nota: 'Fiscalização agendou vistoria' },
    ] },
]

/**
 * Adoções já concluídas antes do app (para os relatórios terem série histórica).
 * Gerado de forma determinística: sempre os mesmos números.
 */
export const adocoesHistoricas: { data: string; municipio: Municipio; diasAteAdocao: number }[] = (() => {
  const porMes = [3, 4, 2, 5, 6, 4, 7, 5, 8, 6, 9, 7] // últimos 12 meses (mais antigo → mais recente)
  const lista: { data: string; municipio: Municipio; diasAteAdocao: number }[] = []
  let s = 7
  const rnd = () => ((s = (s * 9301 + 49297) % 233280), s / 233280)
  porMes.forEach((qtd, i) => {
    const mesesAtras = porMes.length - i
    for (let k = 0; k < qtd; k++) {
      lista.push({
        data: d(-mesesAtras * 30 + Math.floor(rnd() * 28)),
        municipio: MUNICIPIOS[Math.floor(rnd() * MUNICIPIOS.length)],
        diasAteAdocao: 20 + Math.floor(rnd() * 120),
      })
    }
  })
  return lista
})()
