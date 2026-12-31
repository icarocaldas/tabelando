// Canais de TV: lê listas M3U públicas no navegador e toca os canais com hls.js.
const BASE = "https://iptv-org.github.io/iptv/";
// listas brasileiras testadas todo dia pelos autores; completam a do iptv-org
const EXTRAS = [
  "https://raw.githubusercontent.com/SamuelSantos-R/cattv-playlist/main/playlist/br.m3u",
  "https://raw.githubusercontent.com/josemtocco/iptv-br-updater/main/playlists/canais_br_estaveis.m3u"
];
// arquivos de origem do iptv-org: têm vários endereços por canal, enquanto a lista publicada só traz um
const STREAMS = "https://raw.githubusercontent.com/iptv-org/iptv/master/streams/";
// canais de esporte gratuitos que respondem e aceitam navegador; aparecem primeiro, nesta ordem
const TOP_SPORTS = ["ge Fast", "FIFA+ Portuguese", "Real Madrid TV English HD", "The NBA Channel", "UFC", "PFL MMA", "Fight Network", "Glory Kickboxing Poland", "Channel Fight", "FIFA+ Hispanic America", "beIN SPORTS XTRA en Espanol", "World of Freesports", "FUEL TV", "RACER International", "FloRacing", "FloHockey", "Swerve Combat", "MMA-TV.com", "Swerve Sports", "Unbeaten", "World Poker Tour UK", "Lacrosse TV", "HBCU-GO Sports", "Game+", "Nautical Channel", "Horse TV", "Red Bull TV BR", "TyC Sports", "CBS Sports Golazo Network"];
// canais gratuitos das próprias ligas que a lista de esportes do iptv-org não traz (ou traz só em endereço que não abre)
const OWN_SPORTS = `
#EXTINF:-1 group-title="Sports",The NBA Channel (1080p) [Geo-blocked]
https://pb-5pdyic0cu7tri.akamaized.net/NBA.m3u8
#EXTINF:-1 group-title="Sports",UFC (1080p)
https://linear-893.frequency.stream/dist/xumo/893/hls/master/playlist.m3u8
#EXTINF:-1 group-title="Sports",UFC (1080p)
https://pb-ljudrmfw5j68n.akamaized.net/playlist.m3u8
#EXTINF:-1 group-title="Sports",PFL MMA (1080p)
https://a883593c.wurl.com/master/f36d25e7e52f1ba8d7e56eb859c636563214f541/UmFrdXRlblRWLWV1X1BGTE1NQV9ITFM/playlist.m3u8
#EXTINF:-1 group-title="Sports",PFL MMA (1080p)
https://d2w9b8sam7j3zv.cloudfront.net/v1/pfl_pflmma_1/samsungheadend_us/latest/main/hls/playlist.m3u8
#EXTINF:-1 group-title="Sports",Fight Network (720p)
https://a-cdn.klowdtv.com/live2/fight_720p/playlist.m3u8
#EXTINF:-1 group-title="Sports",Channel Fight (1080p)
https://d15wqvt0xm15k4.cloudfront.net/scheduler/scheduleMaster/266.m3u8
`;
// o mesmo para filmes: Brasil, depois espanhol, depois inglês
const TOP_MOVIES = ["MyTime Movie Network (Brazil)", "CINDIE TV", "Classique TV", "Filmex", "Filmex Clasico", "Runtime Espanol", "Cine Friki", "Cine Western (Spain)", "24 Hour Free Movies", "Gravitas Movies", "MovieSphere UK", "GREAT! movies", "Cinevault 80s", "DUST", "OuterSphere", "Grjngo Western Movies"];
// listas por tema: categoria nas listas e atalhos para onde o conteúdo passa oficialmente
const THEMES = {
  sports: {cat: "sports", links: [
    ["CazéTV", "grátis no YouTube", "https://www.youtube.com/@CazeTV"],
    ["Canal GOAT", "grátis no YouTube", "https://www.youtube.com/results?search_query=Canal+GOAT+ao+vivo"],
    ["ESPN", "assinatura Disney+", "https://www.disneyplus.com/pt-br"],
    ["SporTV", "assinatura Globoplay", "https://globoplay.globo.com/"],
    ["Premiere", "assinatura", "https://premiere.globo.com/"]
  ]},
  movies: {cat: "movies", links: [
    ["Pluto TV", "grátis", "https://pluto.tv/br"],
    ["Mercado Play", "grátis", "https://play.mercadolivre.com.br/"],
    ["Itaú Cultural Play", "grátis, cinema brasileiro", "https://www.itauculturalplay.com.br/"],
    ["Sesc Digital", "grátis", "https://sesc.digital/"]
  ]}
};
const HLS_SRC = "vendor/hls-1.7.5.min.js";
const PAGE = 60;            // canais desenhados por vez
const FAIL_TTL = 2 * 36e5;  // por quanto tempo um canal que falhou fica marcado
const START_TIMEOUT = 15000;
const MAX_ALTS = 5;

