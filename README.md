# Tabelando

Futebol ao vivo: jogos do dia, placares em tempo real, tabelas (com tabela ao vivo), artilharia, mata-mata, agenda, escalações com fotos e onde assistir.

- `index.html` — o app (instalável no celular).
- `data.json` — agenda, canais, escalações, tabelas, artilharia e chaveamentos. **Atualizado de hora em hora pela automação** do Claude; o site relê este arquivo a cada 10 min.
- `canais.html` / `canais.js` — canais de TV: lê as listas M3U do [iptv-org](https://iptv-org.github.io/) direto no navegador (sempre atualizadas), abre num "Início" com destaques, completa os canais do Brasil com a [cattv-playlist](https://github.com/SamuelSantos-R/cattv-playlist) e o [iptv-br-updater](https://github.com/josemtocco/iptv-br-updater) e toca com hls.js (`vendor/`). A aba "Minhas listas" importa M3U, ou ZIP com listas M3U dentro, por link, arquivo ou texto colado, e encontra as listas publicadas num repositório do GitHub ou à vista numa página que aceite leitura por outros sites; ficam só no navegador de quem importou (IndexedDB), separadas em canais, filmes e séries (episódios agrupados por temporada), e filmes e episódios continuam de onde pararam.
- `filmes.json` — filmes da aba "Filmes grátis": completos, no Internet Archive, em domínio público (lançados até 1955) ou de licença livre. `credit` e `page` aparecem abaixo do player e são exigidos pelas licenças CC.
- `players/` — fotos dos jogadores.
- Placar e lances ao vivo vêm direto da ESPN no navegador (a cada 30 s).

Publicado no Netlify (projeto `tabelando`), que faz deploy automático a cada commit na `main`.
