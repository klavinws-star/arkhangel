from pathlib import Path
import shutil
root=Path(__file__).parent
p=root/'map';e=root/'evidence';e.mkdir(exist_ok=True)
for name in ['index.html','app.js','style.css']:
    shutil.copyfile(p/name,e/('before-'+name))
def edit(name,changes):
    f=p/name;s=f.read_bytes().decode('utf-8')
    for a,b in changes:
        if s.count(a)!=1:raise ValueError((name,a,s.count(a)))
        s=s.replace(a,b)
    f.write_bytes(s.encode('utf-8'))
edit('index.html',[
('<button id="reset">Общий вид</button></div></div>','<button id="reset">Общий вид</button></div><div class="pan" aria-label="Перемещение карты"><button id="left" aria-label="Сдвиг влево">←</button><button id="up" aria-label="Сдвиг вверх">↑</button><button id="down" aria-label="Сдвиг вниз">↓</button><button id="right" aria-label="Сдвиг вправо">→</button></div></div>'),
('<g id="markers"></g></g><text','</g><g id="markers"></g><text'),
('<ol id="stops"></ol><p id="status"','<ol id="stops"></ol><p id="trailPath" class="trailPath"></p><p id="status"'),
('Учебная схема · не для навигации','Учебная схема · не для навигации')])
edit('app.js',[
('fill:k===0?col:"none",stroke:"#718e72"','fill:k===0?col:k===3?"#a1b493":k===6?"#91a685":"none",stroke:"#718e72"'),
('function changeZoom(d){zoom=Math.max(1,Math.min(3,Math.round((zoom+d)*100)/100));view()}','function changeZoom(d){zoom=Math.max(1,Math.min(3,Math.round((zoom+d)*100)/100));view();if(document.activeElement?.disabled)$("reset").focus()}'),
('$("map").onkeydown=e=>','for(const [id,x,y] of [["left",40,0],["right",-40,0],["up",0,40],["down",0,-40]])$(id).onclick=()=>{tx+=x;ty+=y;view()};$("map").onkeydown=e=>'),
('drag={x:e.clientX','$("map").focus({preventScroll:true});drag={x:e.clientX'),
('const n=svg("text",{x:19,y:-14,fill:"#203d34",stroke:"#f3edcf","stroke-width":3,"paint-order":"stroke","font-size":15,"font-weight":650});n.textContent=s.name;g.append(c,label,n);','const loc={A:[20,24,"start"],B:[0,-24,"middle"],C:[0,-24,"middle"],D:[0,-24,"middle"],E:[-20,28,"end"],F:[-20,-18,"end"]}[s.id];const attrs={x:loc[0],y:loc[1],"text-anchor":loc[2],"font-size":15,"font-weight":650,"class":"stationName"};const halo=svg("text",{...attrs,fill:"#f8f3e5",stroke:"#f8f3e5","stroke-width":4,"stroke-linejoin":"round"}),n=svg("text",{...attrs,fill:"#203d34"});halo.textContent=n.textContent=s.name;g.append(c,label,halo,n);'),
('$("count").textContent=state.stops.length+" / 6";','$("count").textContent=state.stops.length+" / 6";$("trailPath").textContent=r&&r.path.length?"По тропам: "+r.path.join(" → "):"Маршрут пока не задан.";'),
('$("minus").disabled=zoom===1;$("plus").disabled=zoom===3','$("minus").disabled=zoom===1;$("plus").disabled=zoom===3;for(const id of ["left","right","up","down"])$(id).disabled=zoom===1')])
f=p/'style.css';f.write_bytes(f.read_bytes()+b'\n'+'''.pan{display:flex;gap:4px}.pan button{min-width:36px;min-height:36px;padding:4px 8px}.trailPath{color:#456359;font-size:12px;letter-spacing:.3px;margin:12px 0 0}.mapbar .pan{margin-left:auto}.mapbar .zoom{margin-left:auto}.stationName{pointer-events:none}@media(max-width:540px){.mapbar .pan{margin-left:0}.mapbar .zoom{margin-left:0}.mapbar{gap:6px}.pan button{min-width:44px;min-height:44px}.stationName{display:none}#markers circle{r:20px}#markers text:not(.stationName){font-size:20px}.mapfoot{font-size:11px}}'''.encode('utf-8')+b'\n')
