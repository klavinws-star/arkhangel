import java.nio.file.*;import java.util.*;import java.util.zip.*;import javax.imageio.ImageIO;import com.google.gson.Gson;import net.minecraft.client.renderer.block.model.BlockModel;
public class CreativeProbe{
 public static void main(String[] args)throws Exception{
  var a=BlockModel.fromString(Files.readString(Path.of(args[0])));var b=BlockModel.fromString(Files.readString(Path.of(args[1])));
  if(a.getElements().size()!=2||b.getElements().size()!=2)throw new AssertionError("elements");
  if(!a.getMaterial("seal").texture().toString().equals("emberwatch:item/field_seal")||!b.getMaterial("seal").texture().toString().equals("emberwatch:item/field_seal"))throw new AssertionError("material");
  var img=ImageIO.read(Path.of(args[2]).toFile());if(img==null||img.getWidth()!=32||img.getHeight()!=32)throw new AssertionError("png");
  try(var z=new ZipFile(args[3])){var m=BlockModel.fromString(new String(z.getInputStream(z.getEntry("assets/minecraft/models/item/paper.json")).readAllBytes(),java.nio.charset.StandardCharsets.UTF_8));if(m.getOverrides().size()!=1)throw new AssertionError("override");}
  System.out.println("RESULT "+new Gson().toJson(Map.of("assertions",4,"elements",2,"texture","32x32","scope","cached mapped Minecraft native BlockModel parser plus Java PNG decoding; no model baking, GPU or game registry")));
 }
}