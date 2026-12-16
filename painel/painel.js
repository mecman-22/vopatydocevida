"use strict";
// Painel de preços da Vó Paty.
// Os dados ficam só neste aparelho (localStorage), criptografados com AES-GCM.
// A chave vem da senha (PBKDF2-SHA256, 600 mil rodadas) e nunca é gravada.
// Proteções: senha forte, freio de tentativas, trava automática, aviso de tentativas erradas
// e nada é apagado ou trocado pela tela de senha sem a senha.
{
if (window.top !== window.self) { document.body.textContent = ""; throw new Error("painel não abre dentro de outra página"); }

const $ = s => document.querySelector(s);
const TOKEN_OK = /^github_pat_[A-Za-z0-9_]{20,255}$/;
const KEY = "vpPainel", IT = 600000, BLOQUEIO_MIN = 5, FORA_SEG = 60;
const te = new TextEncoder(), td = new TextDecoder();
const b64 = buf => { const u = new Uint8Array(buf); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const ub = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => b64(crypto.getRandomValues(new Uint8Array(6))).replace(/[+/=]/g, "x");

// ---------- números em português ----------
const num = s => {
  if (typeof s === "number") return s;
  s = String(s ?? "").trim().replace(/\s|R\$|%/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
};
const nf = n => n == null ? "" : String(+n.toFixed(4)).replace(".", ",");
const R = n => (n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const R4 = n => "R$ " + (n || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
const UN = { g: ["g", 1], kg: ["g", 1000], ml: ["ml", 1], L: ["ml", 1000], un: ["un", 1] };

// ---------- dados iniciais ----------
// Preço oculto: tempo que ninguém vê, material de limpeza e desgaste das ferramentas.
const ocInicial = () => ({ atend: 20, compras: 30, limpeza: 40, entrega: 0, limpezaR: 50 });
const ferrInicial = () => [["Batedeira", 36], ["Liquidificador", 36], ["Formas e assadeiras", 36], ["Bicos, sacos e espátulas de confeitar", 12],
  ["Panelas e utensílios", 36], ["Balança de cozinha", 36], ["Potes, travessas e boleiras", 24], ["Forno e fogão (parte das encomendas)", 120]]
  .map(([n, meses]) => ({ id: uid(), n, preco: null, meses }));
// Dados salvos antes do preço oculto ganham os campos novos.
const migrar = d => {
  const c = d.cfg;
  if (!c.oc) {
    c.oc = ocInicial();
    const lp = c.fixos.find(f => /limpeza/i.test(f.n));
    if (lp) { if (lp.v) c.oc.limpezaR = lp.v; c.fixos = c.fixos.filter(f => f !== lp); }
  }
  if (!c.ferr) c.ferr = ferrInicial();
  d.rec.forEach(r => { r.pub ??= pubInicial(); });
  d.gh ??= { token: "", pub: "", em: 0 };
  return d;
};
const pubInicial = () => ({ on: false, nome: "", cat: "", d: "", modo: "total", apartir: false });
// Confere os dados abertos (do aparelho ou de uma cópia): só aceita os campos e tipos esperados.
// Assim um arquivo adulterado não consegue colocar nada estranho na página.
const sanear = d => {
  const base = inicial(), o = d && typeof d === "object" ? d : {};
  const S = (v, n = 120) => typeof v === "string" ? v.slice(0, n) : "";
  const N = v => typeof v === "number" && Number.isFinite(v) ? v : null;
  const ID = v => typeof v === "string" && /^\w{1,24}$/.test(v) ? v : uid();
  const L = (v, max) => Array.isArray(v) ? v.slice(0, max).filter(x => x && typeof x === "object") : null;
  const mat = (L(o.mat, 500) || base.mat).map(m => ({ id: ID(m.id), n: S(m.n, 80), preco: N(m.preco), qtd: N(m.qtd), un: Object.hasOwn(UN, m.un) ? m.un : "g" }));
  const rec = (L(o.rec, 300) || base.rec).map(r => {
    const x = { id: ID(r.id), n: S(r.n, 80), rende: N(r.rende), ru: S(r.ru, 40),
      itens: (L(r.itens, 100) || []).map(i => ({ m: typeof i.m === "string" && /^\w{0,24}$/.test(i.m) ? i.m : "", q: N(i.q) })),
      forno: N(r.forno), boca: N(r.boca), bat: N(r.bat), agua: N(r.agua), horas: N(r.horas), lucro: N(r.lucro) };
    if (r.pub && typeof r.pub === "object") x.pub = { on: r.pub.on === true, nome: S(r.pub.nome, 80), cat: S(r.pub.cat, 40), d: S(r.pub.d, 140), modo: r.pub.modo === "unidade" ? "unidade" : "total", apartir: r.pub.apartir === true };
    return x;
  });
  const c0 = o.cfg && typeof o.cfg === "object" ? o.cfg : {}, cfg = {};
  for (const k of ["kwh", "botijao", "kgB", "aguaM3", "fornoKgH", "fornoW", "bocaKgH", "batW", "hora", "encMes", "taxa"]) cfg[k] = N(c0[k]) ?? base.cfg[k];
  cfg.fornoTipo = c0.fornoTipo === "eletrico" ? "eletrico" : "gas";
  cfg.fixos = (L(c0.fixos, 50) || base.cfg.fixos).map(f => ({ id: ID(f.id), n: S(f.n, 80), v: N(f.v) }));
  if (c0.oc && typeof c0.oc === "object") { cfg.oc = {}; for (const k of Object.keys(ocInicial())) cfg.oc[k] = N(c0.oc[k]) ?? 0; }
  const fe = L(c0.ferr, 100); if (fe) cfg.ferr = fe.map(f => ({ id: ID(f.id), n: S(f.n, 80), preco: N(f.preco), meses: N(f.meses) }));
  const out = { v: 1, cur: S(o.cur, 24), mat, rec, cfg, ult: N(o.ult), copia: N(o.copia) };
  if (o.gh && typeof o.gh === "object") out.gh = { token: typeof o.gh.token === "string" && TOKEN_OK.test(o.gh.token) ? o.gh.token : "", pub: S(o.gh.pub, 200000), em: N(o.gh.em) || 0 };
  return migrar(out);
};
const M = (n, qtd, un) => ({ id: uid(), n, preco: null, qtd, un });
const inicial = () => {
  const mat = [
    M("Farinha de trigo", 1, "kg"), M("Açúcar refinado", 1, "kg"), M("Ovos", 30, "un"), M("Leite integral", 1, "L"),
    M("Manteiga", 200, "g"), M("Óleo", 900, "ml"), M("Fermento em pó", 100, "g"), M("Leite condensado", 395, "g"),
    M("Creme de leite", 200, "g"), M("Chocolate em pó 50%", 200, "g"), M("Chocolate nobre", 1, "kg"), M("Leite em pó", 380, "g"),
    M("Coco ralado", 100, "g"), M("Morango", 250, "g"), M("Chantilly", 1, "L"), M("Granulado", 500, "g"),
    M("Forminhas de docinho", 100, "un"), M("Caixa de bolo", 1, "un"), M("Base (cake board)", 1, "un"), M("Topo de bolo", 1, "un")
  ];
  const id = n => mat.find(m => m.n === n).id;
  const ex = {
    id: uid(), n: "Exemplo: brigadeiro (cento)", rende: 100, ru: "docinhos",
    itens: [{ m: id("Leite condensado"), q: 1580 }, { m: id("Manteiga"), q: 60 }, { m: id("Chocolate em pó 50%"), q: 120 }, { m: id("Granulado"), q: 300 }, { m: id("Forminhas de docinho"), q: 100 }],
    forno: 0, boca: 40, bat: 0, agua: 10, horas: 3, lucro: 30
  };
  return {
    v: 1, cur: ex.id, mat, rec: [ex],
    cfg: { kwh: 1.14, botijao: 104.04, kgB: 13, aguaM3: 17, fornoTipo: "gas", fornoKgH: 0.30, fornoW: 1750, bocaKgH: 0.20, batW: 500, hora: 15, encMes: 20, taxa: 0,
      oc: ocInicial(), ferr: ferrInicial(),
      fixos: [{ id: uid(), n: "MEI (DAS), se tiver", v: 82.05 }, { id: uid(), n: "Internet e celular", v: 0 }, { id: uid(), n: "Outros", v: 0 }] }
  };
};

// ---------- cofre ----------
// KEY: dados atuais. ANT: dados guardados à parte depois de um "Esqueci a senha" (nunca são apagados sem a senha).
// META: contagem de tentativas erradas, fora da criptografia, para o freio de tentativas.
const ANT = KEY + "Ant", META = KEY + "Meta", MAX_ANT = 5;
let key = null, salt = null, D = null, tSave = null, tIdle = null, modo = "entrar";
const derivar = async (pw, s, it) => {
  const k = await crypto.subtle.importKey("raw", te.encode(pw), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt: s, iterations: it, hash: "SHA-256" }, k, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
};
const selar = async () => {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, te.encode(JSON.stringify(D)));
  return JSON.stringify({ app: "vopaty-precos", v: 1, it: IT, s: b64(salt), i: b64(iv), c: b64(c) });
};
const valido = o => o && o.app === "vopaty-precos" && typeof o.s === "string" && typeof o.i === "string" && typeof o.c === "string" && Number.isInteger(o.it) && o.it >= 100000;
const abrir = async (txt, pw) => {
  let o; try { o = JSON.parse(txt); } catch { throw new Error("formato"); }
  if (!valido(o)) throw new Error("formato");
  const s = ub(o.s), k = await derivar(pw, s, o.it);
  let p; try { p = await crypto.subtle.decrypt({ name: "AES-GCM", iv: ub(o.i) }, k, ub(o.c)); } catch { throw new Error("senha"); }
  return { k, s, d: JSON.parse(td.decode(p)) };
};
const gravarJa = async () => {
  clearTimeout(tSave); tSave = null;
  if (!key || !D) return;
  try { localStorage.setItem(KEY, await selar()); }
  catch { const l = $("#lembrete"); l.className = "aviso"; l.textContent = "Não foi possível salvar neste aparelho (memória cheia ou navegador bloqueando). Salve uma cópia na aba Custos agora."; }
};
const guardarMeta = m => { try { localStorage.setItem(META, JSON.stringify(m)); } catch { /* sem espaço: o freio continua valendo nesta visita */ } };
const salvar = () => { clearTimeout(tSave); tSave = setTimeout(gravarJa, 400); if (D?.gh) agendarPub(); };
addEventListener("pagehide", () => { if (tSave) gravarJa(); });
const lerAnt = () => { try { const a = JSON.parse(localStorage.getItem(ANT) || "[]"); return Array.isArray(a) ? a.filter(x => typeof x === "string") : []; } catch { return []; } };
const guardarAnt = blob => { const a = lerAnt(); if (a.length >= MAX_ANT) return false; a.push(blob); localStorage.setItem(ANT, JSON.stringify(a)); return true; };

// ---------- freio de tentativas erradas ----------
// Até 4 erros, tudo normal. Do 5º em diante, espera 30 s, depois 1, 2, 4... minutos, até 30 min.
const meta = () => { try { const m = JSON.parse(localStorage.getItem(META)); return m && typeof m.f === "number" ? m : { f: 0, ate: 0 }; } catch { return { f: 0, ate: 0 }; } };
const espera = () => Math.max(0, (meta().ate || 0) - Date.now());
const errou = () => { const m = meta(); m.f += 1; if (m.f >= 5) m.ate = Date.now() + Math.min(30000 * 2 ** (m.f - 5), 30 * 60000); guardarMeta(m); };
const acertou = () => { const f = meta().f; guardarMeta({ f: 0, ate: 0 }); return f; };
const tempo = ms => { const s = Math.ceil(ms / 1000); return s < 60 ? `${s} segundos` : `${Math.ceil(s / 60)} min`; };
const msgEspera = () => `Muitas tentativas com senha errada. Espere ${tempo(espera())} para tentar de novo.`;
// Confere a senha de quem já está dentro, antes de trocar a senha ou apagar tudo.
const conferir = async pw => {
  await gravarJa();
  try { await abrir(localStorage.getItem(KEY), pw); acertou(); return true; }
  catch { errou(); return false; }
};

// ---------- senha forte ----------
const fraca = pw => {
  const l = pw.toLowerCase();
  if (pw.length < 10) return "A senha precisa ter pelo menos 10 caracteres.";
  if (new Set(l).size < 5) return "A senha repete muito os mesmos caracteres.";
  if (/^\d+$/.test(pw) && pw.length < 14) return "Só números é fácil de adivinhar. Misture letras ou use uma frase.";
  if (["vopaty", "docevida", "senha", "password", "123456", "654321", "qwerty", "abcdef"].some(p => l.includes(p))) return "Fácil de adivinhar: evite o nome da confeitaria, a palavra senha e sequências como 123456.";
  return "";
};
const dicaForca = (inp, out) => inp.addEventListener("input", () => {
  if (inp.id === "s1" && modo !== "criar") return;
  const m = inp.value ? fraca(inp.value) : "";
  out.textContent = inp.value ? (m || "Senha boa.") : "";
  out.className = m ? "hint falta" : "hint ok";
});

// ---------- tela de senha ----------
const trava = $("#trava"), app = $("#app"), ferr = $("#ferr");
const TXT = {
  entrar: ["Digite sua senha para abrir.", "Entrar"],
  recuperar: ["Os dados deste aparelho foram guardados à parte depois de um “Esqueci a senha”. Se lembrar a senha antiga, digite aqui para recuperar tudo.", "Recuperar meus dados"],
  criar: ["Crie uma senha com pelo menos 10 caracteres. Dica: uma frase de 3 ou 4 palavras que só você saiba. Anote num lugar seguro, porque sem ela não dá para abrir os dados.", "Criar senha e entrar"]
};
const telaTrava = forcar => {
  const tem = !!localStorage.getItem(KEY), ant = lerAnt().length;
  modo = tem ? "entrar" : forcar === "criar" ? "criar" : ant ? "recuperar" : "criar";
  $("#tmsg").textContent = TXT[modo][0];
  $("#entrar").textContent = TXT[modo][1];
  $("#l2").hidden = modo !== "criar"; $("#s2").required = modo === "criar";
  $("#s1").autocomplete = modo === "criar" ? "new-password" : "current-password";
  $("#esqueci").hidden = !tem;
  $("#zero").hidden = modo !== "recuperar";
  $("#limp").hidden = tem;
  $("#s1").value = $("#s2").value = ""; ferr.textContent = ""; $("#forca").textContent = "";
  trava.hidden = false; app.hidden = true;
  $("#entrar").disabled = false;
  if (espera()) mostrarEspera();
  $("#s1").focus();
};
const mostrarEspera = () => {
  if (trava.hidden) return;
  const btn = $("#entrar");
  if (espera()) { btn.disabled = true; ferr.textContent = msgEspera(); setTimeout(mostrarEspera, 1000); }
  else if (btn.disabled) { btn.disabled = false; ferr.textContent = ""; }
};
const quando = t => new Date(t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", " às");
const entrarNoPainel = (ult, falhas) => {
  trava.hidden = true; app.hidden = false;
  const u = $("#ultimo");
  u.textContent = (ult ? `Último acesso: ${quando(ult)}.` : "Primeiro acesso.") + (falhas ? ` Atenção: ${falhas} ${falhas === 1 ? "tentativa" : "tentativas"} com senha errada desde então. Se não foi você, troque a senha na aba Custos.` : "");
  u.className = falhas ? "aviso" : "hint";
  const dias = D.copia ? Math.floor((Date.now() - D.copia) / 864e5) : null, l = $("#lembrete");
  l.className = "hint"; l.textContent = dias == null ? "Você ainda não salvou nenhuma cópia de segurança. Salve uma na aba Custos." : dias > 14 ? `Sua última cópia de segurança tem ${dias} dias. Salve uma nova na aba Custos.` : "";
  navigator.storage?.persist?.();
  aba("calc"); acordar();
  if (D.gh.token) agendarPub();
};
const trancar = async () => {
  clearTimeout(tPub);
  if (D && pendente()) await publicar();
  await gravarJa();
  key = salt = D = null;
  ["#ritens", "#rtab", "#rpreco", "#rall", "#rmini", "#tlist", "#ocres", "#ocpend", "#mlist", "#flist", "#rsel", "#raviso", "#ultimo", "#lembrete", "#pubprev", "#pubst", "#ghst"].forEach(s => $(s).innerHTML = "");
  app.querySelectorAll("input").forEach(i => { if (i.type !== "file") i.value = ""; });
  telaTrava();
};
// Tranca sozinho: depois de alguns minutos parado, ou se ficar um tempo fora do painel.
const acordar = () => { clearTimeout(tIdle); if (key) tIdle = setTimeout(trancar, BLOQUEIO_MIN * 60000); };
["pointerdown", "keydown", "input"].forEach(e => addEventListener(e, acordar, { passive: true }));
let saiuEm = 0;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { saiuEm = Date.now(); document.body.classList.add("fora"); if (key) gravarJa(); }
  else { document.body.classList.remove("fora"); if (key && Date.now() - saiuEm > FORA_SEG * 1000) trancar(); }
});

$("#ft").addEventListener("submit", async e => {
  e.preventDefault();
  if (espera()) return mostrarEspera();
  const pw = $("#s1").value, btn = $("#entrar"); btn.disabled = true; ferr.textContent = "Abrindo...";
  try {
    if (modo === "entrar") {
      const r = await abrir(localStorage.getItem(KEY), pw).catch(err => { if (err.message === "senha") errou(); throw err; });
      key = r.k; salt = r.s; D = sanear(r.d);
    } else if (modo === "recuperar") {
      const ant = lerAnt(); let r = null, achou = -1;
      for (let i = ant.length - 1; i >= 0 && achou < 0; i--) { try { r = await abrir(ant[i], pw); achou = i; } catch { /* tenta a próxima */ } }
      if (achou < 0) { errou(); throw new Error("senha"); }
      key = r.k; salt = r.s; D = sanear(r.d);
      await gravarJa();
      ant.splice(achou, 1); localStorage.setItem(ANT, JSON.stringify(ant));
    } else {
      const m = fraca(pw); if (m) throw new Error(m);
      if (pw !== $("#s2").value) throw new Error("As duas senhas não são iguais.");
      salt = crypto.getRandomValues(new Uint8Array(16));
      key = await derivar(pw, salt, IT); D = migrar(inicial());
      await gravarJa();
    }
    const falhas = acertou(), ult = D.ult;
    D.ult = Date.now(); salvar();
    ferr.textContent = ""; entrarNoPainel(ult, falhas);
  } catch (err) {
    key = salt = D = null;
    ferr.textContent = err.message === "senha" ? "Senha incorreta." : err.message === "formato" ? "Os dados salvos estão num formato que o painel não reconhece." : err.message;
  } finally {
    btn.disabled = false;
    if (espera()) mostrarEspera();
  }
});
dicaForca($("#s1"), $("#forca"));
$("#esqueci").addEventListener("click", () => {
  const atual = localStorage.getItem(KEY); if (!atual) return;
  if (lerAnt().length >= MAX_ANT) { alert("Este aparelho já tem muitos dados guardados à parte. Entre com a senha atual ou fale com quem fez o painel."); return; }
  const r = prompt("Sem a senha não dá para abrir os dados. Eles não serão apagados: ficam guardados à parte, trancados, e voltam se você lembrar a senha.\n\nPara continuar, digite ESQUECI");
  if ((r || "").trim().toUpperCase() !== "ESQUECI") return;
  guardarAnt(atual); localStorage.removeItem(KEY); telaTrava();
});
$("#zero").addEventListener("click", () => telaTrava("criar"));
// Restaurar uma cópia pela tela de senha só é possível quando o aparelho não tem dados.
// Com dados, é preciso entrar primeiro, e os dados atuais ficam guardados à parte.
const importar = async (inp, dentro) => {
  const f = inp.files[0]; inp.value = "";
  if (!f) return;
  if (f.size > 5e6) { alert("Esse arquivo é grande demais para ser uma cópia do painel."); return; }
  let txt;
  try { txt = await f.text(); if (!valido(JSON.parse(txt))) throw 0; }
  catch { alert("Esse arquivo não é uma cópia do painel de preços."); return; }
  const atual = localStorage.getItem(KEY);
  if (atual && !dentro) return;
  if (atual) {
    if (!confirm("Restaurar a cópia vai trocar os dados deste aparelho. Os dados de agora ficam guardados à parte, trancados com a senha atual. Continuar?")) return;
    await gravarJa();
    if (!guardarAnt(localStorage.getItem(KEY)) && !confirm("Não há mais espaço para guardar os dados atuais à parte. Eles serão substituídos de vez. Continuar mesmo assim?")) return;
  }
  clearTimeout(tSave); tSave = null; key = salt = D = null;
  localStorage.setItem(KEY, txt);
  telaTrava();
  $("#tmsg").textContent = "Cópia restaurada. Digite a senha que era usada quando a cópia foi salva.";
};
$("#imp1").addEventListener("change", e => importar(e.target, false));
$("#imp2").addEventListener("change", e => importar(e.target, true));
$("#trancar").addEventListener("click", trancar);

// ---------- abas ----------
const aba = q => {
  for (const t of ["calc", "mat", "cfg"]) { $("#t-" + t).hidden = t !== q; $("#b-" + t).setAttribute("aria-selected", t === q); }
  ({ calc: renderCalc, mat: renderMat, cfg: renderCfg })[q]();
};
for (const t of ["calc", "mat", "cfg"]) $("#b-" + t).addEventListener("click", () => aba(t));

// ---------- cálculo ----------
const matDe = id => D.mat.find(m => m.id === id);
const custoBase = m => m && m.preco != null && m.qtd ? m.preco / (m.qtd * UN[m.un][1]) : null;
const calcular = r => {
  const c = D.cfg;
  let mat = 0, faltam = [];
  for (const it of r.itens) {
    const m = matDe(it.m), cb = custoBase(m);
    if (!m) continue;
    if (cb == null) { if (it.q) faltam.push(m.n); continue; }
    mat += cb * (it.q || 0);
  }
  const kgGas = (c.botijao || 0) / (c.kgB || 13);
  const forno = c.fornoTipo === "eletrico"
    ? (r.forno || 0) / 60 * (c.fornoW || 0) / 1000 * (c.kwh || 0)
    : (r.forno || 0) / 60 * (c.fornoKgH || 0) * kgGas;
  const boca = (r.boca || 0) / 60 * (c.bocaKgH || 0) * kgGas;
  const bat = (r.bat || 0) / 60 * (c.batW || 0) / 1000 * (c.kwh || 0);
  const agua = (r.agua || 0) / 1000 * (c.aguaM3 || 0);
  const trab = (r.horas || 0) * (c.hora || 0);
  const o = oculto();
  const fixos = o.fixos;
  const custo = mat + forno + boca + bat + agua + trab + o.tempo + o.limpeza + o.ferr + fixos;
  const lucro = custo * (r.lucro || 0) / 100;
  const preco = custo + lucro;
  const taxa = Math.min(c.taxa || 0, 99);
  const comTaxa = taxa ? preco / (1 - taxa / 100) : preco;
  const rende = r.rende > 0 ? r.rende : 1;
  return { mat, forno, boca, bat, agua, trab, o, fixos, custo, lucro, preco, comTaxa, taxa, rende, faltam, unit: comTaxa / rende };
};
// Custos escondidos, divididos por encomenda.
const oculto = () => {
  const c = D.cfg, oc = c.oc, enc = c.encMes > 0 ? c.encMes : 0;
  const min = (oc.atend || 0) + (oc.compras || 0) + (oc.limpeza || 0) + (oc.entrega || 0);
  const ferrMes = c.ferr.reduce((s, f) => s + (f.preco > 0 && f.meses > 0 ? f.preco / f.meses : 0), 0);
  const fixosMes = c.fixos.reduce((s, f) => s + (f.v || 0), 0);
  const por = v => enc ? v / enc : 0;
  const pend = [];
  if (c.ferr.some(f => f.preco == null)) pend.push("o valor das ferramentas");
  if (!oc.limpezaR) pend.push("o material de limpeza");
  if (!enc) pend.push("as encomendas por mês");
  return { min, tempo: min / 60 * (c.hora || 0), limpeza: por(oc.limpezaR || 0), ferr: por(ferrMes), ferrMes, fixos: por(fixosMes), fixosMes, pend,
    get total() { return this.tempo + this.limpeza + this.ferr + this.fixos; } };
};
const arred = v => v < 10 ? Math.ceil(v * 10 - 1e-9) / 10 : Math.ceil(v - 1e-9);

// ---------- aba Calcular ----------
const rec = () => D.rec.find(r => r.id === D.cur) || D.rec[0];
const optsMat = sel => [...D.mat].sort((a, b) => a.n.localeCompare(b.n, "pt-BR")).map(m => `<option value="${m.id}"${m.id === sel ? " selected" : ""}>${esc(m.n)}</option>`).join("");
const renderCalc = () => {
  if (!D.rec.length) D.rec.push(novaReceita());
  const r = rec(); D.cur = r.id;
  $("#rsel").innerHTML = D.rec.map(x => `<option value="${x.id}"${x.id === r.id ? " selected" : ""}>${esc(x.n || "Sem nome")}</option>`).join("");
  for (const el of document.querySelectorAll("[data-r]")) { const f = el.dataset.r; el.value = typeof r[f] === "number" ? nf(r[f]) : (r[f] ?? ""); }
  for (const el of document.querySelectorAll("[data-p]")) { const f = el.dataset.p; if (el.type === "checkbox") el.checked = !!r.pub[f]; else el.value = r.pub[f] ?? ""; }
  $("#ritens").innerHTML = r.itens.map((it, i) => {
    const m = matDe(it.m);
    return `<div class="row irow" data-i="${i}">
      <label>Material<select data-it="m"><option value="">Escolha...</option>${optsMat(it.m)}</select></label>
      <label><span>Gastou (<span class="u">${m ? UN[m.un][0] : "qtd"}</span>)</span><input data-it="q" inputmode="decimal" value="${nf(it.q)}"></label>
      <button class="x" type="button" data-del="${i}" aria-label="Tirar ${esc(m ? m.n : "material")} da receita">×</button>
      <span class="c"></span></div>`;
  }).join("") || `<p class="hint">Nenhum material ainda.</p>`;
  atualizarCalc();
};
const atualizarCalc = () => {
  const r = rec(), k = calcular(r);
  document.querySelectorAll("#ritens .irow").forEach(row => {
    const it = r.itens[+row.dataset.i], m = matDe(it.m), cb = custoBase(m), c = row.querySelector(".c");
    row.querySelector(".u").textContent = m ? UN[m.un][0] : "qtd";
    c.innerHTML = !m ? "" : cb == null ? `<span class="falta">Falta o preço de ${esc(m.n)} na aba Materiais</span>` : `Custo: <b>${R(cb * (it.q || 0))}</b> <span>(${R4(cb)} por ${UN[m.un][0]})</span>`;
  });
  $("#raviso").innerHTML = (k.faltam.length ? `<p class="aviso">Faltam preços de: ${esc(k.faltam.join(", "))}. O custo ainda está incompleto.</p>` : "")
    + (k.o.pend.length ? `<p class="aviso">Preço oculto incompleto: falta preencher ${k.o.pend.join(", ")} na aba Custos.</p>` : "");
  const c = D.cfg, linha = (a, b, cls = "") => `<tr class="${cls}"><td>${a}</td><td>${b}</td></tr>`;
  $("#rtab").innerHTML =
    linha("Materiais e embalagens", R(k.mat)) +
    linha(c.fornoTipo === "eletrico" ? "Forno (luz)" : "Gás do forno", R(k.forno)) +
    linha("Gás do fogão", R(k.boca)) +
    linha("Luz da batedeira", R(k.bat)) +
    linha("Água e esgoto", R(k.agua)) +
    linha(`Seu trabalho na receita (${nf(r.horas || 0)} h × ${R(c.hora)})`, R(k.trab)) +
    `<tr class="sub"><td colspan="2">Preço oculto</td></tr>` +
    linha(`Tempo que ninguém vê (${nf(k.o.min)} min: direct, compras, limpeza, entrega)`, R(k.o.tempo)) +
    linha("Material de limpeza", R(k.o.limpeza)) +
    linha("Desgaste das ferramentas", R(k.o.ferr)) +
    linha("Outros custos fixos do mês", R(k.fixos)) +
    linha("Custo total", R(k.custo), "tot") +
    linha(`Lucro (${nf(r.lucro || 0)}%)`, R(k.lucro));
  const porUn = k.rende > 1 ? `<p>${R(k.unit)} cada (rende ${nf(k.rende)} ${esc(r.ru || "unidades")}). Arredondado: <b>${R(arred(k.unit))}</b> cada</p>` : `<p>Arredondado: <b>${R(arred(k.comTaxa))}</b></p>`;
  $("#rpreco").innerHTML = `<strong>${R(k.comTaxa)}</strong>${k.taxa ? `<p>Já inclui ${nf(k.taxa)}% da maquininha. No Pix: ${R(k.preco)}</p>` : ""}${porUn}`;
  $("#rmini").innerHTML = `Preço sugerido: ${R(k.comTaxa)}${k.rende > 1 ? ` <span>${R(k.unit)} cada</span>` : ""}`;
  atualizarPub();
  $("#rall").innerHTML = D.rec.map(x => { const q = calcular(x); return `<tr><td>${esc(x.n || "Sem nome")}${q.faltam.length ? ' <span class="falta">(incompleto)</span>' : ""}</td><td>${R(q.custo)}</td><td>${R(q.comTaxa)}</td><td>${q.rende > 1 ? R(q.unit) : "—"}</td></tr>`; }).join("");
};
const novaReceita = () => ({ id: uid(), n: "Nova receita", rende: 1, ru: "bolo", itens: [], forno: 0, boca: 0, bat: 0, agua: 10, horas: 1, lucro: 30, pub: pubInicial() });

$("#rsel").addEventListener("change", e => { D.cur = e.target.value; salvar(); renderCalc(); });
$("#rnova").addEventListener("click", () => { const r = novaReceita(); D.rec.push(r); D.cur = r.id; salvar(); renderCalc(); $("#r-n").select(); });
$("#rdup").addEventListener("click", () => { const r = structuredClone(rec()); r.id = uid(); r.n += " (cópia)"; r.pub.on = false; D.rec.push(r); D.cur = r.id; salvar(); renderCalc(); });
$("#rdel").addEventListener("click", () => {
  const r = rec();
  if (!confirm(`Apagar a receita "${r.n}"?`)) return;
  D.rec = D.rec.filter(x => x !== r); D.cur = D.rec[0]?.id; salvar(); renderCalc();
});
$("#rform").addEventListener("input", e => {
  const t = e.target, r = rec();
  if (t.dataset.r) {
    const f = t.dataset.r;
    r[f] = f === "n" || f === "ru" ? t.value : num(t.value);
    if (f === "n") $("#rsel").selectedOptions[0].textContent = t.value || "Sem nome";
  } else if (t.dataset.p) {
    r.pub[t.dataset.p] = t.type === "checkbox" ? t.checked : t.value;
  } else if (t.dataset.it) {
    const it = r.itens[+t.closest(".irow").dataset.i];
    it[t.dataset.it] = t.dataset.it === "m" ? t.value : num(t.value);
  } else return;
  salvar(); atualizarCalc();
});
$("#rform").addEventListener("change", e => {
  if (e.target.dataset.it === "m") renderCalc();
  else if (e.target.dataset.p && e.target.type === "checkbox" && rec().pub[e.target.dataset.p] !== e.target.checked) { rec().pub[e.target.dataset.p] = e.target.checked; salvar(); atualizarCalc(); }
});
$("#rform").addEventListener("click", e => {
  const b = e.target.closest("[data-del]");
  if (b) { rec().itens.splice(+b.dataset.del, 1); salvar(); renderCalc(); }
});
$("#iadd").addEventListener("click", () => {
  rec().itens.push({ m: "", q: null }); salvar(); renderCalc();
  const s = document.querySelectorAll("#ritens select"); s[s.length - 1]?.focus();
});

// ---------- cardápio do site ----------
// Só vão para o site o nome, a descrição, a categoria e o preço final de cada receita marcada.
// Custos, lucro, materiais e a senha nunca saem do aparelho.
// A publicação grava o arquivo cardapio.json no repositório do site, pela API do GitHub,
// com uma chave (token) que só pode mexer no conteúdo deste repositório. A chave fica dentro dos dados trancados.
const REPO = "mecman-22/vopatydocevida", ARQ = "cardapio.json", API = "https://api.github.com";
const ASSINA = { name: "Painel de preços", email: "281460205+mecman-22@users.noreply.github.com" };
const PUB_ESPERA = 20000, PUB_INTERVALO = 120000;
let tPub = null, publicando = false, ultimoEnvio = 0, pubEstado = "";
const itemSite = r => {
  const k = calcular(r), p = r.pub, unid = p.modo === "unidade" && k.rende > 1;
  return { k, item: { cat: (p.cat || "").trim() || "Outros", n: (p.nome || r.n || "").trim(), d: (p.d || "").trim(),
    p: (p.apartir ? "a partir de " : "") + R(arred(unid ? k.unit : k.comTaxa)) + (unid ? " cada" : "") } };
};
// Receitas com preço de material faltando não vão para o site, para não publicar preço baixo demais.
const cardapio = () => ({ itens: D.rec.filter(r => r.pub?.on).map(itemSite).filter(x => !x.k.faltam.length && x.item.n).map(x => x.item) });
const pendente = () => !!D?.gh?.token && JSON.stringify(cardapio()) !== D.gh.pub;
const gh = (path, opt = {}) => fetch(API + path, {
  ...opt, cache: "no-store", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(15000),
  headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + D.gh.token, "X-GitHub-Api-Version": "2022-11-28", ...(opt.body ? { "Content-Type": "application/json" } : {}) }
});
const erroGh = s => s === 401 ? "A chave do GitHub não vale mais (venceu ou foi apagada). Cole uma nova na aba Custos."
  : s === 403 || s === 404 ? "A chave não tem permissão para mudar o site. Ela precisa de acesso ao repositório vopatydocevida com Contents: Read and write."
  : `O GitHub recusou a publicação (erro ${s}). O painel tenta de novo mais tarde.`;
const mostrarPub = (estado, txt) => {
  pubEstado = estado;
  const msg = txt || (estado === "ok" ? `Cardápio do site atualizado${D?.gh?.em ? " em " + quando(D.gh.em) : ""}. O site mostra a mudança em cerca de 1 minuto.`
    : estado === "publicando" ? "Publicando no site..." : estado === "agendado" ? "Mudanças no cardápio: o painel publica no site em instantes." : "");
  for (const s of ["#pubst", "#ghst"]) { const e = $(s); if (e) { e.textContent = msg; e.className = estado === "erro" ? "aviso" : estado === "ok" ? "ok" : "hint"; } }
};
const publicar = async forcar => {
  if (!D?.gh?.token || publicando) return;
  const corpo = cardapio(), txt = JSON.stringify(corpo);
  if (!forcar && txt === D.gh.pub) { mostrarPub("ok"); return; }
  publicando = true; mostrarPub("publicando");
  const conteudo = b64(te.encode(JSON.stringify({ atualizado: new Date().toISOString(), ...corpo }, null, 1) + "\n"));
  try {
    for (let tentativa = 0; tentativa < 2; tentativa++) {
      const g = await gh(`/repos/${REPO}/contents/${ARQ}?ref=main`);
      if (!g.ok && g.status !== 404) throw new Error(erroGh(g.status));
      const sha = g.ok ? (await g.json()).sha : undefined;
      const p = await gh(`/repos/${REPO}/contents/${ARQ}`, { method: "PUT", body: JSON.stringify({ message: "Cardápio atualizado pelo painel de preços", content: conteudo, branch: "main", sha, committer: ASSINA, author: ASSINA }) });
      if (p.ok) { D.gh.pub = txt; D.gh.em = Date.now(); ultimoEnvio = Date.now(); salvar(); mostrarPub("ok"); return; }
      if (p.status !== 409 && p.status !== 422) throw new Error(erroGh(p.status));
    }
    throw new Error(erroGh(409));
  } catch (e) {
    mostrarPub("erro", e.name === "TimeoutError" || e instanceof TypeError ? "Sem internet agora. O painel tenta de novo quando você mexer no cardápio ou apertar Publicar agora." : e.message);
  } finally { publicando = false; }
};
// Publica sozinho pouco depois de a receita mudar, no máximo a cada 2 minutos (o site tem limite de atualizações por hora).
const agendarPub = () => {
  clearTimeout(tPub);
  if (!pendente()) { if (D?.gh?.token && pubEstado !== "erro") mostrarPub("ok"); return; }
  mostrarPub("agendado");
  const quandoPode = Math.max(PUB_ESPERA, ultimoEnvio + PUB_INTERVALO - Date.now());
  tPub = setTimeout(() => publicar(), quandoPode);
};
const atualizarPub = () => {
  const r = rec(); if (!r) return;
  const { k, item } = itemSite(r), prev = $("#pubprev");
  $("#pubcampos").hidden = !r.pub.on;
  $("#pubunid").hidden = !(k.rende > 1);
  if (!r.pub.on) prev.innerHTML = '<span class="hint">Esta receita não aparece no site.</span>';
  else if (k.faltam.length) prev.innerHTML = '<span class="aviso">Ainda faltam preços de materiais. A receita só vai para o site quando o custo estiver completo.</span>';
  else prev.innerHTML = `No site vai aparecer em <b>${esc(item.cat)}</b>: <b>${esc(item.n)}</b> · ${esc(item.p)}${item.d ? `<br><small>${esc(item.d)}</small>` : ""}`;
  if (!D.gh.token) { const s = $("#pubst"); s.className = "hint"; s.textContent = r.pub.on ? "Para publicar, conecte o painel ao site na aba Custos (feito uma vez só)." : ""; }
};
$("#ghform").addEventListener("submit", async e => {
  e.preventDefault();
  const t = $("#ghtoken").value.trim(), out = $("#ghst");
  if (!TOKEN_OK.test(t)) { out.className = "aviso"; out.textContent = t.startsWith("ghp_") ? "Essa é uma chave antiga, que dá acesso a toda a conta. Crie uma chave do tipo fine-grained (começa com github_pat_), limitada ao repositório do site." : "Isso não parece uma chave do GitHub. Ela começa com github_pat_."; return; }
  D.gh.token = t; $("#ghtoken").value = ""; salvar();
  await publicar(true);
  if (pubEstado === "erro") { D.gh.token = ""; salvar(); }
  renderGh();
});
$("#ghsair").addEventListener("click", () => {
  if (!confirm("Desconectar o painel do site? O cardápio que já está no site continua lá, mas deixa de ser atualizado sozinho.")) return;
  D.gh.token = ""; clearTimeout(tPub); salvar(); renderGh(); mostrarPub("", "Painel desconectado do site.");
});
$("#ghpub").addEventListener("click", () => publicar(true));
const renderGh = () => {
  const on = !!D.gh.token;
  $("#ghform").hidden = on; $("#ghon").hidden = !on;
  if (on && pubEstado !== "erro") mostrarPub(pendente() ? "agendado" : "ok");
};

// ---------- aba Materiais ----------
const renderMat = () => {
  $("#mlist").innerHTML = D.mat.map(m => `<div class="row mrow" data-id="${m.id}">
    <div class="f">
      <label>Material<input data-m="n" value="${esc(m.n)}"></label>
      <label>Paguei (R$)<input data-m="preco" inputmode="decimal" value="${nf(m.preco)}" placeholder="0,00"></label>
      <label>Embalagem com<input data-m="qtd" inputmode="decimal" value="${nf(m.qtd)}"></label>
      <label>Unidade<select data-m="un">${Object.keys(UN).map(u => `<option${u === m.un ? " selected" : ""}>${u}</option>`).join("")}</select></label>
    </div>
    <button class="x" type="button" data-mdel="${m.id}" aria-label="Apagar ${esc(m.n)}">×</button>
    <span class="c"></span></div>`).join("");
  document.querySelectorAll("#mlist .mrow").forEach(cpu);
};
const cpu = row => {
  const m = matDe(row.dataset.id), cb = custoBase(m);
  row.querySelector(".c").innerHTML = cb == null ? '<span class="falta">Falta o preço</span>' : `Sai a ${R4(cb)} por ${UN[m.un][0]}`;
};
$("#mlist").addEventListener("input", e => {
  const t = e.target, row = t.closest(".mrow"); if (!row || !t.dataset.m) return;
  const m = matDe(row.dataset.id), f = t.dataset.m;
  m[f] = f === "n" || f === "un" ? t.value : num(t.value);
  cpu(row); salvar();
});
$("#mlist").addEventListener("click", e => {
  const b = e.target.closest("[data-mdel]"); if (!b) return;
  const m = matDe(b.dataset.mdel), usos = D.rec.filter(r => r.itens.some(i => i.m === m.id)).length;
  if (!confirm(`Apagar "${m.n}"?` + (usos ? ` Ele está em ${usos} ${usos === 1 ? "receita" : "receitas"} e sairá delas.` : ""))) return;
  D.mat = D.mat.filter(x => x !== m);
  D.rec.forEach(r => r.itens = r.itens.filter(i => i.m !== m.id));
  salvar(); renderMat();
});
$("#madd").addEventListener("click", () => {
  D.mat.push(M("", 1, "kg")); salvar(); renderMat();
  const ins = document.querySelectorAll('#mlist [data-m="n"]'); ins[ins.length - 1].focus();
});

// ---------- aba Custos ----------
const renderCfg = () => {
  const c = D.cfg;
  document.querySelectorAll("[data-c]").forEach(el => el.value = typeof c[el.dataset.c] === "number" ? nf(c[el.dataset.c]) : c[el.dataset.c]);
  document.querySelectorAll("[data-so]").forEach(el => el.hidden = el.dataset.so !== c.fornoTipo);
  $("#flist").innerHTML = c.fixos.map(f => `<div class="row irow frow" data-id="${f.id}">
    <label>Custo<input data-f="n" value="${esc(f.n)}"></label>
    <label>R$ por mês<input data-f="v" inputmode="decimal" value="${nf(f.v)}"></label>
    <button class="x" type="button" data-fdel="${f.id}" aria-label="Apagar ${esc(f.n)}">×</button></div>`).join("");
  document.querySelectorAll("[data-o]").forEach(el => el.value = nf(c.oc[el.dataset.o]));
  $("#tlist").innerHTML = c.ferr.map(f => `<div class="row irow trow" data-id="${f.id}">
    <label>Ferramenta<input data-t="n" value="${esc(f.n)}"></label>
    <label>Paguei (R$)<input data-t="preco" inputmode="decimal" value="${nf(f.preco)}" placeholder="0,00"></label>
    <label>Dura (meses)<input data-t="meses" inputmode="decimal" value="${nf(f.meses)}"></label>
    <button class="x" type="button" data-tdel="${f.id}" aria-label="Apagar ${esc(f.n)}">×</button>
    <span class="c"></span></div>`).join("");
  renderGh();
  somaFixos(); $("#cmsg").textContent = $("#smsg").textContent = "";
};
const somaFixos = () => {
  const c = D.cfg, o = oculto();
  $("#fsum").textContent = `Total: ${R(o.fixosMes)} por mês` + (c.encMes ? `, ou ${R(o.fixos)} por encomenda.` : ". Preencha as encomendas por mês para dividir.");
  document.querySelectorAll("#tlist .irow").forEach(row => {
    const f = c.ferr.find(x => x.id === row.dataset.id);
    row.querySelector(".c").innerHTML = f.preco == null ? `<span class="falta">Falta o valor</span>` : f.meses > 0 ? `Sai a ${R(f.preco / f.meses)} por mês` : `<span class="falta">Falta quantos meses dura</span>`;
  });
  $("#tsum").textContent = `Desgaste: ${R(o.ferrMes)} por mês` + (c.encMes ? `, ou ${R(o.ferr)} por encomenda.` : ".");
  const l = (a, b, cls = "") => `<tr class="${cls}"><td>${a}</td><td>${b}</td></tr>`;
  $("#ocres").innerHTML = l(`Tempo que ninguém vê (${nf(o.min)} min × ${R(c.hora)}/h)`, R(o.tempo)) + l("Material de limpeza", R(o.limpeza))
    + l("Desgaste das ferramentas", R(o.ferr)) + l("Outros custos fixos", R(o.fixos)) + l("Preço oculto de cada encomenda", R(o.total), "tot");
  $("#ocpend").innerHTML = o.pend.length ? `<p class="aviso">Falta preencher ${o.pend.join(", ")}.</p>` : "";
};
$("#t-cfg").addEventListener("input", e => {
  const t = e.target, c = D.cfg;
  if (t.dataset.c) { c[t.dataset.c] = t.dataset.c === "fornoTipo" ? t.value : num(t.value); if (t.dataset.c === "fornoTipo") renderCfg(); }
  else if (t.dataset.o) c.oc[t.dataset.o] = num(t.value);
  else if (t.dataset.t) { const f = c.ferr.find(x => x.id === t.closest("[data-id]").dataset.id); f[t.dataset.t] = t.dataset.t === "n" ? t.value : num(t.value); }
  else if (t.dataset.f) { const f = c.fixos.find(x => x.id === t.closest("[data-id]").dataset.id); f[t.dataset.f] = t.dataset.f === "n" ? t.value : num(t.value); }
  else return;
  somaFixos(); salvar();
});
$("#t-cfg").addEventListener("click", e => {
  const b = e.target.closest("[data-fdel]"), t = e.target.closest("[data-tdel]");
  if (b) D.cfg.fixos = D.cfg.fixos.filter(f => f.id !== b.dataset.fdel);
  else if (t) D.cfg.ferr = D.cfg.ferr.filter(f => f.id !== t.dataset.tdel);
  else return;
  salvar(); renderCfg();
});
$("#tadd").addEventListener("click", () => {
  D.cfg.ferr.push({ id: uid(), n: "", preco: null, meses: 24 }); salvar(); renderCfg();
  const ins = document.querySelectorAll('#tlist [data-t="n"]'); ins[ins.length - 1].focus();
});
$("#fadd").addEventListener("click", () => { D.cfg.fixos.push({ id: uid(), n: "", v: 0 }); salvar(); renderCfg(); });
$("#exp").addEventListener("click", async () => {
  D.copia = Date.now(); $("#lembrete").textContent = "";
  await gravarJa();
  const blob = new Blob([localStorage.getItem(KEY)], { type: "application/json" });
  const a = document.createElement("a"), d = new Date();
  a.href = URL.createObjectURL(blob);
  a.download = `vo-paty-precos-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.json`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  $("#cmsg").textContent = "Cópia salva. Guarde o arquivo num lugar seguro (e-mail para você, Google Drive, pen drive).";
});
dicaForca($("#n1"), $("#smsg"));
$("#fsenha").addEventListener("submit", async e => {
  e.preventDefault();
  const atual = $("#n0").value, a = $("#n1").value, b = $("#n2").value, out = $("#smsg");
  out.className = "hint falta";
  if (espera()) { out.textContent = msgEspera(); return; }
  const m = fraca(a); if (m) { out.textContent = m; return; }
  if (a !== b) { out.textContent = "As duas senhas novas não são iguais."; return; }
  if (!(await conferir(atual))) { out.textContent = espera() ? msgEspera() : "A senha atual está errada."; return; }
  salt = crypto.getRandomValues(new Uint8Array(16));
  key = await derivar(a, salt, IT);
  await gravarJa();
  $("#n0").value = $("#n1").value = $("#n2").value = "";
  out.className = "ok";
  out.textContent = "Senha trocada. Cópias salvas antes continuam abrindo com a senha antiga.";
});
$("#fapagar").addEventListener("submit", async e => {
  e.preventDefault();
  const out = $("#amsg");
  if (espera()) { out.textContent = msgEspera(); return; }
  if (!confirm("Apagar de vez todos os materiais, receitas e custos deste aparelho, inclusive os guardados à parte? Isso não tem volta, a não ser que você tenha uma cópia salva.")) return;
  if (!(await conferir($("#n9").value))) { out.textContent = espera() ? msgEspera() : "Senha errada. Nada foi apagado."; return; }
  clearTimeout(tSave); tSave = null; key = salt = D = null;
  [KEY, ANT, META].forEach(k => localStorage.removeItem(k));
  telaTrava();
});

if (!window.crypto?.subtle) { $("#tmsg").textContent = "Este navegador não tem o recurso de segurança necessário. Abra o painel pelo endereço com https."; $("#ft").querySelectorAll("input,button").forEach(x => x.disabled = true); }
else telaTrava();
}
