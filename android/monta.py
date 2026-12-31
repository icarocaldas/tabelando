#!/usr/bin/env python3
"""Monta o APK do Tabelando TV a partir dos APKs oficiais do Kodi 21.3.

Os dois só diferem nos binários, então saem juntos num APK para celular e TV Box.

Uso: monta.py KODI-arm64-v8a.apk KODI-armeabi-v7a.apk PORTUGUES.zip SAIDA.apk --chave tabelando.jks --senha-arquivo senha.txt
Precisa de: apktool, zipalign, apksigner e ImageMagick.
As somas dos arquivos oficiais estão em OFICIAIS; qualquer outro arquivo é recusado.
"""
import argparse
import hashlib
import os
import re
import shutil
import subprocess
import tempfile
import zipfile
import zlib

AQUI = os.path.dirname(os.path.abspath(__file__))
VELHO, NOVO = 'org.xbmc.kodi', 'com.tabelando'  # mesmo tamanho: o nome também está dentro do libkodi.so
VERSAO, CODIGO = '1.0.0', '2103001'
OFICIAIS = {
    '34e7526705a038fa12f70161d0c1cc38f10deb0fee305b46fbd46ff015d05b44': 'kodi-21.3-Omega-arm64-v8a.apk',
    '12d75e895649f68f217e42c2d881a94fd3177d7b9a7937825852aed545520cc8': 'kodi-21.3-Omega-armeabi-v7a.apk',
    'bb812bef0dd2029b4611df198fe0642794c8f3e35863010d35db43c4bdb47da0': 'resource.language.pt_br-11.0.110.zip',
}
CORES = {'primary_background': 'FF1B2E0D', 'secondary_background': '333F6212', 'dialog_tint': 'FF141D12', 'blue': 'FFC6F64F',
         'button_focus': 'FF4F7A14', 'button_alt_focus': '804F7A14', 'selected': 'FFC6F64F'}
# id, nome, ícone do menu, consulta à extensão, tipo de prateleira
MENU = [
    ('tb_br', 'TV ao vivo', 'livetv', 'm=br', 'WidgetListSquare', 23000),
    ('tb_esportes', 'Esportes', 'games', 'm=esportes', 'WidgetListSquare', 24000),
    ('tb_filmes', 'Filmes grátis', 'movies', 'm=filmes', 'WidgetListPoster', 25000),
    ('tb_cinema', 'Filmes e séries', 'tv', 'm=cinema', 'WidgetListSquare', 26000),
    ('tb_radios', 'Rádios', 'radio', 'm=radios', 'WidgetListSquare', 27000),
    ('tb_listas', 'Minhas listas', 'download', 'm=listas', 'WidgetListCategories', 28000),
    ('tb_ext', 'Extensões (ZIP)', 'manage', 'm=ext', 'WidgetListCategories', 29000),
]


def le(p):
    with open(p, encoding='utf-8') as f:
        return f.read()


def grava(p, t):
    with open(p, 'w', encoding='utf-8') as f:
        f.write(t)


def troca(t, a, b, vezes=1):
    if t.count(a) != vezes:
        raise SystemExit(f'Esperava {vezes} de {a[:70]!r}, achei {t.count(a)}')
    return t.replace(a, b)


def confere(p):
    soma = hashlib.sha256(open(p, 'rb').read()).hexdigest()
    if soma not in OFICIAIS:
        raise SystemExit(f'{p} não é um arquivo oficial conhecido ({soma}).')


