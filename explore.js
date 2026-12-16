const arcade=[
 ['Skyline sprint','games',sprint],['Prism bounce','grid',bounce],
 ['Meteor run','moon',()=>run()],['Orbit pairs','grid',()=>pairs()],['Lights out','ai',()=>lights()]
]
const tracks=[['Carefree','carefree','3:25'],['Monkeys Spinning Monkeys','monkeys','2:05'],['Local Forecast – Elevator','elevator','3:09']]
function games(){
 show('Arcade','games')
 add(content,'p','Play here with touch or keyboard.')
 const grid=add(content,'div','','arcade')
 for(let [title,i,start] of arcade){
 const tile=btn(grid,title,start,'tile')
 tile.insertAdjacentHTML('afterbegin',icon(i))
 }
 add(content,'h3','Play from a link')
 const form=add(content,'form'),field=add(form,'input')
 field.placeholder='Paste a game embed URL';field.ariaLabel=field.placeholder;field.required=true
 add(form,'button','Load')
 const hint=add(content,'p','Use a public HTTPS game link that allows embedding. Network restrictions still apply.')
 form.onsubmit=e=>{
 e.preventDefault()
 try{
 const u=new URL(field.value.trim())
 if(u.protocol!=='https:'||u.username||u.password)throw Error()
 preview(u,true)
 }catch{hint.textContent='Enter a valid HTTPS game address.'}
 }
}
function safeWebURL(value){
 try{
 const u=new URL(value)
 if(!['http:','https:'].includes(u.protocol)||u.username||u.password)return null
 u.protocol='https:'
 return u
 }catch{return null}
}
function webText(parts){
 return Array.isArray(parts)?parts.map(p=>p.value||'').join(''):String(parts||'')
}