const COUNTRIES = "br pt ao mz cv ar uy py cl bo pe co ec ve mx us ca uk ie es fr it de at ch be nl lu dk se no fi is pl cz sk hu ro bg gr tr ua ru rs hr si ba al mk me ee lv lt by md ge am az il ps lb sy jo iq ir sa ae qa kw bh om ye eg ma dz tn ly za ng ke gh sn ci cm cd et tz ug rw in pk bd lk np af kz uz cn hk tw jp kr th vn my sg id ph kh mm mn au nz cu do pr jm ht cr pa gt hn sv ni".split(" ");
const CATS = {animation:"Animação",auto:"Automóveis",business:"Negócios",classic:"Clássicos",comedy:"Comédia",cooking:"Culinária",culture:"Cultura",documentary:"Documentários",education:"Educação",entertainment:"Entretenimento",family:"Família",general:"Geral",interactive:"Interativo",kids:"Infantil",legislative:"Legislativo",lifestyle:"Estilo de vida",movies:"Filmes",music:"Música",news:"Notícias",outdoor:"Ar livre",public:"Público",relax:"Relax",religious:"Religiosos",science:"Ciência",series:"Séries",shop:"Compras",sports:"Esportes",travel:"Viagem",weather:"Tempo",undefined:"Outros"};

// ---------- leitura da lista ----------
export function parseM3U(text){
  const out = [], seen = new Set();
  let cur = null;
  for (const raw of text.split(/\r?\n/)){
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("#EXTINF")){
      const attrs = {};
      // o nome vem depois da primeira vírgula que está fora das aspas
      let q = false, cut = -1;
      for (let i = 0; i < line.length; i++){
        if (line[i] === '"') q = !q;
        else if (line[i] === "," && !q){ cut = i; break; }
      }
      const head = cut < 0 ? line : line.slice(0, cut);
      for (const m of head.matchAll(/([\w-]+)="([^"]*)"/g)) attrs[m[1].toLowerCase()] = m[2];
      cur = {attrs, title: cut < 0 ? "" : line.slice(cut + 1).trim(), headers: !!(attrs["http-referrer"] || attrs["http-user-agent"])};
    } else if (line.startsWith("#EXTVLCOPT")){
      if (cur && /http-(referrer|user-agent)=/i.test(line)) cur.headers = true;
    } else if (!line.startsWith("#")){
      if (cur && /^https?:\/\//i.test(line) && !seen.has(line)){
        seen.add(line);
        out.push(toChannel(cur, line));
      }
      cur = null;
    }
  }
  return out;
}
function toChannel({attrs, title, headers}, url){
  const tags = [...title.matchAll(/\[([^\]]+)\]/g)].map(m => m[1].toLowerCase());
  const quality = (title.match(/\((\d{3,4}[pi])\)/) || [])[1] || attrs["tvg-quality"] || "";
  const name = title.replace(/\s*\[[^\]]*\]/g, "").replace(/\s*\(\d{3,4}[pi]\)/, "").trim() || attrs["tvg-id"] || "Canal sem nome";
  const cats = (attrs["group-title"] || "Undefined").split(";").map(s => s.trim().toLowerCase()).filter(Boolean);
  return {
    url, name, quality, cats, headers, id: (attrs["tvg-id"] || "").split("@")[0],
    logo: /^https?:\/\//i.test(attrs["tvg-logo"] || "") ? attrs["tvg-logo"].replace(/^http:/i, "https:") : "",
    geo: tags.includes("geo-blocked"), partial: tags.includes("not 24/7"),
    insecure: /^http:/i.test(url)
  };
}
const norm = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
// A Pluto TV só libera o hls.js no site dela, e o leitor nativo do Chrome recusa o vídeo; resta o do Safari.
const plutoId = c => (c.url.match(/^https:\/\/jmp2\.uk\/plu-([0-9a-f]+)/i) || [])[1];
const CAT_KEY = {...Object.fromEntries(Object.entries(CATS).map(([k, v]) => [norm(v), k])), aventura: "outdoor", religioso: "religious", clima: "weather"};

