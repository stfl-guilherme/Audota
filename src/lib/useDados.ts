import { useEffect, useState } from 'react'

/**
 * Carrega dados de um repositório e recarrega quando algo muda (evento 'audota:dados').
 * `deps` funciona como no useEffect: muda o filtro → busca de novo.
 */
export function useDados<T>(carregar: () => Promise<T>, deps: unknown[]) {
  const [dados, setDados] = useState<T | undefined>(undefined)
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    let ativo = true
    const rodar = () => {
      setCarregando(true)
      carregar().then((r) => {
        if (ativo) { setDados(r); setCarregando(false) }
      })
    }
    rodar()
    window.addEventListener('audota:dados', rodar)
    return () => { ativo = false; window.removeEventListener('audota:dados', rodar) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return { dados, carregando }
}
