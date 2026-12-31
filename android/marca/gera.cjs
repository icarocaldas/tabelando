// Gera ícones, banner e telas de abertura do Tabelando TV. Precisa da fonte Outfit instalada. Uso: node android/marca/gera.cjs
const {chromium} = require("playwright"), path = require("path");
const dir = __dirname;
const tv = (s, c = "#C6F64F") => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16v11H4zM8 21h8"/></svg>`;
const logo = (s, c = "#F4F7F5") => `<div style="display:flex;align-items:center;gap:${s * .32}px;font:600 ${s}px/1 Outfit,sans-serif;letter-spacing:-.02em;color:${c}">${tv(s * 1.15)}<span>Tabelando<sup style="font-size:.42em;color:#C6F64F;margin-left:.12em;vertical-align:.95em;line-height:0">TV</sup></span></div>`;
const bg = "radial-gradient(90% 120% at 50% 115%,#33500f 0,#0f1a0b 45%,#05080A 78%)";
const A = [["icone", 512, 512, "#05080A", tv(300)], ["notificacao", 96, 96, "transparent", tv(80, "#fff")], ["banner", 640, 360, bg, logo(84)],
  ["abertura", 1920, 1080, bg, logo(150)], ["logo", 465, 128, "transparent", logo(66)], ["fundo", 1920, 1080, "radial-gradient(80% 100% at 85% 110%,#2c4510 0,#0d160b 45%,#05080A 80%)", ""]];
(async () => {
  const b = await chromium.launch();
  for (const [n, w, h, f, c] of A){
    const p = await b.newPage({viewport: {width: w, height: h}});
    await p.setContent(`<style>*{margin:0}body{width:${w}px;height:${h}px;display:grid;place-items:center;background:${f}}</style>${c}`);
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({path: path.join(dir, n + ".png"), omitBackground: true});
  }
  await b.close();
})();
