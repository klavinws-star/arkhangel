'use strict';
const path=require('node:path'),assert=require('node:assert/strict'),{createRequire}=require('node:module'),{Rejected}=require('./store.cjs');
function editorValidator(assets){
 const load=createRequire(path.join(assets,'package.json')),{EditorState}=load('@codemirror/state'),{history,historyField}=load('@codemirror/commands');
 return value=>{
  try{
   assert.ok(value.history&&Array.isArray(value.history.done)&&Array.isArray(value.history.undone)&&value.history.done.length+value.history.undone.length<=1000);
   assert.ok(Array.isArray(value.selection.ranges)&&value.selection.ranges.length>=1&&value.selection.ranges.length<=100&&Number.isSafeInteger(value.selection.main)&&value.selection.main>=0&&value.selection.main<value.selection.ranges.length);
   for(const r of value.selection.ranges)assert.ok(Number.isSafeInteger(r.anchor)&&Number.isSafeInteger(r.head)&&r.anchor>=0&&r.head>=0&&r.anchor<=value.doc.length&&r.head<=value.doc.length);
   const fields={history:historyField},state=EditorState.fromJSON(value,{extensions:[history()]},fields);
   assert.deepEqual(JSON.parse(JSON.stringify(state.toJSON(fields))),value);
  }catch{throw new Rejected(400,'Invalid or incompatible CodeMirror history/selection')}
 };
}
module.exports={editorValidator};
