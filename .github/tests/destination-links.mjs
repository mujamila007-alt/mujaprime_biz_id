import {readFileSync} from 'node:fs'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
const legacy=d=>readFileSync(d+'/index.html','utf8')
const wa=d=>legacy(d).match(/const ADMIN_WHATSAPP = '([0-9]+)'/)[1]
const invite=legacy('status-aktif').match(/let JOIN_LINK = '([^']+)'/)[1]
const targets=[['Canva',invite],['Admin1','https://wa.me/'+wa('status-whatsapp')],['Admin2','https://wa.me/'+wa('status-whatsapp-admin2')]]
const visible=html=>html.replace(/<(script|style|noscript)[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim()
function summary(html,url){
 const v=visible(html)
 return {length:v.length,blocked:/cloudflare|just a moment|checking your browser|security check|access denied|verify you are human|sorry, you have been blocked|turnstile/i.test(v),expired:/expired|invalid link|no longer valid|no longer available|not valid|revoked|not on whatsapp|isn't on whatsapp|invalid phone|not registered|unavailable|link is broken/i.test(v),login:/log in|sign up|sign in|login/i.test(v),invitation:/invited you|join (the |a |this )?team|accept invitation|join .{1,80} on canva/i.test(v),chat:/continue to chat|chat on whatsapp|send message|open (app|whatsapp)|start chat|message .* on whatsapp/i.test(v),phoneInLink:url.includes('wa.me')&&html.includes(url.split('/').pop()),business:/business account|business profile/i.test(v)}
}
for(const [label,url] of targets){
 const allowed=u=>u.protocol==='https:'&&(label==='Canva'?['www.canva.com','canva.com'].includes(u.hostname):['wa.me','whatsapp.com','api.whatsapp.com','www.whatsapp.com','web.whatsapp.com'].includes(u.hostname))
 if(!allowed(new URL(url)))throw Error('wrong host')
 let u=new URL(url)
 try{
 for(let i=0;i<6&&allowed(u);i++){
 const r=await fetch(u,{redirect:'manual',signal:AbortSignal.timeout(12000),headers:{'Accept-Language':'en-US'}})
 console.log(label,'HTTPS',u.hostname,r.status)
 if(r.status>=300&&r.status<400&&r.headers.has('location')){u=new URL(r.headers.get('location'),u);continue}
 const html=await r.text()
 console.log(label,'HTTP classification',JSON.stringify(summary(html,url)))
 break
 }
 }catch{console.log(label,'HTTP unavailable')}
 try{
 const {stdout}=await promisify(execFile)('google-chrome',['--headless','--disable-background-networking','--disable-sync','--disable-extensions','--incognito','--user-data-dir=/tmp/mp-'+label,'--timeout=14000','--dump-dom',url],{timeout:28000,maxBuffer:12000000})
 console.log(label,'Browser classification',JSON.stringify(summary(stdout,url)))
 }catch{console.log(label,'Browser unavailable')}
}
