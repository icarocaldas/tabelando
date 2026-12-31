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
const TOP_SERIES = ["The Walking Dead Universe", "Doctor Who Classic", "Midsomer Murders", "BBC Drama", "BBC Drama US", "Todo Novelas", "Anger Management Channel", "Are We There Yet?", "Ghost Hunters", "Survivor", "Hell's Kitchen", "Fear Factor", "Deal or No Deal", "Squirrel", "Squirrel 2"];
// as listas não trazem gênero; ele sai do nome do canal (já sem acento e em minúsculas)
const GENRES = {
  sports: {
    football: /futebol|football|soccer|fifa|madrid|\bgol|goal|laliga|\bge fast|futbol|calcio|bundesliga/,
    fights: /fight|\bmma|\bufc\b|\bpfl\b|\bbox(e|ing)|combat|kickbox|wrestl|bellator|\bwwe\b|\btna\b|\bsft\b/,
    basket: /\bnba\b|basket|basquete/, motor: /racing|racer|motor|\bmoto|nascar|rally|formula|speed|\bauto\b/,
    racket: /tennis|tenis|golf|padel/
  },
  cinema: {
    soap: /novela|k-drama|corean|viki\b|dorama/, horror: /horror|horreur|terror|666|zombi|haunt|ghost|walking dead|psycho|scream|fantasy/,
    crime: /crime|crimin|\bcsi\b|\bncis\b|\bfbi\b|detecti|investig|\bcops\b|murder|asesinat|polar\b|mister|myster|suspen|thriller/,
    scifi: /sci-?fi|star trek|jornada nas|doctor who|ficcao cient|twilight|alien|battlestar|farscape|andromeda|^dust$|outersphere/,
    western: /western|wild west|bonanza|gunsmoke|rawhide|grjngo|rifleman|john wayne/,
    action: /action|accion|acao|azione|adrenalina|kung fu|de luta|aventur|adventure|bang bang/,
    romance: /romanc|romant|\bamor\b|cine amour|harlequin/, comedy: /comed|sitcom|funny|anger management/, classic: /classic|clasic|retro|\b[789]0s|rewind|cult/
  }
};
// listas por tema: categoria nas listas e atalhos para onde o conteúdo passa oficialmente
const THEMES = {
  sports: {cats: ["sports"], links: [
    ["CazéTV", "grátis no YouTube", "https://www.youtube.com/@CazeTV"],
    ["Canal GOAT", "grátis no YouTube", "https://www.youtube.com/results?search_query=Canal+GOAT+ao+vivo"],
    ["ESPN", "assinatura Disney+", "https://www.disneyplus.com/pt-br"],
    ["SporTV", "assinatura Globoplay", "https://globoplay.globo.com/"],
    ["Premiere", "assinatura", "https://premiere.globo.com/"]
  ]},
  cinema: {cats: ["movies", "series"], links: [
    ["Pluto TV", "grátis", "https://pluto.tv/br"],
    ["Mercado Play", "grátis", "https://play.mercadolivre.com.br/"],
    ["Itaú Cultural Play", "grátis, cinema brasileiro", "https://www.itauculturalplay.com.br/"],
    ["Sesc Digital", "grátis", "https://sesc.digital/"]
  ]}
};
const HLS_SRC = "vendor/hls-1.7.5.min.js";
const SHELF = 20;           // canais por prateleira
const PAGE = 60;            // canais desenhados por vez
const FAIL_TTL = 2 * 36e5;  // por quanto tempo um canal que falhou fica marcado
const START_TIMEOUT = 15000;
const MAX_ALTS = 5;

