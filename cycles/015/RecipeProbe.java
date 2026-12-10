import java.nio.file.*;import java.util.*;import java.util.zip.*;import com.google.gson.*;import com.mojang.serialization.JsonOps;
import net.minecraft.SharedConstants;import net.minecraft.server.Bootstrap;import net.minecraft.core.RegistryAccess;import net.minecraft.core.registries.BuiltInRegistries;import net.minecraft.resources.RegistryOps;import net.minecraft.world.item.*;import net.minecraft.world.item.crafting.*;import net.minecraft.core.component.DataComponents;import net.minecraft.advancements.Advancement;
public class RecipeProbe{
 static void check(boolean v,String s){if(!v)throw new AssertionError(s);System.out.println("PASS "+s);}
 public static void main(String[] args)throws Exception{
 SharedConstants.tryDetectVersion();Bootstrap.bootStrap();
 var access=RegistryAccess.fromRegistryOfRegistries(BuiltInRegistries.REGISTRY);
 var ops=RegistryOps.create(JsonOps.INSTANCE,access);
 try(var z=new ZipFile(args[0])){
 var data=JsonParser.parseString(new String(z.getInputStream(z.getEntry("data/emberwatch/recipe/field_seal.json")).readAllBytes(),java.nio.charset.StandardCharsets.UTF_8));
 var parsed=Recipe.CODEC.parse(ops,data);var recipe=(ShapelessRecipe)parsed.getOrThrow();
 var good=CraftingInput.of(3,1,List.of(new ItemStack(Items.PAPER),new ItemStack(Items.COPPER_INGOT),new ItemStack(Items.AMETHYST_SHARD)));
 var wrong=CraftingInput.of(3,1,List.of(new ItemStack(Items.PAPER),new ItemStack(Items.IRON_INGOT),new ItemStack(Items.AMETHYST_SHARD)));
 check(recipe.matches(good,null),"exact inputs match");check(!recipe.matches(wrong,null),"wrong ingredient rejected");
 var stack=recipe.assemble(good,access);check(stack.is(Items.PAPER)&&stack.getCount()==1,"output paper count");
 check(stack.get(DataComponents.CUSTOM_MODEL_DATA).value()==13013,"custom model data preserved");
 check(stack.has(DataComponents.CUSTOM_NAME),"custom name preserved");
 for(var e:Collections.list(z.entries()))if(e.getName().startsWith("data/emberwatch/advancement/")&&e.getName().endsWith(".json")){
 var a=JsonParser.parseString(new String(z.getInputStream(e).readAllBytes(),java.nio.charset.StandardCharsets.UTF_8));var r=Advancement.CODEC.parse(ops,a);System.out.println("ADV "+e.getName()+" "+(r.result().isPresent()?"PASS":r.error().map(x->x.message()).orElse("unknown")));}
 System.out.println("DONE");
 }}
}