import net.minecraft.server.MinecraftServer;import net.minecraft.server.level.ServerPlayer;import net.minecraft.core.BlockPos;import net.minecraft.world.entity.Mob;import net.minecraft.world.level.block.state.BlockState;import net.minecraft.world.level.block.Blocks;import net.minecraft.world.item.ItemStack;
import java.util.*;
/** Candidate only: host must bind exact actor/world/target, permission and durable journal. Not installed. */
public final class MinecraftActionPort{
 private final MinecraftServer server;
 public MinecraftActionPort(MinecraftServer s){server=Objects.requireNonNull(s);}
 private void thread(){if(!server.isSameThread())throw new IllegalStateException("server thread");}
 public boolean breakEligible(ServerPlayer p,BlockPos pos,BlockState expected){
  thread();var level=p.serverLevel();
  return p.isAlive()&&p.gameMode.isSurvival()&&level.hasChunkAt(pos)&&level.getWorldBorder().isWithinBounds(pos)&&p.mayInteract(level,pos)&&p.distanceToSqr(pos.getX()+.5,pos.getY()+.5,pos.getZ()+.5)<=16&&expected.is(Blocks.OAK_LOG)&&level.getBlockState(pos).equals(expected)&&level.getBlockEntity(pos)==null;
 }
 // Only for explicitly authorized disposable GameTest player; not survival NPC harvesting/timing.
 public boolean breakTestLog(ServerPlayer p,BlockPos pos,BlockState expected,java.util.function.BooleanSupplier authority){
  thread();if(!authority.getAsBoolean()||!breakEligible(p,pos,expected)||!authority.getAsBoolean())return false;
  return p.gameMode.destroyBlock(pos);
 }
 public List<String> inventory(ServerPlayer p){thread();var list=new ArrayList<String>();for(int i=0;i<p.getInventory().getContainerSize();i++){ItemStack s=p.getInventory().getItem(i);list.add(i+":"+(s.isEmpty()?"empty":s.save(p.registryAccess()).toString()));}return list;}
 public void stopTestNavigation(Mob mob,UUID actor,java.util.function.BooleanSupplier authority){thread();if(!mob.getUUID().equals(actor)||!mob.isAlive()||!authority.getAsBoolean())throw new IllegalStateException("denied");mob.getNavigation().stop();}
}