"""Barra a publicação de endereços, IDs, chaves e conexões externas."""

import re
import subprocess
import unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
PERMITIDOS = ('victoreduardo5546-ai.github.io', 'github.com', 'www.w3.org', 'scripts.sil.org')
PADROES = {
    'e-mail': r'\b[\w.+-]+@[\w-]+\.(?:com|net|org|br)\b',
    'identificador interno': r'\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b',
    'endereço de rede': r'\b(?:10\.\d+|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d+\.\d+\b',
    'chave ou token': r'\b(?:gh[pousr]_\w{30,}|github_pat_\w+|eyJ[\w-]{20,}\.|AKIA[0-9A-Z]{16})|BEGIN [A-Z ]*PRIVATE KEY',
    'imagem embutida': r'data:image/\w+;base64',
}


class SemDadosReais(unittest.TestCase):
    def test_arquivos(self):
        nomes = subprocess.run(['git', 'ls-files', '-z'], cwd=RAIZ, capture_output=True, text=True, check=True).stdout.split('\0')
        for nome in filter(None, nomes):
            try:
                texto = (RAIZ / nome).read_text(encoding='utf-8')
            except UnicodeDecodeError:
                continue
            # Não mostra o valor encontrado, porque o log dos testes é público.
            for tipo, padrao in PADROES.items():
                self.assertFalse(re.search(padrao, texto, re.I), f'{tipo} em {nome}')
            for endereco in re.findall(r'https?://([\w.-]+)', texto):
                self.assertTrue(endereco in PERMITIDOS, f'endereço externo em {nome}')


if __name__ == '__main__':
    unittest.main()
