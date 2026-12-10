import java.io.*;
import java.nio.ByteBuffer;
import java.nio.channels.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.Supplier;
import static java.nio.file.StandardOpenOption.*;

/** Cycle 011: isolated, one-action (break log) contract. Trusted host and observer only.
 *  Constructor/close and supervisor witness operations must run off the game thread.
 *  Never deploy to a live Minecraft world until authority and action-specific evidence are integrated. */
public final class AsyncFence implements AutoCloseable {
    public record Intent(UUID dispatch, int step, long generation, String world, String actor, String target) {}
    public record Snapshot(String world, String actor, String target, String block, int items, long revision) {}
    public record Observation(Snapshot snapshot, UUID dispatch, int step, long generation, String nonce) {}
    public interface Authority { boolean permits(Intent i); }
    public interface Port {
        boolean onThread(); boolean safe(Intent i); Snapshot observe(Intent i);
        void perform(Intent i, String nonce) throws Exception;
    }
    public interface Observer { Observation read(Intent i) throws Exception; }
    private record Attempt(Intent intent, Snapshot before, long pid, String worker, String nonce) {}
    private final Path dir;
    private final Executor main, io;
    private final Authority auth;
    private final Port port;
    private final Observer observer;
    private final String worker;
    private final int capacity;
    private final FileChannel leaseChannel;
    private final FileLock lease;
    private CompletableFuture<Void> tail = CompletableFuture.completedFuture(null);
    private int outstanding;
    private boolean closed;

