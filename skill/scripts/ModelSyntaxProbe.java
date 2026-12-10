import java.nio.file.*;import java.util.*;import java.util.zip.*;import java.nio.charset.StandardCharsets;import com.google.gson.Gson;
import net.minecraft.client.renderer.block.model.BlockModel;
public class ModelSyntaxProbe{
 public static void main(String[] args)throws Exception{
 var out=new ArrayList<Map<String,Object>>();
 for(int i=1;i<args.length;i++){var n=args[i];var r=new LinkedHashMap<String,Object>();r.put("entry",n);try(var z=new ZipFile(args[0]);var in=z.getInputStream(z.getEntry(n))){byte[] b=in.readNBytes(1048577);if(b.length>1048576)throw new IllegalArgumentException("size");var m=BlockModel.fromString(new String(b,StandardCharsets.UTF_8));r.put("elementsBeforeParentResolution",m.getElements().size());r.put("status","accepted");}catch(Exception e){r.put("status","rejected");r.put("error",e.toString());}out.add(r);}
 System.out.println("RESULT "+new Gson().toJson(out));
 }
}