import {readFileSync,writeFileSync} from 'node:fs'
const read=f=>readFileSync(f,'utf8')
writeFileSync('worker.js',[
read('functions/api/catalog.js').replace('export async function onRequest','async function catalog'),
read('manage.js'),
read('account.js'),
'const html='+JSON.stringify(read('site.html')),
'const js='+JSON.stringify(read('admin.js')+'\n'+read('app.js')),
read('router.js')
].join('\n'))
