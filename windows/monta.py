#!/usr/bin/env python3
"""Monta o instalador do Tabelando TV para Windows a partir do instalador oficial do Kodi 21.3.

Uso: monta.py kodi-21.3-Omega-x64.exe resource.language.pt_br-11.0.110.zip SAIDA.exe [--pasta PASTA]
Precisa de: 7z, makensis, ImageMagick e o módulo pefile.
Marca, extensão, idioma e menu são os mesmos do Android e vêm de android/monta.py.
"""
import argparse
import glob
import hashlib
import os
import shutil
import struct
import subprocess
import sys
import tempfile

import pefile

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, '..', 'android'))
import monta as comum  # noqa: E402

NOME, VERSAO = 'Tabelando TV', '1.0.1'
comum.OFICIAIS['2c46c2bd60b38bb60eb0a5e3468bfd43e9235521eae2910b8c81455e46335c5c'] = 'kodi-21.3-Omega-x64.exe'
# bibliotecas da Microsoft que o Kodi usa; ficam na pasta do app para não exigir administrador
RUNTIME = ['concrt140.dll', 'msvcp140.dll', 'msvcp140_1.dll', 'msvcp140_2.dll', 'msvcp140_atomic_wait.dll',
           'msvcp140_codecvt_ids.dll', 'vcruntime140.dll', 'vcruntime140_1.dll']


def sete(arquivo, destino):
    subprocess.run(['7z', 'x', '-y', f'-o{destino}', arquivo], check=True, stdout=subprocess.DEVNULL)


def runtime(redist, d, tmp):
    """Tira as bibliotecas de 64 bits do pacote da Microsoft que acompanha o Kodi."""
    b = open(redist, 'rb').read()
    achados, i = {}, 0
    while (i := b.find(b'MSCF\0\0\0\0', i)) >= 0:
        tam = struct.unpack_from('<I', b, i + 8)[0]
        if 1000 < tam <= len(b) - i:
            cab, sai = f'{tmp}/{i}.cab', f'{tmp}/cab{i}'
            with open(cab, 'wb') as f:
                f.write(b[i:i + tam])
            sete(cab, sai)
            for sub in glob.glob(f'{sai}/*'):
                with open(sub, 'rb') as f:
                    if f.read(4) == b'MSCF':
                        sete(sub, sub + '_d')
            for p in glob.glob(f'{sai}/**/*', recursive=True):
                # o pacote traz também as versões ARM, com final _arm64; uma delas se declara de 64 bits comum
                base = os.path.basename(p).lower().replace('.dll_amd64', '.dll')
                if os.path.isfile(p) and base in RUNTIME:
                    achados[base] = p
            i += tam
        else:
            i += 4
    faltam = set(RUNTIME) - set(achados)
    if faltam:
        raise SystemExit(f'Bibliotecas não encontradas: {sorted(faltam)}')
    for nome, p in achados.items():
        shutil.copy(p, f'{d}/{nome}')


def bibliotecas(d):
    """Confere se todo programa é x64 puro e se as funções pedidas entre eles existem."""
    pes, exporta = {}, {}
    for p in glob.glob(f'{d}/**/*', recursive=True):
        if p.lower().endswith(('.dll', '.exe', '.pyd')) and 'distutils' not in p and os.path.isfile(p):
            pe = pes[p] = pefile.PE(p)
            exp = getattr(pe, 'DIRECTORY_ENTRY_EXPORT', None)
            exporta[os.path.basename(p).lower()] = {y for x in exp.symbols for y in (x.name, x.ordinal)} if exp else set()
    for p, pe in pes.items():
        lc = getattr(pe, 'DIRECTORY_ENTRY_LOAD_CONFIG', None)
        if pe.FILE_HEADER.Machine != 0x8664 or (lc and getattr(lc.struct, 'CHPEMetadataPointer', 0)):
            raise SystemExit(f'{p} não é um programa x64 comum.')
        for e in getattr(pe, 'DIRECTORY_ENTRY_IMPORT', []):
            dll = e.dll.decode().lower()
            faltam = [x.name or x.ordinal for x in e.imports if (x.name or x.ordinal) not in exporta[dll]] if dll in exporta else []
            if faltam or (dll not in exporta and dll.startswith(('msvcp', 'vcruntime', 'concrt'))):
                raise SystemExit(f'{p} pede de {dll} o que não existe: {faltam[:5]}')
    print(len(pes), 'programas e bibliotecas conferidos')


