import java.nio.file.*;import java.util.*;import java.util.zip.*;import java.io.*;import com.google.gson.*;
import net.minecraft.server.packs.*;import net.minecraft.server.packs.repository.PackSource;import net.minecraft.server.packs.resources.*;import net.minecraft.resources.ResourceLocation;import net.minecraft.network.chat.Component;
public class PackFilterProbe {
 static PathPackResources pack(String id,Path p){return new PathPackResources(new PackLocationInfo(id,Component.literal(id),PackSource.DEFAULT,Optional.empty()),p);}
 static void check(boolean b){if(!b)throw new AssertionError();}
 public static void main(String[] args)throws Exception{var out=new LinkedHashMap<String,Object>();
 if(args[0].equals("filter")){var id=ResourceLocation.parse("lab:worldgen/template_pool/test.json");try(var m=new MultiPackResourceManager(PackType.SERVER_DATA,List.of(pack("low",Path.of(args[1])),pack("filter",Path.of(args[2]))))){check(m.getResource(id).isEmpty());check(m.getResourceStack(id).isEmpty());check(!m.listResources("worldgen/template_pool",x->true).containsKey(id));}out.put("assertions",3);}
 else {var rows=new ArrayList<Map<String,Object>>();for(int i=1;i<args.length;i+=2){try(var z=new ZipFile(args[i]);var in=z.getInputStream(z.getEntry(args[i+1]));var rd=new InputStreamReader(in,java.nio.charset.StandardCharsets.UTF_8)){var r=new LinkedHashMap<String,Object>();r.put("entry",args[i+1]);r.put("jar",Path.of(args[i]).getFileName().toString());try{JsonParser.parseReader(rd);r.put("syntax","accepted");}catch(Exception e){r.put("syntax",e.getClass().getSimpleName());}rows.add(r);}}out.put("results",rows);}
 System.out.println("RESULT "+new Gson().toJson(out));}
}