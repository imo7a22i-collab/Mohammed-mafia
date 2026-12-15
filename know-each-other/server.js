const http=require('http'),crypto=require('crypto');
const rooms=new Map();
const questions=[
{q:'إذا جاع في نص الليل، وش غالباً يختار؟',a:['اندومي','ساندويتش','حلويات','ينام وخلاص']},
{q:'إذا معه يوم فاضي، كيف يحب يقضيه؟',a:['طلعة ومغامرة','جلسة بالبيت','ألعاب','نوم وراحة']},
{q:'وش أكثر شيء ممكن يضيّع وقته فيه؟',a:['الجوال والسوشال ميديا','الألعاب','المسلسلات','السوالف مع الناس']},
{q:'إذا طلب من مطعم، وش أهم شيء عنده؟',a:['الطعم','السعر','الكمية','السرعة']},
{q:'إذا تأخر عن موعد، وش السبب الأغلب؟',a:['ما جهز نفسه','الزحمة','نسي الموعد','قال خمس دقائق وتمادى']},
{q:'أي هدية تفرحه أكثر؟',a:['فلوس','شيء له معنى','جهاز أو تقنية','طلعة وتجربة']},
{q:'إذا طفش، وش أول شيء يسويه؟',a:['يفتح الجوال','يكلم أحد','يطلع يتمشى','يدور شيء يأكله']},
{q:'وش أكثر شيء يعصبه؟',a:['الانتظار','التطنيش','الصوت العالي','اللي ما يلتزم بكلامه']},
{q:'لو ربح مبلغ كبير فجأة، وش أول شيء يسويه؟',a:['يسافر','يشتري شيء يتمناه','يدخره','يعزم أصحابه']},
{q:'في السفر، وش يفضّل؟',a:['جدول مليان فعاليات','استرخاء وراحة','استكشاف وأماكن جديدة','على البركة بدون تخطيط']}
];
const token=()=>crypto.randomBytes(18).toString('hex');
const makePlayer=name=>({id:token(),name:String(name||'لاعب').trim().slice(0,24),score:0,self:null,guess:null,submitted:false,next:false,rematch:false});
function send(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));}
function state(r,i){const p=r.players[i],o=r.players[1-i],revealed=r.players.length===2&&r.players.every(x=>x.submitted);return{code:r.code,me:i,round:r.round,total:questions.length,question:questions[r.round],players:r.players.map(x=>({name:x.name,score:x.score,submitted:x.submitted,next:x.next,rematch:x.rematch})),revealed,finished:r.finished,ownAnswer:revealed?p.self:null,ownGuess:revealed?p.guess:null,friendAnswer:revealed?o.self:null,correct:revealed?p.guess===o.self:null,winner:r.finished?(p.score===o.score?'تعادل':p.score>o.score?p.name:o.name):null};}
const page = String.raw\`<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#17152b"><title>من يعرف الثاني أكثر؟</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:radial-gradient(ellipse at top,#34304f,#111321 68%);color:#fff4e4;font-family:system-ui,-apple-system,sans-serif;text-align:center}main{width:min(620px,100%);margin:auto;padding:20px 14px 40px}.logo{font-size:58px;margin-top:8px}h1{font-size:clamp(27px,7vw,38px);color:#ffd27f;margin:5px 0}h2{font-size:21px;margin:8px 0}p{line-height:1.7}.sub{color:#c7c2d8;font-size:14px}.card{background:#22263a;border:1px solid #645a72;border-radius:20px;padding:17px;margin:15px 0;box-shadow:0 10px 30px #0003}input{width:100%;padding:14px;border:1px solid #777087;border-radius:12px;background:#131728;color:white;font:inherit;text-align:center;margin:7px 0}button{font:inherit;font-weight:700;border:0;border-radius:13px;padding:13px 16px;background:#ffd27f;color:#211a20;cursor:pointer;margin:5px}button.secondary{background:#4b4c68;color:white}button:disabled{opacity:.45;cursor:default}.grid{display:grid;grid-template-columns:1fr 1fr;gap:9px}.choice{background:#353951;color:#fff;border:1px solid #696b85;min-height:58px;margin:0}.choice.selected{background:#f4c875;color:#201a22;border-color:#fff0bf}.player{background:#151a2b;border-radius:14px;padding:12px}.stats{display:grid;grid-template-columns:1fr 1fr;gap:8px}.score{font-size:24px;color:#ffcf76;font-weight:800}.pill{display:inline-block;background:#37364d;padding:6px 12px;border-radius:20px;color:#ffe0a4;font-size:13px}#message{color:#ffcf90;min-height:25px}.hidden{display:none}.result{font-size:17px;line-height:1.9}.good{color:#9ff0bd}.bad{color:#ffaaa4}
</style></head><body><main><div class="logo">💞🧠</div><h1>من يعرف الثاني أكثر؟</h1><div class="sub">لعبة تحدّي بين شخصين • 10 جولات</div>
<section id="lobby" class="card"><p>كل واحد يتوقع إجابة الثاني، وبعدها نكشف الإجابات ونحسب النقاط!</p><input id="name" maxlength="24" placeholder="اكتب اسمك"><button id="create">إنشاء غرفة جديدة</button><hr style="border-color:#45465d;margin:17px 0"><input id="code" maxlength="6" placeholder="رمز الغرفة"><button id="join" class="secondary">انضمام لصديقك</button></section>
<section id="game" class="hidden"></section><div id="message"></div></main>
<script>
(function(){
var session=null,busy=false,mySelf=null,myGuess=null;var $=function(id){return document.getElementById(id);};
var esc=function(s){return String(s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
function msg(t){$('message').textContent=t||'';}
async function api(action,data){var body=Object.assign({action:action},session||{},data||{});var response=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify(body)});var value=await response.json();if(!response.ok){var e=new Error(value.error||'تعذر تنفيذ الطلب');e.status=response.status;throw e;}return value;}
async function enter(action){msg('');var name=$('name').value.trim();if(!name){msg('اكتب اسمك أولاً');return;}try{var result=await api(action,{name:name,code:$('code').value.trim().toUpperCase()});session={code:result.code,id:result.id};try{localStorage.setItem('know-game-session',JSON.stringify(session));}catch(e){}$('lobby').classList.add('hidden');$('game').classList.remove('hidden');await refresh();}catch(e){msg(e.message);}}
$('create').addEventListener('click',function(){enter('create');});$('join').addEventListener('click',function(){enter('join');});
var urlCode=new URLSearchParams(location.search).get('room');if(urlCode)$('code').value=urlCode;
try{if(!urlCode){var saved=JSON.parse(localStorage.getItem('know-game-session')||'null');if(saved){session=saved;$('lobby').classList.add('hidden');$('game').classList.remove('hidden');}}}catch(e){}
function bindShare(){var b=$('share');if(b)b.onclick=async function(){var link=location.origin+'/?room='+session.code;try{if(navigator.share)await navigator.share({title:'من يعرف الثاني أكثر؟',url:link});else{await navigator.clipboard.writeText(link);msg('تم نسخ رابط الغرفة');}}catch(e){msg('رابط الغرفة: '+link);}};}
function render(s){
var me=s.players[s.me],friend=s.players[1-s.me],html='<div class="card"><div class="pill">رمز الغرفة: <b dir="ltr">'+s.code+'</b></div> <button class="secondary" id="share">مشاركة الرابط</button><div class="stats" style="margin-top:12px"><div class="player">👤 '+esc(me.name)+'<div class="score">'+me.score+'</div><small>نقطة</small></div><div class="player">👤 '+(friend?esc(friend.name):'بانتظار صديقك')+'<div class="score">'+(friend?friend.score:0)+'</div><small>نقطة</small></div></div></div>';
if(!friend){html+='<div class="card"><h2>بانتظار اللاعب الثاني ⏳</h2><p>أرسل له رابط الغرفة أو الرمز أعلاه. لا تغلق الصفحة.</p></div>';$('game').innerHTML=html;bindShare();return;}
if(s.finished){html+='<div class="card"><h2>🏆 انتهت المباراة!</h2><p class="result">'+(s.winner==='تعادل'?'تعادل! كلكم متساويين 👏':'الفائز: '+esc(s.winner)+' 🎉')+'</p><p>'+me.score+' مقابل '+friend.score+'</p><button id="rematch">العبوا مرة ثانية</button><p class="sub">'+(me.rematch?'بانتظار موافقة صديقك':'')+'</p></div>';$('game').innerHTML=html;var rb=$('rematch');if(rb)rb.onclick=function(){act('rematch');};bindShare();return;}
var q=s.question;html+='<div class="card"><div class="pill">الجولة '+(s.round+1)+' من '+s.total+'</div><h2>'+esc(q.q)+'</h2>';
if(!s.revealed){if(me.submitted){html+='<p class="result">🔒 إجاباتك تثبتت! ننتظر صديقك يجاوب...</p>';}else{html+='<p><b>1. وش إجابتك أنت؟</b></p><div class="grid">';q.a.forEach(function(a,i){html+='<button class="choice '+(mySelf===i?'selected':'')+'" data-kind="self" data-value="'+i+'">'+esc(a)+'</button>';});html+='</div><p style="margin-top:20px"><b>2. وش تتوقع إجابة صديقك؟</b></p><div class="grid">';q.a.forEach(function(a,i){html+='<button class="choice '+(myGuess===i?'selected':'')+'" data-kind="guess" data-value="'+i+'">'+esc(a)+'</button>';});html+='</div><button id="submit" '+(mySelf===null||myGuess===null?'disabled':'')+'>تأكيد الإجابات</button>';}}
else{html+='<div class="result"><p>إجابتك: <b>'+esc(q.a[s.ownAnswer])+'</b></p><p>إجابة صديقك: <b>'+esc(q.a[s.friendAnswer])+'</b></p><p>توقعك: <b>'+esc(q.a[s.ownGuess])+'</b></p><h2 class="'+(s.correct?'good':'bad')+'">'+(s.correct?'✅ عرفته صح! +1 نقطة':'❌ ما عرفت إجابته')+'</h2></div>';if(me.next)html+='<p>تم تسجيلك للجولة التالية. ننتظر صديقك...</p>';else html+='<button id="next">الجولة التالية</button>';}
html+='</div>';$('game').innerHTML=html;bindShare();
$('game').querySelectorAll('.choice').forEach(function(btn){btn.addEventListener('click',function(){var n=Number(btn.getAttribute('data-value'));if(btn.getAttribute('data-kind')==='self')mySelf=n;else myGuess=n;render(s);});});
var submit=$('submit');if(submit)submit.onclick=function(){act('submit',{self:mySelf,guess:myGuess});};var next=$('next');if(next)next.onclick=function(){act('next');};
}
async function refresh(){if(!session||busy)return;try{var s=await api('state');msg('');render(s);}catch(e){if(e.status===404||e.status===403){try{localStorage.removeItem('know-game-session');}catch(x){}session=null;$('game').classList.add('hidden');$('lobby').classList.remove('hidden');msg(e.message);}else msg(e.message);}}
async function act(action,data){if(busy)return;busy=true;msg('');try{await api(action,data);mySelf=null;myGuess=null;await refresh();}catch(e){msg(e.message);}finally{busy=false;}}
setInterval(refresh,1200);if(session)refresh();
})();
</script></body></html>\`;
function send(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));}
const server=http.createServer(async(req,res)=>{
 if(req.method==='GET'){if(req.url==='/health'){res.writeHead(200,{'Content-Type':'text/plain'});return res.end('ok');}res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});return res.end(page);}
 if(req.method!=='POST'||req.url!=='/api')return send(res,404,{error:'المسار غير موجود'});
 try{let raw='';for await(const c of req){raw+=c;if(raw.length>12000)throw Error('حجم الطلب كبير');}const b=JSON.parse(raw||'{}');
 if(b.action==='create'){let code;do{code=crypto.randomBytes(3).toString('hex').toUpperCase();}while(rooms.has(code));const p=makePlayer(b.name);rooms.set(code,{code,players:[p],round:0,finished:false,created:Date.now()});return send(res,200,{code,id:p.id});}
 const r=rooms.get(String(b.code||'').toUpperCase());if(!r)return send(res,404,{error:'الغرفة غير موجودة أو انتهت. أنشئ غرفة جديدة.'});
 if(b.action==='join'){if(r.players.length>=2)return send(res,409,{error:'الغرفة ممتلئة، فيها لاعبان بالفعل.'});const p=makePlayer(b.name);r.players.push(p);return send(res,200,{code:r.code,id:p.id});}
 const i=r.players.findIndex(p=>p.id===b.id);if(i<0)return send(res,403,{error:'تعذر التعرف على اللاعب. ارجع للبداية.'});const p=r.players[i];
 if(b.action==='state')return send(res,200,state(r,i));
 if(b.action==='submit'){if(r.players.length!==2)return send(res,409,{error:'انتظر دخول اللاعب الثاني.'});if(r.finished||p.submitted)return send(res,409,{error:'تم تثبيت إجابات هذه الجولة.'});const q=questions[r.round];if(!Number.isInteger(b.self)||!Number.isInteger(b.guess)||b.self<0||b.guess<0||b.self>=q.a.length||b.guess>=q.a.length)return send(res,400,{error:'اختر إجابتك وتوقع إجابة صديقك.'});p.self=b.self;p.guess=b.guess;p.submitted=true;if(r.players.every(x=>x.submitted))r.players.forEach((x,j)=>{if(x.guess===r.players[1-j].self)x.score++;});return send(res,200,{ok:true});}
 if(b.action==='next'){if(!r.players.every(x=>x.submitted))return send(res,409,{error:'انتظر ظهور نتيجة الجولة.'});p.next=true;if(r.players.every(x=>x.next)){if(r.round===questions.length-1)r.finished=true;else{r.round++;r.players.forEach(x=>{x.self=null;x.guess=null;x.submitted=false;x.next=false;});}}return send(res,200,{ok:true});}
 if(b.action==='rematch'){if(!r.finished)return send(res,409,{error:'أنهِ المباراة أولاً.'});p.rematch=true;if(r.players.every(x=>x.rematch)){r.round=0;r.finished=false;r.players.forEach(x=>{x.score=0;x.self=null;x.guess=null;x.submitted=false;x.next=false;x.rematch=false;});}return send(res,200,{ok:true});}
 return send(res,400,{error:'طلب غير معروف'});
 }catch(e){return send(res,400,{error:e.message||'حدث خطأ'});}
});
server.listen(process.env.PORT||3000,'0.0.0.0');
setInterval(()=>{for(const [code,room] of rooms)if(Date.now()-room.created>7200000)rooms.delete(code);},60000).unref();
