import fs from 'node:fs';import {createHash} from 'node:crypto';
export const AXE_VERSION='4.10.3';
export const AXE_SHA256='880970c081707360e64f34cea25ff91892f5bc95675b0776925b9709dd8a68bb';
export async function auditPage(page,enginePath){
 // Caller supplies an already authorized Playwright page and explicit locally reviewed engine.
 // No network access, package installation, browser launch, or permissions granted by this module.
 if(createHash('sha256').update(fs.readFileSync(enginePath)).digest('hex')!==AXE_SHA256)throw Error('axe engine hash mismatch');
 await page.addScriptTag({path:enginePath});
 const r=await page.evaluate(async()=>{if(globalThis.axe?.version!=='4.10.3')throw Error('axe version mismatch');const v=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});return {engine:v.testEngine,violations:v.violations,incomplete:v.incomplete,passes:v.passes.map(x=>({id:x.id,nodes:x.nodes.length})),inapplicable:v.inapplicable.map(x=>x.id)}});
 return {...r,automaticApproval:false,scope:'selected rule tags; incomplete requires review; no WCAG conformance claim'};
}
