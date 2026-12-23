// Ponto ÚNICO de troca da implementação dos dados.
//
// VITE_DATA_SOURCE=local (padrão) → protótipo com localStorage e login de demonstração por papel.
// VITE_DATA_SOURCE=api            → sistema real: API Django em /api (veja docs/07-setup.md).
//
// As telas importam daqui e não sabem qual implementação está ativa. Quando uma tela precisa
// se comportar diferente (ex.: login real × demonstração), ela consulta `MODO`.
import * as http from './http'
import * as local from './local'

export const MODO: 'local' | 'api' = import.meta.env.VITE_DATA_SOURCE === 'api' ? 'api' : 'local'
const api = MODO === 'api'

export const caes = api ? http.caesHttp : local.caesLocal
export const instituicoes = api ? http.instituicoesHttp : local.instituicoesLocal
export const pedidos = api ? http.pedidosHttp : local.pedidosLocal
export const denuncias = api ? http.denunciasHttp : local.denunciasLocal
export const relatorios = api ? http.relatoriosHttp : local.relatoriosLocal
export const acompanhamentos = api ? http.acompanhamentosHttp : local.acompanhamentosLocal
export const municipios = api ? http.municipiosHttp : local.municipiosLocal
export const documentos = api ? http.documentosHttp : local.documentosLocal
export const auth = api ? http.authHttp : local.authLocal
export const restaurarDemonstracao = local.restaurarDemonstracao

export * from './repositories'
