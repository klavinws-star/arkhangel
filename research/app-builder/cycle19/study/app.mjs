import {EditorState,Transaction} from '@codemirror/state';
import {EditorView,keymap,drawSelection} from '@codemirror/view';
import {history,historyField,historyKeymap,defaultKeymap,undo,redo,undoDepth,redoDepth} from '@codemirror/commands';
import {parseManuscript,publication,boundedEditor} from './core.mjs';
const $=id=>document.getElementById(id),D=globalThis.PRESS_DATA,seed=D.seed,K='polosa-local-v1',fields={history:historyField},canon=x=>JSON.parse(JSON.stringify(x));
let view,mode='proof',checkpoint=null,displaced=null,persistent=true,warning='';
function say(x){$('message').textContent=x}
const extensions=[history(),drawSelection(),EditorView.lineWrapping,EditorView.contentAttributes.of({'aria-label':'Текст рукописи'}),keymap.of([...historyKeymap,...defaultKeymap]),EditorState.transactionFilter.of(tr=>tr.newDoc.length>seed.maxChars?[]:tr),EditorView.updateListener.of(u=>{if(u.docChanged||u.selectionSet){refresh();persist()}}),EditorView.theme({'.cm-content':{fontFamily:'Georgia, serif',fontSize:'17px',lineHeight:'1.6'},'.cm-scroller':{fontFamily:'Georgia, serif'}})];
function serialize(s=view.state){return canon(s.toJSON(fields))}
function load(s){if(!boundedEditor(s,seed.maxChars))throw Error('Invalid editor snapshot');const st=EditorState.fromJSON(s,{extensions},fields);if(JSON.stringify(serialize(st))!==JSON.stringify(s))throw Error('Incompatible snapshot');return st}
function initial(){return EditorState.create({doc:seed.document,extensions})}
let state=initial();try{const raw=localStorage.getItem(K);if(raw){if(raw.length>2200000)throw Error('Oversized storage');const r=JSON.parse(raw);if(r.version!==1||!['proof','split'].includes(r.mode))throw Error('Invalid envelope');const current=load(r.current);if(r.checkpoint!==null)load(r.checkpoint);if(r.displaced!==null)load(r.displaced);state=current;mode=r.mode;checkpoint=r.checkpoint;displaced=r.displaced}}catch{warning='Сохранение недоступно или повреждено. Открыта исходная рукопись.';persistent=false}
function snapshot(){return {version:1,mode,current:serialize(),checkpoint,displaced}}
function persist(){try{const s=JSON.stringify(snapshot());if(s.length>2200000)throw Error('Storage limit');localStorage.setItem(K,s);persistent=true}catch{persistent=false}status()}
function status(){const same=checkpoint&&JSON.stringify(checkpoint)===JSON.stringify(serialize());$('status').textContent=!persistent?'Только текущая сессия':same?'Редакция зафиксирована':'Черновик сохранён локально';$('revision').textContent=checkpoint?'Есть контрольная редакция':'Нет контрольной редакции'}
function refresh(){if(!view)return;const doc=view.state.doc.toString(),m=parseManuscript(doc);$('headline').textContent=m.title||'Без заголовка';$('deck').textContent=m.deck||'Добавьте подзаголовок';$('body-copy').replaceChildren(...m.body.map(t=>{const p=document.createElement('p');p.textContent=t;return p}));$('count').textContent=doc.length+' / '+seed.maxChars+' знаков';$('undo').disabled=undoDepth(view.state)===0;$('redo').disabled=redoDepth(view.state)===0;$('restore').disabled=!checkpoint;$('recover').disabled=!displaced;$('checkpoint').disabled=!m.valid;$('export').disabled=!m.valid;status()}
function setMode(m){mode=m;$('workspace').className=m+'-mode';const w=$('workspace');if(m==='proof')w.append($('proof'),$('writing'));else w.append($('writing'),$('proof'));$('proof-mode').setAttribute('aria-pressed',String(m==='proof'));$('split-mode').setAttribute('aria-pressed',String(m==='split'));view.requestMeasure();persist()}
function install(s){view.setState(load(s));refresh();persist()}
view=new EditorView({state,parent:$('editor')});
view.scrollDOM.tabIndex=0;view.scrollDOM.setAttribute('role','region');view.scrollDOM.setAttribute('aria-label','Прокрутка рукописи');
$('image').src=D.image;const credit=$('credit'),a=document.createElement('a');a.href=seed.asset.source;a.textContent='Cleveland Museum of Art';a.target='_blank';a.rel='noopener noreferrer';credit.append(seed.asset.artist+' · '+seed.asset.title+' · ',a,' · CC0');
$('proof-mode').onclick=()=>setMode('proof');$('split-mode').onclick=()=>setMode('split');
$('undo').onclick=()=>{undo(view);view.focus()};$('redo').onclick=()=>{redo(view);view.focus()};
$('checkpoint').onclick=()=>{checkpoint=serialize();persist();refresh();say('Контрольная редакция зафиксирована.')};
$('restore').onclick=()=>{if(!checkpoint)return;const current=serialize();if(JSON.stringify(current)===JSON.stringify(checkpoint)){say('Вы уже на контрольной редакции.');return}displaced=current;install(checkpoint);say('Редакция восстановлена. Вытесненный черновик доступен отдельно.')};
$('recover').onclick=()=>{if(!displaced)return;const previous=serialize(),next=displaced;displaced=previous;install(next);say('Черновик возвращён. Предыдущее состояние сохранено в слоте восстановления.')};
$('export').onclick=()=>{const doc=view.state.doc.toString();try{const h=publication(doc,seed,D.image),url=URL.createObjectURL(new Blob([h],{type:'text/html;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='polosa-article.html';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);say('HTML публикации подготовлен.')}catch{say('Добавьте заголовок, подзаголовок и текст.')}};
setMode(mode);refresh();if(warning)say(warning);