def _bloco(chave, valor=b'', filhos=(), texto=False):
    """Um nó da estrutura VS_VERSIONINFO, alinhado em 4 bytes."""
    r = b'\0' * 6 + chave.encode('utf-16le') + b'\0\0'
    r += b'\0' * (-len(r) % 4) + valor
    for f in filhos:
        r += b'\0' * (-len(r) % 4) + f
    return struct.pack('<HHH', len(r), len(valor) // 2 if texto else len(valor), int(texto)) + r[6:]


def executavel(d, ico):
    """Troca o nome do app, os ícones e as informações de versão do kodi.exe."""
    pe = pefile.PE(f'{d}/kodi.exe')
    b = bytearray(pe.__data__[:])
    # CCompileInfo::GetAppName() é "lea rax, [nome]; ret". O nome novo vai na sobra do fim da .rdata
    rdata = next(s for s in pe.sections if s.Name.startswith(b'.rdata'))
    texto = next(s for s in pe.sections if s.Name.startswith(b'.text'))
    if b.count(b'\0Kodi\0') != 1:
        raise SystemExit('O nome no kodi.exe não está como esperado.')
    velho = pe.get_rva_from_offset(b.index(b'\0Kodi\0') + 1)
    ini, fim = texto.PointerToRawData, texto.PointerToRawData + texto.SizeOfRawData
    pontos, i = [], ini
    while (i := b.find(b'\x48\x8d\x05', i, fim)) >= 0:
        rva = texto.VirtualAddress + i - ini
        if rva + 7 + struct.unpack_from('<i', b, i + 3)[0] == velho and b[i + 7] == 0xC3:
            pontos.append((i, rva))
        i += 1
    novo = NOME.encode() + b'\0'
    pos = rdata.PointerToRawData + rdata.Misc_VirtualSize + 16
    if len(pontos) != 1 or any(b[pos - 16:pos + len(novo)]) or pos + len(novo) > rdata.PointerToRawData + rdata.SizeOfRawData:
        raise SystemExit('Não achei onde trocar o nome no kodi.exe.')
    b[pos:pos + len(novo)] = novo
    i, rva = pontos[0]
    struct.pack_into('<i', b, i + 3, rdata.VirtualAddress + rdata.Misc_VirtualSize + 16 - rva - 7)

    with open(ico, 'rb') as f:
        dados = f.read()
    imagens = {}
    for k in range(struct.unpack_from('<H', dados, 4)[0]):
        tam, onde = struct.unpack_from('<II', dados, 6 + 16 * k + 8)
        imagens[tam] = dados[onde:onde + tam]
    for tipo in pe.DIRECTORY_ENTRY_RESOURCE.entries:
        for e in tipo.directory.entries:
            r = e.directory.entries[0].data.struct
            onde = pe.get_offset_from_rva(r.OffsetToData)
            if tipo.id == 3:
                if r.Size not in imagens:
                    raise SystemExit(f'Falta um ícone de {r.Size} bytes.')
                b[onde:onde + r.Size] = imagens[r.Size]
            elif tipo.id == 16:
                fixo = b[onde + 40:onde + 92]
                if fixo[:4] != b'\xbd\x04\xef\xfe':
                    raise SystemExit('Informações de versão fora do esperado.')
                campos = {'CompanyName': 'Tabelando', 'FileDescription': NOME, 'FileVersion': VERSAO, 'ProductName': NOME,
                          'ProductVersion': VERSAO, 'LegalCopyright': 'Copyright (c) XBMC Foundation. GPL-2.0-or-later.'}
                v = _bloco('VS_VERSION_INFO', bytes(fixo), [
                    _bloco('StringFileInfo', filhos=[_bloco('040904b0', filhos=[_bloco(k, (t + '\0').encode('utf-16le'), texto=True) for k, t in campos.items()], texto=True)], texto=True),
                    _bloco('VarFileInfo', filhos=[_bloco('Translation', struct.pack('<HH', 0x409, 1200))], texto=True)])
                if len(v) > r.Size:
                    raise SystemExit('Informações de versão não cabem.')
                b[onde:onde + r.Size] = v + b'\0' * (r.Size - len(v))
    with open(f'{d}/TabelandoTV.exe', 'wb') as f:
        f.write(b)
    os.remove(f'{d}/kodi.exe')


def icone(ico):
    """Ícone de 32 bits nos mesmos seis tamanhos do original."""
    entradas, dados = b'', b''
    for n in (256, 128, 64, 48, 32, 16):
        cru = subprocess.run(['convert', f'{AQUI}/../android/marca/icone.png', '-resize', f'{n}x{n}!', '-flip', '-depth', '8', 'BGRA:-'],
                             check=True, stdout=subprocess.PIPE).stdout
        img = struct.pack('<IiiHHIIiiII', 40, n, n * 2, 1, 32, 0, 0, 0, 0, 0, 0) + cru + bytes((n + 31) // 32 * 4 * n)
        entradas += struct.pack('<BBBBHHII', n % 256, n % 256, 0, 0, 1, 32, len(img), 6 + 16 * 6 + len(dados))
        dados += img
    with open(ico, 'wb') as f:
        f.write(struct.pack('<HHH', 0, 1, 6) + entradas + dados)


def main():
    x = argparse.ArgumentParser()
    for k in ('kodi', 'portugues', 'saida'):
        x.add_argument(k)
    x.add_argument('--pasta', help='guarda aqui o programa montado, para testes')
    o = x.parse_args()
    comum.confere(o.kodi)
    comum.confere(o.portugues)
    with tempfile.TemporaryDirectory() as tmp:
        d = o.pasta or f'{tmp}/d'
        sete(o.kodi, d)
        runtime(f'{d}/$TEMP/vcredist/vcredist_x64.exe', d, tmp)
        for p in ('$TEMP', '$PLUGINSDIR'):
            shutil.rmtree(f'{d}/{p}')
        # a zlibd.dll é uma sobra de depuração que ninguém carrega
        for p in ('Uninstall.exe', 'AppxManifest.xml', 'zlibd.dll'):
            os.remove(f'{d}/{p}')
        comum.midia(f'{d}/media')
        comum.conteudo(d, o.portugues)
        icone(f'{tmp}/tabelando.ico')
        executavel(d, f'{tmp}/tabelando.ico')
        subprocess.run(['convert', '-size', '164x314', 'gradient:#05080A-#2c4510', '(', f'{AQUI}/../android/marca/icone.png', '-fuzz', '3%', '-transparent', '#05080A',
                        '-resize', '130x130', ')', '-gravity', 'center', '-composite', '-alpha', 'off', f'BMP3:{tmp}/lateral.bmp'], check=True)
        bibliotecas(d)
        subprocess.run(['makensis', '-V2', '-INPUTCHARSET', 'UTF8', f'-DORIGEM={os.path.abspath(d)}', f'-DICONE={tmp}/tabelando.ico', f'-DLATERAL={tmp}/lateral.bmp', f'-DVERSAO={VERSAO}',
                        f'-DSAIDA={os.path.abspath(o.saida)}', f'{AQUI}/instalador.nsi'], check=True)
    print(os.path.getsize(o.saida), hashlib.sha256(open(o.saida, 'rb').read()).hexdigest())


if __name__ == '__main__':
    main()
