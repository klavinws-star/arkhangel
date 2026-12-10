import java.nio.file.*;import java.util.*;import java.util.zip.*;import com.google.gson.*;import com.mojang.serialization.JsonOps;import com.mojang.brigadier.StringReader;
import net.minecraft.SharedConstants;import net.minecraft.server.Bootstrap;import net.minecraft.core.RegistryAccess;import net.minecraft.core.registries.BuiltInRegistries;import net.minecraft.resources.*;import net.minecraft.world.item.*;import net.minecraft.world.item.crafting.*;import net.minecraft.core.component.DataComponents;import net.minecraft.world.item.component.CustomModelData;import net.minecraft.advancements.*;import net.minecraft.advancements.critereon.InventoryChangeTrigger;import net.minecraft.commands.CommandBuildContext;import net.minecraft.commands.arguments.item.*;import net.minecraft.world.flag.FeatureFlags;
public class ContentFlow{
 static int n=0;static void check(boolean b,String s){if(!b)throw new AssertionError(s);n++;System.out.println("PASS "+s);}
 static JsonElement read(ZipFile z,String path)throws Exception{return JsonParser.parseString(new String(z.getInputStream(z.getEntry(path)).readAllBytes(),java.nio.charset.StandardCharsets.UTF_8));}
 public static void main(String[] args)throws Exception{
 SharedConstants.tryDetectVersion();Bootstrap.bootStrap();var access=RegistryAccess.fromRegistryOfRegistries(BuiltInRegistries.REGISTRY);var ops=RegistryOps.create(JsonOps.INSTANCE,access);
 try(var z=new ZipFile(args[0])){
 var recipe=(ShapelessRecipe)Recipe.CODEC.parse(ops,read(z,"data/emberwatch/recipe/field_seal.json")).getOrThrow();
 var manager=new RecipeManager(access);var id=ResourceLocation.parse("emberwatch:field_seal");manager.replaceRecipes(List.of(new RecipeHolder<>(id,recipe)));
 var good=CraftingInput.of(3,1,List.of(new ItemStack(Items.AMETHYST_SHARD),new ItemStack(Items.PAPER),new ItemStack(Items.COPPER_INGOT)));
 var wrong=CraftingInput.of(3,1,List.of(new ItemStack(Items.PAPER),new ItemStack(Items.IRON_INGOT),new ItemStack(Items.AMETHYST_SHARD)));
 check(manager.getRecipeFor(RecipeType.CRAFTING,good,null).orElseThrow().id().equals(id),"manager selects recipe for permuted inputs");
 check(manager.getRecipeFor(RecipeType.CRAFTING,wrong,null).isEmpty(),"manager rejects wrong inputs");
 var stack=recipe.assemble(good,access);var a=Advancement.CODEC.parse(ops,read(z,"data/emberwatch/advancement/seal.json")).getOrThrow();
 var trigger=(InventoryChangeTrigger.TriggerInstance)a.criteria().get("item_0").triggerInstance();var pred=trigger.items().getFirst();check(pred.test(stack),"crafted seal satisfies original advancement predicate");check(!pred.test(new ItemStack(Items.PAPER)),"ordinary paper rejected");
 var other=stack.copy();other.set(DataComponents.CUSTOM_MODEL_DATA,new CustomModelData(13014));check(!pred.test(other),"incorrect model data rejected");
 var progress=new AdvancementProgress();progress.update(a.requirements());check(!progress.isDone(),"initial progress incomplete");check(progress.grantProgress("item_0")&&progress.isDone(),"criterion grant completes requirements");check(progress.revokeProgress("item_0")&&!progress.isDone(),"revocation clears completion");
 var ctx=CommandBuildContext.simple(access,FeatureFlags.DEFAULT_FLAGS);var input=new StringReader("minecraft:paper[minecraft:custom_model_data=13013]");var result=ItemArgument.item(ctx).parse(input).createItemStack(1,false);check(!input.canRead()&&pred.test(result),"native item command parser produces expected component");
 var r=new StringReader("minecraft:paper[minecraft:custom_model_data=13013]");var p=ItemPredicateArgument.itemPredicate(ctx).parse(r);check(!r.canRead()&&p.test(stack)&&!p.test(other),"native item predicate parser accepts exact component only");
 var b=new StringReader("minecraft:paper[minecraft:custom_model_data=13014]");check(!ItemPredicateArgument.itemPredicate(ctx).parse(b).test(stack),"negative PackTest item predicate");
 var bad=new StringReader("minecraft:paper[minecraft:custom_model_data=oops]");try{ItemPredicateArgument.itemPredicate(ctx).parse(bad);throw new AssertionError("invalid input accepted");}catch(com.mojang.brigadier.exceptions.CommandSyntaxException expected){check(true,"invalid component value rejected");}
 System.out.println("RESULT "+n);
 }}
}