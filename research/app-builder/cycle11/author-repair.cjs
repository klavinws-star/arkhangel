'use strict';
// Author-developed patch, NOT an independent model result. Original pinned files stay unchanged.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{createHash}=require('node:crypto'),{planEdits}=require('../app-builder/scripts/edit-plan.cjs'),{setup,run}=require('./runtime-harness.cjs');
const here=__dirname,sha=b=>createHash('sha256').update(b).digest('hex'),env=setup(process.argv[2],process.argv[3]);
const base=new Map(env.files.filter(f=>f.path.startsWith('source/')).map(f=>[f.path,fs.readFileSync(path.join(here,'upstream/p-queue',f.path))]));
const edits=[];
const lines=s=>s.split('\n');
function edit(p,a,b){assert.ok(base.has(p));edits.push({path:p,beforeSha256:sha(base.get(p)),search:lines(a),replace:lines(b)})}
const p='source/index.ts',q='source/priority-queue.ts',t='source/queue.ts';
edit(t,'\tdequeue: () => Element | undefined;','\tdequeue: () => Element | undefined;\n\t// Optional: legacy custom queues are still supported.\n\tremove?: (run: Element) => boolean;');
edit(q,'\tdequeue(): RunFunction | undefined {\n\t\tconst item = this.#queue.shift();\n\t\treturn item?.run;\n\t}',[
'\tdequeue(): RunFunction | undefined {','\t\tconst item = this.#queue.shift();','\t\treturn item?.run;','\t}','',
'\tremove(run: RunFunction): boolean {','\t\tconst index = this.#queue.findIndex(element => element.run === run);','\t\tif (index === -1) {','\t\t\treturn false;','\t\t}','\t\tthis.#queue.splice(index, 1);','\t\treturn true;','\t}'].join('\n'));
edit(p,"type EventName = 'active' | 'idle' | 'empty' | 'add' | 'next' | 'completed' | 'error';","type EventName = 'active' | 'idle' | 'empty' | 'add' | 'next' | 'completed' | 'error' | 'remove';");
edit(p,'\t#pending = 0;','\t#pending = 0;\n\n\treadonly #waitingAbortCleanups = new Map<RunFunction, () => void>();\n\n\t#cancelDrainScheduled = false;');
edit(p,[
'\tasync #throwOnAbort(signal: AbortSignal): Promise<never> {','\t\treturn new Promise((_resolve, reject) => {',"\t\t\tsignal.addEventListener('abort', () => {",'\t\t\t\treject(signal.reason);','\t\t\t}, {once: true});','\t\t});','\t}'].join('\n'),[
'\t#scheduleCancellationDrain(): void {','\t\tif (this.#cancelDrainScheduled) {','\t\t\treturn;','\t\t}','\t\tthis.#cancelDrainScheduled = true;','\t\tqueueMicrotask(() => {','\t\t\tthis.#cancelDrainScheduled = false;','\t\t\tthis.#processQueue();','\t\t});','\t}','',
'\tasync #raceWithAbort<T>(operation: T | PromiseLike<T>, signal: AbortSignal): Promise<T> {','\t\tlet onAbort!: () => void;','\t\tconst aborted = new Promise<never>((_resolve, reject) => {','\t\t\tonAbort = () => {','\t\t\t\treject(signal.reason);','\t\t\t};',"\t\t\tsignal.addEventListener('abort', onAbort, {once: true});",'\t\t\tif (signal.aborted) {','\t\t\t\tonAbort();','\t\t\t}','\t\t});','\t\ttry {','\t\t\treturn await Promise.race([aborted, operation]);','\t\t} finally {',"\t\t\tsignal.removeEventListener('abort', onAbort);",'\t\t}','\t}'].join('\n'));
edit(p,[
'\t\treturn new Promise((resolve, reject) => {','\t\t\tthis.#queue.enqueue(async () => {','\t\t\t\tthis.#pending++;','\t\t\t\tthis.#intervalCount++;'].join('\n'),[
'\t\tconst signal = options.signal;','\t\tsignal?.throwIfAborted();','',
'\t\treturn new Promise((resolve, reject) => {','\t\t\tlet waiting = true;','\t\t\tlet onWaitingAbort: (() => void) | undefined;','\t\t\tconst cleanupWaiting = () => {','\t\t\t\tif (signal && onWaitingAbort) {',"\t\t\t\t\tsignal.removeEventListener('abort', onWaitingAbort);",'\t\t\t\t\tonWaitingAbort = undefined;','\t\t\t\t}','\t\t\t\tthis.#waitingAbortCleanups.delete(run);','\t\t\t};','\t\t\tconst rejectWaiting = () => {','\t\t\t\twaiting = false;','\t\t\t\tcleanupWaiting();','\t\t\t\treject(signal!.reason);','\t\t\t\t// Defer scheduling until all listeners on a shared signal have run.','\t\t\t\tthis.#scheduleCancellationDrain();',"\t\t\t\tthis.emit('remove');","\t\t\t\tthis.emit('error', signal!.reason);",'\t\t\t};','\t\t\tconst run: RunFunction = async () => {','\t\t\t\twaiting = false;','\t\t\t\tcleanupWaiting();','\t\t\t\t// A signal may abort synchronously during the active event.','\t\t\t\tif (signal?.aborted) {','\t\t\t\t\trejectWaiting();','\t\t\t\t\treturn;','\t\t\t\t}','\t\t\t\tthis.#pending++;','\t\t\t\tthis.#intervalCount++;'].join('\n'));
edit(p,'\t\t\t\t\tif (options.signal) {\n\t\t\t\t\t\toperation = Promise.race([operation, this.#throwOnAbort(options.signal)]);\n\t\t\t\t\t}','\t\t\t\t\tif (signal) {\n\t\t\t\t\t\toperation = this.#raceWithAbort(operation, signal);\n\t\t\t\t\t}');
edit(p,[
'\t\t\t}, options);','',"\t\t\tthis.emit('add');",'','\t\t\tthis.#tryToStartAnother();'].join('\n'),[
'\t\t\t};','\t\t\tthis.#queue.enqueue(run, options);','\t\t\tif (signal && this.#queue.remove) {','\t\t\t\tonWaitingAbort = () => {','\t\t\t\t\tif (waiting && this.#queue.remove?.(run)) {','\t\t\t\t\t\trejectWaiting();','\t\t\t\t\t}','\t\t\t\t};','\t\t\t\tthis.#waitingAbortCleanups.set(run, cleanupWaiting);',"\t\t\t\tsignal.addEventListener('abort', onWaitingAbort, {once: true});",'\t\t\t\tif (signal.aborted) {','\t\t\t\t\tonWaitingAbort();','\t\t\t\t}','\t\t\t}','',"\t\t\tthis.emit('add');",'','\t\t\tthis.#tryToStartAnother();'].join('\n'));
edit(p,'\tclear(): void {\n\t\tthis.#queue = new this.#queueClass();\n\t}','\tclear(): void {\n\t\tfor (const cleanup of this.#waitingAbortCleanups.values()) {\n\t\t\tcleanup();\n\t\t}\n\t\tthis.#queue = new this.#queueClass();\n\t}');
edit(p,"\t\tawait this.#onEvent('next', () => this.#queue.size < limit);","\t\tawait this.#onEvent(['next', 'remove'], () => this.#queue.size < limit);");
edit(p,[
'\tasync #onEvent(event: EventName, filter?: () => boolean): Promise<void> {','\t\treturn new Promise(resolve => {','\t\t\tconst listener = () => {','\t\t\t\tif (filter && !filter()) {','\t\t\t\t\treturn;','\t\t\t\t}','', '\t\t\t\tthis.off(event, listener);','\t\t\t\tresolve();','\t\t\t};','','\t\t\tthis.on(event, listener);','\t\t});','\t}'].join('\n'),[
'\tasync #onEvent(event: EventName | EventName[], filter?: () => boolean): Promise<void> {','\t\tconst events = Array.isArray(event) ? event : [event];','\t\treturn new Promise(resolve => {','\t\t\tconst listener = () => {','\t\t\t\tif (filter && !filter()) {','\t\t\t\t\treturn;','\t\t\t\t}','', '\t\t\t\tfor (const name of events) {','\t\t\t\t\tthis.off(name, listener);','\t\t\t\t}','\t\t\t\tresolve();','\t\t\t};','','\t\t\tfor (const name of events) {','\t\t\t\tthis.on(name, listener);','\t\t\t}','\t\t});','\t}'].join('\n'));
const outputs=planEdits(base,edits);
const plan={notice:'Author-engineered follow-up after usage limit; not part of independent model comparison. No upstream change.',edits,outputs:outputs.map(({bytes,...p})=>p)};
fs.writeFileSync(path.join(here,'evidence/author-patch.json'),JSON.stringify(plan,null,2)+'\n');
const result=run(env,'author-v1',outputs,true);
fs.writeFileSync(path.join(here,'evidence/author-executed.json'),JSON.stringify({patchSha256:sha(fs.readFileSync(path.join(here,'evidence/author-patch.json'))),lockSha256:env.lockSha256,...result},null,2)+'\n');
console.log(JSON.stringify(result));
