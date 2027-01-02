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
  // filmes completos de filmes.json: domínio público ou licença livre
  home: {cats: ["sports", "movies", "series"], links: []},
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
const CATS = {adventure:"Aventura",drama:"Drama",fantasy:"Fantasia",short:"Curtas",silent:"Cinema mudo",thriller:"Suspense",football:"Futebol",fights:"Lutas",basket:"Basquete",motor:"Motor",racket:"Tênis e golfe",soap:"Novelas e doramas",horror:"Terror",crime:"Crime e suspense",scifi:"Ficção científica",western:"Faroeste",action:"Ação e aventura",romance:"Romance",animation:"Animação",auto:"Automóveis",business:"Negócios",classic:"Clássicos",comedy:"Comédia",cooking:"Culinária",culture:"Cultura",documentary:"Documentários",education:"Educação",entertainment:"Entretenimento",family:"Família",general:"Geral",interactive:"Interativo",kids:"Infantil",legislative:"Legislativo",lifestyle:"Estilo de vida",movies:"Filmes",music:"Música",news:"Notícias",outdoor:"Ar livre",public:"Público",relax:"Relax",religious:"Religiosos",science:"Ciência",series:"Séries",shop:"Compras",sports:"Esportes",travel:"Viagem",weather:"Tempo",undefined:"Outros"};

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
    url, name, title, quality, cats, headers, id: (attrs["tvg-id"] || "").split("@")[0],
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
// Filme ou episódio avulso: arquivo de vídeo, caminho /movie/ ou /series/ dos painéis, ou "S01E02" no nome.
// Tira do nome ano, idioma e qualidade, que viram campos.
const FILE = /\.(mp4|m4v|webm|mov|mkv|avi|ogv|mpe?g|wmv|flv)(\?|$)/i;
const EPISODE = /(?:^|[\s\-|._[(])(?:s|t|temporada\s*)(\d{1,2})\s*[-._:|]?\s*(?:e|ep|epis[oó]dio)\.?\s*(\d{1,4})\b|\b(\d{1,2})x(\d{2,3})\b|(?:^|\s)(?:ep|epis[oó]dio)\.?\s*(\d{1,4})\b/i;
export function vodInfo({title, url}){
  const path = url.replace(/^https?:\/\/[^/]+/i, ""), m = title.match(EPISODE);
  const file = FILE.test(path) || /\/(movie|series)\//i.test(path);
  if (!file && !m) return null;
  const lang = /dublad|\bdub\b/i.test(title) ? "Dublado" : /legendad|\bleg\b|\[l\]/i.test(title) ? "Legendado" : "";
  const quality = (title.match(/\b(4k|2160p|1080p|720p|480p)\b/i) || [])[1]?.toLowerCase().replace("4k", "4K") || "";
  const year = +(title.match(/[([]((?:19|20)\d\d)[)\]]/) || title.match(/\s-\s((?:19|20)\d\d)\s*$/) || [])[1] || 0;
  const clean = t => t.replace(/[([][^)\]]*[)\]]/g, " ").replace(/\s-\s(19|20)\d\d\s*$/, "").replace(/\b(dublad[oa]|legendad[oa]|2160p|1080p|720p|480p|4k|fhd|uhd|h\.?26[45])\b/gi, " ").replace(/\s+/g, " ").replace(/^[\s\-|:.]+|[\s\-|:.]+$/g, "");
  if (!m) return {vod: "movie", name: clean(title) || title, year, lang, quality};
  const show = clean(title.slice(0, m.index)) || "Série sem nome", ep = clean(title.slice(m.index + m[0].length));
  const season = +(m[1] ?? m[3] ?? 1), number = +(m[2] ?? m[4] ?? m[5]);
  return {vod: "ep", show, season, number, year, lang, quality, name: `${show} T${season} E${number}`, ep};
}
const readMine = text => parseM3U(text).map(c => ({...c, mine: true, cats: [...new Set(c.cats.map(mineCat))], ...vodInfo(c)}));
// junta os episódios de cada série num cartaz só, com temporadas em ordem
export function groupShows(list){
  const by = new Map();
  for (const c of list) if (c.vod === "ep"){
    const k = norm(c.show) + "|" + c.lang;
    if (!by.has(k)) by.set(k, {url: "serie:" + k, name: c.show, isShow: true, vod: "show", mine: true, cats: c.cats, logo: c.logo, year: c.year, lang: c.lang, quality: "", eps: []});
    by.get(k).eps.push(c);
  }
  for (const s of by.values()) s.eps.sort((a, b) => a.season - b.season || a.number - b.number);
  return [...by.values()];
}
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
// ZIP: junta num texto só todas as listas M3U que estão dentro. Nada do pacote é executado.
async function inflate(bytes, left){
  const rd = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(), parts = [];
  let size = 0;
  for (;;){
    const {done, value} = await rd.read();
    if (done) return new Uint8Array(await new Blob(parts).arrayBuffer());
    if ((size += value.length) > left){ rd.cancel().catch(() => {}); throw new Error("As listas dentro do ZIP passam de 60 MB."); }
    parts.push(value);
  }
}
async function unzipLists(buf){
  const v = new DataView(buf), u8 = new Uint8Array(buf), broken = () => new Error("O ZIP está danificado ou incompleto.");
  // o índice fica no fim do arquivo, antes de um comentário de até 64 KB
  let end = buf.byteLength - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end = end > buf.byteLength - 22 - 65535 ? end - 1 : -1;
  if (end < 0) throw broken();
  const texts = [];
  let kodi = false, locked = false, odd = false, left = MAX_FILE;
  try {
    let at = v.getUint32(end + 16, true);
    for (let i = v.getUint16(end + 10, true); i > 0; i--){
      if (v.getUint32(at, true) !== 0x02014b50) throw broken();
      const flags = v.getUint16(at + 8, true), method = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), len = v.getUint16(at + 28, true), head = v.getUint32(at + 42, true);
      const name = new TextDecoder().decode(u8.subarray(at + 46, at + 46 + len));
      at += 46 + len + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
      if (/(^|\/)addon\.xml$/i.test(name)) kodi = true;
      if (!/\.(m3u8?|txt)$/i.test(name) || /(^|\/)(__MACOSX\/|\._)/.test(name)) continue;
      if (flags & 1){ locked = true; continue; }
      if (method !== 0 && method !== 8){ odd = true; continue; }
      const from = head + 30 + v.getUint16(head + 26, true) + v.getUint16(head + 28, true), raw = u8.subarray(from, from + size);
      if (raw.length < size) throw broken();
      if (!method && size > left) throw new Error("As listas dentro do ZIP passam de 60 MB.");
      const out = method ? await inflate(raw, left) : raw;
      left -= out.length;
      const text = decode(out);
      if (/^\s*#EXTINF/m.test(text) && !/^#EXT-X-/m.test(text)) texts.push(text);
    }
  } catch(e){ throw e.message.startsWith("As listas") ? e : broken(); }
  if (texts.length) return texts.join("\n");
  throw new Error(locked ? "O ZIP tem senha. Descompacte e escolha a lista." : odd ? "O navegador não abre este tipo de compactação. Descompacte e escolha a lista." : kodi ? "Este ZIP é uma extensão do Kodi, sem lista M3U dentro. Aqui só entram listas." : "Não há lista M3U dentro deste ZIP.");
}
async function readFile(buf){
  const h = String.fromCharCode(...new Uint8Array(buf, 0, Math.min(6, buf.byteLength)));
  if (/^PK(\x03\x04|\x05\x06)/.test(h)){
    if (!("DecompressionStream" in window)) throw new Error("Este navegador não abre ZIP. Atualize-o ou descompacte e escolha a lista.");
    return unzipLists(buf);
  }
  if (/^(Rar!|7z\xBC\xAF)/.test(h)) throw new Error("RAR e 7z não abrem aqui. Descompacte ou use ZIP.");
  return decode(buf);
}
async function download(url){
  if (location.protocol === "https:" && url.startsWith("http:")) throw new Error("O navegador não deixa este site ler links http. Baixe a lista e use “Escolher arquivo”.");
  let r;
  try { r = await fetch(url, {signal: AbortSignal.timeout(60000), cache: "no-cache", referrerPolicy: "no-referrer"}); }
  catch(e){ throw new Error("O site da lista não respondeu ou não deixa outros sites lerem o arquivo. Baixe a lista e use “Escolher arquivo”."); }
  if (!r.ok) throw new Error(r.status === 404 ? "Não existe lista neste link." : `O site da lista respondeu com erro (${r.status}).`);
  const buf = await r.arrayBuffer();
  if (buf.byteLength > MAX_FILE) throw new Error("O arquivo passa de 60 MB.");
  return readFile(buf);
}
// Procura listas M3U publicadas num repositório do GitHub ou à vista numa página.
// Só olha links e texto visíveis: não abre players, scripts nem dados internos do site.
const LIST_FILE = /\.m3u8?$/i, MAX_FOUND = 500;
const fileName = u => { const f = new URL(u).pathname.split("/").pop(); try { return decodeURIComponent(f); } catch(e){ return f; } };
const listName = u => fileName(u).replace(/\.(m3u8?|txt|php|zip)$/i, "") || new URL(u).hostname;
function repoOf(u){
  const url = new URL(u), m = /^(www\.)?github\.com$/.test(url.hostname) && url.pathname.match(/^\/([^/]+)\/([^/]+?)(?:\.git)?\/?(?:(?:tree|blob)\/([^/]+)(?:\/(.*?))?\/?)?$/);
  return m && {repo: `${m[1]}/${m[2]}`, ref: m[3] || "HEAD", dir: m[4] ? m[4] + "/" : ""};
}
async function listsInRepo({repo, ref, dir}){
  let r;
  try { r = await fetch(`https://api.github.com/repos/${repo}/git/trees/${ref}?recursive=1`, {signal: AbortSignal.timeout(30000), referrerPolicy: "no-referrer"}); }
  catch(e){ throw new Error("O GitHub não respondeu. Tente de novo."); }
  if (r.status === 403 || r.status === 429) throw new Error("O GitHub limita as buscas por hora. Tente mais tarde ou cole o link direto da lista.");
  if (!r.ok) throw new Error("Não encontrei este repositório no GitHub.");
  const dirName = (() => { try { return decodeURIComponent(dir); } catch(e){ return dir; } })();
  return ((await r.json()).tree || []).filter(f => f.type === "blob" && LIST_FILE.test(f.path) && f.path.startsWith(dirName))
    .map(f => ({name: f.path.slice(dirName.length), url: `https://raw.githubusercontent.com/${repo}/${ref}/${f.path.split("/").map(encodeURIComponent).join("/")}`}));
}
export function listsInPage(html, base){
  const doc = new DOMParser().parseFromString(html, "text/html"), found = new Map();
  const add = (href, label = "") => {
    try {
      const u = rawUrl(new URL(href, base).href), url = new URL(u);
      if (/^https?:$/.test(url.protocol) && LIST_FILE.test(url.pathname) && !found.has(u)) found.set(u, {name: label.trim().replace(/\s+/g, " ").slice(0, 80) || fileName(u), url: u});
    } catch(e){}
  };
  for (const a of doc.querySelectorAll("a[href]")) add(a.getAttribute("href"), a.textContent);
  for (const x of doc.querySelectorAll("script,style,template,noscript")) x.remove();
  for (const m of (doc.body?.textContent || "").matchAll(/https?:\/\/[^\s"'<>()[\]`|]+?\.m3u8?(?![\w.])/gi)) add(m[0]);
  return [...found.values()];
}
const isList = text => /^\s*#EXT(INF|-X-|M3U)/m.test(text);

// guarda a lista; importar de novo o mesmo link ou arquivo atualiza a que já existe
async function saveList(name, url, text){
  if (/^#EXT-X-/m.test(text)) throw new Error("Este link é de uma transmissão só, não de uma lista de canais.");
  const channels = readMine(text);
  if (!channels.length) throw new Error("Não encontrei canais aí. Confira se é uma lista M3U ou um ZIP com listas.");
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
  list: store.get("tab", "home"), channels: [], shown: [], drawn: 0, cat: "", q: "", hideBad: store.get("hideBad", true),
  favs: store.get("favs", []), fails: store.get("fails", {}), cur: null, loadId: 0, playId: 0, kind: "live", show: null, queue: null, pos: store.get("pos", {}),
  recent: store.get("recent", []), nums: new Map(), tip: null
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
// Última tentativa para o que foi publicado pensando em apps: o mesmo endereço em https ou sem os cabeçalhos pedidos.
// Endereço http só com número (IP) não tem versão https, então continua só em app.
const HTTPS = location.protocol === "https:", BY_IP = /^http:\/\/(\d+(\.\d+){3}|\[)/i;
const secure = u => HTTPS ? u.replace(/^http:\/\/([^/:?#]+)(?::(?:80|8080)(?=[/?#]|$))?/i, "https://$1") : u;
const tries = c => {
  const seen = new Set(sources(c).map(s => s.url));
  return [...sources(c), ...ordered(c).filter(s => blocked(s) && !(HTTPS && BY_IP.test(s.url))).map(s => ({url: secure(s.url)})).filter(s => !seen.has(s.url) && seen.add(s.url))];
};
const appOnly = c => !tries(c).length;
const maybe = c => !sources(c).length && !appOnly(c);
const NATIVE = !!document.createElement("video").canPlayType("application/vnd.apple.mpegurl");
const PLUTO_HERE = NATIVE && "WebKitPlaybackTargetAvailabilityEvent" in window;

// ---------- lista ----------
const listUrls = k => (k === "all" ? ["index.m3u"] : k === "por" ? ["languages/por.m3u"] : THEMES[k] ? [...THEMES[k].cats.map(c => `categories/${c}.m3u`), ...(k === "home" ? ["countries/br.m3u"] : [])] : [`countries/${k}.m3u`]).map(p => BASE + p);

function fillSelect(){
  const dn = new Intl.DisplayNames("pt-BR", {type: "region"});
  const opt = (v, t) => el("option", {value: v, textContent: t});
  const main = el("optgroup", {label: "Listas"}, opt("home", "Início"), opt("sports", "Esportes"), opt("films", "Filmes grátis"), opt("cinema", "Canais de filmes e séries"), opt("mine", "Minhas listas"), opt("favs", "Meus favoritos"), opt("br", "Brasil"), opt("por", "Em português"), opt("all", "Todos os canais"));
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
const QUICK = [["home", "Início"], ["br", "TV ao vivo"], ["sports", "Esportes"], ["films", "Filmes grátis"], ["cinema", "Canais de filmes e séries"], ["mine", "Minhas listas"], ["favs", "Favoritos"]];
function drawTheme(k){
  $("quick").replaceChildren(...QUICK.map(([v, t]) => el("button", {type: "button", textContent: t, "aria-pressed": String(v === k), onclick: () => { S.q = $("q").value = ""; loadList(v); }})), el("a", {href: "./", textContent: "Jogos"}));
  $("quick").querySelector("[aria-pressed=true]")?.scrollIntoView({block: "nearest", inline: "center"});
  $("list").value = k;
  const links = THEMES[k]?.links || [];
  $("import").hidden = k !== "mine";
  $("official").hidden = !links.length;
  $("links").replaceChildren(...links.map(([n, d, u]) => el("a", {href: u, target: "_blank", rel: "noopener"}, el("b", {textContent: n}), el("small", {textContent: d}))));
}

let FILMS = null;
THEMES.films = {...THEMES.cinema, cats: []};
async function loadFilms(){
  if (FILMS) return;
  const r = await fetch("filmes.json", {signal: AbortSignal.timeout(20000)});
  if (!r.ok) throw new Error("HTTP " + r.status);
  FILMS = (await r.json()).map(f => ({url: f.src[0], alts: f.src.slice(1).map(url => ({url})), tested: true, vod: "movie", free: true, id: "", name: f.name, orig: f.orig, year: f.year, mins: f.mins, lang: f.lang, quality: "", cats: f.cats, logo: f.poster || "", credit: f.credit, page: f.page, headers: false, insecure: false}));
}

// Minhas listas: canais, filmes e séries em separado
const KINDS = [["live", "Canais"], ["movie", "Filmes"], ["show", "Séries"]];
const ofKind = k => k === "live" ? S.all.filter(c => !c.vod) : k === "movie" ? S.all.filter(c => c.vod === "movie") : groupShows(S.all);
function setKind(k = S.kind){
  const n = Object.fromEntries(KINDS.map(([x]) => [x, ofKind(x)]));
  if (!n[k].length) k = KINDS.map(x => x[0]).find(x => n[x].length) || "live";
  S.kind = k; S.show = null; S.cat = ""; S.channels = n[k];
  const used = KINDS.filter(([x]) => n[x].length);
  $("kinds").replaceChildren(...(used.length > 1 ? used.map(([x, t]) => el("button", {type: "button", "aria-pressed": String(x === k), onclick: () => { setKind(x); ready(); }}, t, " ", el("span", {className: "n", textContent: n[x].length.toLocaleString("pt-BR")}))) : []));
}
// série aberta: os episódios ocupam a lista e as temporadas, os filtros
function openShow(s){
  S.show = s; S.q = $("q").value = "";
  const last = s.eps.map(e => [S.pos[e.url]?.at || 0, e]).sort((a, b) => b[0] - a[0])[0];
  S.cat = "t" + (last[0] ? last[1] : s.eps[0]).season;
  S.channels = s.eps; ready(); scrollTo(0, 0);
}
function closeShow(){ S.show = null; setKind(); ready(); }
const catsOf = c => S.show ? ["t" + c.season] : c.cats;

async function loadList(k){
  const id = ++S.loadId;
  S.list = k; store.set("tab", k);
  $("kinds").replaceChildren();
  drawTheme(k);
  S.cat = ""; S.channels = []; S.show = null;
  $("cats").replaceChildren(); $("grid").replaceChildren(); $("shelves").replaceChildren(); $("more").hidden = true; $("count").textContent = "";
  if (k === "favs"){ S.channels = S.favs.slice(); return ready(); }
  status("Carregando canais…");
  await M.ready;
  if (id !== S.loadId) return;
  if (k === "mine"){ drawImports(); S.all = myChannels(); setKind(); return ready(); }
  if (k === "films"){
    try { await loadFilms(); } catch(e){ if (id === S.loadId) status("Não deu para carregar os filmes. Confira a internet e tente de novo.", {label: "Tentar de novo", run: () => loadList(k)}); return; }
    if (id !== S.loadId) return;
    S.channels = FILMS.slice(); return ready();
  }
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
    const cc = "." + k, mine = myChannels().filter(c => !c.vod).filter(c => k === "all" || (THEMES[k] ? c.cats.some(g => THEMES[k].cats.includes(g)) : c.id.endsWith(cc) || k === "br" && /brasil|brazil/i.test(c.cats.join())));
    const spares = [...parseM3U(spare.text), ...mine];
    if (more.length){
      const lists = more.map(m => parseM3U(m.text)), extra = [...lists.flat(), ...(k === "sports" || k === "home" ? parseM3U(OWN_SPORTS) : [])];
      for (const x of extra) if (TOP_SPORTS.includes(x.name)) x.cats = ["sports"];
      // nas listas por tema só entram os canais do tema (ou os que ela já tem)
      const ids = new Set(S.channels.map(c => c.id).filter(Boolean));
      S.channels = mergeLists(S.channels, THEMES[k] && k !== "home" ? extra.filter(x => ids.has(x.id) || x.cats.some(g => THEMES[k].cats.includes(CAT_KEY[norm(g)] || g))) : extra, lists.every(l => l.length), spares);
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
function ready(stale){ S.nums = new Map(S.list === "home" ? [] : S.channels.map((c, i) => [c.url, i + 1])); drawCats(); apply(); if (stale) $("count").textContent += " · lista salva, sem conexão"; }

function status(msg, action){
  const box = $("status");
  box.hidden = !msg;
  box.replaceChildren(el("p", {textContent: msg || ""}));
  if (action) box.append(el("button", {className: "btn", type: "button", textContent: action.label, onclick: action.run}));
}

function drawCats(){
  const n = {};
  for (const c of S.channels) for (const g of catsOf(c)) n[g] = (n[g] || 0) + 1;
  const keys = Object.keys(n).sort(S.show ? (a, b) => a.slice(1) - b.slice(1) : (a, b) => (a === "undefined") - (b === "undefined") || n[b] - n[a]);
  const chip = (k, label, count) => el("button", {className: "chip", type: "button", "aria-pressed": String(S.cat === k), "data-k": k, onclick: () => pickCat(k)}, label, el("span", {className: "n", textContent: count}));
  const back = S.show ? [el("button", {className: "chip back", type: "button", textContent: "‹ Séries", onclick: closeShow})] : [chip("", "Todas", S.channels.length)];
  $("cats").replaceChildren(...(keys.length ? [...back, ...keys.map(k => chip(k, S.show ? "Temporada " + k.slice(1) : catName(k), n[k]))] : []));
}

function pickCat(k){
  S.cat = k;
  for (const b of $("cats").children) if (b.dataset.k !== undefined) b.setAttribute("aria-pressed", String(b.dataset.k === k));
  apply();
}

const NOUN = {live: ["canal", "canais"], movie: ["filme", "filmes"], show: ["série", "séries"], ep: ["episódio", "episódios"]};
function apply(){
  const words = norm(S.q).split(/\s+/).filter(Boolean);
  const match = S.channels.filter(c => (!S.cat || catsOf(c).includes(S.cat)) && (!words.length || words.every(w => norm(c.name + " " + (c.orig || c.ep || "")).includes(w))));
  S.shown = S.hideBad && S.list !== "favs" ? match.filter(c => c.isShow ? c.eps.some(e => !appOnly(e)) : !appOnly(c) && !failed(c) && !c.down) : match;
  const hidden = match.length - S.shown.length;
  $("grid").replaceChildren(); S.drawn = 0;
  const [one, many] = NOUN[S.show ? "ep" : S.list === "mine" ? S.kind : S.list === "films" ? "movie" : "live"];
  $("count").textContent = `${S.shown.length} ${S.shown.length === 1 ? one : many}` + (hidden ? ` · ${hidden} ${hidden === 1 ? "oculto" : "ocultos"}` : "");
  if (S.shown.length) status("");
  else if (S.list === "favs" && !S.favs.length) status("Nenhum favorito ainda. Toque no coração de um canal para guardá-lo aqui.");
  else if (S.list === "mine" && !S.channels.length) status("Nenhuma lista importada ainda.");
  else if (!S.channels.length) status("Esta lista não tem canais no momento. Escolha outra.");
  else if (hidden) status("Os títulos encontrados estão fora do ar ou não abrem no navegador.", {label: "Mostrar mesmo assim", run: () => $("hide").click()});
  else status("Nada encontrado com esse filtro.");
  setMode(drawShelves() ? "shelf" : S.list === "films" || S.list === "mine" && S.kind !== "live" && !S.show ? "wall" : "list");
  $("all-h").textContent = S.show ? S.show.name : S.list === "favs" ? "Meus favoritos" : S.list === "films" && !S.q && !S.cat ? "Todos os filmes" : S.list === "mine" && S.kind !== "live" && !S.q && !S.cat ? KINDS.find(k => k[0] === S.kind)[1] : S.list === "mine" && !S.q && !S.cat ? "Canais das minhas listas" : S.q ? "Resultado da busca" : S.cat ? catName(S.cat) : "Todos os canais";
  if (S.mode !== "shelf") drawMore(); else $("more").hidden = true;
  if (!S.cur) idle();
}

// início e filmes abrem com destaque e cartazes; com busca ou categoria, viram lista
function drawShelves(){
  const rows = [], add = (title, items, cat, total) => { if (items.length > 2) rows.push(shelf(title, items, cat, total)); };
  if (!S.cat && !S.q && (S.list === "home" || S.list === "cinema" || S.list === "films")){
    const top = names => names.map(n => S.shown.find(c => c.name === n)).filter(Boolean);
    if (S.list === "films") add("Para começar", S.shown.slice(0, 10));
    if (S.list === "home") add("Esportes em destaque", top(TOP_SPORTS), "sports", 0);
    add("Filmes em destaque", top(TOP_MOVIES), "cinema", 0);
    add("Séries em destaque", top(TOP_SERIES), "cinema", 0);
    if (S.list === "home") add("TV ao vivo", S.shown.filter(c => c.id.endsWith(".br") && isTested(c)), "br", 0);
    else {
      const by = {}, used = [...TOP_MOVIES, ...TOP_SERIES];
      for (const c of S.shown) for (const g of c.cats) (by[g] ||= []).push(c);
      Object.keys(by).filter(g => g !== "undefined").sort((a, b) => by[b].length - by[a].length).slice(0, 12).forEach(g => add(catName(g), ["movies", "series"].includes(g) ? by[g].filter(c => !used.includes(c.name)) : by[g], g, by[g].length));
    }
    const half = Object.values(S.pos).filter(p => p.c && (S.list === "home" || S.list === "films" && p.c.free)).sort((a, b) => b.at - a.at).map(p => p.c);
    if (rows.length && half.length) rows.unshift(shelf("Continuar assistindo", half));
    const seen = S.list === "films" ? [] : S.recent.map(u => S.shown.find(c => c.url === u)).filter(Boolean);
    if (rows.length && seen.length) rows.unshift(shelf("Vistos por último", seen));
  }
  // em Minhas listas a fileira fica acima dos cartazes
  if (S.list === "mine" && S.kind !== "live" && !S.show && !S.cat && !S.q){
    const half = Object.values(S.pos).filter(p => p.c?.mine && (S.kind === "movie") === (p.c.vod === "movie")).sort((a, b) => b.at - a.at).map(p => p.c);
    $("shelves").replaceChildren(...(half.length ? [shelf("Continuar assistindo", half)] : []));
    return false;
  }
  $("shelves").replaceChildren(...rows);
  return rows.length > 0;
}
function setMode(m){
  S.mode = m;
  $("main").className = "wrap " + m + (S.list === "home" ? " home" : "") + (S.list === "mine" ? " mine" : "");
  showHero();
}
// sem canal no ar, o destaque ocupa o lugar da televisão
function showHero(){
  const on = S.mode === "shelf" && !S.cur;
  $("hero").hidden = !on; $("player").hidden = on || S.mode === "wall" && !S.cur;
}
function shelf(title, items, cat, total = items.length){
  const head = el("div", {className: "sh-h"}, el("h2", {textContent: title}));
  if (cat && !total) head.append(el("button", {type: "button", textContent: "Ver todos", "aria-label": `Ver todos: ${title}`, onclick: () => { if (cat === S.list) pickCat(title.startsWith("Séries") ? "series" : "movies"); else loadList(cat); scrollTo(0, 0); }}));
  else if (cat && total > 6) head.append(el("button", {type: "button", textContent: `Ver todos (${total})`, "aria-label": `Ver todos: ${title}`, onclick: () => { pickCat(cat); scrollTo(0, 0); }}));
  return el("section", {"aria-label": title}, head, el("ul", {className: "row"}, ...items.slice(0, SHELF).map(c => card(c, true))));
}

function drawMore(){
  const next = S.shown.slice(S.drawn, S.drawn + PAGE);
  $("grid").append(...next.map(c => card(c, S.mode === "wall")));
  S.drawn += next.length;
  $("more").hidden = S.drawn >= S.shown.length;
}

const COLORS = ["#7A1F2B", "#1F3F7A", "#1C6B5A", "#5A2A7F", "#8A4B14", "#2B5F1F", "#0F5C78", "#7A2560"];
function logo(c, poster){
  const box = el("span", {className: "ch-logo" + (c.vod ? " cover" : ""), "aria-hidden": "true"});
  let h = 0; for (const ch of c.name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  box.style.setProperty("--c", COLORS[h % COLORS.length]);
  const initials = () => box.textContent = poster ? c.name : (c.name.match(/[\p{L}\p{N}]+/gu) || ["TV"]).slice(0, 2).map(w => w[0]).join("").toUpperCase();
  if (c.logo) box.append(el("img", {alt: "", loading: "lazy", decoding: "async", referrerPolicy: "no-referrer", onerror: initials, src: c.logo})); else initials();
  return box;
}
function badges(c){
  if (c.isShow || c.free && !failed(c)) return [];
  const b = [];
  if (appOnly(c)) b.push(["warn", "Só em app", "O navegador não consegue abrir este endereço; funciona em apps como o VLC"]);
  else if (failed(c)) b.push(["warn", "Falhou há pouco"]);
  else if (maybe(c)) b.push(["", "Talvez abra", "Este endereço foi feito para apps, mas pode abrir no navegador"]);
  else if (c.down) b.push(["warn", "Fora do ar", "Não respondeu no último teste diário"]);
  else if (!PLUTO_HERE && tries(c).every(plutoId)) b.push(["", "Abre na Pluto TV"]);
  else if (isTested(c)) b.push(["ok", "Testado", "Respondeu no último teste"]);
  if (c.mine && S.list !== "mine") b.push(["", "Sua lista"]);
  if (c.geo) b.push(["", "Restrito por país"]);
  if (c.partial) b.push(["", "Não é 24h"]);
  return b.map(([k, t, title = ""]) => el("span", {className: "bdg " + k, textContent: t, title}));
}
// linha de apoio do canal: categorias que dizem algo e a qualidade
const kind = c => c.isShow ? [`${c.eps.length} ${c.eps.length === 1 ? "episódio" : "episódios"}`, c.lang].filter(Boolean).join(" · ") : c.vod ? [c.year, c.mins && c.mins + " min", c.lang, c.quality].filter(Boolean).join(" · ") || (c.vod === "ep" ? "Episódio" : "Filme") : [...c.cats.filter(g => g !== "undefined").slice(0, 2).map(catName), c.quality].filter(Boolean).join(" · ") || "Canal de TV";
const HEART = "M12 20.5C5 15.8 3 12.3 3 8.9A4.7 4.7 0 0 1 12 7a4.7 4.7 0 0 1 9 1.9c0 3.4-2 6.9-9 11.6z";
function heart(){
  const ns = "http://www.w3.org/2000/svg", v = document.createElementNS(ns, "svg"), d = document.createElementNS(ns, "path");
  v.setAttribute("viewBox", "0 0 24 24"); v.setAttribute("aria-hidden", "true"); d.setAttribute("d", HEART); v.append(d);
  return v;
}
function star(c, cls = "ico", label){
  const paint = b => { const on = isFav(c); b.setAttribute("aria-pressed", String(on)); if (label) b.replaceChildren(heart(), on ? "Nos favoritos" : "Favoritar"); };
  const b = el("button", {className: "star " + cls, type: "button", "aria-label": "Favoritar " + c.name, onclick: () => {
    S.favs = isFav(c) ? S.favs.filter(f => f.url !== c.url) : [...S.favs, c];
    store.set("favs", S.favs);
    if (S.list === "favs"){ S.channels = S.favs.slice(); if (S.cat && !S.channels.some(x => x.cats.includes(S.cat))) S.cat = ""; drawCats(); apply(); }
    document.querySelectorAll(".star").forEach(x => x.repaint());
  }});
  if (!label) b.append(heart());
  b.repaint = () => paint(b); paint(b);
  return b;
}
function card(c, poster = false){
  const open = el("button", {className: "ch-open", type: "button", onclick: () => c.isShow ? openShow(c) : play(c)},
    el("span", {className: "ch-num", textContent: S.nums.get(c.url) || ""}), logo(c, poster),
    el("span", {className: "ch-txt"}, el("b", {textContent: S.show && c.vod === "ep" ? `${c.number}. ${c.ep || "Episódio " + c.number}` : c.name}), el("small", {textContent: kind(c)})), el("span", {className: "bdgs"}, ...badges(c).slice(0, 2)));
  const li = el("li", {className: "ch"}, open, ...(c.isShow ? [] : [star(c)]));
  const p = S.pos[c.url];
  if (p) open.querySelector(".ch-logo").append(el("i", {className: "seen", style: `width:${Math.max(4, Math.min(100, p.t / p.d * 100))}%`}));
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
  savePos();
  S.playId++;
  clearTimeout(timer);
  if (hls){ hls.destroy(); hls = null; }
  video.onplaying = video.onerror = video.onloadeddata = null;
  video.pause(); video.removeAttribute("src"); video.load();
}
function close(){
  if (document.fullscreenElement) document.exitFullscreen();
  stop(); S.cur = null; markCurrent(); overlay(""); osd(false); idle();
  document.title = "Tabelando TV";
}
// barra embaixo da tela: canal no ar ou, com a TV desligada, a sugestão
function info(c){
  $("p-name").textContent = c ? c.name : "Escolha um canal";
  $("p-meta").replaceChildren(...(c ? [el("span", {textContent: kind(c)}), ...badges(c)] : []));
  $("p-star").replaceChildren(...(c && !c.isShow ? [star(c)] : []));
  $("credit").hidden = !c?.free;
  if (c?.free) $("credit").replaceChildren(c.credit + " · ", el("a", {href: c.page, target: "_blank", rel: "noopener", textContent: "Internet Archive"}));
  $("close").hidden = !S.cur;
  $("copy").disabled = !c;
  $("player").classList.toggle("on", !!S.cur);
  $("live").hidden = true;
  showHero();
}
function idle(){
  const recent = S.recent.map(u => S.shown.find(c => c.url === u)).find(Boolean);
  S.tip = recent || S.shown[0] || null;
  if (S.list === "mine" && S.kind === "show" && !S.show) S.tip = null;
  if (S.mode === "shelf"){ // um destaque por dia
    const picks = S.list === "films" ? S.shown.slice(0, 10) : S.shown.filter(c => (S.list === "home" ? [TOP_SPORTS.slice(0, 9), TOP_MOVIES.slice(0, 3)] : [TOP_MOVIES, TOP_SERIES]).flat().includes(c.name));
    S.tip = picks[Math.floor(Date.now() / 864e5) % picks.length] || S.tip;
    $("hero-name").textContent = S.tip.name;
    $("hero-kind").textContent = kind(S.tip) + " · Em destaque";
    const f = star(S.tip, "btn", true); f.id = "hero-fav"; $("hero-fav").replaceWith(f);
  }
  $("idle").hidden = false; $("power").hidden = !S.tip;
  $("idle-logo").replaceChildren(...(S.tip ? [logo(S.tip)] : []));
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
  $("ov-logo").replaceChildren(...(msg && S.cur ? [logo(S.cur)] : []));
  $("retry").hidden = kind !== "err";
  $("player").classList.toggle("err", kind === "err"); // no celular, copiar o link só aparece quando o canal não abre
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
  osd(true, c.name, c.vod ? "" : S.nums.get(c.url) || "");
  document.title = c.name + " · Tabelando";
  markCurrent();
  const box = $("player").getBoundingClientRect();
  if (!document.fullscreenElement && (box.top < 0 || $("stage").getBoundingClientRect().bottom > innerHeight)) $("player").scrollIntoView({behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start"});
  if (appOnly(c)) return overlay((c.vod ? "Este vídeo" : "Este canal") + " usa um endereço http, que o navegador bloqueia. Ele pode abrir no app Tabelando TV, ou copie o link e abra no VLC.", "err");
  if (plutoId(c) && !PLUTO_HERE && tries(c).every(plutoId)) return overlay("A Pluto TV só permite assistir a este canal no site dela.", "err");
  overlay(c.vod ? "Carregando. Filmes longos podem levar até um minuto para começar." : "Sintonizando…");

  if (c.vod === "ep") S.queue = S.show?.eps.some(e => e.url === c.url) ? S.show.eps : groupShows(myChannels()).find(s => s.eps.some(e => e.url === c.url))?.eps || null;
  else S.queue = null;
  const alive = () => id === S.playId;
  const list = tries(c);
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
    overlay(plutoId(c) ? "A Pluto TV não liberou este canal aqui. Assista no site dela." : (c.vod ? "O vídeo" : "O canal") + " não abriu: " + (reason || "o navegador não conseguiu ler a transmissão") + "." + (c.geo ? " Ele é restrito a alguns países." : "") + (maybe(c) ? " Ele pode abrir no app Tabelando TV ou no VLC." : ""), "err");
  };
  // tenta o próximo endereço do canal; quando acabam, mostra o motivo
  const nextSource = () => {
    if (!alive()) return;
    clearTimeout(timer);
    if (hls){ hls.destroy(); hls = null; }
    video.onerror = null; video.removeAttribute("src");
    if (++at >= list.length) return giveUp();
    if (at) overlay(`Testando fonte ${at + 1} de ${list.length}…`);
    open(list[at].url);
  };
  const armTimeout = () => { clearTimeout(timer); timer = setTimeout(() => { reason = "o servidor demorou demais para responder"; nextSource(); }, c.vod ? 60000 : START_TIMEOUT); }; // filme grande demora mais para começar
  video.onplaying = () => {
    clearTimeout(timer); overlay("");
    $("live").hidden = Number.isFinite(video.duration);
    osd(true, c.name, c.vod ? "" : S.nums.get(c.url) || "", 4000);
    if (!c.vod && S.recent[0] !== c.url) store.set("recent", S.recent = [c.url, ...S.recent.filter(u => u !== c.url)].slice(0, 12));
    if (S.fails[c.url]){ delete S.fails[c.url]; store.set("fails", S.fails); }
  };
  const native = url => { video.onerror = nextSource; video.src = url; armTimeout(); start(); };

  async function open(url){
    armTimeout();
    if (plutoId({url})) return PLUTO_HERE ? native(url) : nextSource();
    if (FILE.test(url)){ // filme avulso, não é transmissão
      if (/\.(mkv|avi|wmv|flv|mpe?g)(\?|$)/i.test(url)) reason = "o navegador não toca este tipo de arquivo. Copie o link e abra em um app como o VLC";
      return native(url);
    }
    const mine = at;
    let Hls = null;
    try { Hls = await loadHls(); } catch(e){}
    if (!alive() || mine !== at) return;
    if (!Hls || !Hls.isSupported()) return NATIVE ? native(url) : nextSource();
    const h = hls = new Hls({capLevelToPlayerSize: true, liveDurationInfinity: true, xhrSetup: (x, u) => { if (secure(u) !== u) x.open("GET", secure(u), true); }});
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
  if (S.queue && S.cur){
    const e = S.queue[S.queue.findIndex(x => x.url === S.cur.url) + d];
    return e && play(e);
  }
  if (!S.shown.length || S.shown[0].isShow) return;
  const i = S.shown.findIndex(c => c.url === (S.cur || S.tip)?.url);
  play(S.shown[i < 0 ? 0 : (i + d + S.shown.length) % S.shown.length]);
}
async function copy(){
  let ok = true;
  try { await navigator.clipboard.writeText(bestUrl(S.cur || S.tip)); } catch(e){ ok = false; }
  if (!ok){ prompt("Copie o link do canal:", bestUrl(S.cur || S.tip)); return; }
  osd(true, "Link copiado", "", 1800);
}

// ---------- continuar assistindo ----------
let savedAt = 0;
function savePos(){
  const c = S.cur, d = video.duration, t = video.currentTime;
  if (!c?.vod || !Number.isFinite(d) || d < 120 || t < 30) return;
  if (t > d - Math.max(60, d * .04)) delete S.pos[c.url]; // chegou aos créditos
  else {
    S.pos[c.url] = {t, d, at: Date.now(), c};
    const old = Object.entries(S.pos).sort((a, b) => b[1].at - a[1].at).slice(40);
    for (const [u] of old) delete S.pos[u];
  }
  store.set("pos", S.pos);
}
video.addEventListener("loadedmetadata", () => {
  const p = S.cur?.vod && S.pos[S.cur.url];
  if (p && Number.isFinite(video.duration) && p.t < video.duration - 60) video.currentTime = p.t;
});
video.addEventListener("timeupdate", () => { if (Date.now() - savedAt > 5000 && !video.seeking){ savedAt = Date.now(); savePos(); } });
video.addEventListener("pause", savePos);
video.addEventListener("ended", () => {
  if (!S.cur?.vod) return;
  delete S.pos[S.cur.url]; store.set("pos", S.pos);
  if (S.queue) step(1);
});
addEventListener("pagehide", savePos);

// ---------- aba de importação ----------
function say(msg, bad){ const m = $("imp-msg"); m.hidden = !msg; m.textContent = msg; m.className = bad ? "bad" : ""; }
const nCh = n => `${n.toLocaleString("pt-BR")} ${n === 1 ? "canal" : "canais"}`;
function drawImports(){
  $("imp-lists").replaceChildren(...M.lists.map(l => {
    const out = l.channels.filter(appOnly).length, eps = l.channels.filter(c => c.vod === "ep").length, films = l.channels.filter(c => c.vod === "movie").length, when = new Date(l.at).toLocaleString("pt-BR", {dateStyle: "short", timeStyle: "short"});
    const li = el("li", {}, el("div", {}, el("b", {textContent: l.name}), el("small", {textContent: [l.channels.length - eps - films && nCh(l.channels.length - eps - films), films && `${films.toLocaleString("pt-BR")} ${films === 1 ? "filme" : "filmes"}`, eps && `${eps.toLocaleString("pt-BR")} ${eps === 1 ? "episódio" : "episódios"}`].filter(Boolean).join(" · ") + (out ? ` · ${out.toLocaleString("pt-BR")} só em app (link http ou protegido)` : "") + ` · atualizada em ${when}`})));
    if (l.url) li.append(el("button", {className: "btn", type: "button", textContent: "Atualizar", "aria-label": "Atualizar " + l.name, onclick: () => importing(async () => summary(await saveList(l.name, l.url, await download(l.url)), l.name))}));
    li.append(el("button", {className: "btn", type: "button", textContent: "Remover", "aria-label": "Remover " + l.name, onclick: async () => {
      if (!confirm(`Remover a lista “${l.name}” deste aparelho?`)) return;
      try { await dbDo("readwrite", s => s.delete(l.id)); } catch(e){ return say("Não consegui remover a lista. Tente de novo.", true); }
      M.lists = M.lists.filter(x => x.id !== l.id); say(""); loadList("mine");
    }}));
    return li;
  }));
}
const summary = (r, name) => `${name}: ${r.count.toLocaleString("pt-BR")} ${r.count === 1 ? "item" : "itens"} ${r.updated ? "na versão atualizada" : r.count === 1 ? "importado" : "importados"}.` + (r.kept ? "" : " O navegador não deixou guardar a lista; ela some ao fechar a página.");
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
  drawFound([]);
  let done = false;
  await importing(async () => {
    const repo = repoOf(u), text = repo ? "" : await download(u);
    if (isList(text)){ done = true; return summary(await saveList(listName(u), u, text), listName(u)); }
    const found = repo ? await listsInRepo(repo) : listsInPage(text, u);
    if (!found.length) throw new Error(repo ? "Não há listas M3U neste repositório." : "Não achei links de listas M3U nesta página. Se o site tiver um botão para baixar a lista, baixe e use “Escolher arquivo”.");
    drawFound(found);
    return found.length === 1 ? "Encontrei 1 lista." : `Encontrei ${found.length.toLocaleString("pt-BR")} listas` + (found.length > MAX_FOUND ? `; mostro as ${MAX_FOUND} primeiras.` : ". Escolha quais importar.");
  });
  if (done) $("imp-url").value = "";
};
function drawFound(found){
  $("imp-found").replaceChildren(...found.slice(0, MAX_FOUND).map(f => {
    const b = el("button", {className: "btn", type: "button", textContent: "Importar", "aria-label": "Importar " + f.name, onclick: async () => {
      const name = listName(f.url);
      if (await importing(async () => summary(await saveList(name, f.url, await download(f.url)), name))){ b.textContent = "Importada"; b.disabled = true; }
    }});
    return el("li", {}, el("div", {}, el("b", {textContent: f.name}), el("small", {textContent: new URL(f.url).hostname})), b);
  }));
}
$("paste-form").onsubmit = async e => {
  e.preventDefault();
  const text = $("paste").value, name = $("paste-name").value.trim() || "Lista colada";
  if (!text.trim()) return say("Cole o texto da lista primeiro.", true);
  if (await importing(async () => summary(await saveList(name, "", text), name))){ $("paste").value = $("paste-name").value = ""; }
};
$("imp-file").onchange = async e => {
  const files = [...e.target.files]; e.target.value = "";
  if (files.length) await importing(async () => {
    const done = [], bad = [];
    for (const f of files){
      const name = f.name.replace(/\.(m3u8?|txt|zip)$/i, "");
      try {
        if (f.size > MAX_FILE) throw new Error("O arquivo passa de 60 MB.");
        done.push(summary(await saveList(name, "", await readFile(await f.arrayBuffer())), name));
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
$("power").onclick = $("hero-play").onclick = () => play(S.tip);
for (const [b, box] of [["find", "find-box"], ["gear", "settings"]]) $(b).onclick = () => {
  const open = $(box).hidden;
  $(box).hidden = !open; $(b).setAttribute("aria-expanded", String(open));
  if (open && b === "find") $("q").focus();
  if (!open && b === "find" && S.q){ S.q = $("q").value = ""; apply(); }
};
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
  if (/^\d$/.test(e.key) && S.list !== "home"){
    typed = (typed + e.key).slice(-4);
    osd(true, "", typed); clearTimeout(typeTimer); typeTimer = setTimeout(tune, 1400);
  } else if (e.key === "PageUp" || e.key === "PageDown"){ if (!S.cur) return; step(e.key === "PageUp" ? 1 : -1); }
  else if (e.key.startsWith("Arrow") && e.target.closest(".ch-open")) moveFocus(e.key);
  else return;
  e.preventDefault();
});
loadList(S.list);
