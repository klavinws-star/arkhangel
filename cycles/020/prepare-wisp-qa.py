from pathlib import Path
import gzip,struct,hashlib,json,shutil
c=Path(__file__).parent;p=c/'wisp-mdg'
original=p/'build/libs/masterywisp-0.1.0.jar';b=json.loads((c/'mdg-build.json').read_text(encoding='utf8'));assert b['exit']==0 and hashlib.sha256(original.read_bytes()).hexdigest()==b['jarSHA256']
s=p/'qa-src/java/lab/wisp';s.mkdir(parents=True,exist_ok=True)
(s/'WispGameTests.java').write_text('''package lab.wisp;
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
''',encoding='utf8')
# Structure template: complete 12x5x7 floor and explicit air above. Original NBT, no copied assets.
def name(s):x=s.encode();return struct.pack('>H',len(x))+x
def tag(t,n,d):return bytes([t])+name(n)+d
def i(n):return struct.pack('>i',n)
def lst(t,rows):return bytes([t])+i(len(rows))+b''.join(rows)
def compound(tags):return b''.join(tags)+b'\x00'
size=(12,5,7)
palette=[compound([tag(8,'Name',name('minecraft:'+n))]) for n in ('stone','air')]
blocks=[compound([tag(9,'pos',lst(3,[i(x),i(y),i(z)])),tag(3,'state',i(0 if y==0 else 1))]) for x in range(size[0]) for y in range(size[1]) for z in range(size[2])]
nbt=tag(10,'',compound([tag(3,'DataVersion',i(3955)),tag(9,'size',lst(3,[i(v) for v in size])),tag(9,'palette',lst(10,palette)),tag(9,'blocks',lst(10,blocks)),tag(9,'entities',lst(10,[]))]))
d=p/'qa-src/resources/data/masterywisp/structure';d.mkdir(parents=True,exist_ok=True);(d/'wisp_room.nbt').write_bytes(gzip.compress(nbt,mtime=0))
f=p/'build.gradle';g=f.read_text(encoding='utf8');assert 'includeGameTests' not in g
f.write_text(g+"""
if (providers.gradleProperty('includeGameTests').isPresent()) {
 sourceSets.main.java.srcDir('qa-src/java')
 sourceSets.main.resources.srcDir('qa-src/resources')
 tasks.named('jar') { archiveClassifier.set('qa') }
 neoForge { runs { gameTestServer {
  type = 'gameTestServer'
  gameDirectory = project.file('run-gametest')
  systemProperty 'neoforge.enabledGameTestNamespaces', 'masterywisp'
  jvmArguments = ['-Xmx2G','-XX:ActiveProcessorCount=2']
 } } }
}
""",encoding='utf8')
script=(c/'build-mdg.py').read_text(encoding='utf8').replace("'--console=plain','build'","'--console=plain','-PincludeGameTests','build'").replace('mdg-build.log','mdg-qa-build.log').replace('mdg-build.json','mdg-qa-build.json').replace('masterywisp-0.1.0.jar','masterywisp-0.1.0-qa.jar').replace('85:reason','60:reason').replace('85s timeout','60s timeout')
(c/'build-qa.py').write_text(script,encoding='utf8')
print('QA prepared: 3 named GameTests, 420-cell template; runtime NOT RUN',flush=True)
