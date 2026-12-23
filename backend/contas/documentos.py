"""
Versões VIGENTES dos documentos que o usuário aceita (docs/01-decisoes.md T24).

Quando o texto de um documento mudar (no frontend: src/pages/Documentos.tsx), aumente a versão
aqui E lá. Quem estiver com a página antiga aberta vai receber erro pedindo para recarregar,
e assim o registro de Consentimento sempre aponta para o texto que a pessoa realmente viu.
"""
VERSOES = {
    "termos_uso": "2026.1",
    "politica_privacidade": "2026.1",
    "termo_adocao": "2026.1",
}

NOMES = {
    "termos_uso": "Termos de Uso",
    "politica_privacidade": "Política de Privacidade",
    "termo_adocao": "Termo de Adoção Responsável",
}
