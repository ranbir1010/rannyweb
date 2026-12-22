function music(initial){
 show('Music','music')
 document.body.classList.add('musicMode')
 const glyph={
 play:'M7 4v16l13-8Z',shuffle:'M3 5h3c5 0 7 14 12 14h3m-3-3 3 3-3 3M3 19h3q2 0 4-4m4-6q2-4 4-4h3m-3-3 3 3-3 3',
 queue:'M3 5h17M3 11h10M3 17h8m5-3v7l6-3.5Z',
 heart:'M12 21 3 12C-2 5 7-1 12 6c5-7 14-1 9 6Z',history:'M3 4v6h6m-6 0a9 9 0 1 1 2 8m7-11v6l4 2',
 next:'M5 5v14l11-7ZM19 5v14',prev:'M19 5v14L8 12ZM5 5v14',close:'M5 5l14 14M5 19 19 5',plus:'M12 4v16M4 12h16',search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM16 16l6 6'}
 const sym=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+glyph[k]+'"/></svg>'
 function control(el,key,label,fn,cl=''){
  const b=btn(el,'',fn,'mc '+cl);b.innerHTML=sym(key);b.title=label;b.ariaLabel=label;return b
 }
 function duration(ms){let n=Math.floor(ms/1000);return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')}
 const read=k=>JSON.parse(localStorage.getItem('rw.music.'+k)||'[]')
 const save=(k,rows)=>localStorage.setItem('rw.music.'+k,JSON.stringify(rows.slice(0,160)))
 const library=tracks.map(([title,key,d])=>({title,id:key,artist:'Kevin MacLeod',file:'./tracks/'+key+'.mp3',ms:(Number(d.split(':')[0])*60+Number(d.split(':')[1]))*1000}))
 let queue=dailyMix.slice(),at=-1,now=null,section='Home',mode='Songs',category='Liked songs',req,noticeTimer,objectURL
 const shell=add(content,'div','','musicShell'),bar=add(shell,'div','','musicBar')
 add(bar,'strong','Music')
 const nav=add(bar,'div','','mnav')
 const form=add(bar,'form');form.innerHTML=sym('search')
 const field=add(form,'input');field.type='search';field.placeholder='Search for a song…';field.ariaLabel='Search music';field.required=true
 const go=add(form,'button','Go')
 const main=add(shell,'div','','mMain'),dock=add(shell,'div','','mDock'),notice=add(shell,'div','','mNotice')
 notice.setAttribute('role','status');dock.hidden=notice.hidden=true
 const screens=['Home','Browse','Library']
 const tabs=screens.map(name=>btn(nav,name,()=>{if(name==='Browse'){field.value='';mode='Songs'}if(name==='Library')category='Liked songs';render(name)},''))
 function toast(s){clearTimeout(noticeTimer);notice.hidden=false;notice.textContent=s;noticeTimer=setTimeout(()=>notice.hidden=true,2100)}
 function cover(p,t){
  const c=add(p,'span','','artwork');c.innerHTML=icon('music')
  if(t.art&&/^https:\/\/[^/]+\.mzstatic\.com\//.test(t.art)){
   const img=add(c,'img');img.alt='';img.src=t.art;img.loading='lazy';img.onerror=()=>img.remove()
  }
 }
 function paint(){
  const liked=new Set(read('liked').map(t=>t.id))
  shell.querySelectorAll('[data-like]').forEach(b=>{
   const yes=liked.has(b.dataset.like);b.classList.toggle('liked',yes)
   b.title=b.ariaLabel=yes?'Unlike':'Like';b.setAttribute('aria-pressed',String(yes))
  })
  shell.querySelectorAll('[data-track]').forEach(r=>r.classList.toggle('playing',r.dataset.track===now?.id))
 }
 function like(p,t){
  const b=control(p,'heart','Like',()=>{
   let rows=read('liked'),yes=rows.some(x=>x.id===t.id)
   save('liked',yes?rows.filter(x=>x.id!==t.id):[t,...rows])
   if(section==='Library'&&category==='Liked songs')render(section)
   paint();toast(yes?'Removed from liked songs':'Added to liked songs')
  });b.dataset.like=t.id
 }
 function stop(){
  dock.querySelector('audio')?.pause();dock.replaceChildren();dock.hidden=true
  if(objectURL)URL.revokeObjectURL(objectURL)
  objectURL=null;now=null;paint()
 }
 function start(t,rows,index){
  if(!t)return
  stop();now=t;queue=rows.slice();at=index
  if(!t.device)save('recent',[t,...read('recent').filter(x=>x.id!==t.id)])
  dock.hidden=false
  const controls=add(dock,'div','','mControls')
  const name=add(controls,'div','','mName')
  add(name,'strong',t.title);add(name,'small',t.artist)
  function skip(n){let i=(at+n+queue.length)%queue.length;start(queue[i],queue,i)}
  if(!t.device&&!t.spotify)like(controls,t)
  if(rows.length>1){
   control(controls,'prev','Previous',()=>skip(-1))
   control(controls,'next','Next',()=>skip(1))
  }
  control(controls,'queue','View queue',()=>render('Queue'))
  control(controls,'close','Close player',stop)
  if(t.file||t.device){
   const audio=add(dock,'audio');audio.controls=true
   audio.src=t.device?(objectURL=URL.createObjectURL(t.device)):t.file
   audio.onended=()=>{if(at<queue.length-1)skip(1)}
   audio.play().catch(()=>toast('Use the player to start playback.'))
  }else{
   const u=new URL(t.url)
   if(t.spotify)u.pathname='/embed'+u.pathname
   else u.hostname='embed.music.apple.com'
   const f=add(dock,'iframe');f.title=t.title+' player';f.allow='autoplay; encrypted-media; fullscreen; picture-in-picture'
   f.src=u.href;f.style.height=t.albumOnly?'min(340px,34dvh)':t.spotify?'152px':'175px'
   const info=add(dock,'div','','mInfo')
   add(info,'small','Previews and full playback depend on your account and region.')
   link(info,t.spotify?'Open Spotify':'Open Apple Music',t.url)
  }
  paint()
 }
 function rows(p,items,style='',reason=''){
  if(!items.length){add(p,'p','No songs here yet.');return}
  const box=add(p,'div','','mRows '+style)
  items.forEach((t,i)=>{
   const line=add(box,'div','','mLine');line.dataset.track=t.id
   const b=btn(line,'',()=>{
    if(t.isArtist){mode='Songs';field.value=t.artist;render('Browse');return}
    const j=dailyMix.indexOf(t)
    if(style==='queued')start(t,queue,i)
    else if(style==='up')start(t,dailyMix,j)
    else start(t,items,i)
   },'mPick')
   add(b,'small',String(i+1),'mNumber');cover(b,t)
   const details=add(b,'span','','mName')
   add(details,'strong',t.title);add(details,'small',t.artist)
   if(style==='keep')add(b,'span',reason||t.genre+' pick','mReason')
   if(t.ms)add(b,'small',duration(t.ms),'mTime')
   if(style!=='up'&&!t.isArtist&&!t.device&&!t.spotify){
    like(line,t)
    if(style!=='queued')control(line,'plus','Add to queue',()=>{queue.push(t);toast(t.title+' added to queue')})
   }
  })
  paint()
 }
 function mix(){
  const hero=add(main,'div','','mHero'),intro=add(hero,'div','','mIntro')
  const collage=add(intro,'div','','collage')
  dailyMix.slice(0,4).forEach(t=>cover(collage,t))
  const meta=add(intro,'div','','mMeta')
  const mins=Math.floor(dailyMix.reduce((n,t)=>n+t.ms,0)/60000)
  add(meta,'small','Start here  ·  '+dailyMix.length+' songs  ·  '+Math.floor(mins/60)+' hr '+mins%60+' min')
  add(meta,'h1','Today’s mix')
  add(meta,'p','Pop, hip-hop and R&B in one mix.')
  const actions=add(meta,'div','','mActions')
  control(actions,'play','Play mix',()=>start(dailyMix[0],dailyMix,0),'mPlay').append('Play')
  control(actions,'shuffle','Shuffle',()=>{
   const a=dailyMix.slice()
   for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
   start(a[0],a,0)
  })
  control(actions,'queue','Queue',()=>render('Queue'))
  const shortcuts=add(meta,'div','','mLinks')
  for(const [key,title] of [['heart','Liked songs'],['history','Recently played']]){
   const b=control(shortcuts,key,title,()=>{category=title;render('Library')});b.append(title)
  }
  const right=add(hero,'div','','mUp')
  add(right,'strong','UP FIRST');rows(right,dailyMix.slice(0,6),'up')
  const rec=read('recent')
  add(main,'h3','Keep listening')
  const headings=add(main,'div','','mHead')
  add(headings,'span','#');add(headings,'span','Title');add(headings,'span','Why it’s here')
  rows(main,rec.length?rec:[dailyMix[6],dailyMix[7],dailyMix[1],dailyMix[8],...dailyMix.slice(9,14)],'keep',rec.length?'Recently opened':'From today’s mix')
 }
 function spotify(text){
  const u=safeWebURL(text)
  const m=u?.hostname==='open.spotify.com'&&u.pathname.match(/^\/(?:intl-[a-z-]+\/)?(artist|album|playlist|track)\/([a-zA-Z0-9]{22})\/?$/)
  if(m)return {id:m[2],title:'Spotify '+m[1],artist:'Spotify',spotify:true,albumOnly:m[1]!=='track',url:'https://open.spotify.com/'+m[1]+'/'+m[2]}
  if(u?.hostname==='music.apple.com'&&/^\/[a-z]{2}\/(song|album|playlist)\//.test(u.pathname))return {id:u.href,title:'Apple Music',artist:'Your link',albumOnly:!u.searchParams.has('i'),url:u.href}
 }
 async function browse(){
  const query=field.value.trim()
  const filters=add(main,'div','','mFilter')
  for(const k of ['Songs','Artists','Albums'])btn(filters,k,()=>{mode=k;render('Browse')},k===mode?'active':'')
  add(main,'p','Search Apple Music or paste a Spotify or Apple Music link. Full playback may require a subscription.')
  if(!query){
   add(main,'h3','Drake · Spotify')
   const picks=add(main,'div','','row')
   for(const [title,id] of [['One Dance','1zi7xx7UVEFkmKfv06H8x0'],['God’s Plan','6DCZcSspjsKoFjzjrWoCdn'],['Hotline Bling','0wwPcA6wtMf6HUMpIRdeP7'],['More Drake','3TVXtAsR1Inumwj472S9r4']]){
    btn(picks,title,()=>{
     const t=spotify('https://open.spotify.com/'+(title==='More Drake'?'artist/':'track/')+id)
     t.title=title;start(t,[t],0)
    })
   }
   add(main,'h3','Today’s mix');rows(main,dailyMix);return
  }
  if(/^https?:/i.test(query)){
   const t=spotify(query)
   if(t)start(t,[t],0);else add(main,'p','Use an Apple Music or Spotify link.')
   return
  }
  const status=add(main,'p','Searching…')
  const controller=req=new AbortController()
  try{
   const params=new URLSearchParams({term:query,media:'music',entity:{Songs:'song',Artists:'musicArtist',Albums:'album'}[mode],limit:40,country:'US'})
   const response=await fetch('https://itunes.apple.com/search?'+params,{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]),credentials:'omit',referrerPolicy:'no-referrer'})
   if(!response.ok)throw Error()
   const data=await response.json()
   if(controller.signal.aborted)return
   const results=data.results.map(i=>({id:String(i.trackId||i.collectionId||i.artistId),artist:i.artistName,title:i.trackName||i.collectionName||i.artistName,ms:i.trackTimeMillis,url:i.trackViewUrl||i.collectionViewUrl,art:i.artworkUrl100,isArtist:mode==='Artists',albumOnly:mode==='Albums'})).filter(t=>t.isArtist||safeWebURL(t.url)?.hostname==='music.apple.com')
   status.textContent=results.length+' results for “'+query+'”'
   if(results.length)rows(main,results)
  }catch{if(!controller.signal.aborted){status.textContent='Search unavailable. Try again or choose a song from Home.';btn(main,'Retry',()=>render('Browse'))}}
 }
 function render(name){
  section=name;req?.abort();main.replaceChildren();main.scrollTop=0
  tabs.forEach((b,i)=>b.classList.toggle('active',screens[i]===section))
  if(name==='Home')mix()
  if(name==='Browse')browse()
  if(name==='Queue'){add(main,'h3','Play queue');rows(main,queue,'queued')}
  if(name==='Library'){
   const filters=add(main,'div','','mFilter')
   for(const title of ['Liked songs','Recently played','On device'])btn(filters,title,()=>{category=title;render(name)},category===title?'active':'')
   if(category==='On device'){
    const picker=add(main,'input');picker.type='file';picker.multiple=true;picker.accept='audio/*';picker.hidden=true
    btn(main,'Choose audio files',()=>picker.click())
    picker.onchange=()=>{const a=Array.from(picker.files,(file,i)=>({title:file.name,artist:'Local file',id:'file'+i,device:file}));if(a.length)start(a[0],a,0)}
    rows(main,library)
    link(main,'Kevin MacLeod · CC BY 4.0','https://incompetech.com/music/royalty-free/')
    link(main,'License','https://creativecommons.org/licenses/by/4.0/')
   }else{
    const items=read(category==='Liked songs'?'liked':'recent')
    add(main,'p','Saved in this browser.');rows(main,items)
   }
  }
 }
 form.onsubmit=e=>{e.preventDefault();render('Browse')}
 if(typeof initial==='string')field.value=initial
 render(field.value?'Browse':'Home')
 cleanup=()=>{req?.abort();clearTimeout(noticeTimer);stop();document.body.classList.remove('musicMode')}
}
