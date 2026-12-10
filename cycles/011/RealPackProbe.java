import java.nio.file.*;import java.util.*;import com.google.gson.Gson;
import net.minecraft.client.renderer.texture.atlas.SpriteSourceList;import net.minecraft.client.resources.language.ClientLanguage;import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.packs.*;import net.minecraft.server.packs.repository.PackSource;import net.minecraft.server.packs.resources.*;import net.minecraft.network.chat.Component;
public class RealPackProbe{
 static FilePackResources pack(String id,String f){return new FilePackResources(new PackLocationInfo(id,Component.literal(id),PackSource.DEFAULT,Optional.empty()),new FilePackResources.SharedZipFileAccess(Path.of(f).toFile()),"");}
 static void check(boolean b){if(!b)throw new AssertionError();}
 public static void main(String[] args)throws Exception{
 int n=0;var out=new LinkedHashMap<String,Object>();
 int baseline;
 try(var rm=new MultiPackResourceManager(PackType.CLIENT_RESOURCES,List.of(pack("vanilla",args[0])))){baseline=SpriteSourceList.load(rm,ResourceLocation.parse("minecraft:blocks")).list(rm).size();check(baseline>0);n++;}
 try(var rm=new MultiPackResourceManager(PackType.CLIENT_RESOURCES,List.of(pack("vanilla",args[0]),pack("stay_true",args[1])))){
 var id=ResourceLocation.parse("minecraft:textures/block/acacia_log.png");var stack=rm.getResourceStack(id);check(stack.size()==2);n++;check(rm.getResource(id).orElseThrow().sourcePackId().equals("stay_true"));n++;
 var sprites=SpriteSourceList.load(rm,ResourceLocation.parse("minecraft:blocks")).list(rm).size();check(sprites>=baseline);n++;
 var lang=ClientLanguage.loadFrom(rm,List.of("en_us"),false);check(lang.has("block.minecraft.oak_planks"));n++;
 var origins=new TreeMap<String,Integer>();for(var e:rm.listResources("textures/block",r->r.getPath().endsWith(".png")).entrySet())origins.merge(e.getValue().sourcePackId(),1,Integer::sum);
 check(origins.getOrDefault("stay_true",0)>0);n++;
 out.put("atlasSuppliersVanilla",baseline);out.put("atlasSuppliersWithStayTrue",sprites);out.put("blockTextureWinnerCounts",origins);out.put("acaciaStack",stack.stream().map(Resource::sourcePackId).toList());out.put("oakPlanksTranslation",lang.getOrDefault("block.minecraft.oak_planks",""));
 }out.put("assertions",n);out.put("scope","native ordered vanilla and Stay True ZIP resource manager, atlas supplier enumeration only, not decoding or baking");System.out.println("RESULT "+new Gson().toJson(out));
}
}