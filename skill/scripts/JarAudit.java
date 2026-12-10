import java.io.*;
import java.nio.file.*;
import java.security.*;
import java.util.*;
import java.util.jar.*;
import java.util.zip.*;
import com.electronwill.nightconfig.core.UnmodifiableConfig;
import com.electronwill.nightconfig.toml.TomlParser;
import org.apache.maven.artifact.versioning.*;
import com.google.gson.*;

public class JarAudit {
 static final Gson G=new GsonBuilder().setPrettyPrinting().disableHtmlEscaping().create();
 static final int LIMIT=32*1024*1024;
 record Mod(String id,String version,String jar,boolean nested){}
 record Dep(String owner,String id,String type,String range,String side,String jar,boolean nested){}
 record Finding(String level,String code,String owner,String target,String range,String detail){}
 List<Mod> mods=new ArrayList<>(); List<Dep> deps=new ArrayList<>(); List<Finding> findings=new ArrayList<>(); List<Map<String,Object>> inventory=new ArrayList<>();
 String side; JarAudit(String side){this.side=side;}
 static byte[] limited(InputStream in,int max)throws IOException{byte[] b=in.readNBytes(max+1);if(b.length>max)throw new IOException("entry exceeds limit");return b;}
 static String str(UnmodifiableConfig c,String k,String fallback){Object v=c.get(k);return v==null?fallback:String.valueOf(v);}
 static List<UnmodifiableConfig> rows(UnmodifiableConfig c,String k){Object v=c.get(k);if(v==null)return List.of();if(!(v instanceof List<?> l))throw new IllegalArgumentException("Expected list "+k);return l.stream().map(x->(UnmodifiableConfig)x).toList();}
 static String hash(Path p)throws Exception{MessageDigest d=MessageDigest.getInstance("SHA-256");try(InputStream in=Files.newInputStream(p)){byte[] b=new byte[65536];int n;while((n=in.read(b))!=-1)d.update(b,0,n);}return HexFormat.of().formatHex(d.digest());}
 void issue(String level,String code,String owner,String target,String range,String detail){findings.add(new Finding(level,code,owner,target,range,detail));}
 void parse(byte[] meta,Manifest manifest,String jar,boolean nested)throws Exception{
  UnmodifiableConfig c=new TomlParser().parse(new ByteArrayInputStream(meta));
  for(var m:rows(c,"mods")){
   String id=str(m,"modId",""),v=str(m,"version","1");
   if(id.isBlank())throw new IllegalArgumentException("Missing modId");
   if(v.equals("${file.jarVersion}")){v=manifest==null?"":Objects.toString(manifest.getMainAttributes().getValue("Implementation-Version"),"");}
   mods.add(new Mod(id,v,jar,nested));
   Object ds=c.get(List.of("dependencies",id));
   if(ds==null)continue;
   if(!(ds instanceof List<?> list))throw new IllegalArgumentException("Expected dependencies list "+id);
   for(Object x:list){var d=(UnmodifiableConfig)x;String type=str(d,"type","");if(type.isBlank()){Object mandatory=d.get("mandatory");type=mandatory instanceof Boolean b?(b?"required":"optional"):"required";}
    deps.add(new Dep(id,str(d,"modId",""),type.toLowerCase(Locale.ROOT),str(d,"versionRange",""),str(d,"side","BOTH").toUpperCase(Locale.ROOT),jar,nested));}
  }
 }
 void nested(byte[] raw,String name)throws Exception{
  byte[] meta=null, mf=null;try(var in=new ZipInputStream(new ByteArrayInputStream(raw))){ZipEntry e;int count=0;while((e=in.getNextEntry())!=null){if(++count>20000)throw new IOException("nested entry count");if(e.getName().equals("META-INF/neoforge.mods.toml"))meta=limited(in,1024*1024);if(e.getName().equalsIgnoreCase("META-INF/MANIFEST.MF"))mf=limited(in,1024*1024);}}
  if(meta!=null)parse(meta,mf==null?null:new Manifest(new ByteArrayInputStream(mf)),name,true);
 }
 void scan(Path p){
  String name=p.getFileName().toString();Map<String,Object> info=new LinkedHashMap<>();info.put("jar",name);inventory.add(info);
  try(JarFile z=new JarFile(p.toFile(),false)){info.put("sha256",hash(p));var e=z.getJarEntry("META-INF/neoforge.mods.toml");
   if(e!=null){info.put("kind","neoforge");try(var in=z.getInputStream(e)){parse(limited(in,1024*1024),z.getManifest(),name,false);}}
   else{String kind=z.getJarEntry("META-INF/mods.toml")!=null?"forge-metadata":z.getJarEntry("fabric.mod.json")!=null?"fabric-metadata":"no-neoforge-metadata";info.put("kind",kind);issue("review","non_neo_metadata",name,"","",kind);}
   var jj=z.getJarEntry("META-INF/jarjar/metadata.json");if(jj!=null){JsonObject o;try(var in=z.getInputStream(jj)){o=JsonParser.parseString(new String(limited(in,1024*1024),java.nio.charset.StandardCharsets.UTF_8)).getAsJsonObject();}
    for(var item:o.getAsJsonArray("jars")){String path=item.getAsJsonObject().get("path").getAsString();var je=z.getJarEntry(path);if(je==null){issue("review","missing_nested_archive",name,path,"","declared JarJar path missing");continue;}try(var in=z.getInputStream(je)){nested(limited(in,LIMIT),name+"!"+path);}catch(Exception ex){issue("review","nested_unreadable",name,path,"",ex.toString());}}
   }
  }catch(Exception ex){info.put("error",ex.toString());issue("review","unreadable_jar",name,"","",ex.toString());}
 }
 static Boolean matches(String range,String v)throws Exception{
  if(range.isBlank()||range.equals("*"))return true;
  if(v.isBlank()||v.contains("${"))return null;
  if(!range.startsWith("[")&&!range.startsWith("("))return null;
  return VersionRange.createFromVersionSpec(range).containsVersion(new DefaultArtifactVersion(v));
 }
 void evaluate(){
  Map<String,List<Mod>> by=new HashMap<>();for(Mod m:mods)by.computeIfAbsent(m.id(),k->new ArrayList<>()).add(m);
  for(var e:by.entrySet()){long direct=e.getValue().stream().filter(m->!m.nested()).count();if(direct>1)issue("review","duplicate_direct_id",e.getKey(),e.getKey(),"",String.valueOf(e.getValue()));}
  for(Dep d:deps){
   if(d.nested()){issue("review","nested_dependency",d.owner(),d.id(),d.range(),"candidate not resolved by loader");continue;}
   if(!Set.of("CLIENT","SERVER","BOTH").contains(d.side())||!Set.of("required","optional","incompatible","discouraged").contains(d.type())||d.id().isBlank()){issue("review","unknown_contract",d.owner(),d.id(),d.range(),d.type()+"/"+d.side());continue;}
   if(!d.side().equals("BOTH")&&!d.side().equals(side))continue;
   List<Mod> providers=by.getOrDefault(d.id(),List.of()),direct=providers.stream().filter(m->!m.nested()).toList();
   if(direct.isEmpty()){
    if(!providers.isEmpty()){issue("review","nested_provider",d.owner(),d.id(),d.range(),"JarJar candidate; loader selection not modeled");}
    else if(d.type().equals("required"))issue("review","required_not_in_inventory",d.owner(),d.id(),d.range(),"not present in scanned metadata; not proof of loader failure");
    continue;
   }
   if(direct.size()!=1){issue("review","ambiguous_provider",d.owner(),d.id(),d.range(),"multiple direct providers");continue;}
   String v=direct.get(0).version();
   try{Boolean m=matches(d.range(),v);
    if(m==null)issue("review","unresolved_version",d.owner(),d.id(),d.range(),v);
    else if((d.type().equals("required")||d.type().equals("optional"))&&!m)issue("review","version_outside_range",d.owner(),d.id(),d.range(),v);
    else if(d.type().equals("incompatible")&&m)issue("review","declared_incompatible",d.owner(),d.id(),d.range(),v);
    else if(d.type().equals("discouraged")&&m)issue("warning","declared_discouraged",d.owner(),d.id(),d.range(),v);
   }catch(Exception ex){issue("review","invalid_range",d.owner(),d.id(),d.range(),ex.toString());}
  }
 }
 public static void main(String[] args)throws Exception{
  if(args.length!=4||!Set.of("CLIENT","SERVER").contains(args[3]))throw new IllegalArgumentException("mods-dir mc-version neoforge-version CLIENT|SERVER");
  JarAudit a=new JarAudit(args[3]);a.mods.add(new Mod("minecraft",args[1],"target argument",false));a.mods.add(new Mod("neoforge",args[2],"target argument",false));
  try(var paths=Files.list(Path.of(args[0]))){for(Path p:paths.filter(x->Files.isRegularFile(x)&&x.getFileName().toString().toLowerCase(Locale.ROOT).endsWith(".jar")).sorted().toList())a.scan(p);}
  a.evaluate();Map<String,Object> out=new LinkedHashMap<>();out.put("scope","static metadata only; target versions supplied; JarJar selection and loader/runtime not modeled");out.put("side",a.side);out.put("inventory",a.inventory);out.put("mods",a.mods);out.put("dependencies",a.deps);out.put("findings",a.findings);System.out.println(G.toJson(out));
 }
}
