'use strict';
const nodes={
chat:['QA / ОГРАНИЧЕННЫЙ НАБОР','Плагин ChatGPT','Проверены запрос статуса устройства и получение результата. Полный набор инструментов личного Desktop в публичный QA пока не перенесён.'],
relay:['QA / ИЗОЛИРОВАННЫЕ ТЕСТЫ','Сервер связи','OAuth, привязка устройства и маршрутизация запросов. Изоляция владельцев и повторный отзыв проверены в изолированных тестах; полный серверный код не опубликован.'],
desktop:['РАБОЧИЙ ЛОКАЛЬНЫЙ ПРОТОТИП','Windows Desktop','Личный MCP 0.4.1 отвечает на запросы. Панель, мастер привязки и MSI 0.3.6-QA относятся к интеграционному контуру; чистая установка ещё требует проверки.'],
local:['ЛИЧНЫЙ DESKTOP','Локальные инструменты','Файлы, PowerShell, приложения, процессы, экран и ввод. Доступ определяется владельцем. Эти возможности не считаются подтверждёнными для публичного QA.']
};
const demos={
file:['LOCAL DESKTOP','Создай временный файл, прочитай и удали его.',['created: true','readVerified: true','bytes: 36','temporaryFileRemoved: true'],'Результаты реального теста локального PowerShell от 2 декабря. Это воспроизведение, а не новый вызов.'],
status:['QA / DEVICE STATUS','Проверь, отвечает ли привязанное устройство.',['state: completed','result:','  online: true'],'Ответ QA зафиксирован в отчёте. Идентификаторы устройства и задания не публикуются.'],
upgrade:['QA / UPDATE','Проверь сохранение привязки после обновления.',['0.3.5 → 0.3.6','Windows Installer: exit 0','existing binding: retained','device status: online'],'Обезличенное резюме отчёта от 2 декабря. Первая установка на чистой Windows и перезагрузка не проверялись этим прогоном.']
};
const id=x=>document.getElementById(x);
function activate(selector,key,value){document.querySelectorAll(selector).forEach(b=>{const on=b.dataset[key]===value;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});}
document.querySelectorAll('[data-node]').forEach(b=>b.addEventListener('click',()=>{const key=b.dataset.node;activate('[data-node]','node',key);const n=nodes[key];id('node-status').textContent=n[0];id('node-title').textContent=n[1];id('node-copy').textContent=n[2];}));
let current='file',timer=null;
function showDemo(key,animated=false){clearInterval(timer);current=key;activate('[data-demo]','demo',key);const d=demos[key];id('demo-label').textContent=d[0];id('demo-prompt').textContent=d[1];id('demo-note').textContent=d[3];const output=id('demo-output');if(!animated||matchMedia('(prefers-reduced-motion: reduce)').matches){output.textContent=d[2].join('\n');return;}output.textContent='';let i=0;timer=setInterval(()=>{output.textContent=d[2].slice(0,++i).join('\n');if(i>=d[2].length)clearInterval(timer);},260);}
document.querySelectorAll('[data-demo]').forEach(b=>b.addEventListener('click',()=>showDemo(b.dataset.demo,true)));id('replay').addEventListener('click',()=>showDemo(current,true));
