// Builds a standalone HTML game, including the renderer and its MIT license.
const {buildSync} = require('esbuild');
const fs=require('node:fs'), path=require('node:path');
const three=path.dirname(require.resolve('three'));
const {outputFiles}=buildSync({entryPoints:['engine.js'],bundle:true,minify:true,write:false,format:'iife',
  alias:{three:path.join(three,'three.module.js')},legalComments:'inline',target:'es2020'});
const notice=fs.readFileSync(path.join(three,'..','LICENSE'),'utf8');
const game=['world.js','islands.js','quest.js','combat.js','actors.js'].map(file=>fs.readFileSync(file,'utf8')).join('\n');
const script=game+'\n'+outputFiles[0].text;
fs.writeFileSync('index.html',fs.readFileSync('shell.html','utf8').replace('<!--GAME-->',()=> '<!-- Three.js license\n'+notice+'-->\n<script>'+script.replace(/<\/script/gi,'<\\/script')+'</script>'));
