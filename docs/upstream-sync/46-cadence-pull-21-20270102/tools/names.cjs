// Undeclared names, duplicate declarations and unused imports, one file at a time, with no install
// and no project: what a silent merge leaves when one side removed a name the other still uses.
// Light (one file in memory at a time). Read-only.
//   <file list on stdin> | node --max-old-space-size=900 docs/upstream-sync/46-cadence-pull-21-20270102/tools/names.cjs <tree>
//   e.g. node … names.cjs "$T" < .artifacts/pull21-measure/both-modified-automerged.txt
// TypeScript's compiler is borrowed from TS_ROOT (default: the running Loom release), because the
// repository itself no longer installs one. Node's and React Native's globals are filtered out. An UNUSED line
// is an import nothing in the file uses: after a merge, often the other half of a removed use.
const tsRoot=(process.env.TS_ROOT||process.env.HOME+"/loom-releases/current");
const tsDir=require("fs").readdirSync(tsRoot+"/node_modules/.pnpm").filter(d=>/^typescript@\d/.test(d)).sort().at(-1);
const ts=require(tsRoot+"/node_modules/.pnpm/"+tsDir+"/node_modules/typescript");
const fs=require("fs"),path=require("path");
const root=process.argv[2]; const files=fs.readFileSync(0,"utf8").split("\n").filter(f=>/\.(ts|tsx|mts|cts)$/.test(f)&&fs.existsSync(path.join(root,f)));
for(const f of files){
  const abs=path.join(root,f);
  const opts={noResolve:true,jsx:ts.JsxEmit.Preserve,target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext,lib:["lib.esnext.d.ts","lib.dom.d.ts","lib.dom.iterable.d.ts"],types:[],noEmit:true,strict:true,skipLibCheck:true};
  const p=ts.createProgram([abs],opts);
  const sf=p.getSourceFile(abs);
  const d=[...p.getSyntacticDiagnostics(sf),...p.getSemanticDiagnostics(sf)].filter(x=>x.category===1&&(x.code<2000||[2304,2552,2451,2300,2503,2305,2440,2448].includes(x.code)));
  for(const x of d.filter(x=>!/namespace '(NodeJS|React|JSX)'|name '(Buffer|process|setImmediate|clearImmediate|__DEV__|require|module|global)'|TS1360|TS1266/.test('TS'+x.code+' '+ts.flattenDiagnosticMessageText(x.messageText,' ')))) console.log(`${f}:${sf.getLineAndCharacterOfPosition(x.start).line+1} TS${x.code} ${ts.flattenDiagnosticMessageText(x.messageText,"\n").slice(0,160)}`);
  // unused imports
  const text=sf.text; 
  sf.statements.filter(ts.isImportDeclaration).forEach(s=>{const c=s.importClause;if(!c)return;const n=[];if(c.name)n.push(c.name.text);if(c.namedBindings){if(ts.isNamespaceImport(c.namedBindings))n.push(c.namedBindings.name.text);else c.namedBindings.elements.forEach(e=>n.push(e.name.text));}
   for(const k of n){const re=new RegExp("(?<![\\w$])"+k.replace("$","\\$")+"(?![\\w$])","g");const body=text.replace(/^\s*\/\/.*$/gm,"");if((body.match(re)||[]).length<2)console.log(`${f} UNUSED ${k}`)}});
}
