import java.nio.file.*;import java.util.*;import java.util.zip.*;import java.io.*;import com.google.gson.*;
import net.minecraft.nbt.*;import net.minecraft.util.GsonHelper;import net.minecraft.server.packs.*;import net.minecraft.server.packs.repository.PackSource;import net.minecraft.server.packs.resources.*;import net.minecraft.resources.ResourceLocation;import net.minecraft.network.chat.Component;
public class ResourceProbe{
 static PathPackResources pack(String id,Path p){return new PathPackResources(new PackLocationInfo(id,Component.literal(id),PackSource.DEFAULT,Optional.empty()),p);}
 static void check(boolean b){if(!b)throw new AssertionError();}
 public static void main(String[] args)throws Exception{
 var out=new LinkedHashMap<String,Object>();
 if(args[0].equals("overlay")){
 var id=ResourceLocation.parse("lab:worldgen/template_pool/test.json");
 try(var m=new MultiPackResourceManager(PackType.SERVER_DATA,List.of(pack("low",Path.of(args[1])),pack("high",Path.of(args[2]))))){
 check(m.getResource(id).orElseThrow().sourcePackId().equals("high"));check(m.getResourceStack(id).size()==2);check(m.listResources("worldgen/template_pool",x->true).get(id).sourcePackId().equals("high"));}
 try(var m=new MultiPackResourceManager(PackType.SERVER_DATA,List.of(pack("high",Path.of(args[2])),pack("low",Path.of(args[1]))))){check(m.getResource(id).orElseThrow().sourcePackId().equals("low"));}
 out.put("assertions",4);
 }else if(args[0].equals("parse")){
 var list=new ArrayList<Map<String,Object>>();
 for(int i=1;i<args.length;i+=2){try(var z=new ZipFile(args[i]);var in=z.getInputStream(z.getEntry(args[i+1]))){String s=new String(in.readNBytes(1024*1024),java.nio.charset.StandardCharsets.UTF_8);var r=new LinkedHashMap<String,Object>();r.put("entry",args[i+1]);r.put("jar",Path.of(args[i]).getFileName().toString());for(boolean lenient:new boolean[]{false,true})try{GsonHelper.parse(s,lenient);r.put(lenient?"lenient":"strict","accepted");}catch(Exception e){r.put(lenient?"lenient":"strict",e.getClass().getSimpleName());}list.add(r);}}
 out.put("results",list);
 }else if(args[0].equals("packs")){
 var t=NbtIo.readCompressed(Path.of(args[1]),NbtAccounter.create(32L*1024*1024));var packs=t.getCompound("Data").getCompound("DataPacks");out.put("enabled",packs.getList("Enabled",8).stream().map(x->x.getAsString()).toList());out.put("disabled",packs.getList("Disabled",8).stream().map(x->x.getAsString()).toList());
 }else throw new IllegalArgumentException();
 System.out.println("RESULT "+new Gson().toJson(out));
}
}