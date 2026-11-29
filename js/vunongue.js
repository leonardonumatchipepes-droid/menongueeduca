/* VUNONGUE IA — motor local, sem dependências externas.
 * Não usa eval(), não chama serviços remotos e não afirma consultar manuais não instalados.
 */
(() => {
"use strict";
const $ = (id) => document.getElementById(id);
const messages = $("messages"), form = $("questionForm"), input = $("question"), send = $("send");
const normalize = (s) => String(s || "").toLocaleLowerCase("pt-AO").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9+*/().,\-\s]/g, " ").replace(/\s+/g, " ").trim();
const escapeText = (s) => String(s).replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
function addMessage(text, role, source) {
 const wrap=document.createElement("div"); wrap.className="msg "+role;
 const bubble=document.createElement("div"); bubble.className="bubble"; bubble.textContent=text; wrap.appendChild(bubble);
 if(source){const tag=document.createElement("div");tag.className="source";tag.textContent=source;wrap.appendChild(tag);}
 messages.appendChild(wrap);messages.scrollTop=messages.scrollHeight;
}
function tokenizeMath(raw) {
 const s=raw.replace(/,/g,".").replace(/×/g,"*").replace(/÷/g,"/").replace(/−/g,"-").replace(/:/g,"/");
 const tokens=s.match(/\d+(?:\.\d+)?|[()+*/-]/g);
 if(!tokens || tokens.join("").length!==s.replace(/\s/g,"").length) return null;
 return tokens;
}
function calculate(raw) {
 const tokens=tokenizeMath(raw); if(!tokens) return null; let i=0;
 function factor(){
  const t=tokens[i++];
  if(t==="+") return factor();
  if(t==="-") return -factor();
  if(t==="("){const v=expr();if(tokens[i++]!==")")throw Error("Falta fechar parênteses.");return v;}
  if(t===undefined || !/^\d+(\.\d+)?$/.test(t))throw Error("Operação incompleta.");
  const n=Number(t);if(!Number.isFinite(n))throw Error("Número inválido.");return n;
 }
 function term(){let v=factor();while(tokens[i]==="*"||tokens[i]==="/"){const op=tokens[i++],r=factor();if(op==="/"&&r===0)throw Error("Não é possível dividir por zero.");v=op==="*"?v*r:v/r;}return v;}
 function expr(){let v=term();while(tokens[i]==="+"||tokens[i]==="-"){const op=tokens[i++],r=term();v=op==="+"?v+r:v-r;}return v;}
 try{const result=expr();if(i!==tokens.length||!Number.isFinite(result))return null;return {result,steps:makeSteps(tokens,result)};}catch(e){return {error:e.message};}
}
function makeSteps(tokens,result){
 const readable=tokens.join(" ");
 return "Vamos resolver por etapas.\n1. Primeiro, resolvemos as multiplicações e divisões, respeitando os parênteses.\n2. Depois, resolvemos as adições e subtracções, da esquerda para a direita.\n3. Resultado: "+Number(result.toFixed(8))+".\n\nOperação: "+readable;
}
function mathAnswer(q){
 const n=normalize(q);
 const hasMath=/\d/.test(n)&&(/[+*/()]|\s-\s|\bmais\b|\bmenos\b|\bvezes\b|\bdividido\b|\bdividir\b/.test(n));
 if(!hasMath)return null;
 let expr=n.replace(/^(quanto e|calcula|calcule|resolve|resolva|qual e o resultado de)\s+/,"")
 .replace(/\bmais\b/g,"+").replace(/\bmenos\b/g,"-").replace(/\bvezes\b/g,"*").replace(/\b(multiplicado por)\b/g,"*").replace(/\b(dividido por|dividir por)\b/g,"/");
 expr=expr.replace(/[^0-9+*/().,\-\s]/g," ").trim();
 const result=calculate(expr);if(!result)return null;
 if(result.error)return result.error;
 return result.steps;
}
function knowledgeAnswer(q){
 const base=window.BaseConhecimentoIA;
 if(!base||typeof base!=="object")return null;
 const query=normalize(q);const queryTerms=[...new Set(query.split(" ").filter(w=>w.length>2))];
 let best=null,bestScore=0;
 for(const [key,item] of Object.entries(base)){
  if(!item||typeof item.resumo!=="string"||!Array.isArray(item.palavras_chave))continue;
  const keywords=item.palavras_chave.map(normalize);
  let score=0;
  for(const kw of keywords){if(!kw)continue;if(query.includes(kw))score+=kw.includes(" ")?5:3;}
  for(const term of queryTerms){if(normalize(key).includes(term))score+=2;}
  if(score>bestScore){bestScore=score;best={key,item};}
 }
 if(!best||bestScore<3)return null;
 return {text:best.item.resumo+"\n\nQueres que eu explique alguma parte desta matéria com um exemplo?",source:"Base de conhecimento local · "+best.key.replace(/_/g," ")};
}
function answer(q){
 const math=mathAnswer(q);if(math)return {text:math,source:"Motor matemático local · cálculo no dispositivo"};
 const found=knowledgeAnswer(q);if(found)return found;
 return {text:"Ainda não encontrei informação suficiente para responder com segurança. Experimenta reformular a pergunta ou indicar a classe e a disciplina.\n\nNeste momento, tenho acesso à base de conhecimento local instalada, mas não vou inventar uma resposta nem afirmar que consultei manuais que ainda não estão disponíveis neste dispositivo.",source:"Sem fonte local suficiente"};
}
async function searchSchoolLibrary(question){
 const catalogue=window.ACERVO_PDF;
 if(!Array.isArray(catalogue)||!catalogue.length)return null;
 const q=normalize(question);
 const classMatch=q.match(/(?:\b([1-6])\s*\.?\s*(?:ª|a|a\s+classe|ª\s+classe|classe)\b|\b(primeira|segunda|terceira|quarta|quinta|sexta)\s+classe\b)/i);
 const gradeWords={primeira:1,segunda:2,terceira:3,quarta:4,quinta:5,sexta:6};
 const detectedGrade=classMatch?(Number(classMatch[1])||gradeWords[normalize(classMatch[2])]):null;
 const hintedDoc=catalogue.find(d=>q.includes(normalize(d.name)));
 const grade=detectedGrade||(hintedDoc&&hintedDoc.class);
 if(!grade){
  if(/\\b(manual|livro|biblioteca|classe)\\b/.test(q))return {text:"Posso consultar os manuais da biblioteca. Para escolher o livro correcto, indica a classe (1.ª a 6.ª) e, se possível, a disciplina. Exemplo: «Na 4.ª classe, em Matemática, explica as fracções».",source:"Biblioteca escolar · pedido de classe"};
  return null;
 }
 const subjects=[
  {name:"Matemática",keys:["matematica","mat","conta","numero","frac","multiplica","divis","somar","subtrair","geometria"]},
  {name:"Língua Portuguesa",keys:["portugues","lingua","leitura","gramatica","texto","verbo","substantivo","adjectivo"]},
  {name:"Ciências da Natureza",keys:["ciencia","natureza","planta","animal","corpo","agua","ambiente","saude"]},
  {name:"Estudo do Meio",keys:["estudo do meio","meio","familia","comunidade"]},
  {name:"História",keys:["historia","passado","angola","reino"]},
  {name:"Geografia",keys:["geografia","mapa","clima","continente","rio"]},
  {name:"Educação Moral e Cívica",keys:["educacao moral e civica","moral e civica","civica","cidadania"]},
  {name:"Educação Moral",keys:["educacao moral","moral","valores","respeito"]},
  {name:"Educação Física",keys:["educacao fisica","fisica","desporto","exercicio fisico"]},
  {name:"Educação Plástica",keys:["educacao plastica","plasticas","desenho","pintura"]}
 ];
 const mathProblemSignal=/\b(dobro|metade|terca parte|quarta parte|frac|lapis|operacao|calcular|repartir|multiplic|divis|somar|subtrair|numero|numeros|problema matematico|quantos|quantas)\b/.test(q) || /\d+\s*(?:mais|menos|vezes|dividido|multiplicado)\b/.test(q);
 const subject=hintedDoc?{name:hintedDoc.subject}:(mathProblemSignal?{name:"Matemática"}:subjects.find(s=>s.keys.some(k=>q.includes(normalize(k)))));
 if(!subject)return {text:"Já identifiquei a "+grade+".ª classe. Diz-me também a disciplina para eu procurar no manual certo: Matemática, Língua Portuguesa, Ciências da Natureza ou outra disciplina do teu programa.",source:"Biblioteca escolar · selecção de disciplina"};
 const candidates=hintedDoc?[hintedDoc]:catalogue.filter(d=>d.class===grade&&normalize(d.subject)===normalize(subject.name)).sort((a,b)=>(a.kind==="manual"?0:1)-(b.kind==="manual"?0:1));
 if(!candidates.length)return {text:"Não encontrei um manual identificado de "+subject.name+" para a "+grade+".ª classe na biblioteca. Posso procurar nos programas curriculares disponíveis, se quiseres.",source:"Biblioteca escolar · sem correspondência exacta"};
 if(!window.pdfjsLib)return {text:"Encontrei o documento "+candidates[0].name+", mas o leitor PDF ainda não está disponível. Liga-te à Internet e tenta novamente.",source:"Biblioteca escolar · "+candidates[0].name};
 const doc=candidates[0];
 try{
  window.pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  $("mode").textContent="A abrir "+doc.name+"…";
  const pdf=await window.pdfjsLib.getDocument({url:doc.url,disableRange:true}).promise;
  const ignored=new Set(["classe","quarta","terceira","segunda","primeira","quinta","sexta","matematica","portugues","lingua","explica","explicar","mostra","mostrar","ensina","ensinar","ajuda","ajudar","manual","livro","quero","saber","sobre","para","pela","pelo","com","uma","como"]);
  const terms=[...new Set(q.split(" ").filter(w=>w.length>3&&!ignored.has(w)))];
  let best=[],bestScore=0;
  const maxPages=Math.min(pdf.numPages,180);
  for(let p=1;p<=maxPages;p++){
   const page=await pdf.getPage(p);const content=await page.getTextContent();
   const text=content.items.map(x=>x.str).join(" ").replace(/\s+/g," ").trim();
   if(!text)continue;
   const sentences=(text.match(/[^.!?]+[.!?]+|[^.!?]+$/g)||[text]);
   for(const sentence of sentences){
    const normalized=normalize(sentence);let score=0;
    for(const term of terms)if(normalized.includes(term))score++;
    if(score>bestScore){bestScore=score;best=[{page:p,text:sentence.trim()}];}
    else if(score===bestScore&&score>0&&best.length<5)best.push({page:p,text:sentence.trim()});
   }
   if(p%15===0)$("mode").textContent="A procurar no manual · página "+p+"/"+maxPages;
  }
  if(!best.length)return {text:"Consultei o manual "+doc.name+" da "+grade+".ª classe, mas não encontrei um excerto suficientemente relacionado com a pergunta. Tenta indicar o nome do capítulo ou reformular a pergunta.",source:"Manual consultado · "+doc.name};
  return {text:"Encontrei estes excertos no manual "+doc.name+" ("+subject.name+", "+grade+".ª classe):\n\n"+best.map(x=>"Página "+x.page+": "+x.text).join("\n\n")+"\n\nPosso agora explicar estes trechos e criar exercícios com base neles. Se a pergunta exigir uma interpretação que não esteja explícita no excerto, vou assinalar essa limitação.",source:"Biblioteca do Menongue Educa · "+doc.name+" · páginas "+best.map(x=>x.page).join(", ")};
 }catch(err){return {text:"Encontrei "+doc.name+" na biblioteca, mas não consegui abrir o PDF. Verifica a ligação à Internet ou se o documento já foi guardado para utilização offline.",source:"Biblioteca escolar · erro de leitura"};}
}
form.addEventListener("submit",async(event)=>{
 event.preventDefault();const q=input.value.trim();if(!q)return;
 addMessage(q,"user");input.value="";send.disabled=true;
 $("mode").textContent="A pesquisar na biblioteca e no dispositivo…";
 try{
  const library=await searchSchoolLibrary(q);
  const result=library||answer(q);
  addMessage(result.text,"bot",result.source);
  $("mode").textContent=navigator.onLine?"Consulta concluída · biblioteca e motor local disponíveis":"Modo sem Internet · apenas documentos já guardados e funções locais";
 }catch(err){addMessage("Ocorreu um erro ao consultar a biblioteca. Tenta novamente.","bot","VUNONGUE IA");$("mode").textContent="Motor local pronto";}
 finally{send.disabled=false;input.focus();}
});
document.querySelectorAll("[data-q]").forEach(btn=>btn.addEventListener("click",()=>{input.value=btn.dataset.q;form.requestSubmit();}));
window.addEventListener("offline",()=>{$("mode").textContent="Modo sem Internet · motor local activo";$("modeDetail").textContent="Não é necessária ligação para usar as funções locais disponíveis.";});
window.addEventListener("online",()=>{$("mode").textContent="Ligação disponível · motor local activo";});
const initialQuestion = new URLSearchParams(location.search).get("pergunta");
if(initialQuestion){input.value=initialQuestion.slice(0,500);form.requestSubmit();}
if(!window.BaseConhecimentoIA){$("mode").textContent="Base de conhecimento não carregada";$("modeDetail").textContent="Verifica o ficheiro dados/BaseConhecimentoIA.js.";}
if("serviceWorker" in navigator && location.protocol!=="file:"){navigator.serviceWorker.register("./service-worker.js").catch(()=>{});}
})();
