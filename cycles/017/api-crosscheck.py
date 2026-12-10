from pathlib import Path
import subprocess,json,re,hashlib
r=Path(__file__).parent
cfg=json.loads((r/'../015/recipe-vanilla.json').read_text(encoding='utf8'))
maps=json.loads((r/'../015/scoped-mapping.json').read_text(encoding='utf8'))
base=Path(r'D:\MinecraftColony_1211\AI_Companion\gradle-cache\caches\neoformruntime')
mapped=base/'intermediate_results/rename_a150dee939e110bd0cdaab31cdefdf404a967c36_output.jar'
client=base/'artifacts/minecraft_1.21.1_client.jar'
if not client.is_file():client=Path(r'D:\MinecraftColony_1211\TLauncher\game\versions\1.21.1\1.21.1.jar')
java=Path(r'D:\MinecraftColony_1211\TLauncher\game\runtime\java-runtime-delta\windows\java-runtime-delta\bin\javap.exe')
def sha(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
assert sha(mapped)==cfg['renamedSHA256']
def methods(jar,owner):
 p=subprocess.run([str(java),'-J-Xmx96m','-J-XX:ActiveProcessorCount=1','-classpath',str(jar),'-s','-p',owner],capture_output=True,text=True,timeout=15)
 (r/(owner+'.javap.txt')).write_text(p.stdout+'\n'+p.stderr,encoding='utf8')
 assert p.returncode==0
 return set(re.findall(r'\b([\w$]+)\([^\n]*\)[^\n]*;\s*\n\s*descriptor: (\([^\n]*\)\S+)',p.stdout))
a=methods(client,'cuq');b=methods(mapped,'net.minecraft.world.item.ItemStack')
checks=[]
for x in maps['results']:
 m=x['x'];ob=m['officialName'];name=m['namedName'];d=m['descriptor']
 assert (ob,d) in a and (name,d) in b
 checks.append({'official':ob+d,'named':name+d,'confirmedBoth':True})
assert ('H','(Z)I') not in a and ('getCount','(Z)I') not in b
out={'scope':'actual javap on exact local obfuscated 1.21.1 client and pinned pre-patch named jar; only three primitive descriptor method pairs; no ProbeJS or new MCP execution','officialJarSHA256':sha(client),'mappedJarSHA256':sha(mapped),'checks':checks,'negativeWrongDescriptorRejected':True}
(r/'api-crosscheck.json').write_text(json.dumps(out,indent=2),encoding='utf8')
print(json.dumps(out))
