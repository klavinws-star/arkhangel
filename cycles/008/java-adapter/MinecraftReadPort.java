import net.minecraft.server.MinecraftServer;import net.minecraft.server.level.ServerLevel;import net.minecraft.server.level.ServerPlayer;import net.minecraft.core.BlockPos;import net.minecraft.world.entity.Mob;import net.minecraft.core.registries.BuiltInRegistries;import net.minecraft.world.item.ItemStack;
import java.util.*;
/** Read-only candidate. Never calls setBlock, destroyBlock, moveTo or grants authority. */
public final class MinecraftReadPort{
 private final MinecraftServer server;
 public MinecraftReadPort(MinecraftServer server){this.server=server;}
 public Map<String,Object> observe(ServerPlayer player,BlockPos pos){
  if(!server.isSameThread())throw new IllegalStateException("server thread required");
  ServerLevel level=player.serverLevel();
  if(!player.isAlive()||!level.hasChunkAt(pos)||!level.getWorldBorder().isWithinBounds(pos)||!player.mayInteract(level,pos))throw new IllegalStateException("target unavailable");
  if(player.distanceToSqr(pos.getX()+.5,pos.getY()+.5,pos.getZ()+.5)>16)throw new IllegalStateException("distance");
  var inv=new ArrayList<String>();for(int i=0;i<player.getInventory().getContainerSize();i++){ItemStack s=player.getInventory().getItem(i);inv.add(i+":"+BuiltInRegistries.ITEM.getKey(s.getItem())+":"+s.getCount());}
  return Map.of("dimension",level.dimension().location().toString(),"actor",player.getUUID().toString(),"pos",pos.asLong(),"block",level.getBlockState(pos).toString(),"inventoryCounts",inv,"gameTime",level.getGameTime());
 }
 public void schedule(Runnable readOnly){server.execute(readOnly);}
 public boolean navigationDone(Mob mob){if(!server.isSameThread())throw new IllegalStateException("server thread required");return mob.getNavigation().isDone();}
}
