public class PerfFixture {
 public static void main(String[] args)throws Exception {
  long sum=0; for(int round=0;round<6;round++){byte[][] a=new byte[48][];for(int i=0;i<a.length;i++){a[i]=new byte[128*1024];a[i][0]=(byte)(i+round);sum+=a[i][0];}System.gc();Thread.sleep(150);}
  System.out.println("fixture checksum="+sum);
 }
}