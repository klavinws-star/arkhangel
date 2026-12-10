import java.nio.file.*;import java.nio.channels.FileChannel;import java.nio.ByteBuffer;import java.nio.charset.StandardCharsets;import java.util.*;
/** Trusted local contract only. Never grants authority; persistent attempt fence, not cross-system atomicity. */
public final class ActionFence {
 public record Intent(UUID dispatch,int step,long generation,String world,String actor,String kind,String target){}
 public record Snapshot(String world,String actor,String target,String block,String inventory,String navigation,long revision){}
 public interface Authority {boolean permits(Intent i);}
 public interface Port {boolean onThread();boolean safe(Intent i);Snapshot observe(Intent i);void perform(Intent i)throws Exception;}
 private final Path dir;private final Authority authority;private final Port port;
 public ActionFence(Path d,Authority a,Port p)throws Exception{dir=d;Files.createDirectories(d);authority=a;port=p;}
 private Path file(Intent i,String suffix){return dir.resolve(i.dispatch()+"-"+i.step()+suffix);}
 private static void create(Path p,String value)throws Exception{try(var c=FileChannel.open(p,StandardOpenOption.CREATE_NEW,StandardOpenOption.WRITE)){var b=ByteBuffer.wrap(value.getBytes(StandardCharsets.UTF_8));while(b.hasRemaining())c.write(b);c.force(true);}}
 public synchronized String run(Intent i,Snapshot expected)throws Exception{
  if(i==null||i.dispatch()==null||i.step()<0||i.step()>64||!Set.of("break","transfer","stop_navigation").contains(i.kind()))return "invalid";
  if(!port.onThread()||!authority.permits(i))return "denied";
  if(Files.exists(file(i,".attempt")))return "reconcile_required";
  if(!port.safe(i))return "unsafe";
  Snapshot before=port.observe(i);
  if(!before.equals(expected)||!before.world().equals(i.world())||!before.actor().equals(i.actor())||!before.target().equals(i.target()))return "stale";
  if(!authority.permits(i))return "denied";
  try{create(file(i,".attempt"),i.toString()+"\n"+before);}catch(FileAlreadyExistsException e){return "reconcile_required";}
  if(!authority.permits(i)){create(file(i,".result"),"cancelled_before_effect");return "cancelled_before_effect";}
  try{port.perform(i);Snapshot after=port.observe(i);boolean changed=!after.equals(before);
   // Deliberately never promote observed change to success without a trusted action-specific attribution.
   String result=changed?"changed_unverified":"unknown";
   create(file(i,".result"),result+"\n"+after);return result;
  }catch(Exception e){return "unknown";}
 }
}