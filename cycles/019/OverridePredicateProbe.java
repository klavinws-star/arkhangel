import java.lang.reflect.*;import java.util.*;
public class OverridePredicateProbe{
 public static void main(String[] args)throws Exception{
 Class<?> pm=Class.forName("net.minecraft.client.renderer.block.model.ItemOverrides$PropertyMatcher");
 Class<?> bo=Class.forName("net.minecraft.client.renderer.block.model.ItemOverrides$BakedOverride");
 Constructor<?> mc=pm.getDeclaredConstructor(int.class,float.class);mc.setAccessible(true);
 Constructor<?> bc=Arrays.stream(bo.getDeclaredConstructors()).filter(x->x.getParameterCount()==2&&x.getParameterTypes()[0].isArray()).findFirst().orElseThrow();bc.setAccessible(true);
 Method test=Arrays.stream(bo.getDeclaredMethods()).filter(x->x.getReturnType()==boolean.class&&Arrays.equals(x.getParameterTypes(),new Class[]{float[].class})).findFirst().orElseThrow();test.setAccessible(true);
 Object lo=make(pm,mc,bc,13013),hi=make(pm,mc,bc,13014);
 for(int n:new int[]{0,13012,13013,13014,13015,20000}){
  boolean l=(boolean)test.invoke(lo,(Object)new float[]{n}),h=(boolean)test.invoke(hi,(Object)new float[]{n});
  if(l!=(n>=13013)||h!=(n>=13014)||((l&&!h)!=(n==13013)))throw new AssertionError(n);
  System.out.println("PASS "+n+" lower="+l+" upper="+h);
 }
 }
 static Object make(Class<?> pm,Constructor<?> mc,Constructor<?> bc,float f)throws Exception{Object a=Array.newInstance(pm,1);Array.set(a,0,mc.newInstance(0,f));return bc.newInstance(a,null);}
}