    public AsyncFence(Path dir, Executor main, Executor io, Authority auth, Port port,
                      Observer observer, int capacity, String worker) throws IOException {
        if (capacity < 1 || capacity > 16 || !id(worker)) throw new IllegalArgumentException("capacity/worker");
        this.dir = dir.toAbsolutePath().normalize(); this.main = Objects.requireNonNull(main);
        this.io = Objects.requireNonNull(io); this.auth = Objects.requireNonNull(auth);
        this.port = Objects.requireNonNull(port); this.observer = Objects.requireNonNull(observer);
        this.capacity = capacity; this.worker = worker;
        Files.createDirectories(this.dir);
        leaseChannel = FileChannel.open(this.dir.resolve("owner.lock"), CREATE, WRITE);
        try {
            lease = leaseChannel.tryLock();
            if (lease == null) throw new IOException("journal owned by another process");
        } catch (IOException | OverlappingFileLockException e) {
            leaseChannel.close(); throw new IOException("journal owner unavailable", e);
        }
    }
    private static boolean id(String s) { return s != null && s.matches("[A-Za-z0-9._:/,-]{1,160}"); }
    private static boolean valid(Intent i, Snapshot s) {
        return i != null && i.dispatch != null && i.step >= 0 && i.step <= 64 && i.generation >= 0
            && id(i.world) && id(i.actor) && id(i.target) && s != null && matches(i,s)
            && "log".equals(s.block) && s.items >= 0 && s.items < Integer.MAX_VALUE && s.revision >= 0 && s.revision < Long.MAX_VALUE;
    }
    private static boolean matches(Intent i, Snapshot s) {
        return s != null && i.world.equals(s.world) && i.actor.equals(s.actor) && i.target.equals(s.target);
    }
    private static String key(Intent i) { return i.dispatch + "-" + i.step; }
    private Path file(Intent i, String suffix) { return dir.resolve(key(i)+suffix); }
    private static String digest(byte[] b) throws Exception { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(b)); }
    private static String digest(Path p) throws Exception { return digest(read(p)); }
    private static byte[] read(Path p) throws IOException {
        try (InputStream in = Files.newInputStream(p)) {
            byte[] b = in.readNBytes(8193); if (b.length > 8192) throw new IOException("record too large"); return b;
        }
    }
    private static String text(Path p) throws IOException { return new String(read(p),StandardCharsets.UTF_8); }
    private static void create(Path p, String s) throws IOException {
        byte[] b = s.getBytes(StandardCharsets.UTF_8); if (b.length > 8192) throw new IOException("record too large");
        try (FileChannel c = FileChannel.open(p, CREATE_NEW, WRITE)) {
            ByteBuffer buf = ByteBuffer.wrap(b); while(buf.hasRemaining()) c.write(buf); c.force(true);
        }
    }
    private static String encode(Attempt a) {
        Intent i=a.intent; Snapshot s=a.before;
        return String.join("\t", "v1", i.dispatch.toString(), Integer.toString(i.step), Long.toString(i.generation), i.world,i.actor,i.target,
            s.block,Integer.toString(s.items),Long.toString(s.revision),Long.toString(a.pid),a.worker,a.nonce);
    }
    private static Attempt decode(Path f) throws IOException {
        try {
            String[] p=text(f).split("\t",-1); if(p.length!=13 || !p[0].equals("v1")) throw new IOException("invalid attempt");
            Intent i=new Intent(UUID.fromString(p[1]),Integer.parseInt(p[2]),Long.parseLong(p[3]),p[4],p[5],p[6]);
            Snapshot s=new Snapshot(p[4],p[5],p[6],p[7],Integer.parseInt(p[8]),Long.parseLong(p[9]));
            Attempt a=new Attempt(i,s,Long.parseLong(p[10]),p[11],p[12]);
            if(!valid(i,s)||a.pid<=0||!id(a.worker)||!id(a.nonce)||!f.getFileName().toString().equals(key(i)+".attempt")) throw new IOException("invalid attempt identity");
            return a;
        } catch(RuntimeException e) { throw new IOException("corrupt attempt",e); }
    }
    private static boolean terminal(String status) {
        return Set.of("verified_applied","cancelled_before_effect","stale_before_effect").contains(status);
    }
    private boolean receiptTerminal(Path record, String hash, Attempt a) throws IOException {
        if(!Files.exists(record)) return false;
        String[] x=text(record).split("\t",-1);
        if(x.length<3||!x[0].equals("v1")||!x[1].equals(hash)||!terminal(x[2]))return false;
        if(!x[2].equals("verified_applied"))return x.length==3;
        try{return x.length==13 && attributed(a,new Observation(new Snapshot(x[3],x[4],x[5],x[6],Integer.parseInt(x[7]),Long.parseLong(x[8])),UUID.fromString(x[9]),Integer.parseInt(x[10]),Long.parseLong(x[11]),x[12]));}catch(RuntimeException e){return false;}
    }
    private boolean hasUnresolved() throws Exception {
        try(DirectoryStream<Path> files=Files.newDirectoryStream(dir,"*.attempt")) {
            int count=0;
            for(Path f:files) {
                if(++count>4096)throw new IOException("journal history limit; explicit review required");
                Attempt a=decode(f); String h=digest(f);
                if(!receiptTerminal(file(a.intent,".result"),h,a) && !receiptTerminal(file(a.intent,".recovery"),h,a)) return true;
            }
        }
        return false;
    }
    private void receipt(Attempt a,String suffix,String status,Observation o) throws Exception {
        String record="v1\t"+digest(file(a.intent,".attempt"))+"\t"+status;
        if(status.equals("verified_applied")){
            if(!attributed(a,o))throw new IOException("unverified evidence");
            Snapshot s=o.snapshot;
            record+="\t"+String.join("\t",s.world,s.actor,s.target,s.block,Integer.toString(s.items),Long.toString(s.revision),o.dispatch.toString(),Integer.toString(o.step),Long.toString(o.generation),o.nonce);
        }
        create(file(a.intent,suffix),record);
    }
    private static boolean attributed(Attempt a,Observation o) {
        if(o==null || !matches(a.intent,o.snapshot) || !a.intent.dispatch.equals(o.dispatch) || a.intent.step!=o.step || a.intent.generation!=o.generation || !a.nonce.equals(o.nonce)) return false;
        Snapshot s=o.snapshot;
        return "air".equals(s.block) && s.items==a.before.items+1 && s.revision==a.before.revision+1;
    }
    /** Enqueue serially; caller cancellation of returned copy never abandons running work. */
    public synchronized CompletableFuture<String> run(Intent i, Snapshot expected) {
        if(!valid(i,expected)) return CompletableFuture.completedFuture("invalid");
        return enqueue(()->execute(i,expected));
    }
    private synchronized CompletableFuture<String> enqueue(Supplier<CompletableFuture<String>> job) {
        if(closed) return CompletableFuture.completedFuture("closed");
        if(outstanding>=capacity) return CompletableFuture.completedFuture("queue_full");
        outstanding++;
        CompletableFuture<String> internal=tail.handle((v,e)->null).thenCompose(v->job.get()).exceptionally(e->"unknown");
        tail=internal.handle((v,e)->{ synchronized(this){outstanding--;} return null; });
        return internal.copy();
    }
    private CompletableFuture<String> execute(Intent i, Snapshot expected) {
        // Preflight and every world read on designated main; disk and independent observation on IO.
        return CompletableFuture.supplyAsync(()->{
            if(!port.onThread()||!auth.permits(i))return "denied";
            if(!port.safe(i))return "unsafe";
            return expected.equals(port.observe(i))?"ready":"stale";
        },main).thenCompose(status->{
            if(!status.equals("ready"))return CompletableFuture.completedFuture(status);
            Attempt a=new Attempt(i,expected,ProcessHandle.current().pid(),worker,UUID.randomUUID().toString());
            return CompletableFuture.supplyAsync(()->{
                try {
                    if(port.onThread())return "journal_error";
                    if(Files.exists(file(i,".attempt"))||hasUnresolved())return "reconcile_required";
                    create(file(i,".attempt"),encode(a));return "reserved";
                }catch(Exception e){return "journal_error";}
            },io).thenCompose(reserved->{
                if(!reserved.equals("reserved"))return CompletableFuture.completedFuture(reserved);
                return CompletableFuture.supplyAsync(()->{
                    if(!port.onThread()||!auth.permits(i))return "cancelled_before_effect";
                    if(!port.safe(i)||!expected.equals(port.observe(i)))return "stale_before_effect";
                    try{port.perform(i,a.nonce);return "effect_returned";}catch(Exception e){return "unknown";}
                },main).thenCompose(effect->CompletableFuture.supplyAsync(()->{
                    try {
                        if(port.onThread())return "unknown";
                        Observation o=effect.equals("effect_returned")?observer.read(i):null;
                        String status2=effect.equals("effect_returned")?(attributed(a,o)?"verified_applied":"unknown"):effect;
                        receipt(a,".result",status2,o);return status2;
                    }catch(Exception e){return "unknown";}
                },io));
            });
        });
    }
    /** Called by a trusted supervisor holding the actual spawned Process handle, after observed exit.
     *  Never infer stop from a PID alone. Expected worker identity is supplied at process launch. */
    public static void persistStopped(Path dir, Intent i, Process child, String launchedWorker) throws Exception {
        if(child.isAlive()) throw new IOException("worker still alive");
        Path f=dir.resolve(key(i)+".attempt");
        // Acquire the same journal OS lease to avoid racing a replacement coordinator.
        try(FileChannel c=FileChannel.open(dir.resolve("owner.lock"),CREATE,WRITE);FileLock l=c.tryLock()){
            if(l==null)throw new IOException("journal owned");
            Attempt a=decode(f);
            if(!a.intent.equals(i)||a.pid!=child.pid()||!a.worker.equals(launchedWorker)) throw new IOException("child identity mismatch");
            create(dir.resolve(key(i)+".stopped"),String.join("\t","v1",digest(f),Long.toString(child.pid()),launchedWorker,Integer.toString(child.exitValue())));
        }
    }
    public synchronized CompletableFuture<String> recover(Intent i) {
        if(i==null||i.dispatch==null||i.step<0||i.step>64) return CompletableFuture.completedFuture("invalid");
        return enqueue(()->CompletableFuture.supplyAsync(()->{
            try {
                if(port.onThread())return "unknown";
                Attempt a=decode(file(i,".attempt")); if(!a.intent.equals(i))return "identity_mismatch";
                String h=digest(file(i,".attempt"));
                if(receiptTerminal(file(i,".result"),h,a)||receiptTerminal(file(i,".recovery"),h,a))return "already_terminal";
                if(!Files.exists(file(i,".stopped")))return "stop_unverified";
                String[] w=text(file(i,".stopped")).split("\t",-1);
                if(w.length!=5||!w[0].equals("v1")||!w[1].equals(h)||!w[2].equals(Long.toString(a.pid))||!w[3].equals(a.worker))return "stop_unverified";
                Integer.parseInt(w[4]);
                Observation o=observer.read(i);if(!attributed(a,o))return "unknown";
                receipt(a,".recovery","verified_applied",o);return "verified_applied";
            }catch(Exception e){return "unknown";}
        },io));
    }
    public synchronized int outstanding(){return outstanding;}
    @Override public synchronized void close() throws IOException {
        if(outstanding!=0)throw new IOException("work in flight");
        if(!closed){closed=true;lease.release();leaseChannel.close();}
    }
}