// Junta a lista extra: endereço igual marca como testado, canal igual ganha um endereço testado, o resto entra como canal novo.
// Canal brasileiro que nenhuma lista achou no ar é marcado como fora do ar (só se todas carregaram).
export function mergeLists(base, extra, complete = true, spare = []){
  const keys = c => [c.id && "id:" + c.id, "nm:" + norm(c.name).replace(/[^\p{L}\p{N}]/gu, "")].filter(Boolean);
  const out = base.map(c => ({...c})), byUrl = new Map(), byKey = new Map();
  const index = c => { byUrl.set(c.url, c); for (const k of keys(c)) if (!byKey.has(k)) byKey.set(k, []); for (const k of keys(c)) byKey.get(k).push(c); };
  out.forEach(index);
  for (const x of extra){
    const same = byUrl.get(x.url);
    if (same){ if (same.url === x.url) same.tested = true; continue; }
    const twins = keys(x).map(k => byKey.get(k)).find(Boolean);
    if (twins){
      (twins[0].alts ||= []).push({url: x.url, headers: x.headers, insecure: x.insecure});
      byUrl.set(x.url, twins[0]);
    } else {
      const c = {...x, tested: true, cats: x.cats.map(g => CAT_KEY[norm(g)] || g)};
      out.push(c); index(c);
    }
  }
  for (const x of spare){
    if (byUrl.has(x.url)) continue;
    const twin = keys(x).map(k => byKey.get(k)).find(Boolean)?.[0];
    if (!twin || (twin.alts || []).length >= MAX_ALTS) continue;
    (twin.alts ||= []).push({url: x.url, headers: x.headers, insecure: x.insecure, untested: true});
    byUrl.set(x.url, twin);
  }
  for (const c of out) c.down = complete && extra.length > 0 && c.id.endsWith(".br") && !c.tested && !(c.alts || []).some(s => !s.untested) && !plutoId(c);
  const rank = c => { const i = Math.max(TOP_SPORTS.indexOf(c.name), TOP_MOVIES.indexOf(c.name)); return i >= 0 ? i - 100 : isTested(c) ? 0 : c.id.endsWith(".br") ? 1 : 2; };
  return out.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, "pt-BR"));
}
const catName = c => CATS[c] || c.charAt(0).toUpperCase() + c.slice(1);

// ---------- estado ----------
const store = {
  get(k, d){ try { const v = localStorage.getItem("canais:" + k); return v ? JSON.parse(v) : d; } catch(e){ return d; } },
  set(k, v){ try { localStorage.setItem("canais:" + k, JSON.stringify(v)); } catch(e){} }
};
const S = {
  list: store.get("list", "sports"), channels: [], shown: [], drawn: 0, cat: "", q: "", hideBad: store.get("hideBad", true),
  favs: store.get("favs", []), fails: store.get("fails", {}), cur: null, loadId: 0, playId: 0
};
const $ = id => document.getElementById(id);
function el(tag, props = {}, ...kids){
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)){
    if (k in n && k !== "role") n[k] = v; else n.setAttribute(k, v);
  }
  n.append(...kids);
  return n;
}
const isFav = c => S.favs.some(f => f.url === c.url);
const failed = c => Date.now() - (S.fails[c.url] || 0) < FAIL_TTL;
// http dentro de página https é bloqueado pelo navegador; cabeçalhos especiais também não dá para enviar
const blocked = s => s.headers || (s.insecure && location.protocol === "https:");
const isTested = c => !blocked(c) && c.tested || (c.alts || []).some(s => !s.untested && !blocked(s));
const ordered = c => {
  const a = c.alts || [], ok = a.filter(s => !s.untested), rest = a.filter(s => s.untested);
  return c.tested ? [c, ...ok, ...rest] : [...ok, c, ...rest];
};
const bestUrl = c => ordered(c)[0].url;
const sources = c => ordered(c).filter(s => !blocked(s));
const appOnly = c => !sources(c).length;
const NATIVE = !!document.createElement("video").canPlayType("application/vnd.apple.mpegurl");
const PLUTO_HERE = NATIVE && "WebKitPlaybackTargetAvailabilityEvent" in window;

