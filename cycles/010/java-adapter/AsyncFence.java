import java.nio.file.*;import java.nio.channels.FileChannel;import java.nio.ByteBuffer;import java.nio.charset.StandardCharsets;import java.util.*;import java.util.concurrent.*;
/** Trusted local contract, not production authority or game runtime. The caller owns both executors. */
public final class AsyncFence {
 public record Intent(UUID dispatch,int step,long generation,String world,String actor,String target){}
 public record Snapshot(String world,String actor,String target,String block,int items,long revision){}
 public interface Authority {boolean permits(Intent i);}
 public interface Port {boolean onThread();boolean safe(Intent i);Snapshot observe(Intent i);void perform(Intent i)throws Exception;}
 public interface Observer {Snapshot read(Intent i)throws Exception;}
 private final Path dir;private final Executor io,main;private final Authority auth;private final Port port;private final Observer observer;
 public AsyncFence(Path dir,Executor io,Executor main,Authority auth,Port port,Observer observer){this.dir=dir;this.io=io;this.main=main;this.auth=auth;this.port=port;this.observer=observer;}
 private Path file(Intent i,String ext){return dir.resolve(i.dispatch()+"-"+i.step()+ext);}
 private void write(Path p,String s)throws Exception{try(var c=FileChannel.open(p,StandardOpenOption.CREATE_NEW,StandardOpenOption.WRITE)){var b=ByteBuffer.wrap(s.getBytes(StandardCharsets.UTF_8));while(b.hasRemaining())c.write(b);c.force(true);}}
 private boolean matches(Intent i,Snapshot s){return i.world().equals(s.world())&&i.actor().equals(s.actor())&&i.target().equals(s.target());}
 public CompletableFuture<String> run(Intent i,Snapshot expected){
  if(i==null||i.dispatch()==null||i.step()<0||i.step()>64||expected==null)return CompletableFuture.completedFuture("invalid");
  // Authority and world observations only on the designated game thread.
  return CompletableFuture.supplyAsync(()->{if(!port.onThread()||!auth.permits(i))return "denied";if(!port.safe(i))return "unsafe";return matches(i,expected)&&port.observe(i).equals(expected)?"ready":"stale";},main)
  .thenCompose(status->{if(!status.equals("ready"))return CompletableFuture.completedFuture(status);
   return CompletableFuture.supplyAsync(()->{try{Files.createDirectories(dir);write(file(i,".attempt"),i+"\n"+expected);return "reserved";}catch(FileAlreadyExistsException e){return "reconcile_required";}catch(Exception e){return "journal_error";}},io)
   .thenCompose(reserved->{if(!reserved.equals("reserved"))return CompletableFuture.completedFuture(reserved);
    return CompletableFuture.supplyAsync(()->{if(!port.onThread()||!auth.permits(i))return "cancelled_before_effect";if(!port.safe(i)||!port.observe(i).equals(expected))return "stale_before_effect";try{port.perform(i);return "effect_returned";}catch(Exception e){return "unknown";}},main)
    .thenCompose(effect->CompletableFuture.supplyAsync(()->{try{
       String status2=effect;
       if(effect.equals("effect_returned")){Snapshot after=observer.read(i);status2=matches(i,after)&&!expected.equals(after)?"changed_unverified":"unknown";}
       write(file(i,".result"),status2);return status2;
      }catch(Exception e){return "unknown";}},io));});});
 }
}