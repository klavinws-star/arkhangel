import java.nio.file.*;import java.util.*;import com.google.gson.*;import net.minecraft.nbt.*;import dev.ftb.mods.ftblibrary.snbt.SNBT;
public class QuestProbe{
 public static void main(String[] args)throws Exception{
 var out=new ArrayList<Map<String,Object>>();
 try(var stream=Files.list(Path.of(args[0]))){for(var f:stream.filter(x->x.toString().endsWith(".snbt")).sorted().toList()){
 var t=SNBT.tryRead(f);if(t==null)throw new IllegalStateException("no chapter "+f);
 var quests=t.getList("quests",10);
 for(int i=0;i<quests.size();i++){var q=quests.getCompound(i);var row=new LinkedHashMap<String,Object>();row.put("chapter",t.getString("id"));row.put("id",q.getString("id"));row.put("dependencyRaw",q.contains("dependencies")?q.get("dependencies").toString():"[]");row.put("dependencyRequirement",q.getString("dependency_requirement"));row.put("minRequired",q.getInt("min_required_dependencies"));var deps=new ArrayList<String>();var list=q.getList("dependencies",8);for(int k=0;k<list.size();k++)deps.add(list.getString(k));row.put("deps",deps);
 var tasks=new ArrayList<Map<String,Object>>();var a=q.getList("tasks",10);for(int k=0;k<a.size();k++){var v=a.getCompound(k);var task=new LinkedHashMap<String,Object>();task.put("id",v.getString("id"));task.put("type",v.getString("type"));task.put("advancement",v.getString("advancement"));task.put("item",v.contains("item",10)?v.getCompound("item").getString("id"):v.getString("item"));tasks.add(task);}row.put("tasks",tasks);out.add(row);}
 }}
 System.out.println("RESULT "+new Gson().toJson(out));
 }
}