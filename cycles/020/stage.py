from pathlib import Path
import json,hashlib,zipfile,shutil,urllib.request,subprocess,re,sys
c=Path(__file__).parent;r=c.parent.parent
def read(p):return json.loads(Path(p).read_text(encoding='utf-8-sig'))
def write(p,x):Path(p).write_text(json.dumps(x,ensure_ascii=False,indent=2),encoding='utf8')
def sha(p,alg='sha256'):
 with open(p,'rb') as f:return hashlib.file_digest(f,alg).hexdigest()
def copy_pin(src,dst,pin):
 assert sha(src)==pin,(src,'source mismatch')
 dst.parent.mkdir(parents=True,exist_ok=True)
 if dst.exists():assert sha(dst)==pin
 else:shutil.copyfile(src,dst)
 assert sha(dst)==pin
 return {'path':str(dst.relative_to(c)),'sha256':pin}
def get(url,cap):
 with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'MasteryLab/0.20'}),timeout=15) as f:
  b=f.read(cap+1);assert len(b)<=cap;return b
cfg=read(r/'cycles/014/packtest-resolve-config.json')
assert sha(cfg['java']['path'])==cfg['java']['sha256']
base=Path(r'D:\MinecraftColony_1211/AI_Companion/gradle-cache/caches/neoformruntime/artifacts')
manifest=read(base/'minecraft_1.21.1_version_manifest.json')
assert manifest['id']=='1.21.1'
server=base/'minecraft_1.21.1_server.jar'
assert sha(server,'sha1')==manifest['downloads']['server']['sha1'] and server.stat().st_size==manifest['downloads']['server']['size']
# Library copied once for both isolated profiles, no changes to source.
stage=c/'fabric-runtime';stage.mkdir(exist_ok=True)
libs=[]
for i,x in enumerate([cfg['loader'],*cfg['libs']]):
 libs.append(copy_pin(Path(x['path']),stage/'lib'/Path(x['path']).name,x['sha256']))
# Official intermediary mappings, check published SHA-1, reuse installed artifact if present.
url='https://maven.fabricmc.net/net/fabricmc/intermediary/1.21.1/intermediary-1.21.1.jar'
pin=get(url+'.sha1',200).decode().strip().split()[0];assert re.fullmatch('[a-f0-9]{40}',pin)
inter=stage/'lib/intermediary-1.21.1.jar'
installed=Path(r'D:\MinecraftColony_1211/TLauncher/game/libraries/net/fabricmc/intermediary/1.21.1/intermediary-1.21.1.jar')
if not inter.exists():
 if installed.is_file() and sha(installed,'sha1')==pin:shutil.copyfile(installed,inter)
 else:
  b=get(url,3000000);assert hashlib.sha1(b).hexdigest()==pin;inter.write_bytes(b)
assert sha(inter,'sha1')==pin
with zipfile.ZipFile(inter) as z:assert 'mappings/mappings.tiny' in z.namelist() and z.testzip() is None
libs.append({'path':str(inter.relative_to(c)),'sha256':sha(inter)})
profiles=[]
for kind in ['positive','negative']:
 d=stage/kind;d.mkdir(exist_ok=True)
 pins=[copy_pin(server,d/'server.jar',sha(server))]
 for x in cfg['mods']:pins.append(copy_pin(Path(x['path']),d/'mods'/x['name'],x['sha256']))
 test=r/'cycles/015/packtest-qualified'/f'{kind}.zip'
 pins.append(copy_pin(test,d/'world/datapacks'/f'{kind}.zip',sha(test)))
 props=d/'server.properties'
 if not props.exists():props.write_text('server-ip=127.0.0.1\nserver-port=25576\nonline-mode=true\nenable-rcon=false\nenable-query=false\nlevel-name=world\nlevel-seed=62020\nview-distance=5\nsimulation-distance=4\nmax-players=2\n',encoding='ascii')
 pins.append({'path':str(props.relative_to(c)),'sha256':sha(props)})
 profiles.append({'name':kind,'directory':str(d.relative_to(c)),'pins':pins,'eulaAccepted':False,'expectedTests':2 if kind=='positive' else 1,'expectedExit':0 if kind=='positive' else 1})
write(c/'fabric-stage.json',{'minecraft':'1.21.1','loader':'0.19.3','serverOfficialSHA1':manifest['downloads']['server']['sha1'],'intermediaryOfficialSHA1':pin,'java':cfg['java'],'libs':libs,'profiles':profiles,'scope':'staged real server files and previously qualified Harbor server-side mods; no game launch or acceptance of EULA'})
print('STAGED',len(libs),'libraries',len(cfg['mods']),'mods per profile',flush=True)
# Copy standalone sources, exact Gradle plugin version, no source decompile.
project=c/'wisp-mdg';project.mkdir(exist_ok=True)
if not (project/'src').exists():shutil.copytree(r/'cycles/018/wisp-mod/src',project/'src')
geo=Path(r'D:\MinecraftColony_1211/TLauncher/game/versions/Kingdoms1211-V11-WorldQA/mods/geckolib-neoforge-1.21.1-4.9.6.jar')
p=copy_pin(geo,project/'libs'/geo.name,read(r/'cycles/016/geo-native.json')['geckolibSHA256'])
(project/'settings.gradle').write_text("""pluginManagement { repositories { gradlePluginPortal(); maven { url = 'https://maven.neoforged.net/releases' } } }
rootProject.name = 'masterywisp'
""",encoding='utf8')
(project/'build.gradle').write_text("""plugins { id 'java-library'; id 'net.neoforged.moddev' version '2.0.147' }
group = 'lab.wisp'
version = '0.1.0'
java.toolchain.languageVersion = JavaLanguageVersion.of(21)
repositories { mavenCentral() }
dependencies { implementation files('libs/geckolib-neoforge-1.21.1-4.9.6.jar') }
neoForge {
 enable { version = '21.1.251'; disableRecompilation = true }
 runs {
  server { server(); gameDirectory = project.file('run-server'); programArgument '--nogui'; jvmArguments = ['-Xmx2G','-XX:ActiveProcessorCount=2'] }
  client { client(); gameDirectory = project.file('run-client'); jvmArguments = ['-Xmx3G','-XX:ActiveProcessorCount=2'] }
 }
 mods { masterywisp { sourceSet sourceSets.main } }
}
tasks.withType(JavaCompile).configureEach { options.encoding = 'UTF-8' }
""",encoding='utf8')
(project/'gradle.properties').write_text('org.gradle.jvmargs=-Xmx768m -XX:ActiveProcessorCount=2\norg.gradle.daemon=false\norg.gradle.workers.max=1\norg.gradle.java.installations.auto-download=false\n',encoding='ascii')
write(c/'wisp-mdg-stage.json',{'geckolib':p,'neoForge':'21.1.251','moddevgradle':'2.0.147','disableRecompilation':True,'scope':'official MDG project staged, build not yet run'})
print('MDG PROJECT STAGED',flush=True)
