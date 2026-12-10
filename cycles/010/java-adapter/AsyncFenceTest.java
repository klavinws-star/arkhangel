import java.nio.file.*;import java.util.*;import java.util.concurrent.*;import java.util.concurrent.atomic.*;
public class AsyncFenceTest{
 static int n;static void check(boolean b){if(!b)throw new AssertionError("case "+n);n++;}
 static AsyncFence.Intent i(int step){return new AsyncFence.Intent(UUID.fromString("12345678-1234-1234-1234-123456789abc"),step,1,"world","actor","pos");}
 static class P implements AsyncFence.Port{
  volatile long revision;volatile int effects;volatile boolean fail;
  public boolean onThread(){return Thread.currentThread().getName().equals("fixture-main");}
  public boolean safe(AsyncFence.Intent i){return onThread();}
  public AsyncFence.Snapshot observe(AsyncFence.Intent i){if(!onThread())throw new AssertionError("wrong thread");return read();}
  AsyncFence.Snapshot read(){return new AsyncFence.Snapshot("world","actor","pos",revision==0?"log":"air",effects,revision);}
  public void perform(AsyncFence.Intent i){if(!onThread())throw new AssertionError("wrong thread");effects++;revision++;if(fail)throw new IllegalStateException();}
 }
 public static void main(String[] args)throws Exception{
 Path d=Files.createTempDirectory(Path.of(args[0]),"async-");var p=new P();var grant=new AtomicBoolean(true);var main=Executors.newSingleThreadExecutor(r->new Thread(r,"fixture-main"));var io=Executors.newSingleThreadExecutor(r->new Thread(r,"fixture-io"));AtomicInteger observations=new AtomicInteger();
 try{
 var a=new AsyncFence(d,io,main,i->grant.get(),p,i->{if(!Thread.currentThread().getName().equals("fixture-io"))throw new AssertionError("wrong observer thread");observations.incrementAndGet();return p.read();});
 check(a.run(i(0),p.read()).get(5,TimeUnit.SECONDS).equals("changed_unverified"));check(p.effects==1);check(observations.get()==1);
 var b=new AsyncFence(d,io,main,i->grant.get(),p,i->p.read());
 check(b.run(i(0),p.read()).get(5,TimeUnit.SECONDS).equals("reconcile_required"));check(p.effects==1);
 // Hold the journal executor so a cancellation can occur between preparation and main-thread action.
 var held=new CountDownLatch(1);var release=new CountDownLatch(1);io.submit(()->{held.countDown();try{release.await(5,TimeUnit.SECONDS);}catch(InterruptedException e){Thread.currentThread().interrupt();}});held.await();
 var job=b.run(i(1),p.read());main.submit(()->{}).get(5,TimeUnit.SECONDS);grant.set(false);release.countDown();check(job.get(5,TimeUnit.SECONDS).equals("cancelled_before_effect"));check(p.effects==1);grant.set(true);
 var held2=new CountDownLatch(1);var release2=new CountDownLatch(1);io.submit(()->{held2.countDown();try{release2.await(5,TimeUnit.SECONDS);}catch(InterruptedException e){Thread.currentThread().interrupt();}});held2.await();
 var job2=b.run(i(2),p.read());main.submit(()->{}).get(5,TimeUnit.SECONDS);p.revision++;release2.countDown();check(job2.get(5,TimeUnit.SECONDS).equals("stale_before_effect"));check(p.effects==1);
 p.fail=true;check(b.run(i(3),p.read()).get(5,TimeUnit.SECONDS).equals("unknown"));check(p.effects==2);check(b.run(i(3),p.read()).get(5,TimeUnit.SECONDS).equals("reconcile_required"));
 check(Files.exists(d.resolve(i(3).dispatch()+"-3.attempt")));check(Files.exists(d.resolve(i(3).dispatch()+"-3.result")));
 grant.set(false);check(b.run(i(4),p.read()).get(5,TimeUnit.SECONDS).equals("denied"));
 System.out.println("RESULT "+n);
 }finally{main.shutdownNow();io.shutdownNow();}
 }
}