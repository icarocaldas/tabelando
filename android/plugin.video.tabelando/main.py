"""Tabelando: canais abertos, filmes livres, rádios e listas do próprio usuário."""
import hashlib
import json
import os
import re
import ssl
import sys
import time
import urllib.request
from urllib.parse import parse_qsl, unquote, urlencode, urlparse

import xbmc
import xbmcaddon
import xbmcgui
import xbmcplugin
import xbmcvfs

import m3u

BASE = sys.argv[0]
H = int(sys.argv[1])
ADDON = xbmcaddon.Addon()
PASTA = xbmcvfs.translatePath(ADDON.getAddonInfo('path'))
DADOS = xbmcvfs.translatePath(ADDON.getAddonInfo('profile'))
ICONE = os.path.join(PASTA, 'resources', 'icon.png')
FUNDO = os.path.join(PASTA, 'resources', 'fanart.jpg')
IPTV = 'https://iptv-org.github.io/iptv/'
FILMES = 'https://tabelando.netlify.app/filmes.json'
AGENTE = 'Mozilla/5.0 (Linux; Android) TabelandoTV/1.0'

SECOES = {
    'br': ('TV ao vivo', ['countries/br.m3u']),
    'esportes': ('Esportes', ['categories/sports.m3u']),
    'cinema': ('Canais de filmes e séries', ['categories/movies.m3u', 'categories/series.m3u']),
}
# canais gratuitos que já testamos; aparecem primeiro, nesta ordem
DESTAQUES = {
    'esportes': ['ge Fast', 'FIFA+ Portuguese', 'Red Bull TV', 'Fight Network', 'FIFA+ Hispanic America', 'World of Freesports',
                 'FUEL TV', 'RACER International', 'FloRacing', 'FloHockey', 'Swerve Combat', 'Swerve Sports', 'Unbeaten',
                 'Lacrosse TV', 'Nautical Channel', 'Horse TV'],
    'cinema': ['MyTime Movie Network (Brazil)', 'CINDIE TV', 'Classique TV', 'Filmex', 'Filmex Clasico', 'Runtime Espanol',
               'Cine Friki', '24 Hour Free Movies', 'Gravitas Movies', 'DUST', 'OuterSphere', 'Grjngo Western Movies'],
}
GRUPOS = {'General': 'Geral', 'News': 'Notícias', 'Sports': 'Esportes', 'Movies': 'Filmes', 'Series': 'Séries', 'Music': 'Música',
          'Kids': 'Infantil', 'Religious': 'Religiosos', 'Education': 'Educação', 'Entertainment': 'Entretenimento',
          'Culture': 'Cultura', 'Documentary': 'Documentários', 'Animation': 'Animação', 'Classic': 'Clássicos', 'Comedy': 'Comédia',
          'Lifestyle': 'Estilo de vida', 'Business': 'Negócios', 'Legislative': 'Legislativo', 'Outdoor': 'Ar livre',
          'Travel': 'Viagem', 'Cooking': 'Culinária', 'Shop': 'Compras', 'Science': 'Ciência', 'Public': 'Públicos', 'Family': 'Família',
          'Weather': 'Clima', 'Auto': 'Automóveis', 'Relax': 'Relaxar', 'Undefined': 'Sem categoria', '': 'Sem categoria'}
GENEROS = {'silent': 'Cinema mudo', 'comedy': 'Comédia', 'short': 'Curtas', 'drama': 'Drama', 'thriller': 'Suspense', 'horror': 'Terror',
           'animation': 'Animação', 'western': 'Faroeste', 'scifi': 'Ficção científica', 'documentary': 'Documentário'}
RADIOS = [('master', 'Principal'), ('sertanejo', 'Sertanejo'), ('modasertaneja', 'Moda Sertaneja'), ('pagode', 'Pagode'),
          ('pisadinha', 'Pisadinha'), ('hitsbrasil', 'Hits Brasil'), ('mpb', 'MPB'), ('gospel', 'Gospel'), ('pop', 'Pop'),
          ('pop2k', 'Pop 2K'), ('80s', 'Anos 80'), ('rock', 'Rock'), ('kpop', 'K-Pop'), ('tropical', 'Tropical'), ('lofi', 'Lofi')]


