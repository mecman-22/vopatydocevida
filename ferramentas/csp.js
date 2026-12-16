// Atualiza as impressões digitais (hashes) da regra de segurança (CSP) das páginas.
// O navegador só executa o <script> e só aplica o <style> embutidos que tiverem exatamente esse conteúdo.
// Rode depois de mudar qualquer <style> ou <script> embutido:   node ferramentas/csp.js
// Com --conferir, só verifica (sai com erro se alguma página estiver desatualizada).
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const raiz = path.join(__dirname, "..");
const paginas = ["index.html", "404.html", "painel/index.html"];
const so = process.argv.includes("--conferir");
const hash = s => "'sha256-" + crypto.createHash("sha256").update(s.replace(/\r\n/g, "\n"), "utf8").digest("base64") + "'";
let problemas = 0;
for (const p of paginas) {
  const arq = path.join(raiz, p), html = fs.readFileSync(arq, "utf8");
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => hash(m[1]));
  const estilos = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m => hash(m[1]));
  if (/\sstyle="/.test(html)) { console.error(`${p}: tem atributo style="", que a regra bloqueia. Use uma classe.`); problemas++; }
  const novo = html.replace(/(<meta http-equiv="Content-Security-Policy" content=")([^"]+)(")/, (_, a, csp, b) => {
    const dirs = csp.split(";").map(s => s.trim()).filter(Boolean).map(d => {
      const [nome, ...fontes] = d.split(/\s+/);
      if (nome !== "script-src" && nome !== "style-src") return d;
      const fixas = fontes.filter(f => !f.startsWith("'sha256-") && f !== "'unsafe-inline'");
      const lista = [...fixas, ...(nome === "script-src" ? scripts : estilos)];
      return `${nome} ${lista.length ? lista.join(" ") : "'none'"}`;
    });
    return a + dirs.join("; ") + b;
  });
  if (novo !== html) {
    if (so) { console.error(`${p}: CSP desatualizada`); problemas++; }
    else { fs.writeFileSync(arq, novo); console.log(`${p}: CSP atualizada`); }
  } else console.log(`${p}: ok`);
}
process.exit(problemas ? 1 : 0);
