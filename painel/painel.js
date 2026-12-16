"use strict";
// Painel de preços da Vó Paty.
// Os dados ficam só neste aparelho (localStorage), criptografados com AES-GCM.
// A chave vem da senha (PBKDF2-SHA256, 600 mil rodadas) e nunca é gravada.
{
if (window.top !== window.self) { document.body.textContent = ""; throw new Error("painel não abre dentro de outra página"); }

const $ = s => document.querySelector(s);
const KEY = "vpPainel", IT = 600000, BLOQUEIO_MIN = 10;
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
  return d;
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
let key = null, salt = null, D = null, tSave = null, tIdle = null;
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
  const o = JSON.parse(txt);
  if (!valido(o)) throw new Error("formato");
  const s = ub(o.s), k = await derivar(pw, s, o.it);
  const p = await crypto.subtle.decrypt({ name: "AES-GCM", iv: ub(o.i) }, k, ub(o.c));
  return { k, s, d: JSON.parse(td.decode(p)) };
};
const gravarJa = async () => { clearTimeout(tSave); tSave = null; if (key && D) localStorage.setItem(KEY, await selar()); };
const salvar = () => { clearTimeout(tSave); tSave = setTimeout(gravarJa, 400); };
addEventListener("pagehide", () => { if (tSave) gravarJa(); });

// ---------- tela de senha ----------
const trava = $("#trava"), app = $("#app"), ferr = $("#ferr");
const telaTrava = () => {
  const tem = !!localStorage.getItem(KEY);
  $("#tmsg").textContent = tem ? "Digite sua senha para abrir." : "Primeiro acesso neste aparelho: crie uma senha com pelo menos 8 caracteres. Anote num lugar seguro, porque sem ela não dá para abrir os dados.";
  $("#l2").hidden = tem; $("#s2").required = !tem;
  $("#s1").autocomplete = tem ? "current-password" : "new-password";
  $("#entrar").textContent = tem ? "Entrar" : "Criar senha e entrar";
  $("#esqueci").hidden = !tem;
  $("#s1").value = $("#s2").value = ""; ferr.textContent = "";
  trava.hidden = false; app.hidden = true;
  $("#s1").focus();
};
const entrarNoPainel = () => {
  trava.hidden = true; app.hidden = false;
  navigator.storage?.persist?.();
  aba("calc"); acordar();
};
const trancar = async () => {
  await gravarJa();
  key = salt = D = null;
  ["#ritens", "#rtab", "#rpreco", "#rall", "#rmini", "#tlist", "#ocres", "#ocpend", "#mlist", "#flist", "#rsel", "#raviso"].forEach(s => $(s).innerHTML = "");
  app.querySelectorAll("input").forEach(i => { if (i.type !== "file") i.value = ""; });
  telaTrava();
};
const acordar = () => { clearTimeout(tIdle); if (key) tIdle = setTimeout(trancar, BLOQUEIO_MIN * 60000); };
["pointerdown", "keydown", "input"].forEach(e => addEventListener(e, acordar, { passive: true }));

$("#ft").addEventListener("submit", async e => {
  e.preventDefault();
  const pw = $("#s1").value, salvo = localStorage.getItem(KEY);
  const btn = $("#entrar"); btn.disabled = true; ferr.textContent = "Abrindo...";
  try {
    if (salvo) {
      const r = await abrir(salvo, pw);
      key = r.k; salt = r.s; D = migrar(r.d);
    } else {
      if (pw.length < 8) throw new Error("curta");
      if (pw !== $("#s2").value) throw new Error("diferente");
      salt = crypto.getRandomValues(new Uint8Array(16));
      key = await derivar(pw, salt, IT); D = inicial();
      await gravarJa();
    }
    ferr.textContent = ""; entrarNoPainel();
  } catch (err) {
    key = salt = D = null;
    ferr.textContent = err.message === "curta" ? "A senha precisa ter pelo menos 8 caracteres."
      : err.message === "diferente" ? "As duas senhas não são iguais."
      : err.message === "formato" ? "Os dados salvos estão num formato que o painel não reconhece."
      : "Senha incorreta.";
  } finally { btn.disabled = false; }
});
$("#esqueci").addEventListener("click", () => {
  if (confirm("Sem a senha não é possível abrir os dados. Quer apagar tudo deste aparelho e começar de novo? Se você tem uma cópia salva, poderá restaurá-la depois com a senha daquela cópia.")) {
    localStorage.removeItem(KEY); telaTrava();
  }
});
const importar = async (inp, depois) => {
  const f = inp.files[0]; inp.value = "";
  if (!f) return;
  try {
    const txt = await f.text();
    if (!valido(JSON.parse(txt))) throw 0;
    if (localStorage.getItem(KEY) && !confirm("Restaurar a cópia vai substituir os dados deste aparelho. Continuar?")) return;
    clearTimeout(tSave); tSave = null; key = salt = D = null;
    localStorage.setItem(KEY, txt);
    depois();
  } catch { alert("Esse arquivo não é uma cópia do painel de preços."); }
};
$("#imp1").addEventListener("change", e => importar(e.target, () => { telaTrava(); $("#tmsg").textContent = "Cópia restaurada. Digite a senha que era usada quando a cópia foi salva."; }));
$("#imp2").addEventListener("change", e => importar(e.target, () => { telaTrava(); $("#tmsg").textContent = "Cópia restaurada. Digite a senha que era usada quando a cópia foi salva."; }));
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
  $("#rall").innerHTML = D.rec.map(x => { const q = calcular(x); return `<tr><td>${esc(x.n || "Sem nome")}${q.faltam.length ? ' <span class="falta">(incompleto)</span>' : ""}</td><td>${R(q.custo)}</td><td>${R(q.comTaxa)}</td><td>${q.rende > 1 ? R(q.unit) : "—"}</td></tr>`; }).join("");
};
const novaReceita = () => ({ id: uid(), n: "Nova receita", rende: 1, ru: "bolo", itens: [], forno: 0, boca: 0, bat: 0, agua: 10, horas: 1, lucro: 30 });

