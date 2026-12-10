import java.nio.file.*;import java.util.*;import java.lang.reflect.Proxy;
import net.fabricmc.api.EnvType;import net.fabricmc.loader.impl.FabricLoaderImpl;import net.fabricmc.loader.impl.discovery.*;import net.fabricmc.loader.impl.metadata.*;import net.fabricmc.loader.impl.game.GameProvider;import net.fabricmc.loader.impl.launch.*;
public class FabricResolveProbe {
 public static void main(String[] args)throws Exception{
 Path root=Path.of(args[0]).toAbsolutePath();String mc=args[1];EnvType side=EnvType.valueOf(args[2]);Path loader=Path.of(args[3]);
 var launcher=(FabricLauncher)Proxy.newProxyInstance(FabricLauncher.class.getClassLoader(),new Class[]{FabricLauncher.class},(p,m,a)->switch(m.getName()){case "getEnvironmentType"->side;case "isDevelopment"->false;default->throw new UnsupportedOperationException(m.toString());});
 FabricLauncherBase.setLauncher(launcher);
 var builtins=List.of(new GameProvider.BuiltinMod(List.of(),new BuiltinModMetadata.Builder("minecraft",mc).setName("Minecraft target fixture").build()),new GameProvider.BuiltinMod(List.of(loader),new BuiltinModMetadata.Builder("fabricloader",args[4]).setName("Fabric Loader target").build()));
 var provider=(GameProvider)Proxy.newProxyInstance(GameProvider.class.getClassLoader(),new Class[]{GameProvider.class},(p,m,a)->switch(m.getName()){case "getLaunchDirectory"->root;case "getBuiltinMods"->builtins;case "getGameName"->"Minecraft target fixture";case "getRawGameVersion","getNormalizedGameVersion"->mc;case "getGameId"->"minecraft";default->throw new UnsupportedOperationException(m.toString());});
 var fl=FabricLoaderImpl.INSTANCE;fl.setGameProvider(provider);
 var disabled=new HashMap<String,Set<ModCandidateImpl>>();
 var d=new ModDiscoverer(new VersionOverrides(),new DependencyOverrides(root.resolve("config")));
 d.addCandidateFinder(new DirectoryModCandidateFinder(root.resolve("mods"),false));
 var candidates=d.discoverMods(fl,disabled);System.out.println("DISCOVERED "+candidates.size()+" DISABLED "+disabled.keySet());
 var selected=ModResolver.resolve(candidates,side,disabled);
 for(var c:selected)System.out.println("SELECTED "+c.getId()+" "+c.getVersion()+" "+c.getMinNestLevel());
 System.out.println("RESULT "+selected.size());
 }
}