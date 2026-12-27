const el = id => document.getElementById(id);
const field = el('input'), agree = el('agree'), run = el('run'), page = el('page');
const labels = ['신청·교부','정산·반납','준비 서류','검증·감사','집행 제한'];
const bytes = text => new TextEncoder().encode(text).length;
const privateInfo = /@|(?:\d[\s().+-]*){9}|(?:연락처|전화|담당자|팩스|휴대폰|주민등록번호|계좌번호|이메일|성명|대표자)\s*[:：]|https?:\/\//i;
const datePattern=/(?<!\d)(?:19|20)\d{2}\s*[.\/-]\s*(?:0?[1-9]|1[0-2])\s*[.\/-]\s*(?:0?[1-9]|[12]\d|3[01])(?!\d)/gu;
function sensitive(s){
  const clean=s.normalize('NFKC').replace(/[\p{Pd}−·ᅳㆍᆞ]/gu,'-');
  return /0\d{1,2}[ .()-]+\d{3,4}[ .()-]+\d{4}(?!\d)/u.test(clean)||privateInfo.test(clean.replace(datePattern,'년월일'));
}
let generation=0, lines=[], valid=false, doc=null, loading=null, busy=false, working=false;
function node(tag,text){
  const n=document.createElement(tag);
  n.textContent=text;
  return n;
}
function enable(){run.disabled=!valid||!agree.checked||busy||working;}
function update(){
  generation++;
  agree.checked=false;
  el('output').hidden=true;
  el('cards').replaceChildren();
  el('state').textContent='';
  lines=field.value.split(/[\r\n\u2028\u2029]+/u).map(s=>s.replace(/\t/g,' ').trim()).filter(Boolean);
  const count=bytes(lines.join('\n'));
  const bad=lines.some(s=>sensitive(s)||/[\p{Cc}\p{Cf}]/u.test(s));
  valid=count>=20&&count<=6000&&lines.length<=80&&!bad;
  el('count').textContent=bad?'연락처, 긴 번호, 웹 주소나 숨은 문자를 지워 주세요.':count+' / 6,000바이트 · '+lines.length+' / 80줄 · 최소 20바이트';
  const items=valid?lines.map((s,i)=>{const li=node('li',s);li.id='line-'+(i+1);return li;}):[];
  el('preview').replaceChildren(...items);
  enable();
}
function sourceReset(){
  if(loading)loading.destroy().catch(()=>{});
  loading=null;
  doc=null;working=false;
  el('pages').hidden=true;
  page.replaceChildren();
  el('fileStatus').textContent='';
  el('file').value='';
}
function setText(text){field.value=text;update();}
field.addEventListener('input',()=>{sourceReset();update();});
agree.addEventListener('change',enable);
el('reset').onclick=()=>{sourceReset();setText('');field.focus();};
el('example').onclick=()=>{
  sourceReset();
  setText('교부신청서는 사업수행일 기준 3개월 전부터~1개월 전까지 신청\n사업 정산·잔액, 이자 반납은 12월까지(사업 종료 후 1개월 이내) 완료되어야 함');
  el('fileStatus').textContent='예시 · 2022년 생애최초 지원 사업 공모 공고 5쪽 중 두 항목입니다.';
};
function failPdf(){
  sourceReset();setText('');
  el('fileStatus').textContent='이 쪽의 글자를 가져오지 못했습니다. 원본에서 문장을 복사해 붙여 넣어 주세요.';
}
async function extract(){
  working=true;setText('');
  const id=generation;
  el('fileStatus').textContent='글자를 읽고 있습니다…';
  try{
    const p=await doc.getPage(Number(page.value));
    const content=await p.getTextContent();
    if(id!==generation)return;
    const text=content.items.map(t=>t.str+(t.hasEOL?'\n':' ')).join('').trim();
    if(!text||text.includes('�')||text.length>50000)throw Error();
    working=false;setText(text);
    el('fileStatus').textContent='PDF '+page.value+'쪽 추출문 · 줄바꿈과 표의 순서를 원본과 대조해 주세요. 내용을 편집하면 쪽 선택이 해제됩니다.';
  }catch{if(id===generation)failPdf();}
}
page.onchange=extract;
el('file').onchange=async e=>{
  const file=e.target.files[0];
  sourceReset();setText('');
  if(!file)return;
  if(file.size>5000000){failPdf();return;}
  working=true;
  const id=generation;
  el('fileStatus').textContent='기기에서 PDF를 여는 중입니다…';
  try{
    const pdf=await import('./pdf/pdf.min.mjs');
    pdf.GlobalWorkerOptions.workerSrc=new URL('./pdf/pdf.worker.min.mjs',import.meta.url).href;
    const data=new Uint8Array(await file.arrayBuffer());
    if(id!==generation)return;
    const task=loading=pdf.getDocument({data,cMapUrl:new URL('./pdf/cmaps/',import.meta.url).href,cMapPacked:true,isEvalSupported:false,useWasm:false,disableFontFace:true,stopAtErrors:true,enableXfa:false});
    const loaded=await task.promise;
    if(id!==generation)return;
    doc=loaded;
    if(doc.numPages>30)throw Error();
    for(let i=1;i<=doc.numPages;i++)page.add(new Option(i+'쪽',i));
    el('pages').hidden=false;
    await extract();
  }catch{if(id===generation)failPdf();}
};
function display(groups,snapshot){
  if(!Array.isArray(groups)||groups.length!==5||groups.some(row=>!Array.isArray(row)||new Set(row).size!==row.length||row.some(v=>!Number.isInteger(v)||v<1||v>snapshot.length)))throw Error();
  const other=snapshot.map((_,i)=>i+1).filter(n=>!groups.flat().includes(n));
  const cards=el('cards');
  [...groups,other].forEach((row,i)=>{
    if(i===5&&!row.length)return;
    cards.append(node('h3',labels[i]||'분류되지 않은 문장'));
    if(!row.length)cards.append(node('p','선택한 부분에서 찾지 못했습니다. 공고문 전체를 확인하세요.'));
    for(const n of row){
      const p=node('p',''),link=node('a',n+'번');
      link.href='#line-'+n;
      p.append(link,'　'+snapshot[n-1]);cards.append(p);
    }
  });
  el('output').hidden=false;el('title').focus();
}
run.onclick=async()=>{
  if(run.disabled)return;
  const snapshot=lines,id=generation;
  busy=true;agree.checked=false;enable();
  el('cards').replaceChildren();el('output').hidden=true;
  el('state').textContent='선택한 문장을 분류하고 있습니다…';
  const control=new AbortController(),timer=setTimeout(()=>control.abort(),45000);
  try{
    const res=await fetch('https://mcp.finance-fixer.net/grant-reader',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',redirect:'error',cache:'no-store',signal:control.signal,body:JSON.stringify({confirmed:true,lines:snapshot})});
    const data=await res.json();
    if(id!==generation)return;
    if(!res.ok){
      el('state').textContent=res.status===429?(data.error==='visitor'?'접속망 이용 한도에 도달했습니다. 1분에 1회, 24시간에 3회까지 가능합니다.':'전체 이용 한도에 도달했습니다. 나중에 다시 이용해 주세요.'):res.status===400?'입력 분량이나 개인정보를 확인해 주세요.':'분류하지 못했습니다. 잠시 뒤 다시 시도해 주세요.';
      return;
    }
    display(data.groups,snapshot);
    el('state').textContent='분류를 마쳤습니다.';
  }catch{if(id===generation)el('state').textContent='결과를 확인할 수 없습니다. 자동으로 다시 전송하지 않습니다.';}
  finally{clearTimeout(timer);busy=false;enable();}
};
window.addEventListener('pagehide',()=>{sourceReset();setText('');});
update();