$("#rsel").addEventListener("change", e => { D.cur = e.target.value; salvar(); renderCalc(); });
$("#rnova").addEventListener("click", () => { const r = novaReceita(); D.rec.push(r); D.cur = r.id; salvar(); renderCalc(); $("#r-n").select(); });
$("#rdup").addEventListener("click", () => { const r = structuredClone(rec()); r.id = uid(); r.n += " (cópia)"; D.rec.push(r); D.cur = r.id; salvar(); renderCalc(); });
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
  } else if (t.dataset.it) {
    const it = r.itens[+t.closest(".irow").dataset.i];
    it[t.dataset.it] = t.dataset.it === "m" ? t.value : num(t.value);
  } else return;
  salvar(); atualizarCalc();
});
$("#rform").addEventListener("change", e => { if (e.target.dataset.it === "m") renderCalc(); });
$("#rform").addEventListener("click", e => {
  const b = e.target.closest("[data-del]");
  if (b) { rec().itens.splice(+b.dataset.del, 1); salvar(); renderCalc(); }
});
$("#iadd").addEventListener("click", () => {
  rec().itens.push({ m: "", q: null }); salvar(); renderCalc();
  const s = document.querySelectorAll("#ritens select"); s[s.length - 1]?.focus();
});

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
  $("#flist").innerHTML = c.fixos.map(f => `<div class="row irow" data-id="${f.id}" style="grid-template-columns:2fr 1fr auto">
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
  await gravarJa();
  const blob = new Blob([localStorage.getItem(KEY)], { type: "application/json" });
  const a = document.createElement("a"), d = new Date();
  a.href = URL.createObjectURL(blob);
  a.download = `vo-paty-precos-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.json`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  $("#cmsg").textContent = "Cópia salva. Guarde o arquivo num lugar seguro (e-mail para você, Google Drive, pen drive).";
});
$("#fsenha").addEventListener("submit", async e => {
  e.preventDefault();
  const a = $("#n1").value, b = $("#n2").value, out = $("#smsg");
  if (a.length < 8) { out.textContent = "A nova senha precisa ter pelo menos 8 caracteres."; return; }
  if (a !== b) { out.textContent = "As duas senhas não são iguais."; return; }
  salt = crypto.getRandomValues(new Uint8Array(16));
  key = await derivar(a, salt, IT);
  await gravarJa();
  $("#n1").value = $("#n2").value = "";
  out.textContent = "Senha trocada. Cópias antigas continuam abrindo com a senha antiga.";
});
$("#apagar").addEventListener("click", () => {
  if (!confirm("Apagar todos os materiais, receitas e custos deste aparelho? Isso não tem volta, a não ser que você tenha uma cópia salva.")) return;
  clearTimeout(tSave); tSave = null; key = salt = D = null;
  localStorage.removeItem(KEY); telaTrava();
});

if (!window.crypto?.subtle) { $("#tmsg").textContent = "Este navegador não tem o recurso de segurança necessário. Abra o painel pelo endereço com https."; $("#ft").querySelectorAll("input,button").forEach(x => x.disabled = true); }
else telaTrava();
}