# ---------- rede e arquivos ----------
def baixa(url):
    ca = xbmcvfs.translatePath('special://xbmc/system/certs/cacert.pem')
    ctx = ssl.create_default_context()
    if os.path.exists(ca):
        ctx.load_verify_locations(ca)
    req = urllib.request.Request(url, headers={'User-Agent': AGENTE})
    with urllib.request.urlopen(req, timeout=30, context=ctx) as r:
        dados = r.read(m3u.LIMITE + 1)
    if len(dados) > m3u.LIMITE:
        raise m3u.ErroLista('O arquivo passa de 60 MB.')
    return dados


def grava(caminho, dados):
    os.makedirs(os.path.dirname(caminho), exist_ok=True)
    with open(caminho + '.novo', 'wb') as f:
        f.write(dados)
    os.replace(caminho + '.novo', caminho)


def em_cache(url, horas=6):
    """Usa a cópia recente; sem internet, usa a última que baixou."""
    caminho = os.path.join(DADOS, 'cache', hashlib.sha1(url.encode()).hexdigest())
    if os.path.exists(caminho) and time.time() - os.path.getmtime(caminho) < horas * 3600:
        with open(caminho, 'rb') as f:
            return f.read()
    try:
        dados = baixa(url)
        grava(caminho, dados)
        return dados
    except Exception as e:
        xbmc.log(f'[Tabelando] {url}: {e}', xbmc.LOGWARNING)
        if os.path.exists(caminho):
            with open(caminho, 'rb') as f:
                return f.read()
        raise


# ---------- telas ----------
def link(**kw):
    return BASE + '?' + urlencode(kw)


def pasta(nome, icone='', detalhe='', menu=None, **kw):
    li = xbmcgui.ListItem(nome, detalhe)
    li.setArt({'icon': icone or 'DefaultFolder.png', 'thumb': icone or 'DefaultFolder.png', 'fanart': FUNDO})
    if menu:
        li.addContextMenuItems(menu)
    xbmcplugin.addDirectoryItem(H, link(**kw), li, True)


def acao(nome, icone, **kw):
    li = xbmcgui.ListItem(nome)
    li.setArt({'icon': icone, 'thumb': icone, 'fanart': FUNDO})
    xbmcplugin.addDirectoryItem(H, link(**kw), li, False)


def toca(nome, url, arte, detalhe='', ano=0, minutos=0, sinopse='', audio=False, generos=None):
    li = xbmcgui.ListItem(nome, detalhe)
    li.setArt({'icon': arte or ICONE, 'thumb': arte or ICONE, 'poster': arte or ICONE, 'fanart': FUNDO})
    if audio:
        li.getMusicInfoTag().setTitle(nome)
    else:
        v = li.getVideoInfoTag()
        v.setTitle(nome)
        v.setPlot(sinopse or detalhe)
        if ano:
            v.setYear(ano)
        if minutos:
            v.setDuration(minutos * 60)
            v.setMediaType('movie')
        if generos:
            v.setGenres(generos)
    li.setProperty('IsPlayable', 'true')
    li.setContentLookup(False)
    if '.m3u8' in url.split('|')[0]:
        li.setMimeType('application/vnd.apple.mpegurl')
    # endereço direto: passar pela extensão na hora de tocar pode derrubar o Kodi ("busy dialog already running")
    xbmcplugin.addDirectoryItem(H, url, li, False)


def fim(conteudo='', titulo=''):
    if titulo:
        xbmcplugin.setPluginCategory(H, titulo)
    if conteudo:
        xbmcplugin.setContent(H, conteudo)
    xbmcplugin.addSortMethod(H, xbmcplugin.SORT_METHOD_UNSORTED)
    xbmcplugin.addSortMethod(H, xbmcplugin.SORT_METHOD_LABEL_IGNORE_THE)
    xbmcplugin.endOfDirectory(H)