def pacote(d):
    """Troca o identificador do app no motor, no código Java e no manifesto."""
    a, n = VELHO.encode() + b'\0', NOVO.encode() + b'\0'
    for abi in os.listdir(f'{d}/lib'):
        so = f'{d}/lib/{abi}/libkodi.so'
        with open(so, 'rb') as f:
            b = f.read()
        if len(a) != len(n) or b.count(a) != 1 or b.count(VELHO.encode()) != 1:
            raise SystemExit('O nome do pacote no libkodi.so não está como esperado.')
        with open(so, 'wb') as f:
            f.write(b.replace(a, n))
    destino = f'{d}/smali/' + NOVO.replace('.', '/')
    os.makedirs(os.path.dirname(destino), exist_ok=True)
    shutil.move(f'{d}/smali/org/xbmc/kodi', destino)
    for r, _, fs in os.walk(f'{d}/smali'):
        for f in fs:
            p = os.path.join(r, f)
            t = le(p)
            if VELHO in t or VELHO.replace('.', '/') in t:
                grava(p, t.replace(VELHO.replace('.', '/'), NOVO.replace('.', '/')).replace(VELHO, NOVO))
    for p in (f'{d}/AndroidManifest.xml', f'{d}/res/xml/searchable.xml'):
        grava(p, le(p).replace(VELHO, NOVO))
    p = f'{d}/apktool.yml'
    t = re.sub(r"versionCode: .*", f"versionCode: '{CODIGO}'", le(p))
    grava(p, re.sub(r'versionName: .*', f'versionName: {VERSAO}', t))
    p = f'{d}/res/values/strings.xml'
    grava(p, troca(le(p), '>Kodi<', '>Tabelando TV<', 2))


def junta(d, apk32):
    """Acrescenta os binários de 32 bits, depois de conferir que o resto é igual.

    Os .pyc mudam só na data e na ordem interna (o .py de cada um é conferido) e o
    _sysconfigdata guarda as opções com que o Python foi compilado, sem uso no aplicativo.
    """
    igual = 'assets/addons/peripheral.joystick/addon.xml'
    with zipfile.ZipFile(apk32) as z:
        for i in z.infolist():
            if i.filename.startswith('lib/'):
                z.extract(i, d)
            elif i.filename.startswith('assets/') and not i.is_dir() and i.filename != igual \
                    and not i.filename.endswith(('.pyc', '/_sysconfigdata__linux_.py')):
                with open(f'{d}/{i.filename}', 'rb') as f:
                    if zlib.crc32(f.read()) != i.CRC:
                        raise SystemExit(f'{i.filename} difere entre os dois APKs.')
    p = f'{d}/{igual}'
    grava(p, troca(le(p), '<platform>android-aarch64</platform>', '<platform>android-aarch64 android-armv7</platform>'))


def imagem(origem, destino, tam):
    fmt = ['-background', '#05080A', '-flatten', '-quality', '90'] if destino.endswith('.jpg') else []
    subprocess.run(['convert', f'{AQUI}/marca/{origem}.png', '-resize', f'{tam}!', *fmt, destino], check=True)