// ---------- lista ----------
const listUrl = k => k === "favs" ? "" : BASE + (k === "all" ? "index.m3u" : k === "por" ? "languages/por.m3u" : THEMES[k] ? `categories/${k}.m3u` : `countries/${k}.m3u`);

function fillSelect(){
  const dn = new Intl.DisplayNames("pt-BR", {type: "region"});
  const opt = (v, t) => el("option", {value: v, textContent: t});
  const main = el("optgroup", {label: "Listas"}, opt("sports", "Esportes"), opt("movies", "Filmes"), opt("favs", "★ Meus favoritos"), opt("br", "Brasil"), opt("por", "Em português"), opt("all", "Todos os canais"));
  const rest = COUNTRIES.filter(c => c !== "br").map(c => [c, dn.of(c === "uk" ? "GB" : c.toUpperCase())]).sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
  $("list").append(main, el("optgroup", {label: "Países"}, ...rest.map(([c, n]) => opt(c, n))));
  $("list").value = S.list;
  if (!$("list").value){ S.list = "br"; $("list").value = "br"; }
}

async function fetchList(url){
  const cache = "caches" in window ? await caches.open("tabelando-canais").catch(() => null) : null;
  try {
    const r = await fetch(url, {signal: AbortSignal.timeout(30000)});
    if (r.status === 404) return {text: ""};
    if (!r.ok) throw new Error("HTTP " + r.status);
    if (cache) await cache.put(url, r.clone()).catch(() => {});
    return {text: await r.text()};
  } catch(err){
    const old = cache && await cache.match(url);
    if (old) return {text: await old.text(), stale: true};
    throw err;
  }
}

const QUICK = [["sports", "Esportes"], ["movies", "Filmes"], ["br", "Brasil"], ["favs", "★ Favoritos"]];
function drawTheme(k){
  $("quick").replaceChildren(...QUICK.map(([v, t]) => el("button", {type: "button", textContent: t, "aria-pressed": String(v === k), onclick: () => { S.q = $("q").value = ""; loadList(v); }})));
  $("list").value = k;
  const links = THEMES[k]?.links || [];
  $("official").hidden = !links.length;
  $("links").replaceChildren(...links.map(([n, d, u]) => el("a", {href: u, target: "_blank", rel: "noopener"}, el("b", {textContent: n}), el("small", {textContent: d}))));
}

async function loadList(k){
  const id = ++S.loadId;
  S.list = k; store.set("list", k);
  drawTheme(k);
  S.cat = ""; S.channels = [];
  $("cats").replaceChildren(); $("grid").replaceChildren(); $("more").hidden = true;
  if (k === "favs"){ S.channels = S.favs.slice(); return ready(); }
  status("Carregando canais…");
  try {
    const country = COUNTRIES.includes(k);
    const quiet = u => fetchList(u).catch(() => ({text: ""}));
    const [{text, stale}, spare, ...more] = await Promise.all([
      fetchList(listUrl(k)),
      country || k === "por" || THEMES[k] ? quiet(STREAMS + (country ? k : "br") + ".m3u") : {text: ""},
      // sem as extras a lista principal continua valendo
      ...(k === "br" || k === "por" || THEMES[k] ? EXTRAS.map(quiet) : [])
    ]);
    if (id !== S.loadId) return;
    S.channels = parseM3U(text);
    const spares = parseM3U(spare.text);
    if (more.length){
      const lists = more.map(m => parseM3U(m.text)), extra = [...lists.flat(), ...(k === "sports" ? parseM3U(OWN_SPORTS) : [])];
      for (const x of extra) if (TOP_SPORTS.includes(x.name)) x.cats = ["sports"];
      // nas listas por tema só entram os canais do tema (ou os que ela já tem)
      const ids = new Set(S.channels.map(c => c.id).filter(Boolean));
      S.channels = mergeLists(S.channels, THEMES[k] ? extra.filter(x => ids.has(x.id) || x.cats.some(g => (CAT_KEY[norm(g)] || g) === THEMES[k].cat)) : extra, lists.every(l => l.length), spares);
    } else if (spares.length) S.channels = mergeLists(S.channels, [], false, spares);
    ready(stale);
  } catch(err){
    if (id !== S.loadId) return;
    $("count").textContent = "";
    status("Não deu para carregar a lista. Confira a internet e tente de novo.", {label: "Tentar de novo", run: () => loadList(k)});
  }
}
function ready(stale){ drawCats(); apply(); if (stale) $("count").textContent += " · lista salva, sem conexão"; }

