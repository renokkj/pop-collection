"""Lê o relatório do JaCoCo e gera o resumo da cobertura e o selo do README.

Uso: python3 cobertura.py <jacoco.csv> <pasta-de-saída>
Gera cobertura.json no formato do shields.io (https://shields.io/badges/endpoint-badge)
e escreve uma tabela no resumo da execução do GitHub Actions.
"""
import csv
import json
import os
import sys
from pathlib import Path

csv_path, saida = Path(sys.argv[1]), Path(sys.argv[2])
linhas = list(csv.DictReader(csv_path.open(encoding="utf-8")))


def porcentagem(contador, filtro=lambda _: True):
    cobertas = sum(int(r[f"{contador}_COVERED"]) for r in linhas if filtro(r))
    faltam = sum(int(r[f"{contador}_MISSED"]) for r in linhas if filtro(r))
    return 100.0 * cobertas / (cobertas + faltam) if cobertas + faltam else 100.0


linha = porcentagem("LINE")
ramo = porcentagem("BRANCH")
cor = "brightgreen" if linha >= 90 else "green" if linha >= 80 else "yellow" if linha >= 70 else "red"

saida.mkdir(parents=True, exist_ok=True)
(saida / "cobertura.json").write_text(json.dumps({
    "schemaVersion": 1,
    "label": "cobertura da API",
    "message": f"{linha:.0f}%",
    "color": cor,
}) + "\n", encoding="utf-8")

resumo = [
    "## Cobertura dos testes da API",
    "",
    f"**Linhas:** {linha:.1f}% · **Ramos (if/else):** {ramo:.1f}%",
    "",
    "| Pacote | Linhas | Ramos |",
    "| --- | ---: | ---: |",
]
for pacote in sorted({r["PACKAGE"] for r in linhas}):
    def doPacote(r, p=pacote):
        return r["PACKAGE"] == p
    nome = pacote.removeprefix("com.popcollection.api").lstrip(".") or "(raiz)"
    resumo.append(f"| {nome} | {porcentagem('LINE', doPacote):.0f}% | {porcentagem('BRANCH', doPacote):.0f}% |")

texto = "\n".join(resumo) + "\n"
print(texto)
if os.environ.get("GITHUB_STEP_SUMMARY"):
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
        f.write(texto)