def grupo_br(g):
    return ' · '.join(GRUPOS.get(x.strip(), x.strip()) for x in g.split(';'))


def lista_canais(canais):
    for c in canais:
        det = ' · '.join(x for x in (grupo_br(c['grupo']), c['qualidade'], 'Pode ser restrito por país' if c['restrito'] else '') if x)
        toca(c['nome'], m3u.endereco(c), c['logo'], det)


def canais_de(secao):
    juntos, vistos, erro = [], set(), None
    for arq in SECOES[secao][1]:
        try:
            for c in m3u.le(m3u.decodifica(em_cache(IPTV + arq))):
                if c['url'] not in vistos and 'XXX' not in c['grupo']:
                    vistos.add(c['url'])
                    juntos.append(c)
        except Exception as e:
            erro = e
    if not juntos and erro:
        raise m3u.ErroLista('Não deu para carregar os canais. Confira a internet e tente de novo.') from erro
    ordem = {n: i for i, n in enumerate(DESTAQUES.get(secao, []))}
    return sorted(juntos, key=lambda c: (ordem.get(c['nome'], 999), m3u.sem_acento(c['nome'])))


def inicio():
    for m, nome, ic in (('br', 'TV ao vivo', 'DefaultTVShows.png'), ('esportes', 'Esportes', 'DefaultAddonGame.png'),
                        ('filmes', 'Filmes grátis', 'DefaultMovies.png'), ('cinema', 'Canais de filmes e séries', 'DefaultMovies.png'),
                        ('radios', 'Rádios', 'DefaultMusicSongs.png'), ('listas', 'Minhas listas', 'DefaultPlaylist.png')):
        pasta(nome, ic, m=m)
    pasta('Extensões (ZIP)', 'DefaultAddonProgram.png', m='ext')
    fim()


def extensoes():
    acao('Instalar de um ZIP', 'DefaultAddonsZip.png', m='zip')
    acao('Extensões instaladas', 'DefaultAddon.png', m='instaladas')
    acao('Sobre o aplicativo', 'DefaultIconInfo.png', m='sobre')
    fim(titulo='Extensões (ZIP)')


def secao(s, grupo=None, resumo=False):
    canais = canais_de(s)
    if resumo:
        lista_canais(canais[:20])
        return fim('videos')
    if grupo is None:
        n = {}
        for c in canais:
            for g in c['grupo'].split(';'):
                n[g.strip()] = n.get(g.strip(), 0) + 1
        acao('Buscar canal', 'DefaultAddonsSearch.png', m='busca', s=s)
        pasta(f'Todos ({len(canais)})', 'DefaultTVShows.png', m=s, g='*')
        for g in sorted(n, key=lambda g: -n[g]):
            pasta(f'{grupo_br(g)} ({n[g]})', 'DefaultTVShows.png', m=s, g=g or '-')
        return fim(titulo=SECOES[s][0])
    if grupo != '*':
        canais = [c for c in canais if ('' if grupo == '-' else grupo) in [x.strip() for x in c['grupo'].split(';')]]
    lista_canais(canais)
    fim('videos', SECOES[s][0])


def busca(s, q):
    q = m3u.sem_acento(q)
    lista_canais([c for c in canais_de(s) if q in m3u.sem_acento(c['nome'])])
    fim('videos', 'Busca')


