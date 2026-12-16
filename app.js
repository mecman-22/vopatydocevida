{
// Tema de fim de ano: enfeites de 1º de dezembro a 6 de janeiro; cardápio de fim de ano só em dezembro.
const hoje=new Date(),mes=hoje.getMonth(),dia=hoje.getDate();
const festa=document.documentElement.classList.contains("festa"),dez=document.documentElement.classList.contains("dez");
const posNatal=dez&&dia>25;
const anoNovo=mes===11?hoje.getFullYear()+1:hoje.getFullYear();
document.querySelectorAll(".ano").forEach(e=>e.textContent=anoNovo);
const ph=(s,c,r,alt,lazy=true)=>`<div class="ph"><img src="img/p/${s}-${c}-${r}.webp" alt="${alt}" width="270" height="360" decoding="async"${lazy?' loading="lazy"':''}></div>`;

const P=[
["infantil",2,2,0,"Bluey do Vicente, 2 anos"],["infantil",2,4,0,"Sofia, 4 anos"],["infantil",2,3,0,"Patinhas azuis"],["infantil",4,1,1,"Borboletas lilás, 9 anos"],["infantil",6,0,0,"Safári de três andares"],["infantil",5,0,1,"Julia, 11 anos"],["infantil",7,4,0,"Chá de bebê do Arthur"],["infantil",3,4,1,"Branca de Neve, 1 mês"],["infantil",4,2,0,"Cosme e Damião"],
["casamento",5,1,0,"Noivos dourados com rosas"],["casamento",3,0,0,"Três andares com dourado"],["casamento",5,0,0,"Dois andares clássico"],["casamento",5,2,0,"Casamento delicado"],
["festa",3,4,0,"Marcia, 51 anos"],["festa",4,3,1,"70 anos dourado"],["festa",6,4,0,"Parabéns com rosas"],["festa",7,1,1,"32 anos com morangos"],["festa",6,3,0,"Happy Birthday"],["festa",5,3,0,"Chocolate com Ferrero"],
["times",4,4,1,"Botafogo, 38 anos"],["times",5,1,1,"Vasco do Zeca"],["times",7,3,0,"Flamengo, parabéns"],["times",7,3,1,"Flamengo do Peter, 21"],["times",7,0,0,"Botafogo do Vicente, 11"],
["caseiros",7,0,1,"Cenoura com brownie"],["caseiros",7,4,1,"Morango com chantilly"],["caseiros",7,1,0,"Chocolate caseiro"],["caseiros",7,2,0,"Bolo polvilhado"],["caseiros",6,1,0,"Brigadeirão com Ferrero"],["caseiros",6,1,1,"Vulcão, 14 anos"],["caseiros",7,2,1,"Bolo de frutas"],["caseiros",4,1,0,"Bolo de tabuleiro florido"],["caseiros",5,4,0,"Charlotte de chocolate"],
["doces",4,4,0,"Donuts lilás"],["doces",6,4,1,"Donuts rosa e branco"],["doces",5,4,1,"Donuts safári"],["doces",6,2,1,"Brigadeiro e beijinho"],["doces",4,2,1,"Brigadeiros em forminha de flor"],["doces",6,3,1,"Brownies com laço dourado"],["doces",4,3,0,"Brownies personalizados"],["doces",5,3,1,"Cupcakes safári"],["doces",4,0,1,"Cupcakes de chantilly"],["doces",6,2,0,"Bicho de pé e beijinho"],["doces",6,0,1,"Docinhos açucarados"],["doces",2,1,1,"Waffles"],["doces",2,2,1,"Mesa de doces"],["doces",3,1,0,"Mesa de docinhos"],["doces",2,0,1,"Lembrancinhas"]
];
const CAT=[["todos","Todos",5,1,0],["infantil","Infantil",2,2,0],["festa","Aniversário",3,4,0],["casamento","Casamento",3,0,0],["times","Times",7,3,1],["caseiros","Caseiros",7,4,1],["doces","Docinhos",4,4,0]];


const hl=document.getElementById("hl"),grid=document.getElementById("grid"),count=document.getElementById("count");
hl.innerHTML=CAT.map(([k,n,s,c,r])=>`<button type="button" data-k="${k}" aria-pressed="${k==="todos"}"><span class="ring">${ph(s,c,r,"")}</span>${n}</button>`).join("");
let list=P;
const show=k=>{
  list=k==="todos"?P:P.filter(p=>p[0]===k);
  hl.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.k===k));
  grid.innerHTML=list.map((p,i)=>`<button type="button" data-i="${i}" aria-label="Ampliar: ${p[4]}"><figure>${ph(p[1],p[2],p[3],"")}<figcaption>${p[4]}</figcaption></figure></button>`).join("");
  count.textContent=`${list.length} ${list.length===1?"foto":"fotos"}`;
};
hl.addEventListener("click",e=>{const b=e.target.closest("button");if(b)show(b.dataset.k)});
show("todos");

