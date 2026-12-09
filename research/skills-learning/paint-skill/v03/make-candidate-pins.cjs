// Lab baseline generation only; does not confer approval. Host must separately select pin.
const fs=require('node:fs'),path=require('node:path'),{sha,assetNames,coordinatorNames,inventory,treeHash}=require('./host.cjs');
const ref=path.resolve(process.env.ARK_COORD_REF),runtime=path.resolve(process.env.ARKHANGEL_PLAYWRIGHT);
const {bundleHash}=require(path.join(ref,'skill-bundle.cjs'));
const p={coordinatorCommit:'3a21ff44bf7a6f1f759f3acd76ba2e05198a9313',profileSourceCommit:'5bd1b03f75ecf74919c622cde4e8bcfadc0eb43b',bundle:bundleHash(inventory(path.join(__dirname,'bundle'),assetNames)),coordinator:Object.fromEntries([...inventory(ref,coordinatorNames)].map(([n,b])=>[n,sha(b)])),playwright:treeHash(runtime)};
fs.writeFileSync('candidate-pins.json',JSON.stringify(p,null,2));console.log(JSON.stringify(p));
