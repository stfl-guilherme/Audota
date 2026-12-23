"""Validação e máscara de CPF (regra dos dígitos verificadores da Receita Federal)."""
import re


def so_digitos(valor: str | None) -> str:
    return re.sub(r"\D", "", valor or "")


def cpf_valido(valor: str | None) -> bool:
    cpf = so_digitos(valor)
    # 11 dígitos e não pode ser tudo igual (111.111.111-11 passa na conta, mas é inválido).
    if len(cpf) != 11 or cpf == cpf[0] * 11:
        return False
    for tamanho in (9, 10):
        soma = sum(int(cpf[i]) * (tamanho + 1 - i) for i in range(tamanho))
        digito = (soma * 10) % 11 % 10
        if digito != int(cpf[tamanho]):
            return False
    return True


def formatar_cpf(valor: str | None) -> str:
    cpf = so_digitos(valor)
    if len(cpf) != 11:
        return ""
    return f"{cpf[:3]}.{cpf[3:6]}.{cpf[6:9]}-{cpf[9:]}"


def mascarar_cpf(valor: str | None) -> str:
    """Mostra só os 6 dígitos do meio: ***.456.789-**. Usado em TODO lugar, exceto o fiscal na denúncia."""
    cpf = so_digitos(valor)
    if len(cpf) != 11:
        return ""
    return f"***.{cpf[3:6]}.{cpf[6:9]}-**"
