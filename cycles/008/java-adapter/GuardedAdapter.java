import java.util.*;import java.util.concurrent.*;
/** Contract only. Authority must be provided by trusted host, not request payload. */
public final class GuardedAdapter {
 public record Ticket(String owner,String dispatch,long generation,int step){}
 public record Snapshot(String world,String actor,String block,String inventory,long revision){}
 public record Receipt(String status,Snapshot before,Snapshot after){}
 public interface Authority {boolean permits(Ticket t);}
 public interface Port {boolean mainThread();boolean safeTarget();Snapshot observe();boolean perform();}
 private final Authority auth;private final Port port;private final Set<Ticket> attempted=new HashSet<>();
 public GuardedAdapter(Authority auth,Port port){this.auth=Objects.requireNonNull(auth);this.port=Objects.requireNonNull(port);}
 public synchronized Receipt run(Ticket t,Snapshot expected){
  if(!port.mainThread())return new Receipt("wrong_thread",null,null);
  if(!auth.permits(t))return new Receipt("denied",null,null);
  if(attempted.contains(t))return new Receipt("reconcile_required",null,null);
  if(!port.safeTarget())return new Receipt("unsafe_target",null,null);
  Snapshot before=port.observe();
  if(!Objects.equals(expected,before))return new Receipt("stale",before,null);
  if(!auth.permits(t))return new Receipt("denied",before,null);
  attempted.add(t);
  boolean reported;
  try{reported=port.perform();}catch(Exception e){return new Receipt("unknown",before,null);}
  Snapshot after;
  try{after=port.observe();}catch(Exception e){return new Receipt("unknown",before,null);}
  // Never infer success from return alone; actual adapter requires action-specific predicate and attribution.
  boolean changed=!before.equals(after);
  return new Receipt(changed?"changed_unverified":reported?"unknown":"no_change",before,after);
 }
}
