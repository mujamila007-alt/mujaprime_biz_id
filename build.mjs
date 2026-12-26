import {readFileSync,writeFileSync} from 'node:fs'
const read=f=>readFileSync(f,'utf8')
writeFileSync('worker.js',[
read('functions/api/catalog.js').replace('export async function onRequest','async function catalog'),
read('manage.js'),read('panel.js'),
read('account.js'),
'const html='+JSON.stringify(read('site.html').replaceAll('@logo', 'data:image/webp;base64,'+read('mark.txt')).replace('@css',read('theme.css')+'\n'+read('panel.css'))),
'const js='+JSON.stringify(read('store.js')+'\n'+read('admin.js')+'\n'+read('editor.js')+'\n'+read('app.js')),
read('router.js')
].join('\n'))
