import net.minecraft.server.packs.repository.PackSource;
import java.nio.file.*;import java.util.*;import net.minecraft.resources.ResourceLocation;import net.minecraft.SharedConstants;import net.minecraft.server.Bootstrap;import net.minecraft.network.chat.Component;import net.minecraft.server.packs.*;import net.minecraft.server.packs.resources.*;import software.bernie.geckolib.loading.FileLoader;import software.bernie.geckolib.loading.object.*;import software.bernie.geckolib.cache.object.*;
public class GeoProbe{
 static int n=0;static void check(boolean b,String s){if(!b)throw new AssertionError(s);n++;System.out.println("PASS "+s);}
 static int count(GeoBone b){return b.getCubes().size()+b.getChildBones().stream().mapToInt(GeoProbe::count).sum();}
 public static void main(String[] args)throws Exception{
 SharedConstants.tryDetectVersion();Bootstrap.bootStrap();
 var p=new PathPackResources(new PackLocationInfo("lab",Component.literal("Lab"),PackSource.DEFAULT,Optional.empty()),Path.of(args[0]));
 try(var rm=new MultiPackResourceManager(PackType.CLIENT_RESOURCES,List.of(p))){
 var g=FileLoader.loadModelFile(ResourceLocation.parse("lab:geo/lantern_wisp.geo.json"),rm);
 var model=BakedModelFactory.DEFAULT_FACTORY.constructGeoModel(GeometryTree.fromModel(g));
 check(model.topLevelBones().size()==1,"one root");
 check(model.topLevelBones().stream().mapToInt(GeoProbe::count).sum()==12,"12 actual baked cubes");
 for(var name:List.of("root","lantern","wing_left","wing_right"))check(model.getBone(name).isPresent(),"bone "+name);
 var a=FileLoader.loadAnimationsFile(ResourceLocation.parse("lab:animations/lantern_wisp.animation.json"),rm);
 var clip=a.getAnimation("animation.lantern_wisp.idle");
 check(clip!=null,"idle clip loaded");check(Math.abs(clip.length()-40)<0.001,"two seconds at 20 ticks");
 check(clip.boneAnimations().length==3,"three animated bones");
 System.out.println("RESULT "+n);
 }}
}