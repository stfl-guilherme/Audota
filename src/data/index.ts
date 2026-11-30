// Ponto ÚNICO de troca da implementação.
// Para ligar no backend Django: criar ./http.ts com as mesmas interfaces e trocar os imports abaixo.
export { caesLocal as caes, instituicoesLocal as instituicoes, pedidosLocal as pedidos,
  denunciasLocal as denuncias, relatoriosLocal as relatorios, restaurarDemonstracao } from './local'
export type * from './repositories'
