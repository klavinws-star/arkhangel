package lab.wisp;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.fml.common.EventBusSubscriber;
import net.neoforged.bus.api.SubscribeEvent;
import net.neoforged.neoforge.client.event.EntityRenderersEvent;
import software.bernie.geckolib.model.GeoModel;
import software.bernie.geckolib.renderer.GeoEntityRenderer;
@EventBusSubscriber(modid=WispMod.ID,value=Dist.CLIENT,bus=EventBusSubscriber.Bus.MOD)
public final class WispClient {
 @SubscribeEvent public static void register(EntityRenderersEvent.RegisterRenderers e){e.registerEntityRenderer(WispMod.WISP.get(),Renderer::new);}
 static final class Renderer extends GeoEntityRenderer<LanternWisp>{Renderer(EntityRendererProvider.Context c){super(c,new Model());shadowRadius=.2f;}}
 static final class Model extends GeoModel<LanternWisp>{
  private ResourceLocation id(String path){return ResourceLocation.fromNamespaceAndPath(WispMod.ID,path);}
  @Override public ResourceLocation getModelResource(LanternWisp e){return id("geo/lantern_wisp.geo.json");}
  @Override public ResourceLocation getTextureResource(LanternWisp e){return id("textures/entity/lantern_wisp.png");}
  @Override public ResourceLocation getAnimationResource(LanternWisp e){return id("animations/lantern_wisp.animation.json");}
 }
}
