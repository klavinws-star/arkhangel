import java.nio.file.*;import java.util.*;import com.google.gson.*;import net.minecraft.world.phys.AABB;import net.minecraft.world.phys.shapes.*;import net.minecraft.world.level.levelgen.structure.BoundingBox;
public class ShapeProbe{
 static VoxelShape box(int x,int y,int z,int w,int h,int l){return Shapes.create(AABB.of(new BoundingBox(x,y,z,x+w-1,y+h-1,z+l-1)));}
 static boolean rejects(VoxelShape free,int x,int y,int z,int w,int h,int l){return Shapes.joinIsNotEmpty(free,Shapes.create(AABB.of(new BoundingBox(x,y,z,x+w-1,y+h-1,z+l-1)).deflate(.25)),BooleanOp.ONLY_SECOND);}
 static int[] arr(JsonObject o,String key){return new Gson().fromJson(o.getAsJsonArray(key),int[].class);}
 public static void main(String[] args)throws Exception{int n=0;var p=box(0,0,0,4,4,4);var outer=box(-32,-32,-32,64,64,64);var outside=Shapes.joinUnoptimized(outer,p,BooleanOp.ONLY_FIRST);
 if(rejects(outside,4,0,0,2,2,2))throw new AssertionError("adjacent");n++;
 if(!rejects(outside,3,0,0,2,2,2))throw new AssertionError("overlap");n++;
 if(rejects(p,1,1,1,2,2,2))throw new AssertionError("interior");n++;
 if(!rejects(p,3,1,1,2,2,2))throw new AssertionError("extends");n++;
 var free=Shapes.joinUnoptimized(p,box(1,1,1,2,2,2),BooleanOp.ONLY_FIRST);if(!rejects(free,1,1,1,1,1,1))throw new AssertionError("sibling");n++;
 var rows=new ArrayList<Map<String,Object>>();for(var v:JsonParser.parseString(Files.readString(Path.of(args[0]))).getAsJsonArray()){var o=v.getAsJsonObject();int[] a=arr(o,"parentSize"),b=arr(o,"childSize"),t=arr(o,"offset");var parent=box(0,0,0,a[0],a[1],a[2]);var bounds=box(-4096,-4096,-4096,8192,8192,8192);boolean inside=o.get("inside").getAsBoolean();var space=inside?parent:Shapes.joinUnoptimized(bounds,parent,BooleanOp.ONLY_FIRST);boolean deny=rejects(space,t[0],t[1],t[2],b[0],b[1],b[2]);rows.add(Map.of("id",o.get("id").getAsInt(),"inside",inside,"rejects",deny,"occupiedOverlap",o.get("occupiedOverlap").getAsInt()));}
 System.out.println("RESULT "+new Gson().toJson(Map.of("assertions",n,"rows",rows,"scope","native Shapes/AABB containment predicate on static offsets; no terrain shifts, expansion, global assembly, actual processors or runtime jigsaw execution")));
 }
}