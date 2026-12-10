package rate
import ("testing";"time")
func TestArkIssue69419Immediate(t *testing.T){
 start:=time.Unix(100,0)
 lim:=NewLimiter(1,10)
 first:=lim.ReserveN(start,10)
 second:=lim.ReserveN(start,1)
 if !first.OK()||!second.OK()||second.DelayFrom(start)!=time.Second{t.Fatal("setup failed")}
 first.CancelAt(start)
 if got:=lim.TokensAt(start);got!=9{t.Fatalf("reported immediate cancellation: got %v want 9",got)}
}
func TestArkPreserveFutureReservation(t *testing.T){
 start:=time.Unix(100,0)
 lim:=NewLimiter(1,2)
 lim.ReserveN(start,2)
 first:=lim.ReserveN(start,1)
 second:=lim.ReserveN(start,1)
 first.CancelAt(start)
 if got:=lim.TokensAt(start);got!=-2||second.DelayFrom(start)!=2*time.Second{t.Fatalf("future reservation changed: %v",got)}
}
func TestArkPreserveLateCancellation(t *testing.T){
 start:=time.Unix(100,0);lim:=NewLimiter(1,2);r:=lim.ReserveN(start,2)
 late:=start.Add(time.Second);before:=lim.TokensAt(late);r.CancelAt(late)
 if got:=lim.TokensAt(late);got!=before{t.Fatalf("late cancellation changed tokens: %v",got)}
}
func TestArkPreserveInvalidCancellation(t *testing.T){
 start:=time.Unix(100,0);lim:=NewLimiter(1,2);r:=lim.ReserveN(start,3)
 if r.OK(){t.Fatal("invalid reservation succeeded")};r.CancelAt(start)
 if got:=lim.TokensAt(start);got!=2{t.Fatalf("invalid reservation changed tokens: %v",got)}
}
