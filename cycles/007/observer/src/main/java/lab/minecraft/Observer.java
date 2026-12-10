package lab.minecraft;
import java.nio.file.*;import java.util.*;import java.io.*;import java.security.*;
import com.google.gson.*;import com.mojang.serialization.JsonOps;
import net.minecraft.resources.*;import net.minecraft.core.registries.Registries;import net.minecraft.world.level.levelgen.structure.pools.StructureTemplatePool;
import net.neoforged.fml.common.Mod;import net.neoforged.neoforge.common.NeoForge;import net.neoforged.neoforge.event.server.ServerStartedEvent;
@Mod("mclabobserver")
public class Observer {
 public Observer(){NeoForge.EVENT_BUS.addListener(this::capture);}
 private void capture(ServerStartedEvent e){
  String dest=System.getProperty("mclab.observer.output");if(dest==null)return;
  try{var s=e.getServer();var rm=s.getResourceManager();var out=new LinkedHashMap<String,Object>();
   out.put("packOrder",rm.listPacks().map(p->p.packId()).toList());
   var regs=new TreeMap<String,Integer>();s.registryAccess().registries().forEach(r->regs.put(r.key().location().toString(),r.value().size()));out.put("registryCounts",regs);
   var pool=s.registryAccess().registryOrThrow(Registries.TEMPLATE_POOL);out.put("poolIds",pool.keySet().stream().map(Object::toString).sorted().toList());
   var stacks=new TreeMap<String,Object>();for(String prefix:List.of("worldgen/structure","worldgen/structure_set","worldgen/template_pool","worldgen/processor_list","structure","recipe","tags/item","loot_table"))for(var id:rm.listResources(prefix,r->r.getPath().endsWith(".json")||r.getPath().endsWith(".nbt")).keySet()){
    var candidates=new ArrayList<Map<String,Object>>();for(var res:rm.getResourceStack(id)){try(var in=res.open()){byte[] raw=in.readNBytes(1048577);if(raw.length>1048576){candidates.add(Map.of("pack",res.sourcePackId(),"skipped","size"));continue;}candidates.add(Map.of("pack",res.sourcePackId(),"sha256",HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(raw))));}}
    stacks.put(id.toString(),Map.of("winner",rm.getResource(id).orElseThrow().sourcePackId(),"stack",candidates));
   }out.put("resourceStacks",stacks);
   var probes=new TreeMap<String,String>();for(int weight:new int[]{150,151,5000,5001}){String json="{\"fallback\":\"minecraft:empty\",\"elements\":[{\"weight\":"+weight+",\"element\":{\"element_type\":\"minecraft:empty_pool_element\"}}]}";var r=StructureTemplatePool.DIRECT_CODEC.parse(RegistryOps.create(JsonOps.INSTANCE,s.registryAccess()),JsonParser.parseString(json));probes.put(""+weight,r.result().isPresent()?"accepted":r.error().map(x->x.message()).orElse("unknown"));}out.put("weightCodec",probes);
   var f=Path.of(dest).toAbsolutePath();Files.writeString(f,new GsonBuilder().setPrettyPrinting().create().toJson(out),StandardOpenOption.CREATE_NEW);
  }catch(Exception ex){throw new IllegalStateException("Lab observer capture failed",ex);}
 }
}
