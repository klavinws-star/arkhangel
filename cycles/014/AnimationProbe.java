import com.google.gson.*;
import java.util.*;
import java.util.zip.*;
import java.io.*;
import javax.imageio.ImageIO;
import net.minecraft.client.resources.metadata.animation.AnimationMetadataSection;
public class AnimationProbe {
 public static void main(String[] args) throws Exception {
  try (var z=new ZipFile(args[0])) {
   String n="assets/emberwatch/textures/item/field_seal.png";
   var im=ImageIO.read(z.getInputStream(z.getEntry(n)));
   var meta=JsonParser.parseReader(new InputStreamReader(z.getInputStream(z.getEntry(n+".mcmeta")))).getAsJsonObject().getAsJsonObject("animation");
   var a=AnimationMetadataSection.SERIALIZER.fromJson(meta);
   var size=a.calculateFrameSize(im.getWidth(),im.getHeight());
   var frames=new ArrayList<String>(); a.forEachFrame((index,time)->frames.add(index+":"+time));
   if(im.getWidth()!=32 || im.getHeight()!=128 || !frames.equals(List.of("0:8","1:8","2:8","3:8")) || !a.isInterpolatedFrames())throw new AssertionError(frames);
   if(im.getRGB(7,7)==im.getRGB(7,71))throw new AssertionError("pulse not present");
   if(im.getRGB(0,0)!=im.getRGB(0,64))throw new AssertionError("border altered");
   System.out.println("RESULT "+new Gson().toJson(Map.of("image",List.of(im.getWidth(),im.getHeight()),"frameSize",size.toString(),"frames",frames,"interpolate",a.isInterpolatedFrames(),"assertions",3,"scope","native animation metadata parser + ImageIO, no game playback")));
  }
 }
}