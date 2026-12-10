const fs=require('fs'),p='D:/MinecraftEngineeringLab/',f=p+'skill/scripts/JarAudit.java';
let s=fs.readFileSync(f,'utf8');
fs.copyFileSync(p+'cycles/002/jar-real.json',p+'cycles/002/jar-real-before-defaults.json');
for(const [a,b] of [['str(m,"version","")','str(m,"version","1")'],['(b?"required":"optional"):"unknown"','(b?"required":"optional"):"required"'],['if(range.isBlank())return true;','if(range.isBlank()||range.equals("*"))return true;']]){if(!s.includes(a))throw Error(a);s=s.replace(a,b);}
fs.writeFileSync(f,s);
const t=p+'cycles/002/test_jar_audit.py';let q=fs.readFileSync(t,'utf8');q=q.replace("('minecraft','required','[1.21.1]','BOTH')","('beta','required','*','BOTH'),('minecraft','required','[1.21.1]','BOTH')");q=q.replace("assert not any(x['target']=='minecraft' or x['target']=='neoforge' for x in f)","assert not any(x['target']=='minecraft' or x['target']=='neoforge' for x in f)\nassert not any(x['range']=='*' for x in f)");q=q.replace("'assertions':9","'assertions':10");fs.writeFileSync(t,q);
