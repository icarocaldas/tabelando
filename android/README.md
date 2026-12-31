# Tabelando TV para Android

Aplicativo para celular e TV Box, montado a partir do Kodi 21.3 oficial. Não é um produto do Team Kodi nem da XBMC Foundation.

## O que muda em relação ao Kodi

- Nome, pacote (`com.tabelando`), ícones, telas de abertura, cores e menu inicial.
- Português do Brasil como idioma padrão.
- Extensão `plugin.video.tabelando`: canais do iptv-org, filmes livres de `filmes.json`, rádios e listas M3U por link, arquivo ou ZIP.
- Sem o aviso de versão nova do Kodi, que levaria a instalar outro aplicativo.

O resto é o Kodi: dá para instalar extensões por ZIP em **Extensões (ZIP)**. A permissão de fontes desconhecidas vem desligada.

## Montar

Baixe de `mirrors.kodi.tv` os arquivos listados em `OFICIAIS`, no `monta.py` (outros são recusados), e rode:

    python3 android/monta.py kodi-21.3-Omega-arm64-v8a.apk kodi-21.3-Omega-armeabi-v7a.apk resource.language.pt_br-11.0.110.zip SAIDA.apk --chave tabelando.jks --senha-arquivo senha.txt

Precisa de `apktool`, `zipalign`, `apksigner` e ImageMagick. O APK sai com os binários de 64 e de 32 bits: o mesmo arquivo serve para celular e TV Box.

A chave e a senha **não ficam no repositório**. Sem a mesma chave, uma versão nova não instala por cima da antiga. A cada versão, aumente `CODIGO` e `VERSAO` no `monta.py`.

`marca/` tem as imagens; `node android/marca/gera.cjs` gera de novo.

A versão para Windows usa estas mesmas peças: veja `windows/README.md`.

## Licenças

- Kodi: GPL-2.0-or-later. Código em https://github.com/xbmc/xbmc/tree/21.3-Omega. O binário só tem o nome do pacote trocado.
- Visual Estuary, de phil65 e Ichabod Fletchman: CC BY-SA 4.0, com cores e menu alterados.
- `plugin.video.tabelando` e `monta.py`: GPL-2.0-or-later.
