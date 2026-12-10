from pathlib import Path
import sys,hashlib,json,zipfile,subprocess,re,copy,dataclasses,importlib.util
r=Path(__file__).parent.parent.parent;c=Path(__file__).parent
def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def write(p,x):p.write_text(json.dumps(x,ensure_ascii=False,indent=2),encoding='utf8')
def sha(p):
 with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
pins=read(c/'external-sources.json')
row=next(x for x in pins if x['repo']=='Maddest-Lad/Minecraft-Tools')
entry=next(x for x in row['files'] if x['path'].endswith('inspect_jars.py'))
tool=c/'upstream/Maddest-Lad--Minecraft-Tools'/entry['path'];assert sha(tool)==entry['sha256']
# Reviewed complete 9669-byte source: stdlib ZIP metadata only, no networking/exec/extraction.
fixture=c/'metadata-fixture';fixture.mkdir(exist_ok=True)
w=read(r/'cycles/018/wisp-content.json');jar=Path(w['jar']);assert sha(jar)==w['sha256']
a=fixture/'fabric-a.jar';b=fixture/'fabric-b.jar';bad=fixture/'malformed.jar'
for p in (a,b):
 with zipfile.ZipFile(p,'w') as z:z.writestr('fabric.mod.json',json.dumps({'schemaVersion':1,'id':'lab_fixture','version':'1.0.0','environment':'client','depends':{'minecraft':'1.21.1'},'jars':[{'file':'nested.jar'}]}))
with zipfile.ZipFile(bad,'w') as z:z.writestr('fabric.mod.json','{broken')
p=subprocess.run([sys.executable,'-I',str(tool),str(jar),str(a),str(b),str(bad),'--hash'],capture_output=True,encoding='utf8',timeout=15)
(c/'jar-inspector-stdout.json').write_text(p.stdout,encoding='utf8');(c/'jar-inspector-stderr.txt').write_text(p.stderr,encoding='utf8')
out=json.loads(p.stdout);assert p.returncode==2
assert out['jars'][0]['mods'][0]['id']=='masterywisp' and out['jars'][0]['mods'][0]['loader']=='neoforge'
assert out['jars'][0]['mods'][0]['version']=='0.1.0' and out['jars'][0]['sha512']==hashlib.sha512(jar.read_bytes()).hexdigest()
assert out['jars'][1]['mods'][0]['side']=='client' and out['jars'][1]['nested_jars']
assert out['duplicate_mod_ids']==[{'id':'lab_fixture','jar_indices':[1,2]}]
assert out['jars'][3]['status']=='error' and out['jars'][3]['errors']
write(c/'jar-inspector-results.json',{'exit':p.returncode,'scope':'actual reviewed read-only external tool on own candidate and 3 synthetic JARs, detects metadata/side/hash/nested declarations/duplicate IDs/malformed metadata; no compatibility or nested resolution','checks':6,'sourcePin':entry,'noRedistribution':True})
# Use exact native BakedOverride comparison by reflection, no rendering or game bootstrap.
src=c/'OverridePredicateProbe.java'
src.write_text('''import java.lang.reflect.*;import java.util.*;
public class OverridePredicateProbe{
 public static void main(String[] args)throws Exception{
 Class<?> pm=Class.forName("net.minecraft.client.renderer.block.model.ItemOverrides$PropertyMatcher");
 Class<?> bo=Class.forName("net.minecraft.client.renderer.block.model.ItemOverrides$BakedOverride");
 Constructor<?> mc=pm.getDeclaredConstructor(int.class,float.class);mc.setAccessible(true);
 Constructor<?> bc=Arrays.stream(bo.getDeclaredConstructors()).filter(x->x.getParameterCount()==2&&x.getParameterTypes()[0].isArray()).findFirst().orElseThrow();bc.setAccessible(true);
 Method test=Arrays.stream(bo.getDeclaredMethods()).filter(x->x.getReturnType()==boolean.class&&Arrays.equals(x.getParameterTypes(),new Class[]{float[].class})).findFirst().orElseThrow();test.setAccessible(true);
 Object lo=make(pm,mc,bc,13013),hi=make(pm,mc,bc,13014);
 for(int n:new int[]{0,13012,13013,13014,13015,20000}){
  boolean l=(boolean)test.invoke(lo,(Object)new float[]{n}),h=(boolean)test.invoke(hi,(Object)new float[]{n});
  if(l!=(n>=13013)||h!=(n>=13014)||((l&&!h)!=(n==13013)))throw new AssertionError(n);
  System.out.println("PASS "+n+" lower="+l+" upper="+h);
 }
 }
 static Object make(Class<?> pm,Constructor<?> mc,Constructor<?> bc,float f)throws Exception{Object a=Array.newInstance(pm,1);Array.set(a,0,mc.newInstance(0,f));return bc.newInstance(a,null);}
}''',encoding='utf8')
cfg=read(r/'cycles/010/native-classpath-pins.json');prior=read(r/'cycles/015/recipe-vanilla.json')
base=Path(r'D:\MinecraftColony_1211/AI_Companion/gradle-cache/caches/neoformruntime/intermediate_results')
mapped=base/'rename_a150dee939e110bd0cdaab31cdefdf404a967c36_output.jar';res=base/'stripClient_2d7e78755d8b28f5d42c07f6d2b44b7f333acb44_resourcesOutput.jar'
assert sha(mapped)==prior['renamedSHA256'] and sha(res)==prior['resourcesSHA256']
mem=subprocess.run(['powershell.exe','-NoProfile','-Command','(Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory'],capture_output=True,text=True,timeout=12);ram=int(mem.stdout.strip()) if mem.stdout.strip().isdigit() else 0
native={'scope':'native private BakedOverride predicate via reflection; no renderer/model baking','freeKiB':ram}
if ram>=4194304:
 assert sha(cfg['java'])==cfg['javaSHA256']
 for x in cfg['classpath']:assert sha(x['path'])==x['sha256']
 cp=';'.join([str(mapped),str(res)]+[x['path'] for x in cfg['classpath'] if 'merged.jar' not in x['path']])
 p=subprocess.run([cfg['java'],'-Xmx192m','-XX:ActiveProcessorCount=1','-cp',cp,str(src)],capture_output=True,encoding='utf8',errors='replace',timeout=25)
 log=p.stdout+'\n'+p.stderr;(c/'native-overrides.log').write_text(log,encoding='utf8')
 native.update(exit=p.returncode,passes=[x for x in p.stdout.splitlines() if x.startswith('PASS ')],tail=log[-2500:])
