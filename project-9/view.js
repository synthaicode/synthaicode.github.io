'use strict';
const data=JSON.parse(document.getElementById('source-data').textContent);
const byId=id=>document.getElementById(id);
const el=(tag,value,cls)=>{
  const node=document.createElement(tag);
  if(value!==undefined)node.textContent=value;
  if(cls)node.className=cls;
  return node;
};
function button(key,label=key){
  const node=el('button',label);
  node.type='button'; node.dataset.node=key;
  node.addEventListener('click',()=>select(key));
  return node;
}
function pairs(parent, rows){
  parent.replaceChildren(...rows.flatMap(([label,value])=>[el('dt',label),el('dd',value)]));
}
function chain(parent,labels){
  parent.replaceChildren(...labels.flatMap(([label,cls],i)=>i?[el('span','→','arrow'),el('span',label,cls)]:[el('span',label,cls)]));
}
function blockDecision(title,why,options,recommend,impact){
  const root=el('details'); root.append(el('summary',title));
  const list=el('dl'); pairs(list,[['判断が必要な理由',why],['選択肢',options],['推奨と理由',recommend],['影響範囲',impact]]);
  root.append(list); return root;
}
byId('decisions').append(
 blockDecision('承認対象にするWBS選択画面の配置','製品の提供範囲と保守責任を決めるため。',
 '独立した承認用HTMLで提供／VS Code拡張にも組み込む',
 '独立HTML。実記録で検証済みの操作を利用でき、拡張内の構成図と元記録導線を維持できる。',
 'AC-05、D9-ROOT、D9-V04.impl、D9-V08.2'),
 blockDecision('リンク済みXIDの取得不能を必須の新規実環境試験にするか','旧設計の期待と現行の実証範囲が異なり、最終受け入れの範囲を確定するため。',
 '未リンク拒否を必須として取得不能は別記／両方を必須にする',
 '旧設計の期待を維持し両方を必須にする。未リンクの拒否と取得元障害は原因と対処が異なる。',
 'AC-02、D9-V06.test_plan、D9-V07.2、D9-V08.2。試験方式はAIが調査する'),
 blockDecision('再起動をまたぐ履歴保存を今回の範囲に含めるか','保存の効用と保持すべき証跡の範囲は利用要件に関わるため。',
 '現行の同一構成・直近50件を採用／再起動後も共通の期間と粒度で保存',
 '現行の同一構成・直近50件。明示済みの成功／途中終了の同一条件を維持し、再起動対応は別の利用要件として判断できる。',
 'AC-03、D9-DESIGN.records、D9-V03.impl、D9-V05.impl')
);
function showCase(key){
  document.querySelectorAll('[data-case]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.case===key)));
  const item=data.cases[key];
  byId('mock-basis').textContent=item?'実記録を使った画面モック':'仮の入力で未確認状態を再現';
  chain(byId('mock-chain'),item?[
    ['VS Code 入口'],['Skill取得成功'],[item.resolution==='ok'?'Knowledge取得成功':'Knowledge取得失敗',item.resolution==='ok'?'':'error'],
    ['Core進行検証を確認'],['応答を受信']
  ]:[['VS Code 入口'],['Skill取得成功'],['Knowledgeの記録なし','unknown'],['Core→Review 引き渡し未照合','unknown']]);
  byId('mock-result').textContent=item?'Administration · 機械チェック通過':'判定待ち · 未観測の経路は確定しない';
  byId('mock-explain').textContent=item?(item.resolution==='ok'?'Knowledge本文の取得結果をAPIが受理。':'未リンクのXIDを拒否。APIはエラー結果を受理。'):'取得の成功・失敗や、CoreからReviewへの引き渡しは未確認として表示。';
  byId('mock-detail').onclick=()=>{select(item?key:'DESIGN.map');location.hash='selected';};
}
document.querySelectorAll('[data-case]').forEach(b=>b.addEventListener('click',()=>showCase(b.dataset.case)));

const groups=[['PHASE-PLANNING','1 計画'],['PHASE-IMPLEMENTATION','2 実装'],['PHASE-TEST','3 試験']];
const synthetic={'V01.1':['I01','I02','I03','I04'],'V01.plan':['DESIGN.map','DESIGN.records','DESIGN.layout','DESIGN.navigation'],
  'V06.test_plan':['TESTPLAN.map','TESTPLAN.records','TESTPLAN.layout','TESTPLAN.navigation']};
for(const [phase,label] of groups){
  const root=el('details');root.open=true;root.append(el('summary',label));
  const list=el('ul',undefined,'tree');
  for(const n of Object.values(data.nodes).filter(n=>n.parent===phase).sort((a,b)=>a.wbs.localeCompare(b.wbs,undefined,{numeric:true}))){
    const li=el('li');li.append(button(n.id,n.wbs+' '+n.title));
    if(synthetic[n.id]){
      const detail=el('details');detail.append(el('summary','構成する成果物'));const children=el('ul');
      for(const key of synthetic[n.id]){const child=el('li');child.append(button(key,data.nodes[key].title));children.append(child);}
      detail.append(children);li.append(detail);
    }
    list.append(li);
  }
  root.append(list);byId('tree').append(root);
}
const acceptance=el('p');acceptance.append(button('V08.acceptance','最終受け入れ判断'));byId('tree').append(acceptance);

const rank={}, columns=[];
for(const key of data.order){
  const deps=data.nodes[key].deps;
  const col=deps.length?1+Math.max(...deps.map(d=>rank[d])):0;
  rank[key]=col;
  (columns[col]??=[]).push(key);
}
for(const col of columns){
  const column=el('div',undefined,'graphCol');
  for(const key of col)column.append(button(key));
  byId('graph-nodes').append(column);
}
let active;
function draw(){
  const root=byId('graph-nodes'), canvas=byId('graph').querySelector('canvas');
  canvas.width=root.offsetWidth;canvas.height=root.offsetHeight;
  const ctx=canvas.getContext('2d'), origin=root.getBoundingClientRect();
  const boxes=new Map([...root.querySelectorAll('button')].map(b=>[b.dataset.node,b.getBoundingClientRect()]));
  for(const to of data.order){
    for(const from of data.nodes[to].deps){
      const a=boxes.get(from),b=boxes.get(to);
      const x1=a.right-origin.left,y1=(a.top+a.bottom)/2-origin.top,x2=b.left-origin.left,y2=(b.top+b.bottom)/2-origin.top;
      const highlighted=from===active||to===active, mid=(x1+x2)/2;
      ctx.strokeStyle=highlighted?'#12685d':'#b4c8cb';ctx.lineWidth=highlighted?2:1;
      ctx.beginPath();ctx.moveTo(x1,y1);ctx.bezierCurveTo(mid,y1,mid,y2,x2-3,y2);ctx.lineTo(x2-9,y2-3);ctx.moveTo(x2-3,y2);ctx.lineTo(x2-9,y2+3);ctx.stroke();
    }
  }
}
function select(key){
  active=key;
  const n=data.nodes[key], f=n.fields, contract=data.audit.find(row=>row.id===key);
  document.querySelectorAll('[data-node]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.node===key)));
  byId('selected').dataset.selected=key;
  byId('title').textContent=n.title;
  byId('progress').textContent=n.state==='done'?'現行実行 · 機械チェック通過':'Planning · 最終受け入れ判断待ち';
  pairs(byId('facts'),[['目的',f['目的']],['完成イメージ',f['完成イメージ']],['上位との関係',f['上位目的との関係']],
    ['入力元',n.deps.join('、')||'起点'],['出力先',n.out.join('、')||'最終判断記録'],['WBS',n.wbs?n.wbs+' · '+key:key+' · WBSとの対応は上位との関係を参照']]);
  byId('adjacency').textContent='前工程 '+(n.deps.join('、')||'なし')+' → '+key+' → 後工程 '+(n.out.join('、')||'なし');
  byId('tech-title').textContent='D9-'+key+' '+n.title;
  pairs(byId('tech'),[['構成要素',f['構成要素と関係']],['利用例',f['利用例']],['正常・異常',f['正常・異常']],
    ['検証条件',f['検証条件']],['未確定',f['未確定事項・仮定']]]);
  byId('evidence-links').replaceChildren(...n.links.flatMap(([label,url])=>{
    const link=el('a',label);link.href=url;return [link,document.createTextNode('　')];
  }));
  const item=data.cases[key];
  requestAnimationFrame(draw);
}
for(const row of data.criteria){
  const tr=el('tr');tr.append(...row.map(cell=>el('td',cell)));byId('criteria').append(tr);
}
function compactTable(section){
  const table=el('table');
  for(const line of (data.samples[section]??'').split('\n').filter(line=>line.startsWith('|')).slice(0,20)){
    if(/^\|[- |]+\|$/.test(line))continue;
    const row=el('tr');row.append(...line.slice(1,-1).split('|').map(value=>el('td',value.trim())));table.append(row);
  }
  return table;
}
const tabs=el('div',undefined,'choices'), visual=el('div');
for(const [key,label] of [['map','構成とデータ'],['records','状態と保持'],['navigation','処理とAPI'],['調査成果物の完成イメージ','調査比較'],['layout','画面試験']]){
  const b=el('button',label);b.type='button';
  b.addEventListener('click',()=>{
    for(const x of tabs.children)x.setAttribute('aria-pressed',String(x===b));
    const flow=el('div',undefined,'chain');
    const labels=key==='records'?['実行中','応答／途中終了／実行失敗','同一構成履歴','別構成で消去']:
      key==='navigation'?['利用者が元記録を選択','Webviewが実行と種別を送信','ホストが照合','ファイルを開く／拒否']:
      key==='map'?['構成定義','ノード・予定接続','選択実行の観測を重ねる']:null;
    if(labels)chain(flow,labels.map(x=>[x]));
    visual.replaceChildren(flow,compactTable(key));
    const code=(data.samples[key]??'').match(/~~~json\n([\s\S]+?)\n~~~/);
    if(code){const detail=el('details');detail.append(el('summary','具体値入りのデータ例'),el('pre',code[1]));visual.append(detail);}
  });
  tabs.append(b);
}
byId('sample-view').append(tabs,visual);tabs.firstElementChild.click();
byId('original-samples').textContent=Object.entries(data.samples).map(([k,v])=>k+'\n'+v).join('\n\n');
window.addEventListener('resize',draw);
const requested=new URLSearchParams(location.search).get('wbs');
showCase(data.cases[requested]?requested:'V07.1');
select(Object.hasOwn(data.nodes,requested)?requested:'V07.1');
if(Object.hasOwn(data.nodes,requested))byId('selected').scrollIntoView();
