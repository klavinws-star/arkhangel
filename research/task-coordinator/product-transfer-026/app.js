'use strict';
const $=id=>document.getElementById(id);
const categories=['Природа','Места','Идеи','Другое'],MAX=200;
const mode=new URLSearchParams(location.search).get('view')==='chronicle'?'chronicle':'folio';
document.body.dataset.view=mode;
if(mode==='chronicle'){$('workspace').prepend($('ledger'));$('jump').href='#entry';$('jump').textContent='К записи ↓';}
let db,state=null,selected=null,editing=null,importPlan=null,writing=false,importSeq=0;
function element(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}
function text(value,max,required=false){return typeof value==='string'&&value.length<=max&&(!required||value.trim().length>0)}
function goodDate(x){return typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&x>='1900-01-01'&&x<='2099-12-31'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x}
function validNote(n){
 return n&&Object.getPrototypeOf(n)===Object.prototype&&Object.keys(n).sort().join()==='archived,body,category,date,demo,id,place,title'&&typeof n.id==='string'&&/^[a-zA-Z0-9-]{1,64}$/.test(n.id)&&goodDate(n.date)&&text(n.title,100,true)&&text(n.place,100)&&categories.includes(n.category)&&text(n.body,5000,true)&&typeof n.archived==='boolean'&&typeof n.demo==='boolean';
}
function validNotes(notes){return Array.isArray(notes)&&notes.length<=MAX&&notes.every(validNote)&&new Set(notes.map(n=>n.id)).size===notes.length}
function validState(s){return s&&Object.keys(s).sort().join()==='notes,revision'&&Number.isSafeInteger(s.revision)&&s.revision>=0&&s.revision<Number.MAX_SAFE_INTEGER&&validNotes(s.notes)}
function localDate(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function status(s){$('status').textContent=s}
function readyControls(on){for(const id of ['new','search','category','show-archive','export','import'])$(id).disabled=!on}
function txRead(){
 return new Promise((resolve,reject)=>{const tx=db.transaction('journal','readonly'),q=tx.objectStore('journal').get('main');tx.oncomplete=()=>validState(q.result)?resolve(q.result):reject(Error('Данные повреждены. Запись отключена.'));tx.onerror=tx.onabort=()=>reject(Error('Не удалось прочитать журнал.'))})
}
function openDatabase(seed){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('sled-field-journal-v1',1);
  req.onupgradeneeded=()=>{req.result.createObjectStore('journal').add({revision:0,notes:seed},'main')};
  req.onsuccess=()=>{db=req.result;db.onversionchange=()=>{db.close();readyControls(false);$('edit').disabled=$('archive').disabled=true;status('База обновлена в другой вкладке. Перезагрузите страницу.')};resolve()};
  req.onerror=()=>reject(Error('Хранилище браузера недоступно.'));
  req.onblocked=()=>reject(Error('Закройте другую вкладку журнала и обновите страницу.'));
 })
}
// IndexedDB serializes read-write transactions. Compare the observed revision
// inside the same transaction; never overwrite a stale draft or import plan.
function commit(revision,change){
 return new Promise((resolve,reject)=>{
  let result,reason='Не удалось сохранить. Черновик не удалён.';
  const tx=db.transaction('journal','readwrite'),store=tx.objectStore('journal'),req=store.get('main');
  req.onsuccess=()=>{try{const current=req.result;if(!validState(current))throw Error('Повреждённые данные: запись запрещена.');
    if(current.revision!==revision)throw Error('Журнал изменён в другой вкладке. Черновик сохранён в форме; закройте её и откройте запись заново.');
    const notes=change(structuredClone(current.notes));
    result={revision:current.revision+1,notes};if(!validState(result))throw Error('Некорректные данные или превышен лимит 200 записей.');
    store.put(result,'main');
   }catch(e){reason=e.message;tx.abort()}};
  tx.oncomplete=()=>resolve(result);tx.onerror=tx.onabort=()=>reject(Error(reason));
 })
}
function sortNotes(notes){return [...notes].sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id))}
function matches(n){const q=$('search').value.trim().toLocaleLowerCase('ru');return n.archived===$('show-archive').checked&&(!$('category').value||n.category===$('category').value)&&(!q||[n.title,n.place,n.body,n.category].some(x=>x.toLocaleLowerCase('ru').includes(q)))}
function visible(){return state?sortNotes(state.notes.filter(matches)):[]}
function formatDate(s,opt){return new Intl.DateTimeFormat('ru-RU',{timeZone:'UTC',...opt}).format(new Date(s+'T00:00:00Z'))}
function render(){
 if(!state)return;
 const notes=visible(),current=notes.find(n=>n.id===selected)||notes[0]||null;selected=current?.id||null;
 $('total').textContent=String(state.notes.length);$('shown').textContent=notes.length+' из '+state.notes.filter(n=>n.archived===$('show-archive').checked).length;
 const list=$('list'),oldFocus=document.activeElement?.dataset?.noteId;list.replaceChildren();
 for(const n of notes){const b=element('button',undefined,'note-row');b.type='button';b.dataset.noteId=n.id;b.setAttribute('aria-pressed',String(n.id===selected));b.setAttribute('aria-label',formatDate(n.date,{day:'numeric',month:'long',year:'numeric'})+' — '+n.title+' — '+n.category);
  const date=element('span'),title=element('span');date.append(element('span',n.date.slice(-2),'day'),element('span',formatDate(n.date,{month:'short'}).replace(/\.$/,'').toUpperCase(),'month'));
  title.append(element('span',n.title,'row-title'),element('span',n.place||n.category,'row-place'));b.append(date,title,element('span','↗','arrow'));
  b.onclick=()=>{selected=n.id;render();if(mode==='chronicle'||matchMedia('(max-width: 850px)').matches)$('entry').focus()};list.append(b)
 }
 if(!notes.length)list.append(element('p',$('show-archive').checked?'В архиве нет подходящих записей.':'Нет подходящих записей. Измените поиск или добавьте заметку.','empty'));
 if(oldFocus){const b=[...list.querySelectorAll('button')].find(x=>x.dataset.noteId===oldFocus);b?.focus({preventScroll:true})}
 const body=$('entry-body');body.replaceChildren();
 $('edit').disabled=$('archive').disabled=!current||writing;$('archive').textContent=current?.archived?'Вернуть из архива':'В архив';
 $('entry-kind').textContent=current?.demo?'ДЕМО-ЗАМЕТКА':current?'ЛИЧНАЯ ЗАПИСЬ':'ПУСТО';
 $('page-number').textContent=current?String(sortNotes(state.notes).findIndex(n=>n.id===current.id)+1).padStart(2,'0'):'—';
 if(!current){body.append(element('h2','Нет записей'),element('p','Выберите другую категорию или создайте новую запись.','empty'));return}
 const dt=element('time',formatDate(current.date,{day:'numeric',month:'long',year:'numeric'}),'entry-date');dt.dateTime=current.date;
 const meta=element('div',undefined,'entry-meta');meta.append(element('span',current.category,'tag'));if(current.place)meta.append(element('span',current.place));if(current.archived)meta.append(element('span','В архиве'));
 const prose=element('div',undefined,'prose');for(const p of current.body.split(/\n{2,}/))prose.append(element('p',p));
 body.append(dt,element('h2',current.title),meta,prose);
}
function pickNew(id,archived=false){$('search').value='';$('category').value='';$('show-archive').checked=archived;selected=id}
function openEditor(n){
 if(!state||writing)return;
 editing={id:n?.id||null,revision:state.revision,archived:n?.archived||false,demo:n?.demo||false};
 $('editor-heading').textContent=n?'Редактировать запись':'Новая запись';
 $('note-title').value=n?.title||'';$('note-date').value=n?.date||localDate();$('note-category').value=n?.category||'Природа';$('note-place').value=n?.place||'';$('note-body').value=n?.body||'';$('edit-error').textContent='';
 $('editor').showModal();$('note-title').focus()
}
function editorBusy(b){writing=b;$('save').disabled=b;$('cancel-edit').disabled=b}
$('editor').addEventListener('cancel',e=>{if(writing)e.preventDefault()});
$('cancel-edit').onclick=()=>$('editor').close();
$('new').onclick=()=>openEditor(null);
$('edit').onclick=()=>openEditor(state?.notes.find(n=>n.id===selected));
$('editor-form').onsubmit=async e=>{
 e.preventDefault();if(!editing||writing)return;
 const n={id:editing.id||crypto.randomUUID(),date:$('note-date').value,title:$('note-title').value.trim(),place:$('note-place').value.trim(),category:$('note-category').value,body:$('note-body').value.trim(),archived:editing.archived,demo:editing.demo};
 if(!validNote(n)){$('edit-error').textContent='Проверьте название, дату и текст наблюдения.';return}
 editorBusy(true);
 try{state=await commit(editing.revision,notes=>{if(editing.id){const i=notes.findIndex(x=>x.id===editing.id);if(i<0)throw Error('Запись больше недоступна.');notes[i]=n}else{if(notes.some(x=>x.id===n.id))throw Error('Повтор идентификатора.');notes.push(n)}return notes});
  pickNew(n.id,n.archived);$('editor').close();status('Запись сохранена.');
 }catch(err){$('edit-error').textContent=err.message;try{state=await txRead()}catch{}}
 finally{editorBusy(false);render()}
};
$('archive').onclick=async()=>{
 if(!state||!selected||writing)return;const id=selected,n=state.notes.find(x=>x.id===id);if(!n)return;
 writing=true;render();
 try{state=await commit(state.revision,notes=>notes.map(x=>x.id===id?{...x,archived:!x.archived}:x));status(n.archived?'Запись возвращена.':'Запись перемещена в архив.');}
 catch(e){status(e.message);try{state=await txRead()}catch{}}
 finally{writing=false;render()}
};
for(const id of ['search','category','show-archive'])$(id).addEventListener(id==='search'?'input':'change',render);
$('export').onclick=async()=>{
 try{const actual=await txRead(),data={format:'sled-journal',version:1,notes:sortNotes(actual.notes)};
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=element('a');a.href=url;a.download='sled-'+localDate()+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);status('Копия подготовлена к скачиванию.');
 }catch(e){status(e.message)}
};
$('import').onclick=()=>{importSeq++;importPlan=null;$('import-file').value='';$('import-preview').textContent='Выберите файл.';$('import-error').textContent='';$('apply-import').disabled=true;$('import-dialog').showModal()};
$('cancel-import').onclick=()=>{if(!writing)$('import-dialog').close()};
$('import-dialog').addEventListener('cancel',e=>{if(writing)e.preventDefault()});
$('import-dialog').addEventListener('close',()=>{importSeq++;importPlan=null});
function sameNote(a,b){return ['id','date','title','place','category','body','archived','demo'].every(k=>a[k]===b[k])}
$('import-file').onchange=async()=>{
 const seq=++importSeq;importPlan=null;$('apply-import').disabled=true;$('import-error').textContent='';$('import-preview').textContent='Проверяем файл…';
 try{const f=$('import-file').files[0];if(!f||f.size>8*1024*1024)throw Error('Выберите JSON-файл не более 8 МБ.');
  const d=JSON.parse(await f.text());if(!d||Object.keys(d).sort().join()!=='format,notes,version'||d.format!=='sled-journal'||d.version!==1||!validNotes(d.notes))throw Error('Неверный формат или повтор идентификаторов.');
  const current=await txRead(),additions=[];
  for(const n of d.notes){const prior=current.notes.find(x=>x.id===n.id);if(prior&&!sameNote(prior,n))throw Error('Конфликт идентификаторов: существующая запись отличается. Ничего не изменено.');if(!prior)additions.push(n)}
  if(current.notes.length+additions.length>MAX)throw Error('Импорт превышает лимит 200 записей.');
  if(seq!==importSeq||!$('import-dialog').open)return;
  importPlan={revision:current.revision,additions};$('import-preview').textContent='Новых записей: '+additions.length+'. Совпадающих: '+(d.notes.length-additions.length)+'.';$('apply-import').disabled=!additions.length;
 }catch(e){if(seq===importSeq&&$('import-dialog').open){$('import-preview').textContent='Импорт не применён.';$('import-error').textContent=e instanceof SyntaxError?'Неверный JSON.':e.message}}
};
$('apply-import').onclick=async()=>{
 if(!importPlan||writing)return;writing=true;$('apply-import').disabled=$('cancel-import').disabled=$('import-file').disabled=true;
 try{const p=importPlan;state=await commit(p.revision,notes=>notes.concat(p.additions));$('import-dialog').close();status('Добавлено записей: '+p.additions.length+'.');render()}
 catch(e){$('import-error').textContent=e.message;importPlan=null;$('import-preview').textContent='Выберите файл заново.'}
 finally{writing=false;$('cancel-import').disabled=$('import-file').disabled=false;$('apply-import').disabled=true;render()}
};
(async()=>{try{
 const res=await fetch('/seed.json');if(!res.ok)throw Error('Не удалось загрузить демонстрационные записи.');
 const seed=await res.json();if(!validNotes(seed))throw Error('Ошибка начальных данных.');
 await openDatabase(seed);state=await txRead();readyControls(true);status('Локальное хранение · '+state.notes.filter(n=>n.demo).length+' демонстрационных записей');render();
}catch(e){status(e.message);readyControls(false);$('entry-body').replaceChildren(element('h2','Журнал недоступен'),element('p','Данные не изменены. Обновите страницу или проверьте настройки браузера.'));}})();