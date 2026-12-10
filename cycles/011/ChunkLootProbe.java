import java.io.*;import java.nio.file.*;import java.util.*;import java.util.zip.*;import com.google.gson.*;import net.minecraft.nbt.*;
public class ChunkLootProbe{
 public static void main(String[] args)throws Exception{
 var worlds=new ArrayList<Object>();
 for(String a:args){Path root=Path.of(a);var counts=new TreeMap<String,Integer>();var eyes=new TreeMap<String,Integer>();var errors=new ArrayList<String>();int chunks=0,full=0,containers=0,files=0;
 try(var paths=Files.list(root.resolve("region"))){for(Path f:paths.filter(x->x.getFileName().toString().matches("r\\.-?\\d+\\.-?\\d+\\.mca")).sorted().toList()){
 files++;if(files>64)throw new IOException("region limit");
 try(var r=new RandomAccessFile(f.toFile(),"r")){if(r.length()<8192){errors.add(f.getFileName()+":short region length="+r.length());continue;}int[] header=new int[1024];for(int i=0;i<1024;i++)header[i]=r.readInt();
 for(int i=0;i<1024;i++){int loc=header[i];if(loc==0)continue;try{long pos=(long)(loc>>>8)*4096;int sectors=loc&255;if(pos<8192||sectors==0||pos+sectors*4096L>r.length())throw new IOException("sector");r.seek(pos);int n=r.readInt();int compression=r.readUnsignedByte();if(n<1||n>sectors*4096-4||n>1048576)throw new IOException("length");byte[] b=new byte[n-1];r.readFully(b);InputStream raw=new ByteArrayInputStream(b);InputStream in=switch(compression){case 1->new GZIPInputStream(raw);case 2->new InflaterInputStream(raw);case 3->raw;default->throw new IOException("unsupported compression "+compression);};
 try(var data=new DataInputStream(in)){var tag=NbtIo.read(data,NbtAccounter.create(32L*1024*1024));chunks++;if(!tag.getString("Status").equals("minecraft:full"))continue;full++;var bes=tag.getList("block_entities",10);for(int j=0;j<bes.size();j++){var be=bes.getCompound(j);String loot=be.getString("LootTable");var items=be.getList("Items",10);if(!loot.isEmpty()){counts.merge(loot,1,Integer::sum);containers++;}for(int k=0;k<items.size();k++){var item=items.getCompound(k);String id=item.getString("id");if(id.startsWith("endrem:")&&id.endsWith("_eye"))eyes.merge(id,Math.max(1,item.getInt("count")),Integer::sum);}}}
 }catch(Exception e){if(errors.size()<100)errors.add(f.getFileName()+":"+i+":"+e);}}}
 }}
 worlds.add(Map.of("world",root.getFileName().toString(),"regionFiles",files,"chunkRecords",chunks,"fullChunks",full,"unopenedLootContainers",containers,"lootTables",counts,"materializedEyeItems",eyes,"errors",errors));
 }System.out.println("RESULT "+new Gson().toJson(worlds));
 }
}