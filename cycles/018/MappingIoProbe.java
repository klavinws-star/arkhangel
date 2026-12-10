import java.nio.file.*;
import net.fabricmc.loader.impl.lib.mappingio.MappingReader;
import net.fabricmc.loader.impl.lib.mappingio.tree.MemoryMappingTree;
public class MappingIoProbe{
 public static void main(String[] args)throws Exception{
  var tree=new MemoryMappingTree();MappingReader.read(Path.of(args[0]),tree);
  var owner=tree.getClass("net/minecraft/world/item/ItemStack");
  if(owner==null||!owner.getDstName(0).equals("cuq"))throw new AssertionError("owner");
  String[][] pairs={{"getCount","()I","H"},{"setCount","(I)V","e"},{"isEmpty","()Z","e"}};
  for(var p:pairs){var m=owner.getMethod(p[0],p[1]);if(m==null||!m.getDstName(0).equals(p[2]))throw new AssertionError(java.util.Arrays.toString(p));System.out.println("PASS "+p[0]+p[1]+" -> "+m.getDstName(0));}
  if(owner.getMethod("getCount","(Z)I")!=null)throw new AssertionError("wrong descriptor");System.out.println("PASS wrong descriptor rejected");
  System.out.println("CLASSES "+tree.getClasses().size());
 }
}