import java.io.*;
import java.nio.file.*;
import java.util.*;
import java.util.zip.*;
import java.util.function.*;
import net.neoforged.fml.loading.*;
import net.neoforged.neoforgespi.language.MavenVersionAdapter;
import net.neoforged.jarjar.selection.JarSelector;
import org.apache.maven.artifact.versioning.*;
import com.google.gson.*;
public class LoaderProbe {
 static Gson gson=new GsonBuilder().setPrettyPrinting().create();
 record Source(Path root,List<String> nested) {
   public String toString(){return root.getFileName()+ (nested.isEmpty()?"":"!"+String.join("!",nested));}
 }
 static byte[] readLimit(InputStream in,int max)throws IOException{byte[] b=in.readNBytes(max+1);if(b.length>max)throw new IOException("limit");return b;}
 static Optional<byte[]> entry(Source s,String name)throws IOException{
  if(s.nested().isEmpty()){try(var z=new ZipFile(s.root().toFile())){var e=z.getEntry(name);if(e==null)return Optional.empty();try(var in=z.getInputStream(e)){return Optional.of(readLimit(in,64*1024*1024));}}}
  Source parent=new Source(s.root(),s.nested().subList(0,s.nested().size()-1));
  var raw=entry(parent,s.nested().getLast());if(raw.isEmpty())return Optional.empty();
  try(var z=new ZipInputStream(new ByteArrayInputStream(raw.get()))){ZipEntry e;while((e=z.getNextEntry())!=null)if(e.getName().equals(name))return Optional.of(readLimit(z,64*1024*1024));}return Optional.empty();
 }
 static List<String> select(Path dir)throws Exception{
  List<Source> roots;try(var stream=Files.list(dir)){roots=stream.filter(x->x.toString().endsWith(".jar")).sorted().map(x->new Source(x,List.of())).toList();}
  List<Source> chosen=JarSelector.detectAndSelect(roots,(src,path)->{try{return entry(src,path.toString().replace('\\','/')).map(ByteArrayInputStream::new);}catch(IOException e){throw new UncheckedIOException(e);}},(src,path)->{try{String key=path.toString().replace('\\','/');if(src.nested().size()>=4)throw new IOException("nesting limit");if(entry(src,key).isEmpty())return Optional.empty();var chain=new ArrayList<>(src.nested());chain.add(key);return Optional.of(new Source(src.root(),List.copyOf(chain)));}catch(IOException e){throw new UncheckedIOException(e);}},Source::toString,failures->new IllegalStateException("JarJar resolution failed: "+failures));
  return chosen.stream().map(Source::toString).sorted().toList();
 }
 static void init(String mc,String neo)throws Exception {
  var field=FMLLoader.class.getDeclaredField("versionInfo");field.setAccessible(true);field.set(null,new VersionInfo(neo,"4.0.45",mc,"unused"));
 }
 static Map<String,Object> version(String id,String range,String actual){
  Map<String,Object> o=new LinkedHashMap<>();o.put("id",id);o.put("range",range);o.put("actual",actual);
  try{var r=MavenVersionAdapter.createFromVersionSpec(range);var v=new DefaultArtifactVersion(actual);o.put("rawMaven",r.containsVersion(v));o.put("fmlMatrix",VersionSupportMatrix.testVersionSupportMatrix(r,id,"mod",(i,x)->x.containsVersion(v)||actual.equals("0.0NONE")));}catch(Exception e){o.put("error",e.toString());}return o;
 }
 public static void main(String[] args)throws Exception{
  init("1.21.1","21.1.266");
  var out=new LinkedHashMap<String,Object>();
  out.put("scope","actual FML version adapter/matrix and JarJarSelector; simulated loader versionInfo, no game launch or top-level loader resolution");
  if(args[0].equals("versions")){
   var list=new ArrayList<Map<String,Object>>();
   for(String range:List.of("[1.21]","[1.21,1.21.1)","[1.21.2,)","[1.21.1]","1.21.1","*",">=1.21 <=1.21.1"))list.add(version("minecraft",range,"1.21.1"));
   list.add(version("neoforge","[21.0.166]","21.1.266"));list.add(version("other","[1.21]","1.21.1"));out.put("versions",list);
   }else if(args[0].equals("select"))out.put("selected",select(Path.of(args[1])));
  else if(args[0].equals("audit")){
   var prior=JsonParser.parseString(Files.readString(Path.of(args[1]))).getAsJsonObject();
   var selected=new HashSet<String>();for(var x:JsonParser.parseString(Files.readString(Path.of(args[2]))).getAsJsonObject().getAsJsonArray("selected"))selected.add(x.getAsString());
   var providers=new HashMap<String,List<JsonObject>>();
   for(var x:prior.getAsJsonArray("mods")){var m=x.getAsJsonObject();if(!m.get("nested").getAsBoolean()||selected.contains(m.get("jar").getAsString()))providers.computeIfAbsent(m.get("id").getAsString(),k->new ArrayList<>()).add(m);}
   var results=new ArrayList<Map<String,Object>>();var counts=new TreeMap<String,Integer>();String side=prior.get("side").getAsString();
   for(var x:prior.getAsJsonArray("dependencies")){var d=x.getAsJsonObject();String owner=d.get("owner").getAsString(),id=d.get("id").getAsString(),range=d.get("range").getAsString(),type=d.get("type").getAsString(),ds=d.get("side").getAsString();
    var row=new LinkedHashMap<String,Object>();row.put("owner",owner);row.put("id",id);row.put("range",range);row.put("type",type);row.put("source",d.get("jar").getAsString());
    String status;
    if(d.get("nested").getAsBoolean()&&!selected.contains(d.get("jar").getAsString()))status="unselected_nested";
    else if(!Set.of("BOTH",side).contains(ds))status="other_side_or_unknown";
    else if(!Set.of("required","optional","incompatible","discouraged").contains(type))status="unknown_type";
    else if(providers.getOrDefault(id,List.of()).isEmpty())status=type.equals("required")?"required_not_in_inventory":"absent_nonrequired";
    else if(providers.get(id).size()!=1)status="ambiguous_provider";
    else {
     var m=providers.get(id).get(0);String actual=m.get("version").getAsString();row.put("provider",m.get("jar").getAsString());row.put("actual",actual);
     if(actual.isBlank()||actual.contains("$"))status="unresolved_provider_version";
     else {var v=version(id,range.isBlank()?"*":range,actual);row.putAll(v);if(v.containsKey("error"))status="invalid_range";else {boolean match=(boolean)v.get("fmlMatrix");status=switch(type){case "incompatible"->match?"declared_incompatible":"satisfied";case "discouraged"->match?"declared_discouraged":"satisfied";default->!match?"outside_fml_range":((boolean)v.get("rawMaven")?"satisfied":"matrix_override");};}}
    }row.put("status",status);results.add(row);counts.merge(status,1,Integer::sum);
   }out.put("counts",counts);out.put("results",results);out.put("limitations","Uses earlier one-level TOML inventory, selected archives matched by path; no top-level deduplication, nested grandchildren metadata, loader language or runtime checks.");
  }
  else throw new IllegalArgumentException("versions|select");
  System.out.println(gson.toJson(out));
 }
}
