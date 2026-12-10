import java.io.*;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;
import static java.nio.file.StandardOpenOption.*;

/** Actual Java processes, synthetic external world files; no Minecraft or Windows authority IPC. */
public final class AsyncFenceTest {
    private static int n;
    private static void check(boolean b,String title){if(!b)throw new AssertionError(title);n++;System.out.println("PASS "+n+" "+title);}
    private static final UUID D=UUID.fromString("f18fc8fa-99e1-4d6c-9ab8-b31ad41a0048");
    private static AsyncFence.Intent i(int step){return new AsyncFence.Intent(D,step,1,"world-a","actor-a","pos-a");}
    private static AsyncFence.Snapshot before(){return new AsyncFence.Snapshot("world-a","actor-a","pos-a","log",10,0);}
    private static void save(Path p,AsyncFence.Observation o)throws Exception{
        var s=o.snapshot();String value=String.join("\t",s.world(),s.actor(),s.target(),s.block(),Integer.toString(s.items()),Long.toString(s.revision()),o.dispatch().toString(),Integer.toString(o.step()),Long.toString(o.generation()),o.nonce());
        Path tmp=p.resolveSibling("world-next-"+UUID.randomUUID());
        try(var c=FileChannel.open(tmp,CREATE_NEW,WRITE)){
            var b=ByteBuffer.wrap(value.getBytes(StandardCharsets.UTF_8));while(b.hasRemaining())c.write(b);c.force(true);
        }
        Files.move(tmp,p,StandardCopyOption.ATOMIC_MOVE,StandardCopyOption.REPLACE_EXISTING);
    }
    private static AsyncFence.Observation load(Path p)throws Exception{
        String[] x=Files.readString(p).split("\t",-1);if(x.length!=10)throw new IOException("invalid external fixture");
        return new AsyncFence.Observation(new AsyncFence.Snapshot(x[0],x[1],x[2],x[3],Integer.parseInt(x[4]),Long.parseLong(x[5])),UUID.fromString(x[6]),Integer.parseInt(x[7]),Long.parseLong(x[8]),x[9]);
    }
    private static void reset(Path world)throws Exception{save(world,new AsyncFence.Observation(before(),new UUID(0,0),0,0,"initial"));}
    private static final class P implements AsyncFence.Port{
        final Path world; final String mode; final AtomicBoolean safe=new AtomicBoolean(true); final AtomicBoolean throwAfter=new AtomicBoolean(false);
        P(Path w,String mode){world=w;this.mode=mode;}
        public boolean onThread(){return Thread.currentThread().getName().equals("fixture-main");}
        public boolean safe(AsyncFence.Intent i){return onThread()&&safe.get();}
        public AsyncFence.Snapshot observe(AsyncFence.Intent i){if(!onThread())throw new AssertionError("wrong main thread");try{return load(world).snapshot();}catch(Exception e){throw new IllegalStateException(e);}}
        public void perform(AsyncFence.Intent i,String nonce)throws Exception{
            if(!onThread())throw new AssertionError("wrong effect thread");
            if(mode.equals("before"))Runtime.getRuntime().halt(73);
            AsyncFence.Snapshot s=observe(i);
            save(world,new AsyncFence.Observation(new AsyncFence.Snapshot(s.world(),s.actor(),s.target(),"air",s.items()+1,s.revision()+1),i.dispatch(),i.step(),i.generation(),mode.equals("wrong")?"wrong-nonce":nonce));
            if(mode.equals("after"))Runtime.getRuntime().halt(74);
            if(throwAfter.get())throw new IOException("fixture exception after effect");
        }
    }
    private static final class Env implements AutoCloseable{
        final ExecutorService main=Executors.newSingleThreadExecutor(r->new Thread(r,"fixture-main"));
        final ExecutorService io=Executors.newSingleThreadExecutor(r->new Thread(r,"fixture-io"));
        final AtomicBoolean grant=new AtomicBoolean(true);final P p;final AsyncFence f;
        Env(Path dir,String worker,String mode,int capacity)throws Exception{
            p=new P(dir.resolve("world.tsv"),mode);
            f=new AsyncFence(dir.resolve("journal"),main,io,i->grant.get()&&i.generation()==1,p,i->{if(!Thread.currentThread().getName().equals("fixture-io"))throw new AssertionError("wrong observer thread");return load(p.world);},capacity,worker);
        }
        public void close()throws Exception{try{long end=System.nanoTime()+TimeUnit.SECONDS.toNanos(5);while(f.outstanding()!=0&&System.nanoTime()<end)Thread.sleep(1);f.close();}finally{main.shutdownNow();io.shutdownNow();}}
    }
    private static String get(CompletableFuture<String> f)throws Exception{return f.get(8,TimeUnit.SECONDS);}
    private static Path fresh(Path root,String name)throws Exception{Path d=root.resolve(name);Files.createDirectories(d);reset(d.resolve("world.tsv"));return d;}
    private static Path record(Path d,int step,String suffix){return d.resolve("journal").resolve(D+"-"+step+suffix);}
    private static Process spawn(Path d,String worker,String mode)throws IOException{
        return new ProcessBuilder(Path.of(System.getProperty("java.home"),"bin","java").toString(),"-Xmx64m","-cp",System.getProperty("java.class.path"),"AsyncFenceTest","worker",d.toString(),worker,mode).redirectErrorStream(true).redirectOutput(d.resolve("worker.log").toFile()).start();
    }
    private static void exit(Process p,int expected)throws Exception{if(!p.waitFor(15,TimeUnit.SECONDS)){p.destroyForcibly();p.waitFor();throw new AssertionError("child timed out");}check(p.exitValue()==expected,"actual child exit "+expected);}
    public static void main(String[] args)throws Exception{
        if(args[0].equals("worker")){
            try(Env e=new Env(Path.of(args[1]),args[2],args[3],2)){
                if(args[3].equals("hold")){
                    Path d=Path.of(args[1]);Files.writeString(d.resolve("ready"),"held",CREATE_NEW);
                    long end=System.nanoTime()+TimeUnit.SECONDS.toNanos(10);
                    while(!Files.exists(d.resolve("release"))&&System.nanoTime()<end)Thread.sleep(10);
                    if(!Files.exists(d.resolve("release")))throw new IOException("lease fixture timeout");
                }else System.out.println(get(e.f.run(i(0),before())));
            }
            return;
        }
        if(args[0].equals("recovery")){
            try(Env e=new Env(Path.of(args[1]),"restarted-coordinator","normal",2)){
                String status=get(e.f.recover(i(0)));System.out.println("RECOVERY "+status);
                if(!status.equals("verified_applied"))System.exit(9);
            }
            return;
        }
        Path root=Files.createTempDirectory(Path.of(args[0]),"evidence-");
        System.out.println("EVIDENCE "+root);
        Path d=fresh(root,"normal");
        try(Env e=new Env(d,"normal-worker","normal",2)){
            boolean refused=false;try(var x=new AsyncFence(d.resolve("journal"),e.main,e.io,j->true,e.p,j->load(e.p.world),1,"second-owner")){}catch(IOException ex){refused=true;}
            check(refused,"second journal owner denied");
            e.grant.set(false);check(get(e.f.run(i(0),before())).equals("denied"),"ungranted action refused");e.grant.set(true);
            e.p.safe.set(false);check(get(e.f.run(i(0),before())).equals("unsafe"),"unsafe action refused");e.p.safe.set(true);
            check(get(e.f.run(i(0),new AsyncFence.Snapshot("world-a","actor-a","pos-a","log",11,0))).equals("stale"),"stale expected inventory refused");
            check(get(e.f.run(i(0),before())).equals("verified_applied"),"exact attributed log-break fixture observed");
            check(load(e.p.world).snapshot().items()==11,"exact item delta");
            check(Files.readString(record(d,0,".result")).split("\t",-1).length==13,"durable receipt contains full evidence");
        }
        reset(d.resolve("world.tsv"));
        try(Env e=new Env(d,"normal-reopen","normal",2)){
            check(get(e.f.run(i(0),before())).equals("reconcile_required"),"replay denied after owner recreation");
            check(get(e.f.run(i(1),before())).equals("verified_applied"),"valid terminal evidence releases next dispatch step");
        }
        d=fresh(root,"queue-cancel");
        try(Env e=new Env(d,"queue-worker","normal",2)){
            CountDownLatch held=new CountDownLatch(1),release=new CountDownLatch(1);
            e.io.submit(()->{held.countDown();try{release.await(8,TimeUnit.SECONDS);}catch(InterruptedException ex){Thread.currentThread().interrupt();}});
            if(!held.await(3,TimeUnit.SECONDS))throw new AssertionError("IO gate");
            var a=e.f.run(i(0),before());e.main.submit(()->{}).get(3,TimeUnit.SECONDS);
            var b=e.f.run(i(1),before());check(get(e.f.run(i(2),before())).equals("queue_full"),"bounded two-slot queue");
            check(a.cancel(false),"caller can cancel its detached future");
            check(e.f.outstanding()==2,"caller cancellation retains internal ownership");
            boolean closeDenied=false;try{e.f.close();}catch(IOException ex){closeDenied=true;}check(closeDenied,"cannot release owner with work pending");
            e.grant.set(false);release.countDown();check(get(b).equals("denied"),"queued revoked grant denied");
            long until=System.nanoTime()+TimeUnit.SECONDS.toNanos(5);while(e.f.outstanding()!=0&&System.nanoTime()<until)Thread.sleep(1);
            check(Files.readString(record(d,0,".result")).endsWith("\tcancelled_before_effect"),"revocation between reserve and effect durably recorded");
            check(load(e.p.world).snapshot().equals(before()),"cancel preserved fixture world");
        }
        d=fresh(root,"stale");
        try(Env e=new Env(d,"stale-worker","normal",2)){
            CountDownLatch held=new CountDownLatch(1),release=new CountDownLatch(1);
            e.io.submit(()->{held.countDown();try{release.await(8,TimeUnit.SECONDS);}catch(InterruptedException ex){Thread.currentThread().interrupt();}});held.await();
            var a=e.f.run(i(0),before());e.main.submit(()->{}).get(3,TimeUnit.SECONDS);
            save(e.p.world,new AsyncFence.Observation(new AsyncFence.Snapshot("world-a","actor-a","pos-a","log",12,1),new UUID(0,0),0,0,"external"));release.countDown();
            check(get(a).equals("stale_before_effect"),"state changed during off-thread preparation");
            check(load(e.p.world).snapshot().items()==12,"no extra effect after stale state");
        }
        d=fresh(root,"wrong-attribution");
        try(Env e=new Env(d,"wrong-worker","wrong",2)){
            check(get(e.f.run(i(0),before())).equals("unknown"),"correct delta with wrong nonce is not success");
            reset(e.p.world);check(get(e.f.run(i(1),before())).equals("reconcile_required"),"unattributed effect blocks subsequent tasks");
        }
        d=fresh(root,"exception");
        try(Env e=new Env(d,"exception-worker","normal",2)){
            e.p.throwAfter.set(true);check(get(e.f.run(i(0),before())).equals("unknown"),"exception after simulated effect remains unknown");
            check(load(e.p.world).snapshot().items()==11,"external effect persisted despite exception");
        }
        d=fresh(root,"cross-process-lease");String worker=UUID.randomUUID().toString();Process child=spawn(d,worker,"hold");
        try{
            long end=System.nanoTime()+TimeUnit.SECONDS.toNanos(5);
            while(!Files.exists(d.resolve("ready"))&&child.isAlive()&&System.nanoTime()<end)Thread.sleep(10);
            check(Files.exists(d.resolve("ready"))&&child.isAlive(),"separate child holds actual journal lease");
            boolean denied=false;try(Env e=new Env(d,"competing-process","normal",2)){}catch(IOException ex){denied=true;}
            check(denied,"actual cross-process journal lease excludes second owner");
            boolean liveRejected=false;try{AsyncFence.persistStopped(d.resolve("journal"),i(0),child,worker);}catch(IOException ex){liveRejected=true;}
            check(liveRejected,"live process cannot yield stopped witness");
            Files.writeString(d.resolve("release"),"release",CREATE_NEW);exit(child,0);
        }finally{if(child.isAlive()){child.destroyForcibly();child.waitFor();}}
        try(Env e=new Env(d,"released-owner","normal",2)){check(get(e.f.run(i(0),before())).equals("verified_applied"),"owner lease reusable after actual child exit");}
        d=fresh(root,"crash-after");worker=UUID.randomUUID().toString();child=spawn(d,worker,"after");exit(child,74);
        check(Files.exists(record(d,0,".attempt"))&&!Files.exists(record(d,0,".result")),"crash after effect before final receipt");
        check(load(d.resolve("world.tsv")).snapshot().items()==11,"independent file preserves effect across process exit");
        try(Env e=new Env(d,"unwitnessed-restart","normal",2)){check(get(e.f.recover(i(0))).equals("stop_unverified"),"no PID-only recovery");}
        boolean mismatch=false;try{AsyncFence.persistStopped(d.resolve("journal"),i(0),child,"fake-worker");}catch(IOException ex){mismatch=true;}check(mismatch,"wrong launched worker identity rejected");
        AsyncFence.persistStopped(d.resolve("journal"),i(0),child,worker);check(Files.exists(record(d,0,".stopped")),"actual Process handle exit witness persisted");
        AsyncFence.Observation good=load(d.resolve("world.tsv"));save(d.resolve("world.tsv"),new AsyncFence.Observation(good.snapshot(),good.dispatch(),good.step(),good.generation(),"wrong"));
        try(Env e=new Env(d,"invalid-observation","normal",2)){check(get(e.f.recover(i(0))).equals("unknown"),"wrong attributed observation blocks recovery");}
        save(d.resolve("world.tsv"),good);
        Process restart=new ProcessBuilder(Path.of(System.getProperty("java.home"),"bin","java").toString(),"-Xmx64m","-cp",System.getProperty("java.class.path"),"AsyncFenceTest","recovery",d.toString()).redirectErrorStream(true).redirectOutput(d.resolve("recovery.log").toFile()).start();exit(restart,0);
        check(Files.readString(record(d,0,".recovery")).contains("\tverified_applied\t"),"separate restarted coordinator recovered exact effect");
        check(load(d.resolve("world.tsv")).snapshot().items()==11,"recovery did not repeat effect");
        try(Env e=new Env(d,"later-owner","normal",2)){check(get(e.f.recover(i(0))).equals("already_terminal"),"recovery is terminal and idempotent");reset(e.p.world);check(get(e.f.run(i(0),before())).equals("reconcile_required"),"terminal dispatch not replayable");}
        d=fresh(root,"crash-before");worker=UUID.randomUUID().toString();child=spawn(d,worker,"before");exit(child,73);AsyncFence.persistStopped(d.resolve("journal"),i(0),child,worker);
        try(Env e=new Env(d,"before-owner","normal",2)){
            check(get(e.f.recover(i(0))).equals("unknown"),"no effect proof does not authorize replay");
            check(get(e.f.run(i(1),before())).equals("reconcile_required"),"unresolved crash blocks next task");
            check(load(e.p.world).snapshot().equals(before()),"crash-before fixture unchanged");
        }
        d=fresh(root,"corrupt-receipt");
        try(Env e=new Env(d,"corrupt-worker","normal",2)){check(get(e.f.run(i(0),before())).equals("verified_applied"),"create evidence for corruption test");}
        Files.writeString(record(d,0,".result"),"truncated");reset(d.resolve("world.tsv"));
        try(Env e=new Env(d,"corrupt-reopen","normal",2)){check(get(e.f.run(i(1),before())).equals("reconcile_required"),"corrupt receipt fails closed");}
        System.out.println("RESULT "+n);
    }
}