def marca(d):
    for dens, n in (('ldpi', 36), ('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)):
        imagem('icone', f'{d}/res/drawable-{dens}/ic_launcher.png', f'{n}x{n}')
    imagem('banner', f'{d}/res/drawable-xhdpi/banner.png', '320x180')
    imagem('icone', f'{d}/res/drawable/ic_recommendation_80dp.png', '80x80')
    imagem('notificacao', f'{d}/res/drawable/notif_icon.png', '96x96')
    for p in (f'{d}/res/drawable/applaunch_screen.png', f'{d}/res/drawable-xxxhdpi/applaunch_screen.png'):
        imagem('abertura', p, '1920x1080')
    midia(f'{d}/assets/media')


def midia(m):
    """Imagens da pasta media, iguais no Android e no Windows."""
    for p in ('applaunch_screen.png', 'splash.jpg'):
        imagem('abertura', f'{m}/{p}', '1920x1080')
    imagem('banner', f'{m}/banner.png', '320x180')
    imagem('logo', f'{m}/vendor_logo.png', '465x128')
    imagem('icone', f'{m}/vendor_icon.png', '128x128')
    for n in (16, 32, 48, 80, 120, 256):
        imagem('icone', f'{m}/icon{n}x{n}.png', f'{n}x{n}')


def visual(s):
    """Cores e menu inicial do Estuary."""
    p = f'{s}/colors/defaults.xml'
    t = le(p)
    for k, v in CORES.items():
        t, n = re.subn(rf'(<color name="{k}">)[0-9A-F]+', rf'\g<1>{v}', t)
        if n != 1:
            raise SystemExit(f'Cor {k} não encontrada')
    grava(p, t)
    p = f'{s}/xml/Home.xml'
    t = le(p)
    plug = 'plugin://plugin.video.tabelando/?'
    paineis = itens = ''
    for ident, nome, icone, q, tipo, base in MENU:
        caminho = plug + q + ('' if 'Categories' in tipo or 'radios' in q else '&amp;resumo=1')
        clique = f'ActivateWindow(videos,{plug}{q},return)'
        itens += f'''
						<item>
							<label>{nome}</label>
							<onclick>{clique}</onclick>
							<property name="menu_id">$NUMBER[{base}]</property>
							<thumb>icons/sidemenu/{icone}.png</thumb>
							<property name="id">{ident}</property>
						</item>'''
        paineis += f'''
				<control type="group" id="{base}">
					<visible>String.IsEqual(Container(9000).ListItem.Property(id),{ident})</visible>
					<include content="Visible_Right_Delayed">
						<param name="id" value="{ident}"/>
					</include>
					<control type="grouplist" id="{base + 1}">
						<include>WidgetGroupListCommon</include>
						<pagecontrol>{base + 10}</pagecontrol>
						<include content="{tipo}">
							<param name="content_path" value="{caminho}"/>
							<param name="widget_header" value="{nome}"/>
							<param name="widget_target" value="videos"/>
							<param name="browse_mode" value="never"/>
							<param name="fallback_icon" value="{'DefaultMusicSongs.png' if 'radios' in q else 'DefaultTVShows.png'}"/>
							<param name="list_id" value="{base + 100}"/>
						</include>''' + (f'''
						<include content="WidgetListCategories">
							<param name="content_path" value="{plug}{q}"/>
							<param name="widget_header" value="Categorias"/>
							<param name="widget_target" value="videos"/>
							<param name="list_id" value="{base + 200}"/>
						</include>''' if 'resumo' in caminho else '') + f'''
					</control>
					<include content="WidgetScrollbar" condition="Skin.HasSetting(touchmode)">
						<param name="scrollbar_id" value="{base + 10}"/>
					</include>
				</control>'''
    marco = re.search(r'\n\t\t\t\t<control type="group" id="5000">', t)
    if not marco:
        raise SystemExit('Painel de filmes não encontrado no Home.xml')
    t = t[:marco.start()] + paineis + t[marco.start():]
    marco = re.search(r'<content>(?=\s*<item>\s*<label>\$LOCALIZE\[342\]</label>)', t)
    if not marco:
        raise SystemExit('Menu não encontrado no Home.xml')
    t = t[:marco.end()] + itens + t[marco.end():]
    # canal sem logotipo mostra o ícone de TV, e não o de pasta
    inc = f'{s}/xml/Includes_Home.xml'
    c = '<param name="sub_label" value="$PARAM[sub_label]" />'
    antes, resto = le(inc).split('<include name="WidgetListSquare">')
    bloco, depois = resto.split('<include name="WidgetListCategories">')
    bloco = troca(bloco, c, c + '<param name="fallback_image" value="$PARAM[fallback_icon]" />', 2)
    grava(inc, f'{antes}<include name="WidgetListSquare">{bloco}<include name="WidgetListCategories">{depois}')
    # entradas do Kodi que ficariam vazias só aparecem quando há o que mostrar
    for chave, cond in (('Movie', 'Library.HasContent(movies)'), ('TVShow', 'Library.HasContent(tvshows)'), ('Music', 'Library.HasContent(music)'),
                        ('MusicVideo', 'Library.HasContent(musicvideos)'), ('TV', 'System.HasPVRAddon'), ('Radio', 'System.HasPVRAddon'),
                        ('Weather', '!String.IsEmpty(Weather.Plugin)')):
        v = f'<visible>!Skin.HasSetting(HomeMenuNo{chave}Button)</visible>'
        t = troca(t, v, v.replace('<visible>', f'<visible>{cond} + '))
    grava(p, t)


def textos(p):
    """Tira a marca Kodi da interface; créditos, doação e endereços do projeto ficam como estão."""
    fora = re.compile(r'Funda|Foundation|donate|wiki|kodi\.tv|Team Kodi|About Kodi|Sobre o Kodi|Kodi GIT', re.I)
    linhas = [x if fora.search(x) or not re.match(r'(msgid|msgstr|") ?', x) else re.sub(r'\bKodi\b(?!\.)|\bKodi\b(?=\.(\s|"|$))', 'Tabelando TV', x) for x in le(p).split('\n')]
    grava(p, '\n'.join(linhas))


def conteudo(a, portugues):
    """Extensão Tabelando, português e padrões."""
    shutil.copytree(f'{AQUI}/plugin.video.tabelando', f'{a}/addons/plugin.video.tabelando', ignore=shutil.ignore_patterns('__pycache__'))
    imagem('icone', f'{a}/addons/plugin.video.tabelando/resources/icon.png', '512x512')
    imagem('fundo', f'{a}/addons/plugin.video.tabelando/resources/fanart.jpg', '1920x1080')
    with zipfile.ZipFile(portugues) as z:
        z.extractall(f'{a}/addons')
    textos(f'{a}/addons/resource.language.en_gb/resources/strings.po')
    textos(f'{a}/addons/resource.language.pt_br/resources/strings.po')
    visual(f'{a}/addons/skin.estuary')
    p = f'{a}/system/addon-manifest.xml'
    t = troca(le(p), '</addons>', '  <addon>plugin.video.tabelando</addon>\n  <addon>resource.language.pt_br</addon>\n</addons>')
    # o aviso de versão nova do Kodi levaria a pessoa a instalar outro aplicativo
    t, n = re.subn(r'\s*<addon[^>]*>service\.xbmc\.versioncheck</addon>', '', t)
    grava(p, t)
    shutil.rmtree(f'{a}/addons/service.xbmc.versioncheck', ignore_errors=True)
    p = f'{a}/system/settings/settings.xml'
    grava(p, troca(le(p), '<default>resource.language.en_gb</default>', '<default>resource.language.pt_br</default>'))


def main():
    x = argparse.ArgumentParser()
    for k in ('apk64', 'apk32', 'portugues', 'saida'):
        x.add_argument(k)
    x.add_argument('--chave', required=True)
    x.add_argument('--senha-arquivo', required=True)
    o = x.parse_args()
    for p in (o.apk64, o.apk32, o.portugues):
        confere(p)
    with tempfile.TemporaryDirectory() as tmp:
        d = f'{tmp}/d'
        subprocess.run(['apktool', 'd', '-q', '-o', d, o.apk64], check=True)
        junta(d, o.apk32)
        pacote(d)
        marca(d)
        conteudo(f'{d}/assets', o.portugues)
        subprocess.run(['apktool', 'b', '-q', '-o', f'{tmp}/cru.apk', d], check=True)
        subprocess.run(['zipalign', '-f', '-p', '4', f'{tmp}/cru.apk', f'{tmp}/alinhado.apk'], check=True)
        subprocess.run(['apksigner', 'sign', '--ks', o.chave, '--ks-pass', f'file:{o.senha_arquivo}', '--out', o.saida, f'{tmp}/alinhado.apk'], check=True)
    print(os.path.getsize(o.saida), hashlib.sha256(open(o.saida, 'rb').read()).hexdigest())


if __name__ == '__main__':
    main()
