import java.nio.file.*;import java.util.*;import net.minecraft.SharedConstants;import net.minecraft.server.Bootstrap;import net.minecraft.nbt.*;import net.minecraft.core.BlockPos;import net.minecraft.core.registries.BuiltInRegistries;import net.minecraft.world.level.block.*;import net.minecraft.world.level.levelgen.structure.templatesystem.*;
public class ShelterProbe {
 public static void main(String[] args)throws Exception{
 SharedConstants.tryDetectVersion();Bootstrap.bootStrap();var n=NbtIo.readCompressed(Path.of(args[0]),NbtAccounter.create(8*1024*1024));
 var t=new StructureTemplate();t.load(BuiltInRegistries.BLOCK.asLookup(),n);
 if(t.getSize().getX()!=9||t.getSize().getY()!=7||t.getSize().getZ()!=7)throw new AssertionError("size");
 var a=t.save(new CompoundTag());if(a.getList("blocks",10).size()!=n.getList("blocks",10).size())throw new AssertionError("count");
 var p=t.filterBlocks(BlockPos.ZERO,new StructurePlaceSettings(),Blocks.LANTERN);
 if(p.size()!=1||!p.get(0).pos().equals(new BlockPos(4,4,3)))throw new AssertionError("lantern");
 if(t.getSize(Rotation.CLOCKWISE_90).getX()!=7||t.getSize(Rotation.CLOCKWISE_90).getZ()!=9)throw new AssertionError("rotated size");
 for(int[] q:new int[][]{{1,2,3},{7,4,5}}){var b=StructureTemplate.transform(new BlockPos(q[0],q[1],q[2]),Mirror.NONE,Rotation.CLOCKWISE_90,BlockPos.ZERO);if(!b.equals(new BlockPos(-q[2],q[1],q[0])))throw new AssertionError("rotation");System.out.println("ROT "+b);}
 System.out.println("RESULT "+a.getList("blocks",10).size()+" blocks, 6 checks");
 }
}