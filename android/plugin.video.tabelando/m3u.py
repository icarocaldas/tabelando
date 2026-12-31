"""Leitura de listas M3U, soltas ou dentro de ZIP. Não depende do Kodi."""
import io
import re
import unicodedata
import zipfile
from urllib.parse import quote, urlparse

LIMITE = 60 * 1024 * 1024
ATRIBUTO = re.compile(r'([\w-]+)="([^"]*)"')
ARQUIVO = re.compile(r'\.(mp4|m4v|webm|mov|mkv|avi|ogv|mpe?g|wmv|flv)(\?|$)', re.I)
EPISODIO = re.compile(
    r'(?:^|[\s\-|._\[(])(?:s|t|temporada\s*)(\d{1,2})\s*[-._:|]?\s*(?:e|ep|epis[oó]dio)\.?\s*(\d{1,4})\b'
    r'|\b(\d{1,2})x(\d{2,3})\b|(?:^|\s)(?:ep|epis[oó]dio)\.?\s*(\d{1,4})\b', re.I)


class ErroLista(Exception):
    """Problema que pode ser explicado para quem está usando."""


def sem_acento(t):
    return ''.join(c for c in unicodedata.normalize('NFD', t.lower()) if not unicodedata.combining(c))


def decodifica(dados):
    try:
        return dados.decode('utf-8-sig')
    except UnicodeDecodeError:
        return dados.decode('cp1252', 'replace')


def abre(dados):
    """Devolve o texto M3U de um arquivo ou de todas as listas de um ZIP."""
    if len(dados) > LIMITE:
        raise ErroLista('O arquivo passa de 60 MB.')
    if dados[:4] in (b'PK\x03\x04', b'PK\x05\x06'):
        return _abre_zip(dados)
    if dados[:4] == b'Rar!' or dados[:4] == b'7z\xbc\xaf':
        raise ErroLista('RAR e 7z não abrem aqui. Use ZIP.')
    texto = decodifica(dados)
    if re.search(r'^#EXT-X-', texto, re.M):
        raise ErroLista('Isto é uma transmissão só, não uma lista de canais.')
    return texto


def _abre_zip(dados):
    textos, resta, kodi, senha = [], LIMITE, False, False
    try:
        with zipfile.ZipFile(io.BytesIO(dados)) as z:
            for item in z.infolist():
                nome = item.filename
                if re.search(r'(^|/)addon\.xml$', nome, re.I):
                    kodi = True
                if not re.search(r'\.(m3u8?|txt)$', nome, re.I) or re.search(r'(^|/)(__MACOSX/|\._)', nome):
                    continue
                if item.flag_bits & 1:
                    senha = True
                    continue
                with z.open(item) as f:
                    bruto = f.read(resta + 1)
                if len(bruto) > resta:
                    raise ErroLista('As listas dentro do ZIP passam de 60 MB.')
                resta -= len(bruto)
                texto = decodifica(bruto)
                if re.search(r'^\s*#EXTINF', texto, re.M) and not re.search(r'^#EXT-X-', texto, re.M):
                    textos.append(texto)
    except ErroLista:
        raise
    except Exception as e:
        raise ErroLista('O ZIP está danificado ou incompleto.') from e
    if textos:
        return '\n'.join(textos)
    if senha:
        raise ErroLista('O ZIP tem senha. Descompacte e escolha a lista.')
    if kodi:
        raise ErroLista('Este ZIP é uma extensão. Use “Extensões (ZIP)” no menu inicial.')
    raise ErroLista('Não há lista M3U dentro deste ZIP.')


def le(texto):
    """Transforma o texto M3U em uma lista de itens, sem endereços repetidos."""
    itens, vistos, info, cab = [], set(), None, {}
    for linha in texto.splitlines():
        linha = linha.strip()
        if linha.startswith('#EXTINF'):
            attrs = {k.lower(): v for k, v in ATRIBUTO.findall(linha)}
            resto = ATRIBUTO.sub('', linha)
            info, cab = (attrs, resto.split(',', 1)[1].strip() if ',' in resto else ''), {}
            if attrs.get('http-user-agent'):
                cab['User-Agent'] = attrs['http-user-agent']
            if attrs.get('http-referrer'):
                cab['Referer'] = attrs['http-referrer']
        elif linha.lower().startswith('#extvlcopt:http-') and '=' in linha:
            k, v = linha[len('#EXTVLCOPT:http-'):].split('=', 1)
            nome = {'user-agent': 'User-Agent', 'referrer': 'Referer', 'origin': 'Origin'}.get(k.lower())
            if nome:
                cab[nome] = v
        elif linha and not linha.startswith('#'):
            if info and re.match(r'(https?|rtmps?|rtsp|udp|rtp|mms)://', linha, re.I) and linha not in vistos:
                vistos.add(linha)
                itens.append(_item(info[0], info[1], linha, cab))
            info, cab = None, {}
    return itens


def _item(attrs, titulo, url, cab):
    nome = re.sub(r'\s*\[[^\]]*\]', '', titulo)
    q = re.search(r'\((\d{3,4}[pi])\)', nome)
    nome = re.sub(r'\s*\(\d{3,4}[pi]\)', '', nome).strip() or titulo or 'Sem nome'
    c = {'nome': nome, 'url': url, 'logo': attrs.get('tvg-logo', ''), 'grupo': attrs.get('group-title', ''),
         'qualidade': q[1] if q else '', 'restrito': 'geo-blocked' in titulo.lower(), 'cab': cab}
    c.update(_vod(titulo, url) or {'tipo': 'canal'})
    return c


def _limpa(t):
    t = re.sub(r'[(\[][^)\]]*[)\]]', ' ', t)
    t = re.sub(r'\s-\s(19|20)\d\d\s*$', '', t)
    t = re.sub(r'\b(dublad[oa]|legendad[oa]|2160p|1080p|720p|480p|4k|fhd|uhd|h\.?26[45])\b', ' ', t, flags=re.I)
    return re.sub(r'\s+', ' ', t).strip(' -|:.')


def _vod(titulo, url):
    p = urlparse(url)
    caminho = p.path + ('?' + p.query if p.query else '')
    m = EPISODIO.search(titulo)
    if not m and not ARQUIVO.search(caminho) and not re.search(r'/(movie|series)/', caminho, re.I):
        return None
    ano = re.search(r'[(\[]((?:19|20)\d\d)[)\]]', titulo) or re.search(r'\s-\s((?:19|20)\d\d)\s*$', titulo)
    r = {'ano': int(ano[1]) if ano else 0,
         'idioma': 'Dublado' if re.search(r'dublad|\bdub\b', titulo, re.I) else
                   'Legendado' if re.search(r'legendad|\bleg\b|\[l\]', titulo, re.I) else ''}
    if not m:
        return dict(r, tipo='filme', nome=_limpa(titulo) or titulo)
    serie = _limpa(titulo[:m.start()]) or 'Série sem nome'
    t, e = int(m[1] or m[3] or 1), int(m[2] or m[4] or m[5])
    sub = _limpa(titulo[m.end():])
    return dict(r, tipo='ep', serie=serie, temp=t, ep=e, nome=f'T{t} E{e}' + (f' · {sub}' if sub else ''))


def endereco(c):
    """Endereço no formato do Kodi, com os cabeçalhos depois da barra vertical."""
    return c['url'] + ('|' + '&'.join(f'{k}={quote(v, safe="")}' for k, v in c['cab'].items()) if c.get('cab') else '')
