import java.nio.file.*;
import java.util.*;
import com.google.gson.*;
import cpw.mods.jarhandling.SecureJar;
import net.neoforged.fml.loading.UniqueModListBuilder;
import net.neoforged.fml.loading.moddiscovery.*;
import net.neoforged.neoforgespi.locating.*;
public class UniqueProbe{
 public static void main(String[] args)throws Exception{
  var jars=new ArrayList<SecureJar>();var files=new ArrayList<ModFile>();
  try{
   for(String arg:args){var j=SecureJar.from(Path.of(arg));jars.add(j);files.add(new ModFile(j,ModFileParser::modsTomlParser,IModFile.Type.MOD,ModFileDiscoveryAttributes.DEFAULT));}
   var chosen=new UniqueModListBuilder(files).buildUniqueList();
   var result=new ArrayList<Map<String,Object>>();
   for(var f:chosen.modFiles())result.add(Map.of("file",f.getFileName(),"mods",f.getModInfos().stream().map(m->Map.of("id",m.getModId(),"version",m.getVersion().toString())).toList()));
   System.out.println("RESULT "+new Gson().toJson(result));
  }finally{for(var j:jars)j.close();}
 }
}