const lb=document.getElementById("lb"),lbph=document.getElementById("lbph"),lbt=document.getElementById("lbt");
let cur=0;
document.getElementById("lbq").addEventListener("click",()=>{const p=list[cur];const[nome,grupo]={infantil:["Bolo decorado com tema","Bolos de festa"],festa:["Bolo decorado com tema","Bolos de festa"],casamento:["Bolo de casamento","Bolos de festa"],times:["Bolo de time","Bolos de festa"],caseiros:["","Bolos caseiros"],doces:["","Docinhos"]}[p[0]]||[];escolher(nome,grupo);const ob=document.getElementById("obs");ob.value=(ob.value.trim()?ob.value.trim()+"\n":"")+`Quero algo parecido com a foto "${p[4]}" do site.`;build();lb.close();document.getElementById("encomenda").scrollIntoView();document.getElementById("nome").focus({preventScroll:true})});
const open=i=>{cur=(i+list.length)%list.length;const p=list[cur];lbph.innerHTML=ph(p[1],p[2],p[3],p[4],false);lbt.textContent=p[4];if(!lb.open)lb.showModal()};
grid.addEventListener("click",e=>{const b=e.target.closest("button");if(b)open(+b.dataset.i)});
document.getElementById("pv").onclick=()=>open(cur-1);
document.getElementById("nx").onclick=()=>open(cur+1);
document.getElementById("cl").onclick=()=>lb.close();
lb.addEventListener("click",e=>{if(e.target!==lb)return;const q=lb.getBoundingClientRect();if(e.clientX<q.left||e.clientX>q.right||e.clientY<q.top||e.clientY>q.bottom)lb.close()});
lb.addEventListener("keydown",e=>{if(e.key==="ArrowLeft")open(cur-1);if(e.key==="ArrowRight")open(cur+1)});
let sx=null;
lbph.addEventListener("touchstart",e=>{sx=e.touches[0].clientX},{passive:true});
lbph.addEventListener("touchend",e=>{if(sx===null)return;const dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>40)open(cur+(dx<0?1:-1));sx=null});
const fab=document.querySelector(".fab");
if("IntersectionObserver" in window){const fio=new IntersectionObserver(es=>{for(const x of es)fab.style.visibility=x.isIntersecting?"hidden":""},{threshold:.15});fio.observe(document.getElementById("encomenda"))}

const menu=[
 ["Bolos de festa",[["Bolo decorado com tema","Topo personalizado com nome e idade","a partir de R$ 180"],["Bolo de dois andares","Para festas maiores, decoração completa","a partir de R$ 380"],["Bolo de casamento","Clássico branco, dourado ou com flores","sob consulta"],["Bolo de time","Escudo, cores e nome do torcedor","a partir de R$ 180"]]],
 ["Bolos caseiros",[["Cenoura com brownie","A cenoura fofinha com camada de brownie","R$ 55"],["Chocolate caseiro","Com cobertura cremosa de chocolate","R$ 50"],["Morango com chantilly","Massa branca, morangos frescos","R$ 90"],["Bolo de frutas","Montado com frutas da estação","R$ 120"]]],
 ["Docinhos",[["Brigadeiro e beijinho","O cento, em forminhas","R$ 120"],["Brownie personalizado","Embalado com o nome da festa","R$ 6,00"],["Donuts decorados","Cobertura colorida no tema","R$ 7,00"],["Cupcakes","Com chantilly ou brigadeiro","R$ 8,00"]]]
];
// Cardápio: usa o que a Vó Paty publicou pelo painel de preços (cardapio.json). Sem ele, mostra o de exemplo.
const escH=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let menuAtual=[];
const doJson=j=>{
  if(!j||!Array.isArray(j.itens))return null;
  const ord=["Bolos de festa","Bolos caseiros","Docinhos"],g=new Map();
  for(const x of j.itens.slice(0,200)){
    if(!x||typeof x.n!=="string"||typeof x.p!=="string"||!x.n.trim())continue;
    const c=String(x.cat||"").trim().slice(0,40)||"Outros";
    if(!g.has(c))g.set(c,[]);
    g.get(c).push([x.n.trim().slice(0,80),String(x.d||"").trim().slice(0,140),x.p.trim().slice(0,40)]);
  }
  const pos=c=>{const i=ord.indexOf(c);return i<0?99:i};
  return [...g].sort((a,b)=>pos(a[0])-pos(b[0]));
};
const montarMenu=(m,j)=>{
  menuAtual=m;
  document.getElementById("mcols").innerHTML=m.length?m.map(([t,its])=>`<div class="mcol"><h3>${escH(t)}</h3>${its.map(([n,d,p])=>`<div class="it"><b>${escH(n)}</b><span>${escH(p)}</span>${d?`<small>${escH(d)}</small>`:""}</div>`).join("")}</div>`).join(""):`<p class="intro">O cardápio está sendo atualizado. Chame a Vó Paty no direct para saber os preços.</p>`;
  if(j){const dt=new Date(j.atualizado);document.getElementById("mnota").textContent=(isNaN(dt)?"Preços atualizados pela Vó Paty.":`Preços atualizados em ${dt.toLocaleDateString("pt-BR")}.`)+" O valor final depende do tamanho, recheio e decoração, e é combinado na encomenda. Massas e recheios de exemplo, para a Vó Paty ajustar."}
};