function status(msg, action){
  const box = $("status");
  box.hidden = !msg;
  box.replaceChildren(el("p", {textContent: msg || ""}));
  if (action) box.append(el("button", {className: "btn", type: "button", textContent: action.label, onclick: action.run}));
}

function drawCats(){
  const n = {};
  for (const c of S.channels) for (const g of c.cats) n[g] = (n[g] || 0) + 1;
  const keys = Object.keys(n).sort((a, b) => (a === "undefined") - (b === "undefined") || n[b] - n[a]);
  const chip = (k, label, count) => el("button", {className: "chip", type: "button", "aria-pressed": String(S.cat === k), onclick: e => {
    S.cat = k;
    for (const b of $("cats").children) b.setAttribute("aria-pressed", String(b === e.currentTarget));
    apply();
  }}, label, el("span", {className: "n", textContent: count}));
  $("cats").replaceChildren(...(keys.length ? [chip("", "Todas", S.channels.length), ...keys.map(k => chip(k, catName(k), n[k]))] : []));
}

function apply(){
  const words = norm(S.q).split(/\s+/).filter(Boolean);
  const match = S.channels.filter(c => (!S.cat || c.cats.includes(S.cat)) && (!words.length || words.every(w => norm(c.name).includes(w))));
  S.shown = S.hideBad && S.list !== "favs" ? match.filter(c => !appOnly(c) && !failed(c) && !c.down) : match;
  const hidden = match.length - S.shown.length;
  $("grid").replaceChildren(); S.drawn = 0;
  $("count").textContent = `${S.shown.length} ${S.shown.length === 1 ? "canal" : "canais"}` + (hidden ? ` · ${hidden} ${hidden === 1 ? "oculto" : "ocultos"}` : "");
  if (S.shown.length) status("");
  else if (S.list === "favs" && !S.favs.length) status("Nenhum favorito ainda. Toque na estrela de um canal para guardá-lo aqui.");
  else if (!S.channels.length) status("Esta lista não tem canais no momento. Escolha outra.");
  else if (hidden) status("Os canais encontrados estão fora do ar ou não abrem no navegador.", {label: "Mostrar mesmo assim", run: () => $("hide").click()});
  else status("Nenhum canal encontrado com esse filtro.");
  drawMore();
}

function drawMore(){
  const next = S.shown.slice(S.drawn, S.drawn + PAGE);
  $("grid").append(...next.map(card));
  S.drawn += next.length;
  $("more").hidden = S.drawn >= S.shown.length;
}

