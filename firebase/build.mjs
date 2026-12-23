import {build} from 'esbuild'
await build({entryPoints:['firebase/store.js'],outfile:'public/firestore.js',format:'esm',bundle:true,minify:true})