const COUNTRIES = "br pt ao mz cv ar uy py cl bo pe co ec ve mx us ca uk ie es fr it de at ch be nl lu dk se no fi is pl cz sk hu ro bg gr tr ua ru rs hr si ba al mk me ee lv lt by md ge am az il ps lb sy jo iq ir sa ae qa kw bh om ye eg ma dz tn ly za ng ke gh sn ci cm cd et tz ug rw in pk bd lk np af kz uz cn hk tw jp kr th vn my sg id ph kh mm mn au nz cu do pr jm ht cr pa gt hn sv ni".split(" ");
const CATS = {football:"Futebol",fights:"Lutas",basket:"Basquete",motor:"Motor",racket:"Tênis e golfe",soap:"Novelas e doramas",horror:"Terror",crime:"Crime e suspense",scifi:"Ficção científica",western:"Faroeste",action:"Ação e aventura",romance:"Romance",animation:"Animação",auto:"Automóveis",business:"Negócios",classic:"Clássicos",comedy:"Comédia",cooking:"Culinária",culture:"Cultura",documentary:"Documentários",education:"Educação",entertainment:"Entretenimento",family:"Família",general:"Geral",interactive:"Interativo",kids:"Infantil",legislative:"Legislativo",lifestyle:"Estilo de vida",movies:"Filmes",music:"Música",news:"Notícias",outdoor:"Ar livre",public:"Público",relax:"Relax",religious:"Religiosos",science:"Ciência",series:"Séries",shop:"Compras",sports:"Esportes",travel:"Viagem",weather:"Tempo",undefined:"Outros"};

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
    if (!twin && x.mine){ const c = {...x}; out.push(c); index(c); continue; }
    if (!twin || (twin.alts || []).length >= MAX_ALTS) continue;
    (twin.alts ||= []).push({url: x.url, headers: x.headers, insecure: x.insecure, untested: true});
    byUrl.set(x.url, twin);
  }
  for (const c of out) c.down = complete && extra.length > 0 && c.id.endsWith(".br") && !c.mine && !c.tested && !(c.alts || []).some(s => !s.untested) && !plutoId(c);
  const rank = c => { const i = Math.max(...[TOP_SPORTS, TOP_MOVIES, TOP_SERIES].map(t => t.indexOf(c.name))); return i >= 0 ? i - 100 : isTested(c) ? 0 : c.id.endsWith(".br") ? 1 : 2; };
  return out.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, "pt-BR"));
}
// listas importadas usam nomes de grupo livres ("FILMES | AÇÃO", "Canais Esportes HD")
const mineCat = g => {
  const n = norm(g);
  return /serie|novela/.test(n) ? "series" : /filme|movie|cine/.test(n) ? "movies" : /esport|sport|futebol/.test(n) ? "sports" : CAT_KEY[n] || g;
};
const catName = c => CATS[c] || c.charAt(0).toUpperCase() + c.slice(1);

// ---------- listas importadas (guardadas no navegador) ----------
const DAY = 24 * 36e5, MAX_FILE = 60 * 1024 * 1024;
const M = {lists: [], ready: null};
let dbp = null;
const db = () => dbp ||= new Promise((ok, no) => {
  const q = indexedDB.open("tabelando-listas", 1);
  q.onupgradeneeded = () => q.result.createObjectStore("lists", {keyPath: "id"});
  q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error);
});
const dbDo = async (mode, run) => {
  const t = (await db()).transaction("lists", mode), q = run(t.objectStore("lists"));
  return new Promise((ok, no) => { t.oncomplete = () => ok(q.result); t.onabort = t.onerror = () => no(t.error || q.error); });
};
const readMine = text => parseM3U(text).map(c => ({...c, mine: true, cats: [...new Set(c.cats.map(mineCat))]}));
M.ready = (async () => {
  try { M.lists = (await dbDo("readonly", s => s.getAll())).sort((a, b) => a.added - b.added).map(({text, ...l}) => ({...l, channels: readMine(text)})); } catch(e){}
})();
const myChannels = () => { const seen = new Set(); return M.lists.flatMap(l => l.channels).filter(c => !seen.has(c.url) && seen.add(c.url)); };