const star=(cx,cy,R,r)=>Array.from({length:10},(_,i)=>{const a=-Math.PI/2+i*Math.PI/5,q=i%2?r:R;return (cx+q*Math.cos(a)).toFixed(1)+","+(cy+q*Math.sin(a)).toFixed(1)}).join(" ");
const plate='<ellipse cx="100" cy="129" rx="72" ry="9" fill="#fff" stroke="#ead8c6" stroke-width="2"/>';
const drip=(x1,x2,y)=>{let p=`M${x1} ${y+8} q0-8 8-8 h${x2-x1-16} q8 0 8 8 v8`;const n=8,w=(x2-x1)/n;for(let i=0;i<n;i++)p+=` q${(-w/2).toFixed(1)} ${i%2?9:13} ${(-w).toFixed(1)} 0`;return p+"z"};
const lx=y=>48+(y-58)*8/66,rx=y=>152-(y-58)*8/66;
const layer=(y1,y2,c)=>`<polygon points="${lx(y1)},${y1} ${rx(y1)},${y1} ${rx(y2)},${y2} ${lx(y2)},${y2}" fill="${c}"/>`;
const ART={
 bolo:plate+'<rect x="45" y="70" width="110" height="56" rx="8" fill="#f3dcc4"/><rect x="45" y="70" width="18" height="56" rx="6" fill="#e8c9a9"/><path d="'+drip(45,155,70)+'" fill="#fff"/><g fill="#c41e3a"><circle cx="60" cy="112" r="4"/><circle cx="84" cy="118" r="4"/><circle cx="116" cy="112" r="4"/><circle cx="140" cy="118" r="4"/></g><ellipse cx="88" cy="62" rx="14" ry="6" fill="#3f8f5a" transform="rotate(-22 88 62)"/><ellipse cx="112" cy="62" rx="14" ry="6" fill="#2f7a4a" transform="rotate(22 112 62)"/><g fill="#c41e3a"><circle cx="100" cy="60" r="5"/><circle cx="93" cy="56" r="4.5"/><circle cx="107" cy="55" r="4.5"/></g>',
 panetone:plate+'<path d="M58 84 H142 L138 127 H62Z" fill="#e9c46a"/><path d="M70 84 L68 127 M86 84 L85 127 M100 84 V127 M114 84 L115 127 M130 84 L132 127" stroke="#d4a944" stroke-width="3"/><path d="M52 88 C52 36 148 36 148 88Z" fill="#c98a3e"/><path d="M62 70 C70 50 100 44 118 48" stroke="#e0a95e" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M58 72 q10 12 19 0 q10 14 21 0 q10 12 21 0 q10 14 22 0" stroke="#5a3427" stroke-width="6" fill="none" stroke-linecap="round"/><g fill="#c41e3a"><circle cx="80" cy="58" r="3"/><circle cx="112" cy="56" r="3"/><circle cx="96" cy="64" r="3"/></g>',
 pave:'<ellipse cx="100" cy="128" rx="60" ry="7" fill="#ead8c6"/>'+layer(66,80,"#fbf0dc")+layer(80,92,"#d9a56b")+layer(92,106,"#6b4335")+layer(106,124,"#fbf0dc")+'<path d="M48 58 H152 L144 124 H56Z" fill="none" stroke="#cdb8e8" stroke-width="3" stroke-linejoin="round"/><path d="M56 62 L62 118" stroke="#fff" stroke-width="3" opacity=".7"/><g fill="#c41e3a"><circle cx="80" cy="62" r="5"/><circle cx="100" cy="60" r="5"/><circle cx="120" cy="62" r="5"/></g>',
 caixa:plate+'<rect x="52" y="74" width="96" height="52" rx="4" fill="#c2185b"/><rect x="52" y="74" width="16" height="52" fill="#a3134c"/><rect x="47" y="62" width="106" height="15" rx="3" fill="#a3134c"/><rect x="94" y="62" width="12" height="64" fill="#f2c96b"/><ellipse cx="86" cy="55" rx="15" ry="8" fill="#f2c96b" transform="rotate(-18 86 55)"/><ellipse cx="114" cy="55" rx="15" ry="8" fill="#f2c96b" transform="rotate(18 114 55)"/><circle cx="100" cy="60" r="6" fill="#e1b04f"/>',
 biscoito:plate+'<polygon points="'+star(72,94,32,14)+'" fill="#d9a56b"/><polygon points="'+star(72,94,26,11)+'" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><path d="M132 56 L158 118 H106Z" fill="#d9a56b" stroke-linejoin="round"/><path d="M132 66 L150 112 H114Z" fill="#3f8f5a"/><g fill="#fff"><circle cx="126" cy="96" r="3"/><circle cx="138" cy="86" r="3"/><circle cx="132" cy="104" r="3"/></g><circle cx="132" cy="56" r="5" fill="#f2c96b"/><g fill="#c41e3a"><circle cx="72" cy="94" r="4"/></g>',
 virada:plate+'<rect x="55" y="76" width="90" height="50" rx="7" fill="#fff" stroke="#eadfd0" stroke-width="2"/><rect x="55" y="110" width="90" height="8" fill="#e1bf6e"/><g fill="#e1bf6e"><circle cx="64" cy="80" r="3.5"/><circle cx="78" cy="78" r="3.5"/><circle cx="92" cy="80" r="3.5"/><circle cx="108" cy="78" r="3.5"/><circle cx="122" cy="80" r="3.5"/><circle cx="136" cy="78" r="3.5"/></g><path d="M86 76 V62 M114 76 V62" stroke="#b08a3a" stroke-width="2"/><text x="100" y="58" text-anchor="middle" font-family="Playfair Display,Georgia,serif" font-weight="800" font-size="26" fill="#b08a3a">'+anoNovo+'</text><g fill="#f2c96b"><polygon points="'+star(40,40,8,3)+'"/><polygon points="'+star(162,34,10,4)+'"/><polygon points="'+star(170,80,6,2.5)+'"/><polygon points="'+star(30,86,6,2.5)+'"/></g>'
};
let NATAL=[
 ["bolo","Bolo de Natal","Massa fofinha, recheio cremoso e decoração natalina com frutas vermelhas.","a partir de R$ 480"],
 ["panetone","Panetone caseiro trufado","Massa de fermentação natural com recheio trufado e cobertura de chocolate.","R$ 225"],
 ["pave","Pavê de Natal","Camadas de creme, biscoito e chocolate. Travessa para a ceia.","R$ 330"],
 ["caixa","Caixa de docinhos para presente","Brigadeiros e bombons sortidos numa caixa com laço. Ótima para presentear.","R$ 135"],
 ["biscoito","Biscoitos decorados","Estrelas e pinheirinhos amanteigados, decorados à mão.","R$ 120"],
 ["virada","Bolo da virada","Branco e dourado, com topo de "+anoNovo+", para brindar a meia-noite.","a partir de R$ 540"]
];
if(posNatal){
 // Depois do Natal, o cardápio fica só com o que ainda faz sentido para a virada.
 NATAL=NATAL.filter(([,n])=>!/Natal/.test(n));
 document.getElementById("tb").firstChild.textContent="Encomendas para a virada abertas, com vagas limitadas. ";
 document.getElementById("leadx").textContent="Panetone caseiro, caixas de docinhos, biscoitos decorados e o bolo da virada. Feitos à mão pela Vó Paty para começar o ano com doçura.";
 document.getElementById("introx").textContent="Doces para presentear e para brindar a virada. A produção é limitada, então garanta o seu com antecedência.";
}
if(dez)document.getElementById("xgrid").innerHTML=NATAL.map(([k,n,d,p])=>`<article class="xc"><svg viewBox="0 0 200 145" role="img" aria-label="Ilustração: ${n}">${ART[k]}</svg><div class="tx"><h3>${n}</h3><p>${d}</p><div class="row"><span class="pr">${p}</span><button class="btn ghost" type="button" data-n="${n}">Quero esse</button></div></div></article>`).join("");
if(festa){
 const cd=document.getElementById("cd");
 const conta=()=>{const t=new Date(),y=t.getFullYear(),z=new Date(y,t.getMonth(),t.getDate());
  const natal=new Date(y,11,25),ano=new Date(mes===11?y+1:y,0,1);
  const dn=Math.round((natal-z)/864e5),da=Math.round((ano-z)/864e5);
  if(t.getMonth()===11&&dn>0)cd.innerHTML=`Faltam <b>${dn}</b> ${dn===1?"dia":"dias"} para o Natal`;
  else if(t.getMonth()===11&&dn===0)cd.innerHTML="<b>Feliz Natal!</b>";
  else if(t.getMonth()===11)cd.innerHTML=`Faltam <b>${da}</b> ${da===1?"dia":"dias"} para ${anoNovo}`;
  else cd.innerHTML=`<b>Feliz ${anoNovo}!</b>`};
 conta();
}

