const $=id=>document.getElementById(id),say=m=>$('status').textContent=m
const bytes=v=>Uint8Array.from(atob(v.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0)),base=a=>btoa(String.fromCharCode(...new Uint8Array(a)))
let reg,code
async function paired(sub){
 const key=await crypto.subtle.importKey('spki',bytes('MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAxWHvidEN06m4CLcPkrn+gBPDLHrUE3NMLnE1KpldjLtThhqjXIyEVM4Xyu657FdSQYOSAlW/bFgzF7uZN/jWA7LXpwqXwkaRNymvwfLcNxNpDxoWEe7ZtfZgx/4n50YoZm0IIHAGKfe9rYAw5An/W/vVLB583tv391w5Q1yhhASib/qe+QDmA94gLPpAuD+0eKPvtTMwAYRbxCxfuZ3xOhWuD9Vv3y4V2/+40zDi7IEVRTxYBHGF7MrsyqXF8o3aJ4vxv624Vp+v7S+LuHLxtPoU5suixw0alAVl6VPW3G17QwGn8qKWuVEgjvzD611yAN7uRTIZlAwouSQZ0aJb3trrEvMtA9UaxWoBqbh4ces28ddFqF/Yhxzu/qOGfXOUYsfgdh9Ntl0Wll0bJJZk/qgWGljsVleLcb1R1MCqzJZdpZLVUQV7klTF9WfCazeyCr/ado2sNPOiXNIyKzTrMfH4JmlOKaccAn0RMhkhQ2kp0SU9RVFYJm+hhIzks30vAgMBAAE='),{name:'RSA-OAEP',hash:'SHA-256'},false,['encrypt'])
 const aes=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt'])
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const body=await crypto.subtle.encrypt({name:'AES-GCM',iv},aes,new TextEncoder().encode(JSON.stringify(sub.toJSON())))
 const wrapped=await crypto.subtle.encrypt({name:'RSA-OAEP'},key,await crypto.subtle.exportKey('raw',aes))
 code=['CMD1',base(wrapped),base(iv),base(body)].join('.')
 $('enable').hidden=true;$('copy').hidden=$('off').hidden=false
 say('Permission granted. Copy this code to your computer and paste it into Command → Settings → Phone notifications. Send a test there to confirm delivery.')
}
$('enable').onclick=async()=>{try{
 const status=await Notification.requestPermission()
 if(status!=='granted')return say('Allow notifications in iPhone Settings for Command Alerts, then reopen this app.')
 await paired(await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes('BKnjTpbUTWsyvIWD9BV4ReRdUH8kY0eu9_Omqk6I3LkJivtnS45-5iL-9wsa7XREK4Rj6OTU6LvOEIKyDE-Bd3c')}))
}catch{say('Subscription failed. Check notification permission and your connection, then try again.')}}
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(code);say('Encrypted code copied. Transfer it privately to Command on your computer.')}catch{prompt('Copy your pairing code',code)}}
$('off').onclick=async()=>{if(confirm('Unsubscribe this phone?')){const sub=await reg.pushManager.getSubscription();if(sub)await sub.unsubscribe();location.reload()}}
async function setup(){
 if(!('serviceWorker' in navigator))return say('Use Safari on iOS 16.4 or later.')
 await navigator.serviceWorker.register('/sw.js')
 if(!matchMedia('(display-mode: standalone)').matches&&!navigator.standalone)return
 $('install').hidden=true
 reg=await navigator.serviceWorker.ready
 if(!reg.pushManager||!('Notification' in window))return say('Web Push is unavailable. Use iOS 16.4 or later.')
 const sub=await reg.pushManager.getSubscription()
 if(sub)await paired(sub);else $('enable').hidden=false
}
setup().catch(()=>say('Unable to prepare notifications. Reopen while online.'))