function logo(c){
  const box = el("span", {className: "ch-logo", "aria-hidden": "true"});
  const initials = () => box.textContent = (c.name.match(/[\p{L}\p{N}]+/gu) || ["TV"]).slice(0, 2).map(w => w[0]).join("").toUpperCase();
  if (c.logo) box.append(el("img", {alt: "", loading: "lazy", decoding: "async", referrerPolicy: "no-referrer", onerror: initials, src: c.logo})); else initials();
  return box;
}
function badges(c){
  const b = [];
  if (c.quality) b.push(["", c.quality]);
  if (appOnly(c)) b.push(["warn", "Só em app", "O navegador não consegue abrir este endereço; funciona em apps como o VLC"]);
  else if (failed(c)) b.push(["warn", "Falhou há pouco"]);
  else if (c.down) b.push(["warn", "Fora do ar", "Não respondeu no último teste diário"]);
  else if (!PLUTO_HERE && sources(c).every(plutoId)) b.push(["", "Abre na Pluto TV"]);
  else if (isTested(c)) b.push(["ok", "Testado", "Respondeu no último teste"]);
  if (c.geo) b.push(["", "Restrito por país"]);
  if (c.partial) b.push(["", "Não é 24h"]);
  return b.map(([k, t, title = ""]) => el("span", {className: "bdg " + k, textContent: t, title}));
}
function star(c){
  const paint = b => { const on = isFav(c); b.setAttribute("aria-pressed", String(on)); b.textContent = on ? "★" : "☆"; };
  const b = el("button", {className: "star", type: "button", "aria-label": "Favoritar " + c.name, onclick: () => {
    S.favs = isFav(c) ? S.favs.filter(f => f.url !== c.url) : [...S.favs, c];
    store.set("favs", S.favs);
    if (S.list === "favs"){ S.channels = S.favs.slice(); if (S.cat && !S.channels.some(x => x.cats.includes(S.cat))) S.cat = ""; drawCats(); apply(); }
    document.querySelectorAll(".star").forEach(x => x.repaint());
  }});
  b.repaint = () => paint(b); paint(b);
  return b;
}
function card(c){
  const open = el("button", {className: "ch-open", type: "button", onclick: () => play(c)},
    logo(c), el("span", {className: "ch-txt"}, el("b", {textContent: c.name}), el("small", {textContent: c.cats.map(catName).join(" · ")}), el("span", {className: "bdgs"}, ...badges(c))));
  const li = el("li", {className: "ch"}, open, star(c));
  li.channel = c;
  li.classList.toggle("on", S.cur?.url === c.url);
  return li;
}
const markCurrent = () => document.querySelectorAll(".ch").forEach(n => n.classList.toggle("on", n.channel.url === S.cur?.url));

// ---------- player ----------
let hls = null, timer = 0, hlsReady = null;
const video = $("video");
const loadHls = () => hlsReady ||= new Promise((ok, no) => {
  document.head.append(el("script", {src: HLS_SRC, onload: () => ok(window.Hls), onerror: () => { hlsReady = null; no(new Error("hls")); }}));
});

function stop(){
  S.playId++;
  clearTimeout(timer);
  if (hls){ hls.destroy(); hls = null; }
  video.onplaying = video.onerror = video.onloadeddata = null;
  video.pause(); video.removeAttribute("src"); video.load();
}
function close(){
  stop(); S.cur = null; $("player").hidden = true; markCurrent();
  document.title = "Canais de TV · Tabelando";
}
function overlay(msg, kind = ""){
  $("ov").hidden = !msg; $("ov").className = "ov " + kind;
  $("ov-msg").textContent = msg || "";
  $("retry").hidden = kind !== "err";
  const pid = kind === "err" && S.cur && plutoId(S.cur);
  $("pluto").hidden = !pid;
  if (pid) $("pluto").href = "https://pluto.tv/" + ((S.cur.id || "").endsWith(".br") ? "br/" : "") + "live-tv/" + pid;
}