def filmes(gen=None, resumo=False):
    try:
        todos = json.loads(em_cache(FILMES, 24))
    except Exception:
        with open(os.path.join(PASTA, 'filmes.json'), encoding='utf-8') as f:
            todos = json.load(f)
    if gen is None and not resumo:
        pasta(f'Todos os filmes ({len(todos)})', 'DefaultMovies.png', m='filmes', g='*')
        n = {}
        for f in todos:
            for g in f['cats']:
                n[g] = n.get(g, 0) + 1
        for g in sorted(n, key=lambda g: -n[g]):
            pasta(f'{GENEROS.get(g, g)} ({n[g]})', 'DefaultGenre.png', m='filmes', g=g)
        return fim(titulo='Filmes grátis')
    sel = todos[:15] if resumo else [f for f in todos if gen == '*' or gen in f['cats']]
    for f in sel:
        det = f"{f['year']} · {f['mins']} min · {f['lang']}"
        toca(f['name'], f['src'][0], f.get('poster', ''), det, f['year'], f['mins'],
             f"{f['orig']}\n{det}\n\n{f['credit']}\nInternet Archive: {f['page']}", generos=[GENEROS.get(g, g) for g in f['cats']])
    fim('movies', 'Filmes grátis')


def radios():
    for k, n in RADIOS:
        toca('Hunter.FM ' + n, f"https://{'stream' if k in ('kpop', 'mpb') else 'hls'}.hunter.fm/{k}/192.m3u8", 'DefaultMusicSongs.png', audio=True)
    fim('songs', 'Rádios')


# ---------- minhas listas ----------
INDICE = os.path.join(DADOS, 'listas.json')


