import java.util.*;
public class AdapterTest{
 static int n;
 static void check(boolean b){if(!b)throw new AssertionError("case "+n);n++;}
 static class P implements GuardedAdapter.Port{
 boolean thread=true,safe=true,report=true,change=false,fail=false;int performed=0;long rev=0;
 public boolean mainThread(){return thread;}public boolean safeTarget(){return safe;}
 public GuardedAdapter.Snapshot observe(){return new GuardedAdapter.Snapshot("world","actor",rev==0?"stone":"air","inv",rev);}
 public boolean perform(){performed++;if(change)rev++;if(fail)throw new IllegalStateException();return report;}
 }
 public static void main(String[] args){P p=new P();boolean[] grant={true};var a=new GuardedAdapter(t->grant[0]&&t.owner().equals("trusted")&&t.generation()==2,p);
 var t=new GuardedAdapter.Ticket("trusted","d",2,0);var before=p.observe();
 p.thread=false;check(a.run(t,before).status().equals("wrong_thread"));p.thread=true;
 grant[0]=false;check(a.run(t,before).status().equals("denied"));grant[0]=true;
 check(a.run(new GuardedAdapter.Ticket("fake","d",2,0),before).status().equals("denied"));
 check(a.run(new GuardedAdapter.Ticket("trusted","d",1,0),before).status().equals("denied"));
 p.safe=false;check(a.run(t,before).status().equals("unsafe_target"));p.safe=true;
 p.rev=1;check(a.run(t,before).status().equals("stale"));p.rev=0;check(p.performed==0);
 check(a.run(t,before).status().equals("unknown"));check(a.run(t,before).status().equals("reconcile_required"));check(p.performed==1);
 var t2=new GuardedAdapter.Ticket("trusted","d",2,1);p.change=true;p.fail=true;
 check(a.run(t2,before).status().equals("unknown"));check(p.rev==1);check(a.run(t2,p.observe()).status().equals("reconcile_required"));
 var t3=new GuardedAdapter.Ticket("trusted","d",2,2);p.fail=false;
 check(a.run(t3,p.observe()).status().equals("changed_unverified"));
 System.out.println("RESULT "+n);
 }
}
