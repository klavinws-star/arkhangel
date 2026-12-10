package lab.wisp;
import java.util.UUID;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.*;
import net.minecraft.world.entity.ai.attributes.*;
import net.minecraft.world.entity.ai.control.FlyingMoveControl;
import net.minecraft.world.entity.ai.navigation.*;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.Level;
import net.minecraft.world.item.Items;
import net.minecraft.core.component.DataComponents;
import net.minecraft.world.item.component.CustomModelData;
import software.bernie.geckolib.animatable.GeoEntity;
import software.bernie.geckolib.animatable.instance.AnimatableInstanceCache;
import software.bernie.geckolib.animation.*;
import software.bernie.geckolib.util.GeckoLibUtil;
public final class LanternWisp extends FlyingMob implements GeoEntity {
 private final AnimatableInstanceCache cache=GeckoLibUtil.createInstanceCache(this);
 private static final RawAnimation IDLE=RawAnimation.begin().thenLoop("animation.lantern_wisp.idle");
 private UUID owner;
 private boolean following;
 public LanternWisp(EntityType<? extends LanternWisp> t,Level l){super(t,l);moveControl=new FlyingMoveControl(this,20,true);setNoGravity(true);}
 public static AttributeSupplier.Builder attributes(){return Mob.createMobAttributes().add(Attributes.MAX_HEALTH,8).add(Attributes.MOVEMENT_SPEED,.22).add(Attributes.FLYING_SPEED,.28).add(Attributes.FOLLOW_RANGE,12);}
 @Override protected PathNavigation createNavigation(Level l){FlyingPathNavigation n=new FlyingPathNavigation(this,l);n.setCanOpenDoors(false);n.setCanFloat(false);return n;}
 @Override protected InteractionResult mobInteract(Player p,InteractionHand h){
  if(h!=InteractionHand.MAIN_HAND)return InteractionResult.PASS;
  var item=p.getItemInHand(h);var value=item.get(DataComponents.CUSTOM_MODEL_DATA);
  if(!item.is(Items.PAPER)||value==null||value.value()!=13013)return InteractionResult.PASS;
  if(owner!=null&&!owner.equals(p.getUUID()))return InteractionResult.FAIL;
  if(!level().isClientSide){if(owner==null){owner=p.getUUID();following=true;}else following=!following;if(!following)getNavigation().stop();setPersistenceRequired();}
  return InteractionResult.sidedSuccess(level().isClientSide);
 }
 @Override public void aiStep(){super.aiStep();if(level().isClientSide||tickCount%20!=0)return;
  Player p=owner==null?null:level().getPlayerByUUID(owner);
  if(!following||p==null||p.isSpectator()||!p.isAlive()||distanceToSqr(p)>144||distanceToSqr(p)<4){getNavigation().stop();return;}
  getNavigation().moveTo(p,1.0);
 }
 @Override public void addAdditionalSaveData(CompoundTag t){super.addAdditionalSaveData(t);if(owner!=null)t.putUUID("WispOwner",owner);t.putBoolean("Following",following);}
 @Override public void readAdditionalSaveData(CompoundTag t){super.readAdditionalSaveData(t);owner=t.hasUUID("WispOwner")?t.getUUID("WispOwner"):null;following=owner!=null&&t.getBoolean("Following");setNoGravity(true);}
 @Override public void registerControllers(AnimatableManager.ControllerRegistrar c){c.add(new AnimationController<>(this,"idle",0,s->s.setAndContinue(IDLE)));}
 @Override public AnimatableInstanceCache getAnimatableInstanceCache(){return cache;}
}