def listas():
    try:
        with open(INDICE, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return []


def guarda(nome, url, dados):
    itens = m3u.le(m3u.abre(dados))
    if not itens:
        raise m3u.ErroLista('Não encontrei canais. Confira se é uma lista M3U ou um ZIP com listas.')
    todas = listas()
    velha = next((x for x in todas if (x['url'] == url if url else not x['url'] and x['nome'] == nome)), None)
    x = velha or {'id': hashlib.sha1(f'{nome}{url}{time.time()}'.encode()).hexdigest()[:12]}
    x.update(nome=nome, url=url, total=len(itens), quando=int(time.time()))
    grava(os.path.join(DADOS, 'listas', x['id'] + '.json'), json.dumps(itens, ensure_ascii=False).encode())
    if not velha:
        todas.append(x)
    grava(INDICE, json.dumps(todas, ensure_ascii=False).encode())
    return x


def itens_de(i):
    x = next((x for x in listas() if x['id'] == i), None)
    if not x:
        raise m3u.ErroLista('Esta lista não existe mais.')
    if x['url'] and time.time() - x['quando'] > 86400:
        try:
            x = guarda(x['nome'], x['url'], baixa(x['url']))
        except Exception as e:
            xbmc.log(f"[Tabelando] atualizar {x['nome']}: {e}", xbmc.LOGWARNING)
    with open(os.path.join(DADOS, 'listas', x['id'] + '.json'), encoding='utf-8') as f:
        return x, json.load(f)


def minhas():
    for x in listas():
        menu = [('Remover lista', f"RunPlugin({link(m='remover', i=x['id'])})")]
        if x['url']:
            menu.insert(0, ('Atualizar agora', f"RunPlugin({link(m='atualizar', i=x['id'])})"))
        pasta(f"{x['nome']} ({x['total']})", 'DefaultPlaylist.png', menu=menu, m='lista', i=x['id'])
    acao('+ Importar por link', 'DefaultAddSource.png', m='imp_link')
    acao('+ Importar arquivo M3U ou ZIP', 'DefaultAddSource.png', m='imp_arquivo')
    fim(titulo='Minhas listas')


def lista(i, tipo=None, grupo=None, serie=None, temp=None):
    x, itens = itens_de(i)
    por = {t: [c for c in itens if c['tipo'] == t] for t in ('canal', 'filme', 'ep')}
    usados = [t for t in por if por[t]]
    if tipo is None and len(usados) > 1:
        for t, nome, ic in (('canal', 'Canais', 'DefaultTVShows.png'), ('filme', 'Filmes', 'DefaultMovies.png'), ('ep', 'Séries', 'DefaultTVShows.png')):
            if por[t]:
                n = len({m3u.sem_acento(c['serie']) for c in por[t]}) if t == 'ep' else len(por[t])
                pasta(f'{nome} ({n})', ic, m='lista', i=i, t=t)
        return fim(titulo=x['nome'])
    tipo = tipo or usados[0]
    sel = por.get(tipo, [])
    if tipo == 'ep':
        if serie is None:
            series = {}
            for c in sel:
                series.setdefault(m3u.sem_acento(c['serie']), []).append(c)
            for k in sorted(series):
                pasta(f"{series[k][0]['serie']} ({len(series[k])})", series[k][0]['logo'] or 'DefaultTVShows.png', m='lista', i=i, t='ep', s=k)
            return fim(titulo=x['nome'])
        sel = [c for c in sel if m3u.sem_acento(c['serie']) == serie]
        temps = sorted({c['temp'] for c in sel})
        if temp is None and len(temps) > 1:
            for t in temps:
                pasta(f'Temporada {t}', sel[0]['logo'] or 'DefaultTVShows.png', m='lista', i=i, t='ep', s=serie, n=t)
            return fim(titulo=sel[0]['serie'])
        for c in sorted((c for c in sel if temp is None or c['temp'] == int(temp)), key=lambda c: (c['temp'], c['ep'])):
            toca(c['nome'], m3u.endereco(c), c['logo'], ' · '.join(filter(None, (c['serie'], c['idioma']))))
        return fim('episodes', sel[0]['serie'] if sel else '')
    grupos = {}
    for c in sel:
        grupos[c['grupo']] = grupos.get(c['grupo'], 0) + 1
    if grupo is None and len(grupos) > 1 and len(sel) > 40:
        pasta(f'Todos ({len(sel)})', 'DefaultPlaylist.png', m='lista', i=i, t=tipo, g='*')
        for g in sorted(grupos, key=m3u.sem_acento):
            pasta(f'{grupo_br(g)} ({grupos[g]})', 'DefaultFolder.png', m='lista', i=i, t=tipo, g=g or '-')
        return fim(titulo=x['nome'])
    if grupo not in (None, '*'):
        sel = [c for c in sel if c['grupo'] == ('' if grupo == '-' else grupo)]
    if tipo == 'filme':
        for c in sel:
            toca(c['nome'], m3u.endereco(c), c['logo'], ' · '.join(filter(None, (str(c['ano'] or ''), c['idioma'], c['qualidade']))), c['ano'])
    else:
        lista_canais(sel)
    fim('movies' if tipo == 'filme' else 'videos', x['nome'])


def avisa(texto):
    xbmcgui.Dialog().ok('Tabelando', texto)


def bruto(u):
    m = re.match(r'https://github\.com/([^/]+)/([^/]+)/(?:blob|raw)/([^?#]+)', u)
    return 'https://raw.githubusercontent.com/%s/%s/%s' % m.groups() if m else u


def importa(nome, url, le_dados):
    espera = xbmcgui.DialogProgress()
    espera.create('Tabelando', 'Lendo a lista…')
    erro = x = None
    try:
        x = guarda(nome, url, le_dados())
    except m3u.ErroLista as e:
        erro = str(e)
    except Exception as e:
        xbmc.log(f'[Tabelando] importar: {e}', xbmc.LOGERROR)
        erro = 'Não consegui ler a lista. Confira o endereço e a internet.'
    finally:
        espera.close()
    avisa(erro or f"{x['nome']}: {x['total']} {'item importado' if x['total'] == 1 else 'itens importados'}.")
    xbmc.executebuiltin('Container.Refresh')


def nome_de(caminho):
    return re.sub(r'\.(m3u8?|txt|php|zip)$', '', unquote(caminho.replace('\\', '/').rstrip('/').split('/')[-1]), flags=re.I)


def imp_link():
    u = xbmcgui.Dialog().input('Link da lista M3U ou do ZIP').strip()
    if not u:
        return
    if not re.match(r'[a-z]+://', u, re.I):
        u = 'https://' + u
    if not re.match(r'https?://[^/]', u, re.I):
        return avisa('Este link não é válido.')
    u = bruto(u)
    importa(nome_de(urlparse(u).path) or urlparse(u).hostname, u, lambda: baixa(u))


def imp_arquivo():
    f = xbmcgui.Dialog().browseSingle(1, 'Escolha a lista M3U ou o ZIP', 'files', '.m3u|.m3u8|.txt|.zip')
    if not f:
        return

    def dados():
        arq = xbmcvfs.File(f)
        try:
            if arq.size() > m3u.LIMITE:
                raise m3u.ErroLista('O arquivo passa de 60 MB.')
            return bytes(arq.readBytes())
        finally:
            arq.close()
    importa(nome_de(f), '', dados)


def remover(i):
    todas = listas()
    x = next((x for x in todas if x['id'] == i), None)
    if x and xbmcgui.Dialog().yesno('Tabelando', f"Remover a lista “{x['nome']}” deste aparelho?"):
        grava(INDICE, json.dumps([y for y in todas if y['id'] != i], ensure_ascii=False).encode())
        try:
            os.remove(os.path.join(DADOS, 'listas', i + '.json'))
        except OSError:
            pass
        xbmc.executebuiltin('Container.Refresh')


def sobre():
    xbmcgui.Dialog().textviewer('Sobre o Tabelando TV', (
        'O Tabelando TV é uma versão modificada do Kodi 21.3, software livre sob a licença GPL 2.0 ou posterior. '
        'Não é um produto oficial: o Team Kodi e a XBMC Foundation não fazem, não apoiam e não dão suporte a este aplicativo.\n\n'
        'Código do Kodi: https://github.com/xbmc/xbmc (versão 21.3-Omega)\n'
        'Mudanças e extensão Tabelando: https://github.com/icarocaldas/tabelando (pasta android)\n\n'
        'O visual é baseado no Estuary, de phil65 e Ichabod Fletchman (CC BY-SA 4.0), com cores e menu alterados.\n\n'
        'Os canais vêm das listas públicas do iptv-org. Os filmes são do Internet Archive, em domínio público ou de licença livre; '
        'o crédito aparece nas informações de cada um.\n\n'
        'Extensões instaladas por ZIP são de terceiros e podem fazer qualquer coisa que o aplicativo faz. Instale só as de quem você confia.'))


def main():
    a = dict(parse_qsl(sys.argv[2][1:], keep_blank_values=True))
    m = a.get('m', '')
    pastas = m not in ('imp_link', 'imp_arquivo', 'atualizar', 'remover', 'zip', 'instaladas', 'sobre', 'busca')
    try:
        if not m:
            inicio()
        elif m in SECOES:
            secao(m, a.get('g'), 'resumo' in a)
        elif m == 'busca':
            q = a.get('q') or xbmcgui.Dialog().input('Buscar canal')
            if q and 'q' in a:
                busca(a['s'], q)
            elif q:
                xbmc.executebuiltin(f"Container.Update({link(m='busca', s=a['s'], q=q)})")
        elif m == 'filmes':
            filmes(a.get('g'), 'resumo' in a)
        elif m == 'radios':
            radios()
        elif m == 'listas':
            minhas()
        elif m == 'lista':
            lista(a['i'], a.get('t'), a.get('g'), a.get('s'), a.get('n'))
        elif m == 'imp_link':
            imp_link()
        elif m == 'imp_arquivo':
            imp_arquivo()
        elif m == 'atualizar':
            x = next((x for x in listas() if x['id'] == a['i']), None)
            if x:
                importa(x['nome'], x['url'], lambda: baixa(x['url']))
        elif m == 'remover':
            remover(a['i'])
        elif m == 'ext':
            extensoes()
        elif m == 'instaladas':
            xbmc.executebuiltin('ActivateWindow(addonbrowser,addons://user/,return)')
        elif m == 'zip':
            xbmc.executebuiltin('InstallFromZip')
        elif m == 'sobre':
            sobre()
    except m3u.ErroLista as e:
        xbmcgui.Dialog().notification('Tabelando', str(e), ICONE, 6000)
        if pastas or 'q' in a:
            xbmcplugin.endOfDirectory(H, False)


main()
