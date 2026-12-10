import java.nio.file.*;import java.util.*;import com.google.gson.Gson;
import net.minecraft.client.renderer.texture.atlas.*;import net.minecraft.client.resources.language.ClientLanguage;import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.packs.*;import net.minecraft.server.packs.repository.PackSource;import net.minecraft.server.packs.resources.*;import net.minecraft.network.chat.Component;
public class AtlasProbe{
 static PathPackResources pack(String id,Path p){return new PathPackResources(new PackLocationInfo(id,Component.literal(id),PackSource.DEFAULT,Optional.empty()),p);}
 static void check(boolean b){if(!b)throw new AssertionError();}
 public static void main(String[] args)throws Exception{int n=0;var out=new LinkedHashMap<String,Object>();
 try(var rm=new MultiPackResourceManager(PackType.CLIENT_RESOURCES,List.of(pack("low",Path.of(args[0])),pack("high",Path.of(args[1]))))){
 var list=SpriteSourceList.load(rm,ResourceLocation.parse("lab:blocks")).list(rm);var seen=new TreeMap<String,String>();
 // Deliberately skip first missing-sprite supplier; record actual resource lookup without GPU or NativeImage.
 SpriteResourceLoader observer=(id,res,ctor)->{seen.put(id.toString(),res.sourcePackId());return null;};
 for(int i=1;i<list.size();i++)list.get(i).apply(observer);
 check("high".equals(seen.get("lab:renamed")));n++;
 check("high".equals(seen.get("lab:dir/b")));n++;
 check(!seen.containsKey("lab:dir/a"));n++;
 check(seen.size()==2);n++;
 var lang=ClientLanguage.loadFrom(rm,List.of("en_us"),false);check(lang.getOrDefault("lab.a","").equals("New"));n++;check(lang.getOrDefault("lab.b","").equals("B"));n++;check(!lang.has("lab.nonexistent"));n++;
 out.put("spriteSources",seen);out.put("language",Map.of("lab.a",lang.getOrDefault("lab.a",""),"lab.b",lang.getOrDefault("lab.b","")));}
 out.put("assertions",n);out.put("scope","native SpriteSourceList and ClientLanguage, explicit two-pack stack, no decoding/stitching/GPU");System.out.println("RESULT "+new Gson().toJson(out));
 }
}