// página de arquivo do GitHub vira o endereço do arquivo em si
function rawUrl(u){
  const url = new URL(u), m = url.hostname === "github.com" && url.pathname.match(/^\/([^/]+)\/([^/]+)\/(?:blob|raw)\/(.+)$/);
  return m ? `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}` : url.href;
}
function decode(buf){
  const t = new TextDecoder().decode(buf);
  return t.includes("\uFFFD") ? new TextDecoder("windows-1252").decode(buf) : t;
}
async function download(url){
  if (location.protocol === "https:" && url.startsWith("http:")) throw new Error("O navegador não deixa este site ler links http. Baixe a lista e use “Escolher arquivo”.");
  let r;
  try { r = await fetch(url, {signal: AbortSignal.timeout(60000), cache: "no-cache", referrerPolicy: "no-referrer"}); }
  catch(e){ throw new Error("O site da lista não respondeu ou não deixa outros sites lerem o arquivo. Baixe a lista e use “Escolher arquivo”."); }
  if (!r.ok) throw new Error(r.status === 404 ? "Não existe lista neste link." : `O site da lista respondeu com erro (${r.status}).`);
  return decode(await r.arrayBuffer());
}
// guarda a lista; importar de novo o mesmo link ou arquivo atualiza a que já existe
async function saveList(name, url, text){
  if (/^#EXT-X-/m.test(text)) throw new Error("Este link é de uma transmissão só, não de uma lista de canais.");
  const channels = readMine(text);
  if (!channels.length) throw new Error("Não encontrei canais aí. Confira se é uma lista M3U.");
  const old = M.lists.find(l => url ? l.url === url : !l.url && l.name === name), now = Date.now();
  const l = {id: old?.id || now + "-" + Math.random().toString(36).slice(2, 8), name, url, added: old?.added || now, at: now};
  let kept = true;
  try { await dbDo("readwrite", s => s.put({...l, text})); } catch(e){ kept = false; }
  const full = {...l, channels};
  if (old) M.lists[M.lists.indexOf(old)] = full; else M.lists.push(full);
  return {count: channels.length, updated: !!old, kept};
}

// ---------- estado ----------
const store = {
  get(k, d){ try { const v = localStorage.getItem("canais:" + k); return v ? JSON.parse(v) : d; } catch(e){ return d; } },
  set(k, v){ try { localStorage.setItem("canais:" + k, JSON.stringify(v)); } catch(e){} }
};
const S = {
  list: store.get("list", "sports"), channels: [], shown: [], drawn: 0, cat: "", q: "", hideBad: store.get("hideBad", true),
  favs: store.get("favs", []), fails: store.get("fails", {}), cur: null, loadId: 0, playId: 0,
  recent: store.get("recent", []), nums: new Map(), tip: null
};
if (S.list === "movies") S.list = "cinema"; // nome antigo da aba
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
const listUrls = k => (k === "all" ? ["index.m3u"] : k === "por" ? ["languages/por.m3u"] : THEMES[k] ? THEMES[k].cats.map(c => `categories/${c}.m3u`) : [`countries/${k}.m3u`]).map(p => BASE + p);

function fillSelect(){
  const dn = new Intl.DisplayNames("pt-BR", {type: "region"});
  const opt = (v, t) => el("option", {value: v, textContent: t});
  const main = el("optgroup", {label: "Listas"}, opt("sports", "Esportes"), opt("cinema", "Filmes e séries"), opt("mine", "Minhas listas"), opt("favs", "★ Meus favoritos"), opt("br", "Brasil"), opt("por", "Em português"), opt("all", "Todos os canais"));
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

// o tema pode vir em mais de um arquivo; basta um deles carregar
async function fetchMain(k){
  const got = await Promise.allSettled(listUrls(k).map(fetchList)), ok = got.filter(g => g.value).map(g => g.value);
  if (!ok.length) throw got[0].reason;
  return {text: ok.map(o => o.text).join("\n"), stale: ok.some(o => o.stale)};
}
const QUICK = [["sports", "Esportes"], ["cinema", "Filmes e séries"], ["br", "Brasil"], ["mine", "Minhas listas"], ["favs", "★ Favoritos"]];
function drawTheme(k){
  $("quick").replaceChildren(...QUICK.map(([v, t]) => el("button", {type: "button", textContent: t, "aria-pressed": String(v === k), onclick: () => { S.q = $("q").value = ""; loadList(v); }})));
  $("list").value = k;
  const links = THEMES[k]?.links || [];
  $("import").hidden = k !== "mine";
  $("official").hidden = !links.length;
  $("links").replaceChildren(...links.map(([n, d, u]) => el("a", {href: u, target: "_blank", rel: "noopener"}, el("b", {textContent: n}), el("small", {textContent: d}))));
}

async function loadList(k){
  const id = ++S.loadId;
  S.list = k; store.set("list", k);
  drawTheme(k);
  S.cat = ""; S.channels = [];
  $("cats").replaceChildren(); $("grid").replaceChildren(); $("shelves").replaceChildren(); $("more").hidden = true; $("count").textContent = "";
  if (k === "favs"){ S.channels = S.favs.slice(); return ready(); }
  status("Carregando canais…");
  await M.ready;
  if (id !== S.loadId) return;
  if (k === "mine"){ drawImports(); S.channels = myChannels(); return ready(); }
  try {
    const country = COUNTRIES.includes(k);
    const quiet = u => fetchList(u).catch(() => ({text: ""}));
    const [{text, stale}, spare, ...more] = await Promise.all([
      fetchMain(k),
      country || k === "por" || THEMES[k] ? quiet(STREAMS + (country ? k : "br") + ".m3u") : {text: ""},
      // sem as extras a lista principal continua valendo
      ...(k === "br" || k === "por" || THEMES[k] ? EXTRAS.map(quiet) : [])
    ]);
    if (id !== S.loadId) return;
    S.channels = parseM3U(text);
    const cc = "." + k, mine = myChannels().filter(c => k === "all" || (THEMES[k] ? c.cats.some(g => THEMES[k].cats.includes(g)) : c.id.endsWith(cc) || k === "br" && /brasil|brazil/i.test(c.cats.join())));
    const spares = [...parseM3U(spare.text), ...mine];
    if (more.length){
      const lists = more.map(m => parseM3U(m.text)), extra = [...lists.flat(), ...(k === "sports" ? parseM3U(OWN_SPORTS) : [])];
      for (const x of extra) if (TOP_SPORTS.includes(x.name)) x.cats = ["sports"];
      // nas listas por tema só entram os canais do tema (ou os que ela já tem)
      const ids = new Set(S.channels.map(c => c.id).filter(Boolean));
      S.channels = mergeLists(S.channels, THEMES[k] ? extra.filter(x => ids.has(x.id) || x.cats.some(g => THEMES[k].cats.includes(CAT_KEY[norm(g)] || g))) : extra, lists.every(l => l.length), spares);
    } else if (spares.length) S.channels = mergeLists(S.channels, [], false, spares);
    if (GENRES[k]) for (const c of S.channels){
      const n = norm(c.name);
      for (const [g, re] of Object.entries(GENRES[k])) if (re.test(n) && !c.cats.includes(g)) c.cats.push(g);
    }
    ready(stale);
  } catch(err){
    if (id !== S.loadId) return;
    $("count").textContent = "";
    status("Não deu para carregar a lista. Confira a internet e tente de novo.", {label: "Tentar de novo", run: () => loadList(k)});
  }
}
function ready(stale){ S.nums = new Map(S.channels.map((c, i) => [c.url, i + 1])); drawCats(); apply(); if (stale) $("count").textContent += " · lista salva, sem conexão"; }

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
  const chip = (k, label, count) => el("button", {className: "chip", type: "button", "aria-pressed": String(S.cat === k), "data-k": k, onclick: () => pickCat(k)}, label, el("span", {className: "n", textContent: count}));
  $("cats").replaceChildren(...(keys.length ? [chip("", "Todas", S.channels.length), ...keys.map(k => chip(k, catName(k), n[k]))] : []));
}

function pickCat(k){
  S.cat = k;
  for (const b of $("cats").children) b.setAttribute("aria-pressed", String(b.dataset.k === k));
  apply();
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
  else if (S.list === "mine" && !S.channels.length) status("Nenhuma lista importada ainda.");
  else if (!S.channels.length) status("Esta lista não tem canais no momento. Escolha outra.");
  else if (hidden) status("Os canais encontrados estão fora do ar ou não abrem no navegador.", {label: "Mostrar mesmo assim", run: () => $("hide").click()});
  else status("Nenhum canal encontrado com esse filtro.");
  $("all-h").textContent = S.list === "favs" ? "Meus favoritos" : S.list === "mine" && !S.q && !S.cat ? "Canais das minhas listas" : S.q ? "Resultado da busca" : S.cat ? catName(S.cat) : "Todos os canais";
  drawShelves();
  drawMore();
  if (!S.cur) idle();
}

// prateleiras: só na visão geral de listas grandes; com busca ou categoria fica a grade
function drawShelves(){
  const rows = [], add = (title, items, cat, total) => { if (items.length > 2) rows.push(shelf(title, items, cat, total)); };
  if (!S.cat && !S.q && S.list !== "favs" && S.shown.length > 24){
    const top = names => S.shown.filter(c => names.includes(c.name));
    const seen = S.recent.map(u => S.shown.find(c => c.url === u)).filter(Boolean);
    if (seen.length) rows.push(shelf("Vistos por último", seen));
    if (S.list === "cinema"){ add("Filmes para ver agora", top(TOP_MOVIES)); add("Séries para ver agora", top(TOP_SERIES)); }
    else add("Destaques", S.list === "sports" ? top(TOP_SPORTS) : S.shown.filter(isTested).slice(0, SHELF));
    const by = {}, used = S.list === "cinema" ? [...TOP_MOVIES, ...TOP_SERIES] : [];
    for (const c of S.shown) for (const g of c.cats) (by[g] ||= []).push(c);
    const skip = S.list === "sports" ? ["sports", "undefined"] : ["undefined"];
    Object.keys(by).filter(g => !skip.includes(g)).sort((a, b) => by[b].length - by[a].length).slice(0, 12).forEach(g => add(catName(g), ["movies", "series"].includes(g) ? by[g].filter(c => !used.includes(c.name)) : by[g], g, by[g].length));
  }
  $("shelves").replaceChildren(...rows);
}
function shelf(title, items, cat, total = items.length){
  const head = el("div", {className: "sh-h"}, el("h2", {textContent: title}));
  if (cat && total > 6) head.append(el("button", {type: "button", textContent: `Ver todos (${total})`, "aria-label": `Ver todos: ${title}`, onclick: () => { pickCat(cat); $("cats").scrollIntoView({block: "start"}); }}));
  return el("section", {"aria-label": title}, head, el("ul", {className: "row"}, ...items.slice(0, SHELF).map(card)));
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
  if (c.mine && S.list !== "mine") b.push(["", "Sua lista"]);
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
    logo(c), el("span", {className: "ch-num", textContent: S.nums.get(c.url) || ""}), el("span", {className: "ch-txt"}, el("b", {textContent: c.name}), el("span", {className: "bdgs"}, ...badges(c))));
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
  if (document.fullscreenElement) document.exitFullscreen();
  stop(); S.cur = null; markCurrent(); overlay(""); osd(false); idle();
  document.title = "Canais de TV · Tabelando";
}
// painel do controle: canal no ar ou, com a TV desligada, a sugestão
function info(c){
  const n = c && S.nums.get(c.url);
  $("p-num").textContent = n ? "Canal " + n : "";
  $("p-name").textContent = c ? c.name : "";
  $("p-meta").replaceChildren(...(c ? badges(c) : []));
  $("p-star").replaceChildren(...(c ? [star(c)] : []));
  $("close").hidden = !S.cur;
  $("copy").disabled = !c;
  $("player").classList.toggle("on", !!S.cur);
}
function idle(){
  const recent = S.recent.map(u => S.shown.find(c => c.url === u)).find(Boolean);
  S.tip = recent || S.shown[0] || null;
  $("idle").hidden = false; $("power").hidden = !S.tip;
  $("idle-name").textContent = S.tip ? S.tip.name : "Escolha um canal";
  info(S.tip);
}
let osdTimer = 0;
function osd(show, name = "", num = "", ms = 0){
  clearTimeout(osdTimer);
  if (show){ $("osd-name").textContent = name; $("osd-num").textContent = num; }
  $("osd").classList.toggle("show", show);
  if (show && ms) osdTimer = setTimeout(() => osd(false), ms);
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
  $("idle").hidden = true;
  info(c);
  osd(true, c.name, S.nums.get(c.url) || "");
  document.title = c.name + " · Tabelando";
  markCurrent();
  if (!document.fullscreenElement) $("player").scrollIntoView({behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start"});
  if (appOnly(c)) return overlay("Este canal não abre no navegador. Copie o link e abra em um app como o VLC.", "err");
  if (plutoId(c) && !PLUTO_HERE && sources(c).every(plutoId)) return overlay("A Pluto TV só permite assistir a este canal no site dela.", "err");
  overlay("Abrindo o canal…");

  const alive = () => id === S.playId;
  const list = sources(c);
  let at = -1, reason = "";
  const start = () => video.play().catch(e => {
    // o navegador pode exigir um toque antes de tocar com som
    if (alive() && e.name === "NotAllowedError"){ clearTimeout(timer); overlay(""); osd(false); }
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
    osd(true, c.name, S.nums.get(c.url) || "", 4000);
    if (S.recent[0] !== c.url) store.set("recent", S.recent = [c.url, ...S.recent.filter(u => u !== c.url)].slice(0, 12));
    if (S.fails[c.url]){ delete S.fails[c.url]; store.set("fails", S.fails); }
  };
  const native = url => { video.onerror = nextSource; video.src = url; armTimeout(); start(); };

  async function open(url){
    armTimeout();
    if (plutoId({url})) return PLUTO_HERE ? native(url) : nextSource();
    if (/\.(mp4|m4v|webm|mov)(\?|$)/i.test(url)) return native(url); // filme avulso, não é transmissão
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
  const i = S.shown.findIndex(c => c.url === (S.cur || S.tip)?.url);
  play(S.shown[i < 0 ? 0 : (i + d + S.shown.length) % S.shown.length]);
}
async function copy(){
  const b = $("copy");
  let ok = true;
  try { await navigator.clipboard.writeText(bestUrl(S.cur || S.tip)); } catch(e){ ok = false; }
  if (!ok){ prompt("Copie o link do canal:", bestUrl(S.cur || S.tip)); return; }
  b.textContent = "Link copiado"; setTimeout(() => b.textContent = "Copiar link", 1800);
}

// ---------- aba de importação ----------
function say(msg, bad){ const m = $("imp-msg"); m.hidden = !msg; m.textContent = msg; m.className = bad ? "bad" : ""; }
const nCh = n => `${n.toLocaleString("pt-BR")} ${n === 1 ? "canal" : "canais"}`;
function drawImports(){
  $("imp-lists").replaceChildren(...M.lists.map(l => {
    const out = l.channels.filter(appOnly).length, when = new Date(l.at).toLocaleString("pt-BR", {dateStyle: "short", timeStyle: "short"});
    const li = el("li", {}, el("div", {}, el("b", {textContent: l.name}), el("small", {textContent: nCh(l.channels.length) + (out ? ` · ${out.toLocaleString("pt-BR")} só em app (link http ou protegido)` : "") + ` · atualizada em ${when}`})));
    if (l.url) li.append(el("button", {className: "btn", type: "button", textContent: "Atualizar", "aria-label": "Atualizar " + l.name, onclick: () => importing(async () => summary(await saveList(l.name, l.url, await download(l.url)), l.name))}));
    li.append(el("button", {className: "btn", type: "button", textContent: "Remover", "aria-label": "Remover " + l.name, onclick: async () => {
      if (!confirm(`Remover a lista “${l.name}” deste aparelho?`)) return;
      try { await dbDo("readwrite", s => s.delete(l.id)); } catch(e){ return say("Não consegui remover a lista. Tente de novo.", true); }
      M.lists = M.lists.filter(x => x.id !== l.id); say(""); loadList("mine");
    }}));
    return li;
  }));
}
const summary = (r, name) => `${name}: ${nCh(r.count)} ${r.updated ? "na versão atualizada" : r.count === 1 ? "importado" : "importados"}.` + (r.kept ? "" : " O navegador não deixou guardar a lista; ela some ao fechar a página.");
let busy = false;
async function importing(run){
  if (busy) return;
  busy = true; $("imp-add").disabled = true; say("Lendo a lista…");
  try { say(await run()); if (S.list === "mine") loadList("mine"); return true; }
  catch(e){ say(e.message, true); }
  finally { busy = false; $("imp-add").disabled = false; }
}
$("imp-form").onsubmit = async e => {
  e.preventDefault();
  let u = $("imp-url").value.trim();
  if (!u) return say("Cole o link da lista primeiro.", true);
  if (!/^[a-z]+:\/\//i.test(u)) u = "https://" + u;
  try { u = rawUrl(u); if (!/^https?:/.test(u)) throw 0; } catch(err){ return say("Este link não é válido.", true); }
  const url = new URL(u);
  let file = url.pathname.split("/").pop();
  try { file = decodeURIComponent(file); } catch(err){}
  const name = file.replace(/\.(m3u8?|txt|php)$/i, "") || url.hostname;
  if (await importing(async () => summary(await saveList(name, u, await download(u)), name))) $("imp-url").value = "";
};
$("imp-file").onchange = async e => {
  const files = [...e.target.files]; e.target.value = "";
  if (files.length) await importing(async () => {
    const done = [], bad = [];
    for (const f of files){
      const name = f.name.replace(/\.(m3u8?|txt)$/i, "");
      try {
        if (f.size > MAX_FILE) throw new Error("O arquivo passa de 60 MB.");
        done.push(summary(await saveList(name, "", decode(await f.arrayBuffer())), name));
      } catch(err){ bad.push(`${name}: ${err.message}`); }
    }
    if (!done.length) throw new Error(bad.join(" "));
    return [...done, ...bad].join(" ");
  });
};
// listas por link se renovam sozinhas uma vez por dia
M.ready.then(async () => {
  let any = false;
  for (const l of M.lists.filter(l => l.url && Date.now() - l.at > DAY)) try { await saveList(l.name, l.url, await download(l.url)); any = true; } catch(e){}
  if (any && S.list === "mine" && !S.cur && !S.q && !S.cat) loadList("mine");
});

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
$("power").onclick = () => play(S.tip);
$("full").onclick = () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else if ($("stage").requestFullscreen) $("stage").requestFullscreen().catch(() => {});
  else video.webkitEnterFullscreen?.(); // iPhone
};
const tick = () => $("clock").textContent = new Date().toLocaleTimeString("pt-BR", {hour: "2-digit", minute: "2-digit"});
tick(); setInterval(tick, 5000);

// teclado como controle remoto
let typed = "", typeTimer = 0;
function tune(){
  const c = S.channels[typed - 1]; typed = "";
  if (c) play(c);
  else if (S.cur) osd(true, "Canal não existe nesta lista", "", 2000);
  else { osd(false); idle(); }
}
function moveFocus(key){
  const from = document.activeElement.getBoundingClientRect(), x = from.left + from.width / 2, y = from.top + from.height / 2;
  const side = key === "ArrowLeft" || key === "ArrowRight", sign = key === "ArrowRight" || key === "ArrowDown" ? 1 : -1;
  if (side){
    const li = document.activeElement.closest(".ch"), to = sign > 0 ? li.nextElementSibling : li.previousElementSibling;
    to?.querySelector(".ch-open").focus();
    return;
  }
  let best = null, score = Infinity;
  for (const b of document.querySelectorAll(".ch-open")){
    const r = b.getBoundingClientRect(), dy = (r.top + r.height / 2 - y) * sign;
    if (dy < from.height / 2 || r.right < 0 || r.left > innerWidth) continue;
    const d = dy * 4 + Math.abs(r.left + r.width / 2 - x);
    if (d < score){ score = d; best = b; }
  }
  best?.focus();
}
addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest("input, select")) return;
  if (/^\d$/.test(e.key)){
    typed = (typed + e.key).slice(-4);
    osd(true, "", typed); clearTimeout(typeTimer); typeTimer = setTimeout(tune, 1400);
  } else if (e.key === "PageUp" || e.key === "PageDown"){ if (!S.cur) return; step(e.key === "PageUp" ? 1 : -1); }
  else if (e.key.startsWith("Arrow") && e.target.closest(".ch-open")) moveFocus(e.key);
  else return;
  e.preventDefault();
});
loadList(S.list);
