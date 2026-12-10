import java.nio.file.*;import java.util.*;import java.lang.reflect.Proxy;import com.google.gson.*;import com.mojang.serialization.JsonOps;
import net.minecraft.SharedConstants;import net.minecraft.server.Bootstrap;import net.minecraft.core.BlockPos;import net.minecraft.world.level.LevelReader;import net.minecraft.world.level.block.Blocks;import net.minecraft.world.level.block.state.BlockState;import net.minecraft.world.level.levelgen.structure.pools.StructureTemplatePool;import net.minecraft.world.level.levelgen.structure.templatesystem.*;import net.minecraft.world.level.levelgen.structure.templatesystem.StructureTemplate.StructureBlockInfo;
public class ProcessorProbe{
 static LevelReader world(BlockState state,int height){return (LevelReader)Proxy.newProxyInstance(LevelReader.class.getClassLoader(),new Class[]{LevelReader.class},(p,m,a)->{if(m.getName().equals("getBlockState"))return state;if(m.getName().equals("getHeight")&&a!=null&&a.length==3)return height;throw new UnsupportedOperationException(m.toString());});}
 static void check(boolean b){if(!b)throw new AssertionError();}
 public static void main(String[] args)throws Exception{
 SharedConstants.tryDetectVersion();Bootstrap.bootStrap();
 var def=JsonParser.parseString(Files.readString(Path.of(args[0]))).getAsJsonObject().getAsJsonObject("processorDefinitions").getAsJsonObject("minecraft:street_swamp").get("definition");
 var list=StructureProcessorType.LIST_OBJECT_CODEC.parse(JsonOps.INSTANCE,def).getOrThrow().list();check(list.size()==1&&list.get(0) instanceof RuleProcessor);
 var pos=new BlockPos(10,64,20);var original=new StructureBlockInfo(new BlockPos(0,2,0),Blocks.DIRT.defaultBlockState(),null);var transformed=new StructureBlockInfo(pos,Blocks.DIRT.defaultBlockState(),null);var settings=new StructurePlaceSettings();var rp=list.get(0);
 var wet=rp.processBlock(world(Blocks.WATER.defaultBlockState(),70),BlockPos.ZERO,BlockPos.ZERO,original,transformed,settings);check(wet.state().is(Blocks.OAK_PLANKS));
 var path=new StructureBlockInfo(pos,Blocks.DIRT_PATH.defaultBlockState(),null);check(rp.processBlock(world(Blocks.WATER.defaultBlockState(),70),BlockPos.ZERO,BlockPos.ZERO,path,path,settings).state().is(Blocks.OAK_PLANKS));
 var projection=StructureTemplatePool.Projection.TERRAIN_MATCHING.getProcessors();check(projection.size()==1&&projection.get(0) instanceof GravityProcessor);
 var g=projection.get(0);var lo=g.processBlock(world(Blocks.STONE.defaultBlockState(),60),BlockPos.ZERO,BlockPos.ZERO,original,transformed,settings);var hi=g.processBlock(world(Blocks.STONE.defaultBlockState(),75),BlockPos.ZERO,BlockPos.ZERO,original,transformed,settings);check(hi.pos().getY()-lo.pos().getY()==15);check(lo.pos().getX()==pos.getX()&&lo.pos().getZ()==pos.getZ());
 System.out.println("RESULT "+new Gson().toJson(Map.of("assertions",6,"waterResult",wet.state().toString(),"lowY",lo.pos().getY(),"highY",hi.pos().getY(),"scope","native processor code, mocked LevelReader height/state, cached mapped version; not actual worldgen")));
 }
}