function queryParts(term){
 const scope=term.match(/(?:^|\s)site:([a-z0-9.-]+)(?=\s|$)/i)
 const query=term.replace(scope?.[0]||'',' ').trim()||scope?.[1]||term
 const words=[...new Set(query.toLowerCase().match(/[\p{L}\p{N}+#]+/gu)||[])]
 const keys=words.filter(w=>! /^(a|the|of|and|or|to|with|do|can|please|find|for|in|is|on|me|i|how|what|where|are|best|some|you|that|my|an|does|from|which|why)$/.test(w))
 const shorter=keys.slice(0,6).join(' ')
 const queries=[query]
 if(words.length>=4&&shorter&&shorter!==query.toLowerCase())queries.push(shorter)
 return {domain:scope?.[1].toLowerCase(),keys,queries}
}
async function fetchWeb(query,signal){
 const res=await fetch('https://api.mwmbl.org/search/?'+new URLSearchParams({s:query}),{
 credentials:'omit',referrerPolicy:'no-referrer',signal})
 if(!res.ok)throw Error()
 const data=await res.json()
 if(!Array.isArray(data))throw Error()
 return data
}
async function webSearch(term,signal){
 const {domain,keys,queries}=queryParts(term)
 if(domain)queries.splice(1,1,domain+' '+queries[0])
 const batches=await Promise.allSettled(queries.map(q=>fetchWeb(q,signal)))
 if(batches.every(r=>r.status==='rejected'))throw Error()
 const ranked=new Map()
 for(const [j,batch] of batches.entries()){
 if(batch.status!=='fulfilled')continue
 for(const [index,hit] of batch.value.entries()){
 const u=safeWebURL(hit.url)
 if(!u||domain&&u.hostname!==domain&&!u.hostname.endsWith('.'+domain))continue
 const title=webText(hit.title).trim()||u.hostname
 const summary=webText(hit.extract).trim()
 const head=(title+' '+u.hostname).toLowerCase()
 const text=(summary+' '+u.pathname).toLowerCase()
 const relevance=keys.reduce((n,k)=>n+(head.includes(k)?3:text.includes(k)?1:0),0)
 const score=4/(1+index*.16)+(j===0 ? 0.7 : 0)+relevance
 const key=u.href.split('#')[0].replace(/\/$/,'')
 const old=ranked.get(key)
 if(!old||old.score<score)ranked.set(key,{title,summary,u,score})
 }
 }
 return [...ranked.values()].sort((a,b)=>b.score-a.score)
}
async function results(term,source='Web',saved=null){
 const v=show('Search')
 $('panel').classList.add('searching')
 const controller=new AbortController()
 cleanup=()=>{controller.abort();$('panel').classList.remove('searching')}
 const tools=add(content,'div','','searchTools')
 const form=add(tools,'form'),field=add(form,'input')
 field.value=term;field.required=true;field.ariaLabel='Search';add(form,'button','Search')
 form.onsubmit=e=>{e.preventDefault();if(field.value.trim())openPage(field.value.trim(),source)}
 const tabs=add(tools,'div','','tabs')
 for(let name of ['Web','Wikipedia','Stack Overflow','Arcade','Music']){
 btn(tabs,name,()=>results(term,name),source===name?'active':'')
 }
 const local=source==='Arcade'||source==='Music'
 const list=add(content,'div')
 function item(title,summary,action){
 const card=btn(list,'',action,'hit')
 add(card,'strong',title);add(card,'span',summary)
 }
 if(local){
 const entries=source==='Arcade'?arcade:tracks
 const match=title=>title.toLowerCase().includes(term.toLowerCase())
 const found=entries.some(([title])=>match(title))
 if(!found)add(list,'p','No exact matches. Browse all titles below.')
 for(const [i,[title,,start]] of entries.entries()){
 if(found&&!match(title))continue
 item(title,source==='Arcade'?'Play in RannyWeb':'Kevin MacLeod · '+start,source==='Arcade'?start:()=>music(i))
 }
 return
 }
 const note=add(list,'p','Searching '+source+'…')
 if(source==='Web'){
 const timeout=setTimeout(()=>controller.abort(),12000)
 const alternative=()=>{
 const foot=add(list,'div','','altSearch')
 add(foot,'small','Want a different index?')
 link(foot,'Search DuckDuckGo in a new tab','https://duckduckgo.com/?q='+encodeURIComponent(term))
 }
 try{
 const hits=saved?.hits||await webSearch(term,controller.signal)
 if(view!==v)return
 note.className='provider'
 note.textContent=hits.length?hits.length+' web result'+(hits.length===1?'':'s')+' · Mwmbl':'No matching web results. Try a shorter phrase or another source.'
 for(const {u,title,summary} of hits){
 const row=add(list,'div','','webRow')
 const card=btn(row,'',()=>{
 const position=content.scrollTop
 const back=()=>results(term,'Web',{hits,position})
 openPage(u.href,'Web',term,back)
 },'hit webHit')
 const host=add(card,'small',u.hostname)
 if(u.pathname!=='/')host.append('  '+u.pathname)
 add(card,'strong',title)
 if(summary)add(card,'span',summary.slice(0,320))
 const original=link(row,'Open ↗',u.href)
 original.className='direct'
 original.title='Open '+u.hostname+' in a new tab'
 }
 alternative()
 if(saved)content.scrollTop=saved.position
 }catch{
 if(view!==v)return
 note.textContent='Could not reach Mwmbl. Check your connection or try another search provider.'
 btn(list,'Retry',()=>results(term,'Web'))
 alternative()
 }finally{clearTimeout(timeout)}
 return
 }
 const wikiMode=source==='Wikipedia'
 try{
 const url=wikiMode?'https://en.wikipedia.org/w/api.php?'+new URLSearchParams({action:'query',list:'search',srsearch:term,srlimit:12,format:'json',origin:'*'}):
 'https://api.stackexchange.com/2.3/search/advanced?'+new URLSearchParams({order:'desc',sort:'relevance',q:term,site:'stackoverflow',pagesize:12,filter:'withbody'})
 const data=await(await fetch(url,{signal:AbortSignal.timeout(12000),credentials:'omit'})).json()
 if(view!==v)return
 const hits=wikiMode?data.query.search:data.items
 if(!hits.length){note.textContent='No matches. Try another search or source.';return}
 note.remove()
 function plain(html){return new DOMParser().parseFromString(html.replace(/<[^>]*>/g,' '),'text/html').body.textContent.replace(/\s+/g,' ').trim()}
 for(const hit of hits){
 const summary=plain(wikiMode?hit.snippet:hit.body)
 item(plain(hit.title),summary.slice(0,200)+'…',()=>{
 if(wikiMode)openPage('https://en.wikipedia.org/wiki/'+encodeURIComponent(hit.title.replaceAll(' ','_')),source,term)
 else{
 show('Stack Overflow')
 btn(bottom,'Results',()=>results(term,source))
 link(bottom,'View answers',hit.link)
 add(content,'h2',plain(hit.title));add(content,'p',summary)
 add(content,'small','Question by '+plain(hit.owner?.display_name||'Community')+' · Stack Overflow')
 link(content,'CC BY-SA '+(hit.content_license||'').split(' ').pop(),'https://creativecommons.org/licenses/by-sa/'+(hit.content_license||'CC BY-SA 4.0').split(' ').pop()+'/')
 }
 })
 }
 }catch{note.textContent=source+' is unavailable. Try another source or retry.';btn(list,'Retry',()=>results(term,source))}
}
function preview(u,isGame=false,back=null){
 show(isGame?'Game preview':'Web viewer',isGame?'games':'home')
 const panel=$('panel')
 panel.classList.add('wide')
 cleanup=()=>panel.classList.remove('wide')
 if(isGame)btn(bottom,'Arcade',games)
 if(back)btn(bottom,'Results',back,'primary')
 const bar=add(content,'form')
 const field=add(bar,'input')
 field.value=u.href;field.ariaLabel='Search or enter another URL'
 field.onfocus=()=>field.select()
 add(bar,'button','Go')
 bar.onsubmit=e=>{e.preventDefault();openPage(field.value.trim(),'Web','',back)}
 const f=add(content,'iframe')
 f.title=u.hostname;f.referrerPolicy='no-referrer'
 f.setAttribute('sandbox','allow-scripts allow-forms allow-presentation')
 f.src=u.href
 add(content,'small','If the site blocks this preview, use Open original. Use the original site for sign-ins.')
 btn(bottom,'Reload',()=>{f.src=u.href})
 link(bottom,'Open original',u.href)
}
let player=new Audio(),current=-1,updatePlayer=()=>{}
function playTrack(i){
 current=(i+tracks.length)%tracks.length
 if(!player.src.endsWith('/tracks/'+tracks[current][1]+'.mp3'))player.src='./tracks/'+tracks[current][1]+'.mp3'
 else player.currentTime=0
 updatePlayer()
 player.play().catch(()=>updatePlayer('Press play to resume, or try another track.'))
}
player.onended=()=>playTrack(current+1)
function music(index){
 show('Music','music')
 const art=add(content,'div','','album')
 art.insertAdjacentHTML('afterbegin',icon('music'))
 const text=add(art,'div'),now=add(text,'h2')
 add(text,'span','Kevin MacLeod')
 player.controls=true;player.preload='metadata';content.append(player)
 const controls=add(content,'div','','row')
 btn(controls,'Previous',()=>playTrack(current-1))
 btn(controls,'Next',()=>playTrack(current+1))
 const repeat=btn(controls,player.loop?'Repeat on':'Repeat off',()=>{player.loop=!player.loop;repeat.textContent=player.loop?'Repeat on':'Repeat off'})
 const note=add(content,'small')
 const rows=tracks.map(([title,file,length],i)=>{
 const row=btn(content,'',()=>playTrack(i),'song')
 add(row,'span',title);add(row,'small',length);return row
 })
 link(content,'Kevin MacLeod · incompetech.com','https://incompetech.com/music/royalty-free/')
 link(content,'CC BY 4.0','https://creativecommons.org/licenses/by/4.0/')
 updatePlayer=(msg='')=>{now.textContent=tracks[current][0];note.textContent=msg;rows.forEach((b,i)=>b.classList.toggle('active',current===i))}
 cleanup=()=>{updatePlayer=()=>{}}
 if(Number.isInteger(index))playTrack(index)
 else{if(current<0){current=0;player.src='./tracks/carefree.mp3'}updatePlayer()}
}
let localWorker,nano
function ai(){
 const v=show('AI chat','ai')
 const options=add(content,'div','','row')
 const select=add(options,'select');select.ariaLabel='AI model'
 add(select,'option','SmolLM2 · 135M').value='small'
 const gem=add(select,'option','Gemini Nano · checking…');gem.value='nano';gem.disabled=true
 const info=add(content,'p')
 let nanoState='unavailable',busy=false,workerPending
 const label=()=>info.textContent=select.value==='small'?'Runs locally. First use downloads model files from Hugging Face and jsDelivr (about 150 MB). Small models can make mistakes.':'Chrome on-device AI · '+(nanoState==='available'?'Ready':'Requires a browser-managed model download.')
 label();select.onchange=label
 const box=add(content,'div')
 if(window.LanguageModel?.availability)LanguageModel.availability().then(a=>{
 nanoState=a;gem.disabled=!['downloadable','available','downloading'].includes(a)
 gem.textContent=gem.disabled?'Gemini Nano · unavailable':'Gemini Nano · '+a
 if(!busy&&a==='available'&&view===v){select.value='nano';label()}
 }).catch(()=>gem.textContent='Gemini Nano · unavailable')
 else gem.textContent='Gemini Nano · unavailable'
 function draw({s,mine,by}){
 const b=add(box,'div','','bubble'+(mine?' mine':''))
 if(!mine)add(b,'small',by||'Assistant')
 const line=add(b,'span',s)
 content.scrollTop=content.scrollHeight
 return line
 }
 thread.forEach(draw)
 btn(bottom,'New chat',()=>{thread=[];sessionStorage.removeItem('thread');nano?.destroy();nano=null;ai()},'')
 const input=composer('Message your local model…',async message=>{
 busy=true;select.disabled=true
 const user={s:message,mine:true},useNano=select.value==='nano',by=useNano?'Gemini Nano':'SmolLM2'
 draw(user)
 const line=draw({s:'Loading model…',by})
 try{
 let reply
 if(useNano){
 nano??=await LanguageModel.create({monitor(m){m.addEventListener('downloadprogress',e=>line.textContent='Loading Gemini Nano · '+Math.floor(e.loaded*100)+'%')}})
 line.textContent='Thinking…';reply=await nano.prompt(message)
 }else{
 const history=[...thread.slice(-4),user].map(m=>({role:m.mine?'user':'assistant',content:m.s.slice(0,800)}))
 reply=await new Promise((resolve,reject)=>{
 localWorker??=new Worker('./model.js',{type:'module'})
 workerPending=true
 localWorker.onmessage=({data})=>{
 if(data.error)reject(Error(data.error))
 else if(data.answer)resolve(data.answer)
 else if(data.ready)line.textContent='Thinking…'
 else if(Number.isFinite(data.progress))line.textContent='Downloading model · '+data.progress+'%'
 }
 localWorker.onerror=()=>reject(Error('Worker unavailable'))
 localWorker.postMessage(history)
 })
 }
 if(v!==view)return
 if(!reply?.trim())throw Error()
 line.textContent=reply.trim()
 thread.push(user,{s:reply.trim(),by});thread=thread.slice(-40);sessionStorage.thread=JSON.stringify(thread)
 }catch{
 line.textContent='Could not run '+by+'. Check device memory and network access, or choose another available model.'
 if(useNano)nano=null
 else{localWorker?.terminate();localWorker=null}
 input.value=message
 }finally{busy=false;select.disabled=false;workerPending=false;content.scrollTop=content.scrollHeight}
 })
 cleanup=()=>{if(workerPending){localWorker?.terminate();localWorker=null}if(busy&&select.value==='nano'){nano?.destroy();nano=null}}
 if(!thread.length){
 const choices=add(box,'div','','row')
 for(const s of ['Explain gravity','Write a short poem','What is a comet?'])btn(choices,s,()=>{input.value=s;input.focus()})
 }
}
function sprint(){action(true)}
function bounce(){action(false)}
function action(race){
 const note=game(race?'Skyline sprint':'Prism bounce',race?'Change lanes to collect stars and dodge barriers. Tap either side or use ← and →.':'Break all the crystals. Move with touch, mouse or ← and →.',race?sprint:bounce)
 const canvas=add(content,'canvas');canvas.id='game';canvas.width=420;canvas.height=420
 const c=canvas.getContext('2d'),colors=['#ff9cb9','#ffd398','#bc9aff','#89cdff','#78ffda']
 let x=210,y=317,vx=130,vy=-205,px=210,score=0,lives=3,done=false,start=false,frame,last=0,elapsed=0,cool=0,lane=1,items=[],keys={}
 const key=race?'bestSprint':'bestPrism'
 const block=(x,y,w,h,color,r=6)=>{c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
 const dot=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,7);c.fill()}
 if(!race)for(let i=0;i<35;i++)items.push({x:16+i%7*56,y:32+Math.floor(i/7)*28,color:colors[Math.floor(i/7)]})
 function move(d){lane=Math.max(0,Math.min(2,lane+d))}
 function keydown(e){if(['ArrowLeft','ArrowRight',' '].includes(e.key)){e.preventDefault();start=true;if(!e.repeat&&e.key!==' ')move(e.key==='ArrowLeft'?-1:1);keys[e.key]=true}}
 const keyup=e=>keys[e.key]=false
 addEventListener('keydown',keydown);addEventListener('keyup',keyup)
 cleanup=()=>{cancelAnimationFrame(frame);removeEventListener('keydown',keydown);removeEventListener('keyup',keyup)}
 function pointer(e){const r=canvas.getBoundingClientRect();return (e.clientX-r.left)*420/r.width}
 canvas.onpointerdown=e=>{start=true;move(pointer(e)<210?-1:1);if(!race)px=pointer(e)}
 canvas.onpointermove=e=>{if(!race)px=pointer(e)}
 canvas.tabIndex=0
 function tick(t){
 const dt=start&&last?Math.min(.025,(t-last)/1000):0;last=t;elapsed+=dt
 let grad=c.createLinearGradient(0,0,0,420);grad.addColorStop(0,'#312560');grad.addColorStop(1,'#080d21');c.fillStyle=grad;c.fillRect(0,0,420,420)
 for(let i=0;i<60;i++)dot(i*157%420,i*89%420,1,'#acbfff75')
 if(race){
 dot(210,87,52,'#fab2ba')
 for(let i=0;i<24;i++)block(i*18,105-i*31%45,18,70,'#151537',0)
 function road(z,l){return 210+(l-1)*(24+z*100)}
 function strip(a,b,col){c.fillStyle=col;c.beginPath();c.moveTo(road(0,a),110);c.lineTo(road(0,b),110);c.lineTo(road(1,b),420);c.lineTo(road(1,a),420);c.fill()}
 strip(-.55,2.55,'#ad85ff');strip(-.49,2.49,'#191b39')
 for(let l of [.5,1.5])for(let j=0;j<9;j++){let z=((j/9+elapsed*.62)%1)**2;block(road(z,l),110+310*z,2+z*2,3+15*z,'#c4bbff',1)}
 px+=(road(.8,lane)-px)*Math.min(1,dt*18)
 if(start&&(cool-=dt)<=0){items.unshift({l:Math.floor(Math.random()*3),z:0,good:Math.random()<.37});cool=Math.max(.42,.83-elapsed*.01)}
 for(let a of items){
 a.z+=dt*Math.min(.91,.45+elapsed*.009)
 const z=a.z**2,X=road(z,a.l),Y=110+310*z,w=8+24*z
 if(a.good){dot(X,Y,w*.65,'#ffdf7f');dot(X,Y,w*.38,'#ffac46')}
 else{block(X-w,Y-w*.6,2*w,w*1.2,'#f05486');block(X-w,Y-w*.4,w*2,w*.24,'#fff1cb')}
 if(z>.73&&z<.9&&Math.abs(X-px)<42){if(a.good)score+=10;else lives--;a.z=2}
 }
 items=items.filter(a=>a.z<1.05)
 block(px-24,341,48,35,'#7de1ff');block(px-17,336,34,19,'#374784');block(px-19,364,38,6,'#ff89c6')
 }else{
 px=Math.max(46,Math.min(374,px+dt*360*((keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0))))
 x+=vx*dt;y+=vy*dt
 if(x<8||x>412){vx*=-1;x=Math.min(412,Math.max(8,x))}
 if(y<8){vy=Math.abs(vy);y=8}
 if(y>363&&y<383&&vy>0&&Math.abs(x-px)<52){vx=(x-px)*5;vy=-Math.sqrt(Math.max(24000,76000-vx*vx));y=363}
 if(y>430){lives--;x=px;y=317;vy=-205;vx=px>210?-110:110}
 for(let a of items){
 block(a.x,a.y,51,22,a.color);block(a.x+4,a.y+3,43,3,'#ffffff70')
 if(x>a.x-7&&x<a.x+58&&y>a.y-7&&y<a.y+29){if(x<a.x||x>a.x+51)vx*=-1;else vy*=-1;items.splice(items.indexOf(a),1);score+=10;break}
 }
 block(px-46,371,92,12,'#a491ff');dot(x,y,8,'#fff')
 }
 const value=score+(race?Math.floor(elapsed*3):0)
 done=lives<=0||(!race&&!items.length)
 let best=Math.max(Number(localStorage[key]||0),value)
 note.textContent='Score '+value+'  ·  Best '+best+'  ·  Lives '+Math.max(0,lives)
 if(done||!start){
 block(56,186,308,48,'#08091fe8',16);c.fillStyle='white';c.textAlign='center';c.font='bold 19px system-ui'
 c.fillText(done?(lives?'All clear!':'Game over'):'Tap or press Space to play',210,217)
 }
 if(done)localStorage[key]=best
 else frame=requestAnimationFrame(tick)
 }
 frame=requestAnimationFrame(tick)
}
