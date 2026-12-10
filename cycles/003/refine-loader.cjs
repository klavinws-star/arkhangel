const fs=require('node:fs'),path=require('node:path');
const f=path.resolve(__dirname,'../../skill/scripts/LoaderProbe.java');let s=fs.readFileSync(f,'utf8');
const needle='}else if(args[0].equals("select"))out.put("selected",select(Path.of(args[1])));';
if(!s.includes(needle))throw Error('missing anchor');
s=s.replace(needle,` }else if(args[0].equals("select"))out.put("selected",select(Path.of(args[1])));
  else if(args[0].equals("audit")){
   var prior=JsonParser.parseString(Files.readString(Path.of(args[1]))).getAsJsonObject();
   var selected=new HashSet<String>();for(var x:JsonParser.parseString(Files.readString(Path.of(args[2]))).getAsJsonObject().getAsJsonArray("selected"))selected.add(x.getAsString());
   var providers=new HashMap<String,List<JsonObject>>();
   for(var x:prior.getAsJsonArray("mods")){var m=x.getAsJsonObject();if(!m.get("nested").getAsBoolean()||selected.contains(m.get("jar").getAsString()))providers.computeIfAbsent(m.get("id").getAsString(),k->new ArrayList<>()).add(m);}
   var results=new ArrayList<Map<String,Object>>();var counts=new TreeMap<String,Integer>();String side=prior.get("side").getAsString();
   for(var x:prior.getAsJsonArray("dependencies")){var d=x.getAsJsonObject();String owner=d.get("owner").getAsString(),id=d.get("id").getAsString(),range=d.get("range").getAsString(),type=d.get("type").getAsString(),ds=d.get("side").getAsString();
    var row=new LinkedHashMap<String,Object>();row.put("owner",owner);row.put("id",id);row.put("range",range);row.put("type",type);row.put("source",d.get("jar").getAsString());
    String status;
    if(d.get("nested").getAsBoolean()&&!selected.contains(d.get("jar").getAsString()))status="unselected_nested";
    else if(!Set.of("BOTH",side).contains(ds))status="other_side_or_unknown";
    else if(!Set.of("required","optional","incompatible","discouraged").contains(type))status="unknown_type";
    else if(providers.getOrDefault(id,List.of()).isEmpty())status=type.equals("required")?"required_not_in_inventory":"absent_nonrequired";
    else if(providers.get(id).size()!=1)status="ambiguous_provider";
    else {
     var m=providers.get(id).get(0);String actual=m.get("version").getAsString();row.put("provider",m.get("jar").getAsString());row.put("actual",actual);
     if(actual.isBlank()||actual.contains("$"))status="unresolved_provider_version";
     else {var v=version(id,range.isBlank()?"*":range,actual);row.putAll(v);if(v.containsKey("error"))status="invalid_range";else {boolean match=(boolean)v.get("fmlMatrix");status=switch(type){case "incompatible"->match?"declared_incompatible":"satisfied";case "discouraged"->match?"declared_discouraged":"satisfied";default->!match?"outside_fml_range":((boolean)v.get("rawMaven")?"satisfied":"matrix_override");};}}
    }row.put("status",status);results.add(row);counts.merge(status,1,Integer::sum);
   }out.put("counts",counts);out.put("results",results);out.put("limitations","Uses earlier one-level TOML inventory, selected archives matched by path; no top-level deduplication, nested grandchildren metadata, loader language or runtime checks.");
  }`);
fs.writeFileSync(f,s);
