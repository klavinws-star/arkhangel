'use strict';
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{launch}=require('../paint-skill/v02/session.cjs');
(async()=>{let b;try{b=await launch();const p=await b.newPage({viewport:{width:690,height:180}});await p.goto(pathToFileURL(path.join(__dirname,'thumbnails.html')).href);A.equal(await p.locator('svg').count(),3);await p.screenshot({path:path.join(__dirname,'thumbnails.png')})}finally{if(b)await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
