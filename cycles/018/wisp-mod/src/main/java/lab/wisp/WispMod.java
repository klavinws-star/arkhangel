package lab.wisp;
import net.minecraft.core.registries.Registries;
import net.minecraft.world.entity.*;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.common.Mod;
import net.neoforged.neoforge.registries.*;
import net.neoforged.neoforge.event.entity.EntityAttributeCreationEvent;
@Mod(WispMod.ID)
public final class WispMod {
 public static final String ID="masterywisp";
 public static final DeferredRegister<EntityType<?>> TYPES=DeferredRegister.create(Registries.ENTITY_TYPE,ID);
 public static final DeferredHolder<EntityType<?>,EntityType<LanternWisp>> WISP=TYPES.register("lantern_wisp",()->EntityType.Builder.of(LanternWisp::new,MobCategory.MISC).sized(.65f,.85f).clientTrackingRange(6).build(ID+":lantern_wisp"));
 public WispMod(IEventBus bus){TYPES.register(bus);bus.addListener(this::attributes);}
 private void attributes(EntityAttributeCreationEvent e){e.put(WISP.get(),LanternWisp.attributes().build());}
}
