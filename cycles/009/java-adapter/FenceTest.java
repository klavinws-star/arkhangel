import java.nio.file.*;import java.util.*;
public class FenceTest{
 static int n;static void check(boolean b){if(!b)throw new AssertionError("case "+n);n++;}
 static class P implements ActionFence.Port{boolean safe=true,thread=true,fail=false;int count;long rev;public boolean onThread(){return thread;}public boolean safe(ActionFence.Intent i){return safe;}public ActionFence.Snapshot observe(ActionFence.Intent i){return new ActionFence.Snapshot("world","actor","pos",rev==0?"log":"air","inv","idle",rev);}public void perform(ActionFence.Intent i){count++;rev++;if(fail)throw new IllegalStateException();}}
 static ActionFence.Intent intent(int step){return new ActionFence.Intent(UUID.fromString("12345678-1234-1234-1234-123456789abc"),step,1,"world","actor","break","pos");}
 public static void main(String[] args)throws Exception{Path d=Files.createTempDirectory(Path.of(args[0]),"fence-");P p=new P();boolean[] grant={true};var a=new ActionFence(d,i->grant[0]&&i.generation()==1,p);var t=intent(0);var before=p.observe(t);
 p.thread=false;check(a.run(t,before).equals("denied"));p.thread=true;
 grant[0]=false;check(a.run(t,before).equals("denied"));grant[0]=true;
 p.safe=false;check(a.run(t,before).equals("unsafe"));p.safe=true;
 p.rev=1;check(a.run(t,before).equals("stale"));p.rev=0;check(p.count==0);
 check(a.run(t,before).equals("changed_unverified"));check(Files.exists(d.resolve(t.dispatch()+"-0.attempt")));
 var b=new ActionFence(d,i->true,p);check(b.run(t,p.observe(t)).equals("reconcile_required"));check(p.count==1);
 var t2=intent(1);p.fail=true;check(b.run(t2,p.observe(t2)).equals("unknown"));check(p.rev==2);
 var c=new ActionFence(d,i->true,p);check(c.run(t2,p.observe(t2)).equals("reconcile_required"));check(!Files.exists(d.resolve(t2.dispatch()+"-1.result")));
 var t3=intent(2);int[] calls={0};var e=new ActionFence(d,i->++calls[0]<3,p);check(e.run(t3,p.observe(t3)).equals("cancelled_before_effect"));check(p.count==2);
 System.out.println("RESULT "+n);}
}