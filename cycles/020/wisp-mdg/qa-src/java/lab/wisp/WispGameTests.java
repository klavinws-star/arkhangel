package lab.wisp;
import net.minecraft.gametest.framework.*;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.core.BlockPos;
import net.minecraft.core.component.DataComponents;
import net.minecraft.world.item.component.CustomModelData;
import net.minecraft.world.item.*;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.level.GameType;
import net.minecraft.world.entity.ai.navigation.FlyingPathNavigation;
import net.neoforged.neoforge.gametest.GameTestHolder;
import net.neoforged.neoforge.gametest.PrefixGameTestTemplate;
@GameTestHolder(WispMod.ID)
@PrefixGameTestTemplate(false)
public final class WispGameTests {
 private static LanternWisp spawn(GameTestHelper h){return h.spawn(WispMod.WISP.get(),2,1,2);}
 private static ItemStack seal(int value){ItemStack s=new ItemStack(Items.PAPER);s.set(DataComponents.CUSTOM_MODEL_DATA,new CustomModelData(value));return s;}
 private static CompoundTag data(LanternWisp w){CompoundTag t=new CompoundTag();w.addAdditionalSaveData(t);return t;}
 @GameTest(template="wisp_room",timeoutTicks=40)
 public static void registration(GameTestHelper h){
  LanternWisp w=spawn(h);h.assertEntityPresent(WispMod.WISP.get());h.assertTrue(w.getMaxHealth()==8,"wrong max health");h.assertTrue(w.getNavigation() instanceof FlyingPathNavigation,"not flying navigation");h.succeed();
 }
 @GameTest(template="wisp_room",timeoutTicks=40)
 public static void ownerAndPersistence(GameTestHelper h){
  LanternWisp w=spawn(h);var a=h.makeMockPlayer(GameType.SURVIVAL);var b=h.makeMockPlayer(GameType.SURVIVAL);h.assertFalse(a.getUUID().equals(b.getUUID()),"mock identities are not distinct");
  a.setItemInHand(InteractionHand.MAIN_HAND,new ItemStack(Items.PAPER));h.assertTrue(w.mobInteract(a,InteractionHand.MAIN_HAND)==InteractionResult.PASS,"ordinary paper must not bind");
  a.setItemInHand(InteractionHand.MAIN_HAND,seal(13014));h.assertTrue(w.mobInteract(a,InteractionHand.MAIN_HAND)==InteractionResult.PASS,"wrong seal must not bind");
  a.setItemInHand(InteractionHand.MAIN_HAND,seal(13013));w.mobInteract(a,InteractionHand.MAIN_HAND);h.assertTrue(data(w).hasUUID("WispOwner")&&data(w).getUUID("WispOwner").equals(a.getUUID())&&data(w).getBoolean("Following"),"owner bind");
  b.setItemInHand(InteractionHand.MAIN_HAND,seal(13013));h.assertTrue(w.mobInteract(b,InteractionHand.MAIN_HAND)==InteractionResult.FAIL,"foreign owner must be denied");
  w.mobInteract(a,InteractionHand.MAIN_HAND);h.assertFalse(data(w).getBoolean("Following"),"stop toggle");
  var loaded=WispMod.WISP.get().create(h.getLevel());h.assertTrue(loaded!=null,"entity creation");loaded.load(w.saveWithoutId(new CompoundTag()));
  h.assertTrue(data(loaded).getUUID("WispOwner").equals(a.getUUID())&&!data(loaded).getBoolean("Following"),"NBT owner and stopped mode");
  h.succeed();
 }
 @GameTest(template="wisp_room",timeoutTicks=40)
 public static void navigation(GameTestHelper h){
  var w=spawn(h);var destination=h.absolutePos(new BlockPos(8,1,2));var path=w.getNavigation().createPath(destination,0);
  h.assertTrue(path!=null&&path.canReach(),"flying route to unobstructed destination");
  h.assertTrue(w.getNavigation().moveTo(path,1.0),"route not accepted");
  w.getNavigation().stop();h.assertTrue(w.getNavigation().isDone(),"navigation not stopped");h.succeed();
 }
}
