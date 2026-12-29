const el = id => document.getElementById(id);
const field = el('input'), agree = el('agree'), run = el('run');
const labels = ['신청·교부','정산·반납','준비 서류','검증·감사','집행 제한'];
const bytes = text => new TextEncoder().encode(text).length;
const privateInfo = /@|(?:\d[\s().+-]*){9}|(?:연락처|전화|담당자|팩스|휴대폰|주민등록번호|계좌번호|이메일|성명|대표자)\s*[:：]|https?:\/\//i;
const datePattern=/(?<!\d)(?:19|20)\d{2}\s*[.\/-]\s*(?:0?[1-9]|1[0-2])\s*[.\/-]\s*(?:0?[1-9]|[12]\d|3[01])(?!\d)/gu;
function sensitive(s){
  const clean=s.normalize('NFKC').replace(/[\p{Pd}−·ᅳㆍᆞ]/gu,'-');
  return /0\d{1,2}[ .()-]+\d{3,4}[ .()-]+\d{4}(?!\d)/u.test(clean)||privateInfo.test(clean.replace(datePattern,'년월일'));
}
let generation=0, lines=[], valid=false, loading=null, busy=false, working=false;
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
field.addEventListener('input',update);
agree.addEventListener('change',enable);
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
const source=el('source');
let pages=[], revision=0, topics=[], demo=false;
const checks=[
  ['신청·교부 일정',/공모|접수|신청|선정|교부|협약|마감|기한|까지/,'접수 마감과 선정 후 교부신청 기한을 구분해 일정표에 적으세요.'],
  ['실적보고·정산·반납',/실적|결과보고|정산|잔액|이자|반납|반환|환수/,'재원별 집행내역과 잔액·이자를 대조하고, 정산 제출일과 반납일을 확인하세요.'],
  ['정산검증·회계감사',/감사|검증|회계법인|회계사|회계검사/,'외부 검증이나 감사가 요구되는지, 예외 조건과 의뢰 시기·비용 부담 주체를 확인하세요.'],
  ['지출 증빙·제출 서류',/증빙|증명서|영수증|계산서|이체|제출|첨부|서류|통장|카드/,'지출별로 계약·납품·결제 자료를 묶고, 지정 양식과 제출 방법을 확인하세요.'],
  ['인건비·원천세',/인건비|수당|강사료|사례비|원천|급여|인력|보험료/,'지급 대상과 계약 형태를 구분하고 지급명세·활동 기록과 원천징수 검토 자료를 준비하세요.'],
  ['집행 제한·계약·변경',/금지|불가|제한|제외|불인정|사전승인|변경|계약|견적|조달|입찰|집행기간/,'결제 전에 사용 가능 기간과 비목, 견적·계약 절차 및 사전 승인 조건을 대조하세요.'],
  ['자부담·재원·부가세',/자부담|자기부담|매칭|부가세|부가가치세|환급|국비|지방비|시비|도비/,'보조금과 자부담을 구분하고, 부담 비율과 환급 가능한 매입세액 처리 기준을 확인하세요.']
];
function clearReport(){
  el('report').hidden=true;
  for(const id of ['tasks','original','verdict','copied','coverage'])el(id).replaceChildren();
  for(const id of ['fund','project','year','draft','input'])el(id).value='';
  el('scope').checked=false;
  for(const d of document.querySelectorAll('details'))d.open=false;
  topics=[];update();
}
function reset(keepFile=false){
  revision++;
  if(loading)loading.destroy().catch(()=>{});
  loading=null;working=false;pages=[];demo=false;
  if(keepFile!==true)el('file').value='';
  source.value='';el('fileStatus').textContent='';
  el('analyse').disabled=true;clearReport();
}
el('reset').onclick=reset;
window.addEventListener('pagehide',reset);
source.oninput=()=>{
  const value=source.value;
  revision++;
  if(loading)loading.destroy().catch(()=>{});
  loading=null;working=false;demo=false;el('file').value='';
  clearReport();pages=value.trim()?[value]:[];
  el('fileStatus').textContent='';
  el('analyse').disabled=!pages.length;
};
el('example').onclick=()=>{
  reset();demo=true;
  source.value='[연습용 가상 공고] 선정 후 교부신청서를 제출합니다.\n사업비 전용 통장과 카드 사용 내역을 월별로 정리합니다.\n강사료는 활동일지와 지급 내역을 첨부합니다.\n예산 비목 변경은 사전 승인을 받아야 합니다.\n사업 종료 후 30일 이내에 실적보고서와 정산보고서를 제출합니다.\n잔액과 발생 이자는 반납합니다.\n협약서에서 외부 검증 여부를 확인하세요.';
  pages=[source.value];el('analyse').disabled=false;analyse();
};
el('file').onchange=async e=>{
  const file=e.target.files[0];
  reset(true);if(!file)return;
  const id=revision;
  const status=s=>{el('fileStatus').textContent=s;};
  if(file.size>5000000){status('5MB 초과로 읽지 않았습니다. 공고문을 복사해 붙여 넣어 주세요.');return;}
  working=true;status('기기에서 PDF를 읽고 있습니다…');
  let job;
  try{
    const pdf=await import('./pdf/pdf.min.mjs');
    const data=new Uint8Array(await file.arrayBuffer());
    if(id!==revision)return;
    pdf.GlobalWorkerOptions.workerSrc=new URL('./pdf/pdf.worker.min.mjs',import.meta.url).href;
    job=loading=pdf.getDocument({data,cMapUrl:new URL('./pdf/cmaps/',import.meta.url).href,cMapPacked:true,isEvalSupported:false,useWasm:false,disableFontFace:true,stopAtErrors:true,enableXfa:false});
    const doc=await job.promise;
    if(id!==revision)return;
    if(doc.numPages>30){status('총 '+doc.numPages+'쪽입니다. 30쪽을 초과해 분석하지 않았습니다. 글자를 복사해 넣어 주세요.');return;}
    const read=[],missed=[];
    for(let i=1;i<=doc.numPages;i++){
      if(id!==revision)return;
      status(i+' / '+doc.numPages+'쪽에서 글자를 가져옵니다…');
      try{
        const page=await doc.getPage(i);
        const content=await page.getTextContent();
        const text=content.items.map(t=>t.str+(t.hasEOL?'\n':' ')).join('').trim();
        if(!/[가-힣a-zA-Z]{2}/.test(text.replace(/\s/g,''))||text.includes('�'))throw Error();
        read.push(text);page.cleanup();
      }catch{missed.push(i);}
    }
    if(id!==revision)return;
    if(missed.length){status('글자 확인 실패 · '+missed.join(', ')+'쪽. 일부만 보고 판단하지 않도록 중단했습니다. 원본을 대조하고 전체 내용을 직접 붙여 넣어 주세요.');return;}
    pages=read;status(doc.numPages+'쪽에서 글자를 추출했습니다. 그림·스캔 영역은 누락될 수 있습니다.');
    el('analyse').disabled=false;
  }catch{if(id===revision)status('PDF를 읽지 못했습니다. 잠금이나 손상 여부를 확인하고 글자를 직접 붙여 넣어 주세요.');}
  finally{
    if(id===revision){working=false;loading=null;}
    if(job)job.destroy().catch(()=>{});
  }
};
function amount(id){
  const s=el(id).value.trim();
  if(!s)return null;
  if(!/^(?:0|[1-9]\d{0,13}|[1-9]\d{0,2}(?:,\d{3}){1,4})$/.test(s))return NaN;
  const v=Number(s.replaceAll(',',''));
  return v<=10000000000000?v:NaN;
}
function diagnose(){
  const fund=el('fund').value,project=amount('project'),year=amount('year');
  const name={national:'국고',local:'순수 지방',other:'혼합·기타'}[fund]||'재원 미확인';
  const threshold=fund==='national'?100000000:300000000;
  const out=el('verdict');out.replaceChildren();
  el('copied').textContent='';
  const notes=[];
  function row(label,text){
    out.append(node('strong',label),node('p',text));notes.push(label+' — '+text);
  }
  if(!['national','local'].includes(fund)||!el('scope').checked){
    row('적용 범위 확인','재원과 대상 조건(2026~2027 단년도 민간 단독사업 여부)을 먼저 확인하세요. 다년도 계속사업, 다른 회계연도, 혼합재원, 위탁·특례 사업은 개별 검토가 필요합니다.');
  }else if(Number.isNaN(project)||Number.isNaN(year)||project===0){
    row('입력 확인','이 사업 금액은 0원보다 커야 합니다. 10조 원 이하 정수로 입력하고, 모르는 금액은 비워 두세요.');
  }else if(year!==null&&project!==null&&year<project){
    row('두 금액 확인','연간 수령액이 사업 교부결정액보다 작습니다. 분할 지급·미수령액과 연도 구분을 확인할 때까지 판단을 보류합니다.');
  }else{
    const result=(v,min,desc,action)=>v===null?'금액 미확인 · '+desc+'을 확인하세요.':
      v.toLocaleString('ko-KR')+'원 · '+(v>=min?'기준 이상. '+action:'기준 미만. 협약상 별도 조건은 확인하세요.');
    row(name+' 사업 정산보고서 검증 · '+threshold/100000000+'억 원 기준',result(project,threshold,'이 사업 보조금 총액','검증 의뢰 일정과 예외를 확인하세요.'));
    row(name+' 기관 회계감사 · 연간 10억 원 기준',result(year,1000000000,'기관 연간 수령액','감사인 선정, 보고서 생략·대체 요건을 확인하세요.'));
  }
  out.append(node('p','금액만 대조한 예비 결과입니다. 실적보고와 정산자료 준비는 별도로 확인하세요.'));
  el('draft').value=(demo?'[연습 예시] ':'')+'보조사업 회계·정산 상담을 신청합니다. 재원은 '+name+'입니다.\n'+notes.join('\n')+'\n공고에서 확인하고 싶은 항목은 '+(topics.join(', ')||'증빙 관리와 정산 절차')+'입니다. 필요한 자료와 의뢰 일정을 안내해 주세요.';
}
el('fund').addEventListener('input',()=>{
  el('project').value='';el('year').value='';
  diagnose();
});
for(const id of ['project','year','scope'])el(id).addEventListener('input',diagnose);
el('copy').onclick=async()=>{
  const text=el('draft').value;
  try{await navigator.clipboard.writeText(text);if(text===el('draft').value)el('copied').textContent='복사했습니다. 신청서에 붙여 넣고 제출 전에 검토하세요.';}
  catch{if(text===el('draft').value){el('draft').select();el('copied').textContent='초안을 선택했습니다. 직접 복사해 주세요.';}}
};
function analyse(){
  if(!pages.length||working)return;
  clearReport();
  const rows=[];
  for(const [n,text] of pages.entries()){
    for(const line of text.split(/[\r\n\u2028\u2029]+/u)){
      if(line.trim())rows.push({page:n+1,text:line.trim()});
    }
  }
  if(rows.length>3000||pages.join('').length>150000){
    el('fileStatus').textContent='3,000줄 또는 15만 자를 초과해 분석하지 않았습니다. 구간을 나눠 붙여 넣어 주세요.';return;
  }
  const pdf=!source.value;
  const ref=r=>(pdf?r.page+'쪽 · ':'')+r.num+'번';
  const ol=node('ol','');
  rows.forEach((r,i)=>{
    r.num=i+1;r.el=node('li',(pdf?r.page+'쪽　':'')+r.text);r.el.tabIndex=-1;ol.append(r.el);
  });
  el('original').append(ol);
  el('coverage').textContent=(demo?'연습용 가상 공고':pdf?'PDF '+pages.length+'쪽 추출문':'직접 입력한 내용')+' · '+rows.length+'줄에서 찾았습니다.';
  for(const [title,pattern,action] of checks){
    const hits=rows.filter(r=>pattern.test(r.text.replace(/\s/g,'')));
    const d=node('details','');
    d.append(node('summary',title+' · '+hits.length+'줄'),node('p',action));
    if(!hits.length)d.append(node('p','관련 문구를 찾지 못했습니다. 별첨과 교부조건을 확인하세요.'));
    else topics.push(title);
    let rendered=false;
    d.ontoggle=()=>{
      if(!d.open||rendered)return;
      rendered=true;
      for(const r of hits){
        const block=node('blockquote',ref(r)+'　'+r.text+'\n');
        const view=node('button','앞뒤 보기'),add=node('button','AI 발췌에 추가');
        view.onclick=()=>{el('all').open=true;r.el.focus();r.el.scrollIntoView({block:'center'});};
        add.onclick=()=>{
          field.value+=(field.value?'\n':'')+r.text;
          update();el('extra').open=true;field.focus();
        };
        block.append(view,add);d.append(block);
      }
    };
    el('tasks').append(d);
  }
  el('report').hidden=false;diagnose();el('resultHeading').focus();
}
el('analyse').onclick=analyse;
reset();
