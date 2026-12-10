const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),s=fs.readFileSync(path.join(root,'skill/scripts/loader-probe.cjs'),'utf8').replace('LoaderProbe.java','UniqueProbe.java').replace("'-Xmx512m'","'-Xmx512m','--add-opens=java.base/java.lang.invoke=ALL-UNNAMED','--add-opens=java.base/java.util.jar=ALL-UNNAMED'");
fs.writeFileSync(path.join(root,'skill/scripts/unique-probe.cjs'),s);
