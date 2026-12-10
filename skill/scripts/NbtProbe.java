import java.nio.file.*;
import java.util.*;
import java.util.zip.*;
import com.google.gson.*;
import net.minecraft.nbt.*;
public class NbtProbe {
 public static void main(String[] args)throws Exception{
  var results=new ArrayList<Map<String,Object>>();
  for(int i=0;i<args.length;i+=2){
   try(var z=new ZipFile(args[i]);var in=z.getInputStream(z.getEntry(args[i+1]))){
    CompoundTag t=NbtIo.readCompressed(in,NbtAccounter.create(32L*1024*1024));
    var size=t.getList("size",3);var palette=t.getList("palette",10);var blocks=t.getList("blocks",10);
    var connectors=new ArrayList<Map<String,Object>>();int invalid=0;
    for(int k=0;k<blocks.size();k++){var b=blocks.getCompound(k);int state=b.getInt("state");if(state<0||state>=palette.size()){invalid++;continue;}if(!palette.getCompound(state).getString("Name").equals("minecraft:jigsaw"))continue;
     var n=b.getCompound("nbt");var pos=b.getList("pos",3);connectors.add(Map.of("name",n.getString("name"),"target",n.getString("target"),"pool",n.getString("pool"),"pos",List.of(pos.getInt(0),pos.getInt(1),pos.getInt(2))));}
    var row=new LinkedHashMap<String,Object>();row.put("file",Path.of(args[i]).getFileName().toString());row.put("entry",args[i+1]);row.put("dataVersion",t.getInt("DataVersion"));row.put("size",List.of(size.getInt(0),size.getInt(1),size.getInt(2)));row.put("palette",palette.size());row.put("blocks",blocks.size());row.put("invalidStateIndices",invalid);row.put("jigsaw",connectors);row.put("multiPalette",t.contains("palettes"));results.add(row);
   }
  }
  System.out.println("RESULT "+new Gson().toJson(results));
 }
}
