from pathlib import Path
import subprocess,json,hashlib,shutil,zipfile,os
r=Path(__file__).parent
base=Path(r'D:\MinecraftColony_1211')
cfg=json.loads((r/'../010/native-classpath-pins.json').read_text(encoding='utf8'))
def sha(p):
 with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
assert sha(cfg['java'])==cfg['javaSHA256']
for x in cfg['classpath']:assert sha(x['path'])==x['sha256']
java=Path(cfg['java']);javac=java.with_name('javac.exe');javap=java.with_name('javap.exe')
merged=base/'AI_Companion/jarvis-source/build/moddev/artifacts/neoforge-21.1.251-merged.jar'
universal=next((base/'AI_Companion/gradle-cache/caches/modules-2/files-2.1/net.neoforged/neoforge/21.1.251').rglob('*universal.jar'))
geo=base/'TLauncher/game/versions/Kingdoms1211-V11-WorldQA/mods/geckolib-neoforge-1.21.1-4.9.6.jar'
assert sha(geo)==json.loads((r/'../016/geo-native.json').read_text(encoding='utf8'))['geckolibSHA256']
cp=[str(merged),str(universal),str(geo)]+[x['path'] for x in cfg['classpath'] if 'merged.jar' not in x['path']]
# Add existing FML and bus dependencies from the exact profile, not arbitrary versions.
game=base/'TLauncher/game'
profile=json.loads((game/'versions/Kingdoms1211-V11-WorldQA/Kingdoms1211-V11-WorldQA.json').read_text(encoding='utf8'))
for x in profile['libraries']:
 a=x.get('downloads',{}).get('artifact',{}).get('path')
 if a and (game/'libraries'/a).is_file() and not ('neoforge/' in a):
  f=str(game/'libraries'/a)
  if f not in cp:cp.append(f)
# Use the actual cached 21.1.251 FML loader if its version appears in the POM.
pom=next((base/'AI_Companion/gradle-cache/caches/modules-2/files-2.1/net.neoforged/neoforge/21.1.251').rglob('*.pom'),None)
if pom:
 import xml.etree.ElementTree as ET
 t=ET.parse(pom)
 for d in t.findall('.//{*}dependency'):
  g=d.findtext('{*}groupId');a=d.findtext('{*}artifactId');v=d.findtext('{*}version')
  if g and a and v and ('fancymodloader' in g or (g=='net.neoforged' and a=='bus')):
   q=base/'AI_Companion/gradle-cache/caches/modules-2/files-2.1'/g/a/v
   fs=list(q.rglob(a+'-'+v+'.jar'))
   if fs:
    cp=[x for x in cp if not (('/'+a+'/') in x.replace('\\','/') and g.replace('.','/') in x.replace('\\','/'))]
    cp.insert(0,str(fs[0]))
project=r/'wisp-mod';src=project/'src/main/java/lab/wisp';src.mkdir(parents=True,exist_ok=True)
files={
'WispMod.java':'''package lab.wisp;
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
''',
'LanternWisp.java':'''package lab.wisp;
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
''',
'WispClient.java':'''package lab.wisp;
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
'''
}
for n,t in files.items():(src/n).write_text(t,encoding='utf8')
resources=project/'src/main/resources'
meta=resources/'META-INF';meta.mkdir(parents=True,exist_ok=True)
(meta/'neoforge.mods.toml').write_text('''modLoader="javafml"
loaderVersion="[4,)"
license="All Rights Reserved"
[[mods]]
modId="masterywisp"
version="0.1.0"
displayName="Mastery Lab Lantern Wisp"
[[dependencies.masterywisp]]
modId="minecraft"
type="required"
versionRange="[1.21.1]"
ordering="NONE"
side="BOTH"
[[dependencies.masterywisp]]
modId="neoforge"
type="required"
versionRange="[21.1.251]"
ordering="NONE"
side="BOTH"
[[dependencies.masterywisp]]
modId="geckolib"
type="required"
versionRange="[4.9.6]"
ordering="AFTER"
side="BOTH"
''',encoding='utf8')
for dest,orig in [('geo/lantern_wisp.geo.json','lantern_wisp_refined.geo.json'),('animations/lantern_wisp.animation.json','lantern_wisp_refined.animation.json'),('textures/entity/lantern_wisp.png','wisp.png')]:
 p=resources/'assets/masterywisp'/dest;p.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(r/'../015/models'/orig,p)
for lang,name in [('en_us','Lantern Wisp'),('ru_ru','Фонарь-дух')]:
 p=resources/'assets/masterywisp/lang'/f'{lang}.json';p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps({'entity.masterywisp.lantern_wisp':name},ensure_ascii=False),encoding='utf8')
# No natural spawning, no spawn egg and no automatic integration into a production pack.
out=project/'classes';out.mkdir(exist_ok=True)
args=['-J-Xmx384m','-J-XX:ActiveProcessorCount=2','-proc:none','--release','21','-encoding','UTF-8','-classpath',os.pathsep.join(cp),'-d',str(out),*[str(src/n) for n in files]]
p=subprocess.run([str(javac),*args],capture_output=True,encoding='utf8',errors='replace',timeout=40)
(r/'wisp-compile.log').write_text(p.stdout+'\n'+p.stderr,encoding='utf8')
result={'exit':p.returncode,'scope':'javac against cached mapped NeoForge 21.1.251 and installed GeckoLib 4.9.6; classpath includes existing launcher libraries, not Gradle or runtime qualification','classpath':[{'path':x,'sha256':sha(x)} for x in cp], 'javacSHA256':sha(javac),'classes':[str(x.relative_to(out)) for x in out.rglob('*.class')],'tail':p.stderr[-3500:]}
(r/'wisp-compile.json').write_text(json.dumps(result,indent=2),encoding='utf8')
if p.returncode==0:
 f=project/'masterywisp-0.1.0-compile-candidate.jar'
 with zipfile.ZipFile(f,'w',zipfile.ZIP_DEFLATED) as z:
  for root in [out,resources]:
   for x in root.rglob('*'):
    if x.is_file():z.write(x,x.relative_to(root).as_posix())
 with zipfile.ZipFile(f) as z:assert z.testzip() is None
 result['jarSHA256']=sha(f);result['jar']=str(f)
 (r/'wisp-compile.json').write_text(json.dumps(result,indent=2),encoding='utf8')
print(json.dumps({k:v for k,v in result.items() if k!='classpath'},ensure_ascii=True))
