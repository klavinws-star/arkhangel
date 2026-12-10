import java.nio.file.*;import java.util.*;import net.fabricmc.loader.api.Version;import net.fabricmc.loader.api.metadata.version.VersionPredicate;
public class FabricPredicateProbe{
 public static void main(String[] args)throws Exception{
  if(!VersionPredicate.parse(">=0.16").test(Version.parse("0.16.14")))throw new AssertionError();
  if(VersionPredicate.parse("<0.16").test(Version.parse("0.16.14")))throw new AssertionError();
  for(String l:Files.readAllLines(Path.of(args[0]))){if(l.isBlank())continue;String[] s=l.split("\\t",-1);try{boolean match=VersionPredicate.parse(s[2]).test(Version.parse(s[1]));System.out.println(s[0]+"\t"+(match?"yes":"no"));}catch(Exception e){System.out.println(s[0]+"\tunknown");}}
 }
}