else:native['skipped']='low RAM'
write(c/'native-overrides.json',native);print('NATIVE',json.dumps(native,ensure_ascii=True),flush=True)
# Review actual independent pack SNBT samples using same already-vetted parser.
sys.dont_write_bytecode=True;u=r/'cycles/018/upstream/Zatho-Volkith--ftb-universal-questbook/tools';sys.path.insert(0,str(u))
import snbt,validate
validate.REPO_ROOT=r
# Explicitly mark thematic extras optional without changing stable IDs.
chapter=c/'harbor-chapter/harbor_life.snbt';before=chapter.read_bytes();data=snbt.loads(before.decode())
for i in [2,4,5,6]:data['quests'][i]['optional']=True
chapter.write_text(snbt.dumps(data),encoding='utf8')
rep=validate.Report();m=validate.LoadedModule(0x71,'harbor-life',{},chapter.parent,chapter_number=2,chapters={chapter:snbt.loads(chapter.read_text(encoding='utf8'))})
for f in [validate.check_dependencies,validate.check_task_types,validate.check_layout,validate.check_text_formatting]:f([m],rep)
assert not rep.findings
q=read(c/'harbor-quest-results.json');(c/'harbor-chapter-before-optional.snbt').write_bytes(before);q.update(chapterSHA256=sha(chapter),previousChapterSHA256=hashlib.sha256(before).hexdigest(),explicitOptional=4,refinedCleanFindings=[]);write(c/'harbor-quest-results.json',q)
pack=next(x for x in pins if x['repo']=='cyork95/arcane-frontiers')
packrows=[]
for f in pack['files']:
 if not f['path'].endswith('.snbt'):continue
 path=c/'upstream/cyork95--arcane-frontiers'/f['path'];assert sha(path)==f['sha256']
 try:
  d=snbt.loads(path.read_text(encoding='utf8'));qs=d.get('quests',[]);types={}
  for quest in qs:
   for task in quest.get('tasks',[]):types[task.get('type','item')]=types.get(task.get('type','item'),0)+1
  packrows.append({'file':path.name,'quests':len(qs),'taskTypes':types,'roots':sum(not x.get('dependencies') for x in qs),'optional':sum(bool(x.get('optional')) for x in qs),'titleSamples':[str(x.get('title',''))[:100] for x in qs[:6]]})
 except Exception as e:packrows.append({'file':path.name,'parseError':str(e)})
write(c/'pack-study.json',packrows)
print('PACK',json.dumps(packrows,ensure_ascii=True),flush=True)
# Concrete source API findings, without running unknown code.
import ast
details=[]
for row in pins:
 for entry in row['files']:
  if entry['path'].endswith('.py'):
   f=c/'upstream'/row['repo'].replace('/','--')/entry['path'];assert sha(f)==entry['sha256'];tree=ast.parse(f.read_text(encoding='utf8'))
   details.append({'repo':row['repo'],'path':entry['path'],'functions':[x.name for x in tree.body if isinstance(x,(ast.FunctionDef,ast.AsyncFunctionDef,ast.ClassDef))][:40]})
write(c/'source-api-index.json',details)
print('TOOL',json.dumps(read(c/'jar-inspector-results.json'),ensure_ascii=True),flush=True)