async function play(c){
  stop();
  const id = S.playId;
  S.cur = c;
  $("player").hidden = false;
  $("p-name").textContent = c.name;
  $("p-meta").replaceChildren(...badges(c));
  $("p-star").replaceChildren(star(c));
  document.title = c.name + " · Tabelando";
  markCurrent();
  $("player").scrollIntoView({behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start"});
  if (appOnly(c)) return overlay("Este canal não abre no navegador. Copie o link e abra em um app como o VLC.", "err");
  if (plutoId(c) && !PLUTO_HERE && sources(c).every(plutoId)) return overlay("A Pluto TV só permite assistir a este canal no site dela.", "err");
  overlay("Abrindo o canal…");

  const alive = () => id === S.playId;
  const list = sources(c);
  let at = -1, reason = "";
  const start = () => video.play().catch(e => {
    // o navegador pode exigir um toque antes de tocar com som
    if (alive() && e.name === "NotAllowedError"){ clearTimeout(timer); overlay(""); }
  });
  const giveUp = () => {
    stop();
    const now = Date.now();
    S.fails = Object.fromEntries(Object.entries(S.fails).filter(([, t]) => now - t < FAIL_TTL));
    S.fails[c.url] = now; store.set("fails", S.fails);
    overlay(plutoId(c) ? "A Pluto TV não liberou este canal aqui. Assista no site dela." : "O canal não abriu: " + (reason || "o navegador não conseguiu ler a transmissão") + "." + (c.geo ? " Ele é restrito a alguns países." : ""), "err");
  };
  // tenta o próximo endereço do canal; quando acabam, mostra o motivo
  const nextSource = () => {
    if (!alive()) return;
    clearTimeout(timer);
    if (hls){ hls.destroy(); hls = null; }
    video.onerror = null; video.removeAttribute("src");
    if (++at >= list.length) return giveUp();
    if (at) overlay("Tentando outro endereço do canal…");
    open(list[at].url);
  };
  const armTimeout = () => { clearTimeout(timer); timer = setTimeout(() => { reason = "o servidor demorou demais para responder"; nextSource(); }, START_TIMEOUT); };
  video.onplaying = () => {
    clearTimeout(timer); overlay("");
    if (S.fails[c.url]){ delete S.fails[c.url]; store.set("fails", S.fails); }
  };
  const native = url => { video.onerror = nextSource; video.src = url; armTimeout(); start(); };

  async function open(url){
    armTimeout();
    if (plutoId({url})) return PLUTO_HERE ? native(url) : nextSource();
    const mine = at;
    let Hls = null;
    try { Hls = await loadHls(); } catch(e){}
    if (!alive() || mine !== at) return;
    if (!Hls || !Hls.isSupported()) return NATIVE ? native(url) : nextSource();
    const h = hls = new Hls({capLevelToPlayerSize: true, liveDurationInfinity: true});
    let recovered = false, retried = false;
    h.on(Hls.Events.MANIFEST_PARSED, start);
    h.on(Hls.Events.ERROR, (_, d) => {
      if (!d.fatal || !alive() || hls !== h) return;
      if (d.type === Hls.ErrorTypes.MEDIA_ERROR && !recovered){ recovered = true; armTimeout(); h.recoverMediaError(); start(); return; }
      const code = d.response?.code || 0;
      // alguns servidores recusam um pedido e aceitam o seguinte
      if (code === 403 && !retried){ retried = true; setTimeout(() => { if (alive() && hls === h) h.loadSource(url); }, 1500); return; }
      reason = code === 403 || code === 401 ? "o servidor da emissora recusou o acesso" : code === 404 || code === 410 ? "a transmissão não existe mais neste endereço" : code >= 400 ? `o servidor da emissora está com erro (${code})` : d.type === Hls.ErrorTypes.NETWORK_ERROR ? "o servidor está fora do ar ou não aceita navegadores" : "";
      h.destroy(); hls = null;
      // sem resposta legível pode ser CORS, que o leitor nativo não exige
      if (NATIVE && code < 400) native(url); else nextSource();
    });
    h.loadSource(url);
    h.attachMedia(video);
  }
  nextSource();
}

function step(d){
  if (!S.shown.length) return;
  const i = S.shown.findIndex(c => c.url === S.cur?.url);
  play(S.shown[i < 0 ? 0 : (i + d + S.shown.length) % S.shown.length]);
}
async function copy(){
  const b = $("copy");
  let ok = true;
  try { await navigator.clipboard.writeText(bestUrl(S.cur)); } catch(e){ ok = false; }
  if (!ok){ prompt("Copie o link do canal:", bestUrl(S.cur)); return; }
  b.textContent = "Link copiado"; setTimeout(() => b.textContent = "Copiar link", 1800);
}

// ---------- início ----------
fillSelect();
$("hide").checked = S.hideBad;
$("list").onchange = e => { S.q = $("q").value = ""; loadList(e.target.value); };
let qt = 0;
$("q").oninput = e => { clearTimeout(qt); qt = setTimeout(() => { S.q = e.target.value; apply(); }, 150); };
$("hide").onchange = e => { S.hideBad = e.target.checked; store.set("hideBad", S.hideBad); apply(); };
$("more").onclick = drawMore;
new IntersectionObserver(es => { if (es[0].isIntersecting && !$("more").hidden) drawMore(); }, {rootMargin: "600px"}).observe($("more"));
$("prev").onclick = () => step(-1);
$("next").onclick = () => step(1);
$("retry").onclick = () => play(S.cur);
$("copy").onclick = copy;
$("close").onclick = close;
loadList(S.list);
