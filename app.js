{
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

const M=[[5,1,0],[2,2,0],[7,4,1],[2,4,0],[5,3,0],[4,4,0],[3,0,0],[6,0,0],[4,1,1]];
document.getElementById("mosaic").innerHTML=[0,1,2].map(i=>`<div class="col">${M.slice(i*3,i*3+3).map(([s,c,r],k)=>ph(s,c,r,P.find(p=>p[1]==s&&p[2]==c&&p[3]==r)[4],k>1)).join("")}</div>`).join("");

const hl=document.getElementById("hl"),grid=document.getElementById("grid"),count=document.getElementById("count");
hl.innerHTML=CAT.map(([k,n,s,c,r])=>`<button type="button" data-k="${k}" aria-pressed="${k==="todos"}"><span class="ring">${ph(s,c,r,"")}</span>${n}</button>`).join("");
let list=P;
const show=k=>{
  list=k==="todos"?P:P.filter(p=>p[0]===k);
  hl.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.k===k));
  grid.innerHTML=list.map((p,i)=>`<button type="button" data-i="${i}" aria-label="Ampliar: ${p[4]}"><figure>${ph(p[1],p[2],p[3],p[4])}<figcaption>${p[4]}</figcaption></figure></button>`).join("");
  count.textContent=`${list.length} ${list.length===1?"foto":"fotos"}`;
};
hl.addEventListener("click",e=>{const b=e.target.closest("button");if(b)show(b.dataset.k)});
show("todos");

const lb=document.getElementById("lb"),lbph=document.getElementById("lbph"),lbt=document.getElementById("lbt");
let cur=0;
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
document.getElementById("mcols").innerHTML=menu.map(([t,its])=>`<div class="mcol"><h3>${t}</h3>${its.map(([n,d,p])=>`<div class="it"><b>${n}</b><span>${p}</span><small>${d}</small></div>`).join("")}</div>`).join("");

const prod=document.getElementById("prod");
prod.innerHTML=menu.map(([t,its])=>`<optgroup label="${t}">${its.map(([n])=>`<option>${n}</option>`).join("")}</optgroup>`).join("");
const pad=n=>String(n).padStart(2,"0"),iso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const dt=document.getElementById("data"),d=new Date();dt.min=iso(d);d.setDate(d.getDate()+10);dt.value=iso(d);
const v=id=>document.getElementById(id).value.trim();
const fmt=s=>{if(!s)return "a combinar";const[y,m,dd]=s.split("-");return `${dd}/${m}/${y}`};
const msg=document.getElementById("msg");
const build=()=>{msg.textContent=`Olá, Vó Paty! Meu nome é ${v("nome")||"..."} e quero fazer uma encomenda.\n\nPedido: ${v("prod")}\nSabor: ${v("sabor")||"a combinar"}\nTamanho: ${v("qtd")||"a combinar"}\nData: ${fmt(v("data"))}\nDetalhes: ${v("obs")||"nenhum"}\n\nPode me passar o valor? Fico no aguardo!`};
const f=document.getElementById("f");
f.addEventListener("input",build);f.addEventListener("submit",e=>e.preventDefault());build();
const out=document.getElementById("copied");
document.getElementById("cp").addEventListener("click",async()=>{
  try{await navigator.clipboard.writeText(msg.textContent);out.textContent="Mensagem copiada! Agora é só colar no direct."}
  catch(e){out.textContent="Não deu para copiar sozinho. Selecione o texto acima e copie."}
});
}