const prod=document.getElementById("prod");
const escolher=(nome,grupo)=>{const ops=[...prod.options];const o=ops.find(x=>x.text===nome)||(grupo&&ops.find(x=>x.parentElement.label===grupo))||ops.find(x=>x.text.startsWith("Outro"));if(o)prod.value=o.value};
const montarProd=()=>{const v=prod.value;prod.innerHTML=(dez?`<optgroup label="Fim de ano">${NATAL.map(([,n])=>`<option>${escH(n)}</option>`).join("")}</optgroup>`:"")+menuAtual.map(([t,its])=>`<optgroup label="${escH(t)}">${its.map(([n])=>`<option>${escH(n)}</option>`).join("")}</optgroup>`).join("")+`<optgroup label="Outro"><option>Outro (explico nos detalhes)</option></optgroup>`;if(v)prod.value=v;if(!prod.value)prod.selectedIndex=0};
montarProd();
const pad=n=>String(n).padStart(2,"0"),iso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const dt=document.getElementById("data"),d=new Date();dt.min=iso(d);
const v=id=>document.getElementById(id).value.trim();
const fmt=s=>{if(!s)return "a combinar";const[y,m,dd]=s.split("-");return `${dd}/${m}/${y}`};
const msg=document.getElementById("msg");
const dw=document.getElementById("dw");
const build=()=>{dw.textContent=v("data")&&v("data")<iso(new Date())?"Essa data já passou. Confira o dia da festa.":"";msg.textContent=`Olá, Vó Paty! Meu nome é ${v("nome")||"..."} e quero fazer uma encomenda.\n\nPedido: ${v("prod")}\nSabor: ${v("sabor")||"a combinar"}\nTamanho: ${v("qtd")||"a combinar"}\nData: ${fmt(v("data"))}\nDetalhes: ${v("obs")||"nenhum"}${v("restr")?`\nRestrição alimentar: ${v("restr")}`:""}${document.getElementById("pres").checked?"\nÉ para presente.":""}\n\nPode me passar o valor? Fico no aguardo!`};
const f=document.getElementById("f");
f.addEventListener("input",build);
if(dez)document.getElementById("xgrid").addEventListener("click",e=>{const b=e.target.closest("button[data-n]");if(!b)return;prod.value=b.dataset.n;const ob=document.getElementById("obs");if(!ob.value.trim())ob.value="Encomenda de fim de ano.";build();document.getElementById("encomenda").scrollIntoView();prod.focus({preventScroll:true})});f.addEventListener("submit",e=>e.preventDefault());build();
const out=document.getElementById("copied");
document.getElementById("cp").addEventListener("click",async()=>{
  try{await navigator.clipboard.writeText(msg.textContent);out.textContent="Mensagem copiada! Agora é só colar no direct."}
  catch(e){const r=document.createRange();r.selectNodeContents(msg);const s=getSelection();s.removeAllRanges();s.addRange(r);out.textContent="Selecionei a mensagem para você. Agora é só copiar (Ctrl+C ou segurar e copiar no celular)."}
});
fetch("cardapio.json",{cache:"no-cache"}).then(r=>r.ok?r.json():null).catch(()=>null).then(j=>{const m=doJson(j);montarMenu(m||menu,m?j:null);montarProd();build()});
}

