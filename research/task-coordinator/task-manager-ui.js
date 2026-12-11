'use strict';
let token='',busy=false;
const $=id=>document.getElementById(id);
const msg=s=>$('msg').textContent=s;
const labels={queued:'В очереди',running:'Выполняется',cancel_requested:'Запрошена отмена',uncertain:'Неопределённый исход',succeeded:'Успех',failed:'Ошибка / тайм-аут',cancelled:'Отменена'};
const titles={'paint-fixture':'Paint: проверка навыка','native-check':'Проверка процесса','native-timeout':'Проверка тайм-аута','native-cancel':'Дерево для отмены'};
async function api(url,body){
 const opts={headers:{Authorization:'Bearer '+token}};
 if(body!==undefined){opts.method='POST';opts.headers['Content-Type']='application/json';opts.body=JSON.stringify(body)}
 const r=await fetch(url,opts),data=await r.json();if(!r.ok)throw Error(data.error||'Ошибка');return data;
}
function node(tag,text){const e=document.createElement(tag);e.textContent=text;return e}
function renderLearning(data,tasks,readOnly=false){
 const root=$('skills');root.replaceChildren();
 const x=data.candidate;root.append(node('strong',x.id+' '+x.version),node('p','QA review: '+(x.review||'pending')+' · '+(data.current?'Active generation '+data.current.generation:'not active')),node('small','SHA-256: '+x.hash));
 const proof=tasks.find(t=>t.kind==='paint-fixture'&&t.state==='succeeded'&&t.receipt?.skillHash===x.hash);
 if(!readOnly&&!x.review&&proof){
  for(const [decision,label] of [['approved','Одобрить QA-пакет'],['rejected','Отклонить QA-пакет']]){
   const b=node('button',label);b.id='review-'+decision;b.onclick=()=>act('/api/learning/review',{taskId:proof.id,decision});root.append(b);
  }
  root.append(node('p','Evidence task: '+proof.id));
 }
 if(!readOnly&&x.review==='approved'&&!data.current){const b=node('button','Активировать QA-версию');b.id='activate-skill';b.onclick=()=>act('/api/learning/activate',{expectedGeneration:0});root.append(b)}
 if(x.evidence)root.append(node('p','Evidence SHA-256: '+x.evidence));
 for(const v of data.history)root.append(node('p','Generation '+v.generation+' · '+v.reason));
}
let profileStamp='';
async function renderProfessional(readOnly=false){
 const data=await api('/api/professional'),stamp=JSON.stringify([data,readOnly]);
 if(stamp===profileStamp)return;profileStamp=stamp;
 const root=$('professional');root.replaceChildren();
 if(!data.candidates.length)return;
 root.append(node('h3','Professional profiles / read-only candidates'));
 if(!readOnly){
  const area=node('div',''),label=node('label','Тип задачи'),select=node('select',''),button=node('button','Подобрать рекомендации'),result=node('div','');
  label.htmlFor='professional-kind';select.id='professional-kind';button.id='professional-route';result.id='professional-route-result';result.setAttribute('role','status');
  for(const [kind,title] of [['app-build','Разработка приложения'],['design-review','Дизайн и визуальный аудит'],['image-generate','Генерация изображений'],['image-edit','Редактирование изображений'],['artwork','Художественная работа'],['minecraft-modpack','Сборка Minecraft']]){
   const option=node('option',title);option.value=kind;select.append(option)
  }
  const controls=node('div','');controls.className='actions';controls.append(select,button);area.append(label,controls,result);root.append(area);
  button.onclick=async()=>{
   const owner=token,kind=select.value;
   button.disabled=true;select.disabled=true;result.textContent='Подбираю проверенные по источнику материалы…';
   try{
    const r=await api('/api/professional/route',{kind});
    if(owner!==token||!result.isConnected)return;
    result.replaceChildren();
    if(!r.primary){result.append(node('p','Нет подходящего настроенного кандидата.'));return}
    result.append(node('p','Основной: '+r.primary.id+' '+r.primary.version+' · '+(r.primary.review||'ожидает оценки')),node('small','Только рекомендации; запуск и разрешения не предоставляются.'));
    for(const p of [r.primary,...r.support]){
     if(p!==r.primary)result.append(node('p','Дополнение: '+p.id+' '+p.version));
     const b=node('button','Открыть '+p.id);b.dataset.routeProfile=p.id;
     b.onclick=async()=>{try{const x=await api('/api/professional/read',{hash:p.hash,member:'SKILL.md'});if(owner===token&&result.isConnected){$('professional-text').textContent=x.id+' '+x.version+' / '+x.member+'\n\n'+x.text;$('professional-text').hidden=false}}catch(e){if(owner===token)msg(e.message)}};
     result.append(b)
    }
    if(r.missing.length)result.append(node('p','Не настроены: '+r.missing.join(', ')));
   }catch(e){if(owner===token&&result.isConnected)result.textContent=e.message}
   finally{button.disabled=false;select.disabled=false}
  };
 }
 for(const p of data.candidates){
  const item=node('article','');item.className='task';
  item.append(node('strong',p.id+' '+p.version),node('p',p.scope),node('small','Source '+p.sourceCommit+' | SHA-256 '+p.hash),node('p','Execution permissions: none | Review: '+(p.review||'pending')));
  for(const name of (readOnly?[]:p.members).filter(n=>n==='SKILL.md'||n.startsWith('references/'))){
   const b=node('button',name);b.dataset.profile=p.version;b.dataset.member=name;
   b.onclick=async()=>{try{const x=await api('/api/professional/read',{hash:p.hash,member:name});$('professional-text').textContent=x.id+' '+x.version+' / '+x.member+'\n\n'+x.text;$('professional-text').hidden=false}catch(e){msg(e.message)}};
   item.append(b);
  }root.append(item)
 }
}
let planStamp='',proposalStamp='';
function hidePlans(){
 $('plans').hidden=true;$('plan-submit').disabled=true;$('plan-json').disabled=true;$('plan-list').replaceChildren();planStamp='';hideProposals();
}
function hideProposals(){
 $('plan-proposals').hidden=true;$('proposal-list').replaceChildren();proposalStamp='';
}
async function renderProposals(allowed){
 if(!allowed){hideProposals();return}
 const credential=token,data=await api('/api/plan-proposals');
 if(credential!==token||!data.enabled){hideProposals();return}
 $('plan-proposals').hidden=false;
 const stamp=JSON.stringify(data);if(stamp===proposalStamp)return;proposalStamp=stamp;
 const root=$('proposal-list');root.replaceChildren();
 const states={pending:'Ожидает решения владельца',approved:'Одобрено владельцем',rejected:'Отклонено',revoked:'Отозвано',expired:'Срок подтверждения истёк'};
 for(const p of data.proposals){
  const item=node('article','');item.className='task';
  item.append(node('strong',p.plan.goal),node('p',states[p.status]||p.status),node('small','Лимит выполнения: '+Math.round(p.plan.budgetMs/1000)+' сек. · '+p.id),node('small','Отпечаток: '+p.digest));
  for(let i=0;i<p.plan.steps.length;i++){
   const s=p.plan.steps[i],line=node('p','');line.className='plan-step';line.append(node('span',s.step+' · '+s.kind),node('small',(s.after.length?'После: '+s.after.join(', ')+' · ':'')+p.resources[i].resources.join(', ')));item.append(line);
  }
  if(p.result)item.append(node('p','Состояние: '+(labels[p.result.state]||p.result.state)));
  if(p.status==='pending')for(const [decision,label] of [['approve','Одобрить точный план'],['reject','Отклонить']]){
   const b=node('button',label);b.dataset.proposalDecision=decision;b.dataset.proposalId=p.id;
   b.onclick=()=>act('/api/plan-proposals/decide',{id:p.id,digest:p.digest,decision});item.append(b);
  }
  root.append(item);
 }
}
async function renderPlans(allowed){
 if(!allowed){hidePlans();return}
 const credential=token,data=await api('/api/plans');
 if(credential!==token||!data.enabled){hidePlans();return}
 $('plans').hidden=false;$('plan-submit').disabled=false;$('plan-json').disabled=false;
 const stamp=JSON.stringify(data);if(stamp===planStamp)return;planStamp=stamp;
 const root=$('plan-list');root.replaceChildren();
 const states={...labels,requires_review:'Требуется проверка',budget_exhausted:'Лимит времени исчерпан',stopping:'Останавливается',incomplete:'Не завершён'};
 for(const p of data.plans){
  const item=node('article','');item.className='task';
  item.append(node('strong',p.goal),node('p',states[p.state]||p.state),node('small','Лимит: '+Math.round((p.deadline-p.created)/1000)+' сек. · '+p.id));
  for(const s of p.steps){
   const line=node('p','');line.className='plan-step';line.append(node('span',s.step+' · '+(labels[s.state]||s.state)),node('small',(s.after.length?'После: '+s.after.join(', ')+' · ':'')+s.kind+(s.receipt?' · доказательство сохранено':'')));item.append(line);
  }
  if(!p.stopRequested&&p.steps.some(s=>['queued','running','cancel_requested'].includes(s.state))){const b=node('button','Остановить поручение');b.dataset.planStop=p.id;b.onclick=()=>act('/api/plans/stop',{id:p.id});item.append(b)}
  root.append(item);
 }
}
let projectOwner=null,projectStamp='',projectBase=null,projectProposal=null,projectArchive=null,projectBusy=false;
function clearProject(){
 projectBase=projectProposal=projectArchive=null;$('project-drafts').replaceChildren();$('project-propose').disabled=true;$('project-review').hidden=true;$('project-diff').replaceChildren();$('project-digest').textContent='';$('project-restore-preview').replaceChildren();$('project-restore').disabled=true;$('project-file').value='';
}
async function renderProject(allowed){
 const root=$('project-versions');root.hidden=!allowed;
 if(!allowed||projectOwner!==token){clearProject();projectStamp='';projectOwner=allowed?token:null}
 if(!allowed)return;
 const owner=token,p=await api('/api/local/project');if(owner!==token)return;
 $('project-current').textContent='Текущая ревизия: '+p.revision;
 const stamp=JSON.stringify(p);if(stamp===projectStamp)return;projectStamp=stamp;
 const h=$('project-history'),prev=h.value;h.replaceChildren();for(const x of p.history)h.add(new Option(x.id.slice(0,12)+' · '+x.reason,x.id));if([...h.options].some(o=>o.value===prev))h.value=prev;
 const s=$('project-pending'),old=s.value;s.replaceChildren(new Option('Выберите предложение',''));for(const x of p.proposals)s.add(new Option(x.id.slice(0,12)+' · '+x.state,x.id));if([...s.options].some(o=>o.value===old))s.value=old;
}
async function projectWork(fn){
 if(projectBusy||$('project-versions').hidden)return;projectBusy=true;const owner=token;
 try{await fn(owner)}catch(e){if(token===owner)$('project-result').textContent=e.message}
 finally{projectBusy=false;await refresh()}
}
function resetProjectPreview(){projectProposal=null;$('project-review').hidden=true;$('project-apply').disabled=true;$('project-diff').replaceChildren();$('project-digest').textContent=''}
function showProjectProposal(p){
 projectProposal=p;$('project-review').hidden=false;$('project-diff').replaceChildren();
 for(const x of p.changes){const label=node('h4',x.name+(x.before===null?' · создание':x.after===null?' · исключение':' · изменение')+(x.diff.exact?'':' (полная замена, лимит сравнения)'));const pre=node('pre',x.diff.rows.map(r=>r.op+' '+(r.old??'—')+' '+(r.new??'—')+' '+r.text.replace(/\r\n$/,' [CRLF]').replace(/\n$/,' [LF]')+(r.text.endsWith('\n')?'':' [без LF]')).join('\n'));pre.style.whiteSpace='pre-wrap';pre.style.overflowWrap='anywhere';$('project-diff').append(label,pre)}
 $('project-digest').textContent='Основание '+p.expected+' · SHA-256 предложения '+p.digest+' · '+p.state;
 $('project-apply').disabled=p.state!=='pending';$('project-reconcile').hidden=$('project-abandon').hidden=p.state!=='dispatched';$('project-pending').value=p.id;
}
$('project-load').onclick=()=>projectWork(async owner=>{
 const status=await api('/api/local/project'),files=await api('/api/local/editor'),p=await api('/api/local/project/view',{revision:status.revision});if(owner!==token)return;
 clearProject();projectBase=p.revision;const old=new Map(p.files.map(f=>[f.name,f.text]));
 for(const name of files.names){const box=node('article','');const label=node('label',' '+name);const cb=document.createElement('input');cb.type='checkbox';cb.checked=old.has(name);cb.dataset.projectName=name;label.prepend(cb);const ta=document.createElement('textarea');ta.rows=5;ta.value=old.get(name)??'';ta.dataset.original=old.get(name)??'';ta.dataset.initial=ta.value;ta.setAttribute('aria-label',name);ta.disabled=!cb.checked;cb.onchange=()=>{ta.disabled=!cb.checked;resetProjectPreview()};ta.oninput=resetProjectPreview;box.append(label,ta);$('project-drafts').append(box)}
 $('project-propose').disabled=false;
});
$('project-propose').onclick=()=>projectWork(async owner=>{if(!projectBase)return;resetProjectPreview();const changes=[...$('project-drafts').querySelectorAll('article')].map(e=>{const b=e.querySelector('input');return {name:b.dataset.projectName,text:b.checked?(e.querySelector('textarea').value===e.querySelector('textarea').dataset.initial?e.querySelector('textarea').dataset.original:e.querySelector('textarea').value):null}});const p=await api('/api/local/project/propose',{expected:projectBase,changes});if(owner===token)showProjectProposal(p)});
$('project-rollback').onclick=()=>projectWork(async owner=>{resetProjectPreview();const x=await api('/api/local/project');const p=await api('/api/local/project/rollback',{expected:x.revision,revision:$('project-history').value});if(owner===token)showProjectProposal(p)});
$('project-preview').onclick=()=>projectWork(async owner=>{if(!$('project-pending').value)return;resetProjectPreview();const p=await api('/api/local/project/preview',{id:$('project-pending').value});if(owner===token)showProjectProposal(p)});
async function commitProject(owner,reconcile){
 if(!projectProposal)return;const p=projectProposal;$('project-apply').disabled=true;const x=await api('/api/local/project/'+(reconcile?'reconcile':'apply'),{id:p.id,digest:p.digest});if(owner!==token)return;clearProject();$('project-result').textContent='Сохранена ревизия '+x.revision;
}
$('project-apply').onclick=()=>projectWork(owner=>commitProject(owner,false));
$('project-reconcile').onclick=()=>projectWork(owner=>commitProject(owner,true));
$('project-abandon').onclick=()=>projectWork(async owner=>{if(!projectProposal||projectProposal.state!=='dispatched')return;const p=projectProposal,x=await api('/api/local/project/abandon',{id:p.id,digest:p.digest});if(owner!==token)return;clearProject();$('project-result').textContent='Прежняя ревизия сохранена: '+x.revision});
$('project-download').onclick=()=>projectWork(async owner=>{const a=await api('/api/local/project/archive',{revision:$('project-history').value});if(owner!==token)return;const url=URL.createObjectURL(new Blob([JSON.stringify(a,null,2)],{type:'application/json'})),link=node('a','');link.href=url;link.download='arkhangel-project-'+a.revision.slice(0,12)+'.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);$('project-result').textContent='Архив подготовлен: '+a.digest});
$('project-file').onchange=()=>{projectArchive=null;$('project-restore').disabled=true;$('project-restore-preview').replaceChildren()};
$('project-archive-preview').onclick=()=>projectWork(async owner=>{projectArchive=null;$('project-restore').disabled=true;const file=$('project-file').files[0];if(!file||file.size>1000000)throw Error('Архив до 1 МБ');const a=JSON.parse(await file.text()),p=await api('/api/local/project/archive-preview',{archive:a});if(owner!==token||$('project-file').files[0]!==file)return;projectArchive={archive:a,digest:p.digest};$('project-restore-preview').replaceChildren(node('p','SHA-256 архива: '+p.digest),...p.files.map(f=>node('p',f.name+' · '+f.bytes+' байт · '+f.hash)));$('project-restore').disabled=false});
$('project-restore').onclick=()=>projectWork(async owner=>{if(!projectArchive)return;const x=await api('/api/local/project/restore',projectArchive);if(owner!==token)return;$('project-result').textContent='Рабочая копия проверена: '+x.folder+' · '+x.files.length+' файлов';$('project-restore').disabled=true});

let editorOwner=null,editLoaded=null,editPreview=null,editStamp='',editBusy=false;
function clearEditor(){
 editLoaded=editPreview=null;$('edit-before').textContent='';$('edit-after').textContent='';$('edit-hash').textContent='';$('edit-text').value='';$('edit-text').disabled=$('edit-propose').disabled=$('edit-rollback').disabled=$('edit-export').disabled=true;$('edit-review').hidden=true;$('edit-apply').disabled=true;$('edit-current').textContent='';
}
async function renderEditor(allowed){
 const root=$('local-editor');root.hidden=!allowed;
 if(!allowed||editorOwner!==token){clearEditor();editStamp='';editorOwner=allowed?token:null}
 if(!allowed)return;
 const owner=token,x=await api('/api/local/editor');if(owner!==token)return;
 const stamp=JSON.stringify(x);if(stamp===editStamp)return;editStamp=stamp;
 const n=$('edit-name'),old=n.value;n.replaceChildren();for(const f of x.files)n.add(new Option(f.name+(f.revision?' · сохранён':' · новый'),f.name));if(x.names.includes(old))n.value=old;
 const p=$('edit-pending'),before=p.value;p.replaceChildren(new Option('Выбрать предложение',''));for(const q of x.proposals)p.add(new Option(q.name+' / '+q.kind+' / '+q.state,q.id));if([...p.options].some(o=>o.value===before))p.value=before;
}
async function editWork(fn){
 if(editBusy||$('local-editor').hidden)return;editBusy=true;const owner=token;
 try{await fn(owner)}catch(e){if(owner===token)$('edit-result').textContent=e.message}
 finally{editBusy=false;await refresh()}
}
function showProposal(p){
 editPreview=p;$('edit-review').hidden=false;$('edit-before').textContent=p.before===null?'(файл ещё не создан)':p.before;$('edit-after').textContent=p.after;$('edit-hash').textContent=p.name+' / '+p.kind+' · исходный SHA-256: '+(p.oldHash||'нет')+' · новый SHA-256: '+p.newHash+' · '+p.state;
 $('edit-apply').disabled=p.state!=='pending';$('edit-reconcile').hidden=p.state!=='dispatched';$('edit-pending').value=p.id;
}
$('edit-name').onchange=clearEditor;
$('edit-load').onclick=()=>editWork(async owner=>{
 const name=$('edit-name').value,x=await api('/api/local/editor/view',{name});if(owner!==token||name!==$('edit-name').value)return;
 clearEditor();editLoaded=x;$('edit-current').textContent=x.revision?'Текущая версия: '+x.hash:'Новый файл';$('edit-text').value=x.text??'';$('edit-text').disabled=$('edit-propose').disabled=false;$('edit-export').disabled=!x.revision;
 const h=$('edit-history');h.replaceChildren(new Option('Выбрать версию',''));for(const v of x.history)if(v.id!==x.revision)h.add(new Option(new Date(v.created).toLocaleString()+' · '+v.hash.slice(0,12),v.id));$('edit-rollback').disabled=h.options.length===1;
});
$('edit-export').onclick=()=>editWork(async owner=>{if(!editLoaded?.revision)return;const x=await api('/api/local/editor/export',{name:editLoaded.name,revision:editLoaded.revision});if(owner===token)$('edit-result').textContent='Экспорт проверен: '+x.relative+' · '+x.hash});
$('edit-propose').onclick=()=>editWork(async owner=>{if(!editLoaded)return;const p=await api('/api/local/editor/propose',{name:editLoaded.name,expected:editLoaded.revision,text:$('edit-text').value});if(owner===token)showProposal(p)});
$('edit-rollback').onclick=()=>editWork(async owner=>{if(!editLoaded||!$('edit-history').value)return;const p=await api('/api/local/editor/propose',{name:editLoaded.name,expected:editLoaded.revision,rollbackTo:$('edit-history').value});if(owner===token)showProposal(p)});
$('edit-preview').onclick=()=>editWork(async owner=>{const id=$('edit-pending').value;if(!id)return;const p=await api('/api/local/editor/preview',{id});if(owner===token)showProposal(p)});
async function commitEdit(owner,reconcile){
 if(!editPreview)return;const p=editPreview;$('edit-apply').disabled=true;
 const x=await api('/api/local/editor/'+(reconcile?'reconcile':'apply'),{id:p.id,hash:p.newHash});if(owner!==token)return;
 clearEditor();$('edit-result').textContent='Сохранена версия '+x.revision+'; откройте файл заново.';
}
$('edit-apply').onclick=()=>editWork(owner=>commitEdit(owner,false));
$('edit-reconcile').onclick=()=>editWork(owner=>commitEdit(owner,true));
let workspaceStamp='',workspacePending=false;const workspaceRequests=new Map();
function filterWorkspaces(){
 const value=$('workspace-filter').value;
 for(const row of $('tasks').querySelectorAll('article[data-workspace]'))row.hidden=!!value&&row.dataset.workspace!==value
}
$('workspace-filter').onchange=filterWorkspaces;
async function renderWorkspaces(allowed){
 const root=$('local-workspaces');root.hidden=!allowed;
 if(!allowed){workspaceStamp='';$('workspace-list').replaceChildren();$('workspace-filter').value='';return}
 const owner=token,data=await api('/api/local/workspaces');if(owner!==token)return;
 const stamp=JSON.stringify(data.items);if(stamp===workspaceStamp)return;workspaceStamp=stamp;
 const area=$('workspace-list'),sel=$('workspace-filter'),old=sel.value;area.replaceChildren();sel.replaceChildren(new Option('Все задачи',''));
 for(const p of data.items){
  sel.add(new Option(p.label,p.id));
  const box=node('article','');box.className='task';
  box.append(node('strong',p.label),node('p',p.names.join(' · ')),node('small','Очередь: '+p.queued+' · Активные: '+p.active));
  const b=node('button','Проверить файлы');b.dataset.workspaceId=p.id;
  b.onclick=async()=>{if(workspacePending)return;workspacePending=true;b.disabled=true;
   // Reuse the same request ID on a retry after an unknown outcome.
   const id=workspaceRequests.get(p.id)||Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');workspaceRequests.set(p.id,id);
   try{const x=await api('/api/local/workspaces/inventory',{id:p.id,requestId:id});if(owner===token){$('workspace-result').textContent='Задача зарегистрирована: '+x.id;workspaceRequests.delete(p.id)}}
   catch(e){if(owner===token)$('workspace-result').textContent='Результат не подтверждён: '+e.message}
   finally{workspacePending=false;b.disabled=false;await refresh()}
  };box.append(b);area.append(box)
 }
 if([...sel.options].some(o=>o.value===old))sel.value=old;
}
function downloadReceipt(t){
 const b=new Blob([JSON.stringify({taskId:t.id,workspace:t.workspace,receipt:t.receipt},null,2)],{type:'application/json'}),url=URL.createObjectURL(b),a=node('a','');a.href=url;a.download='receipt-'+t.id+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)
}
let backupPending=false,backupStamp='';
async function renderBackups(allowed){
 const root=$('backups');root.hidden=!allowed;
 $('backup-create').disabled=!allowed||backupPending;
 if(!allowed){backupStamp='';$('backup-list').replaceChildren();$('backup-result').textContent='';return}
 const owner=token,data=await api('/api/local/backups');if(owner!==token)return;
 $('backup-create').disabled=data.busy||backupPending;
 const stamp=JSON.stringify(data.items);if(stamp===backupStamp)return;backupStamp=stamp;
 const list=$('backup-list');list.replaceChildren();
 for(const x of data.items){
  const row=node('p',x.id+' · '+(x.status==='recorded'?x.tasks+' задач / '+x.receipts+' подтверждений · '+Math.ceil(x.bytes/1024)+' КиБ':'Незавершённая копия'));
  row.className='task';if(x.sha256)row.append(node('small',' SHA-256: '+x.sha256));list.append(row)
 }
 if(!data.items.length)list.append(node('p','Копий пока нет.'));
}
$('backup-create').onclick=async()=>{
 if(backupPending||$('backup-create').disabled)return;
 const owner=token;backupPending=true;$('backup-create').disabled=true;$('backup-result').textContent='Создаётся снимок…';
 try{const x=await api('/api/local/backups',{});if(token===owner)$('backup-result').textContent='Проверена копия '+x.id+' · '+x.tasks+' задач.'}
 catch(e){if(token===owner)$('backup-result').textContent='Копия не подтверждена: '+e.message}
 finally{backupPending=false;await refresh()}
};
async function refresh(){
 if(!token||busy)return;busy=true;
 try{
  const {tasks,enabled,stopping,health,catalog,readOnly=false,workPlansEnabled=false,clientPlanProposalsEnabled=false,localBackupEnabled=false,localWorkspacesEnabled=false,localEditorEnabled=false,projectVersionsEnabled=false}=await api('/api/tasks');renderLearning(await api('/api/learning'),tasks,readOnly);await renderProfessional(readOnly);document.querySelectorAll('[data-kind],#resume,#stop').forEach(b=>{b.disabled=readOnly||!!b.dataset.kind&&!catalog.includes(b.dataset.kind);if(b.dataset.kind)b.hidden=b.disabled});
  await renderProject(!readOnly&&projectVersionsEnabled);
  await renderEditor(!readOnly&&localEditorEnabled);
  await renderWorkspaces(!readOnly&&localWorkspacesEnabled);
  await renderBackups(!readOnly&&localBackupEnabled);
  await renderPlans(!readOnly&&workPlansEnabled);
  await renderProposals(!readOnly&&workPlansEnabled&&clientPlanProposalsEnabled);
  $('summary').textContent='Активные: '+tasks.filter(t=>['running','cancel_requested','uncertain'].includes(t.state)).length+' · Очередь: '+tasks.filter(t=>t.state==='queued').length+' · Всего: '+tasks.length+(enabled?'':' · очередь приостановлена');
  $('health').textContent='Lease: '+health.ownerLease+' · Active owned: '+health.activeOwned+' · Review: '+health.reviewRequired+(stopping?' · Stopping':'');
  if(readOnly)$('health').textContent+=' | Read-only audit';
  const client=health.client;
  $('client-revoke').hidden=!client?.configured;
  $('client-revoke').disabled=!client?.configured||client.revoked;
  if(client?.configured)$('health').textContent+=' | AI client: '+(client.revoked?'revoked':'granted')+' | own tasks: '+client.owned;
  const a=health.admission;
  $('health').textContent+=' | RAM free: '+(a.freeMiB??'?')+' MiB | reserve: '+a.reserveMiB+' MiB | CPU: '+(a.cpuBusy===null?'?':a.cpuBusy.toFixed(1)+'%')+' | limit: '+a.limit+' | '+a.reason;
  const root=$('tasks'),opened=new Set([...root.querySelectorAll('details[open]')].map(e=>e.dataset.id));root.replaceChildren();
  for(const t of tasks){
   const item=node('article','');item.className='task';item.dataset.id=t.id;item.dataset.workspace=t.workspace;
   item.append(node('strong',titles[t.kind]||t.title),node('p',(labels[t.state]||t.state)+(t.needsReview?' · требуется сверка владельцем':'')),node('small','Ресурсы: '+t.resources.join(', ')+' · Workspace: '+t.workspace+' · Skill: '+(t.skill||'не назначен')));
   if(t.timing)item.append(node('small','Queue: '+(t.timing.queueMs??'?')+' ms | Claim to settlement: '+(t.timing.claimToSettlementMs??'?')+' ms | Cancel to settlement: '+(t.timing.cancelToSettlementMs??'?')+' ms'+(t.timing.settled?'':' (elapsed, not settled)')));
   if(t.waitReason)item.append(node('p','Wait: '+t.waitReason));
   if(t.receipt){item.append(node('small',JSON.stringify(t.receipt)));if(!readOnly&&localWorkspacesEnabled&&t.state==='succeeded'&&t.receipt.backend==='file-inventory'){const b=node('button','Скачать результат');b.dataset.receiptId=t.id;b.onclick=()=>downloadReceipt(t);item.append(b)}}
   if(t.result)item.append(node('p','Доказательство: '+t.result));
   if(!readOnly&&!t.needsReview&&['queued','running'].includes(t.state)){const b=node('button','Отменить');b.onclick=()=>act('/api/cancel',{id:t.id});item.append(b)}
   const d=node('details','');d.dataset.id=t.id;d.open=opened.has(t.id);d.append(node('summary','История · '+t.id));for(const e of t.history)d.append(node('p',new Date(e.at).toLocaleTimeString()+' — '+(labels[e.state]||e.state)+' '+e.note));item.append(d);root.append(item);
  }
  filterWorkspaces();
 }catch(e){msg(e.message);document.querySelectorAll('[data-kind],#resume,#stop,#client-revoke').forEach(b=>b.disabled=true);hidePlans();$('backups').hidden=true;$('backup-create').disabled=true;$('local-workspaces').hidden=true;$('local-editor').hidden=true;clearEditor();$('project-versions').hidden=true;clearProject()}finally{busy=false}
}
async function act(url,b){try{await api(url,b);msg('Запрос принят');await refresh()}catch(e){msg(e.message)}}
$('connect').onclick=()=>{hidePlans();$('plan-json').value='';token=$('code').value;$('code').value='';msg('');refresh()};
$('plan-submit').onclick=async()=>{try{const p=JSON.parse($('plan-json').value);await act('/api/plans',p)}catch(e){msg('Некорректный JSON-план')}};
$('client-revoke').onclick=()=>act('/api/client/revoke',{});
$('stop').onclick=()=>act('/api/stop',{});
$('resume').onclick=()=>act('/api/resume',{});
document.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>act('/api/tasks',{kind:b.dataset.kind}));
setInterval(refresh,500);
