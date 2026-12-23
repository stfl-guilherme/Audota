import { useEffect, useState } from 'react'
import { municipios } from '../data'
import type { Municipio } from '../domain/types'

/**
 * Carrega dados de um repositório e recarrega quando algo muda (evento 'audota:dados').
 * `deps` funciona como no useEffect: muda o filtro → busca de novo.
 * Se a busca falhar (ex.: servidor fora do ar no modo api), `erro` traz o motivo.
 */
export function useDados<T>(carregar: () => Promise<T>, deps: unknown[]) {
  const [dados, setDados] = useState<T | undefined>(undefined)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<unknown>(null)

  useEffect(() => {
    let ativo = true
    const rodar = () => {
      setCarregando(true)
      carregar().then(
        (r) => { if (ativo) { setDados(r); setErro(null); setCarregando(false) } },
        (e) => { if (ativo) { setErro(e); setCarregando(false) } },
      )
    }
    rodar()
    window.addEventListener('audota:dados', rodar)
    return () => { ativo = false; window.removeEventListener('audota:dados', rodar) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return { dados, carregando, erro }
}

/** Municípios que a interface pode oferecer: no modo api, só os ATIVOS (docs/01-decisoes.md D14). */
export function useMunicipios(): Municipio[] {
  return useDados(() => municipios.ativos(), []).dados ?? []
}
