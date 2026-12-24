// Minimal implementation of the Spring runtime APIs that SpringPod uses.
(function(){
var W=320,H=Math.max(480,Math.round(innerHeight*320/innerWidth)),cv=document.getElementById('c'),g=cv.getContext('2d'),S=1,root,anims=[];
function size(){var d=devicePixelRatio||1,k=Math.min(innerWidth/W,innerHeight/H);cv.style.width=W*k+'px';cv.style.height=H*k+'px';cv.width=W*k*d;cv.height=H*k*d;S=k*d}
size();addEventListener('resize',size);
window.UIScreen={width:W,height:H};
window.storage={get:function(k){var v=localStorage.getItem('s:'+k);return v==null?null:JSON.parse(v)},set:function(k,v){localStorage.setItem('s:'+k,JSON.stringify(v))}};
// Writable files: kept in IndexedDB, mirrored in memory so the API stays synchronous.
var F={},db=null,URLS={},dirty={},ft=null;
function mime(p){return /\.png$/i.test(p)?'image/png':/\.jpe?g$/i.test(p)?'image/jpeg':/\.wav$/i.test(p)?'audio/wav':'audio/mpeg'}
function flush(p){dirty[p]=1;delete URLS[p];delete IMG['files/'+p];clearTimeout(ft);ft=setTimeout(function(){if(!db)return;var s=db.transaction('f','readwrite').objectStore('f');for(var k in dirty){if(k in F)s.put(F[k],k);else s.delete(k)}dirty={}},100)}
function url(p){if(p.indexOf('files/'))return p;var r=p.slice(6);if(!URLS[r]&&F[r]){var parts=F[r].map(function(b){var s=atob(b),a=new Uint8Array(s.length);for(var i=0;i<s.length;i++)a[i]=s.charCodeAt(i);return a});URLS[r]=URL.createObjectURL(new Blob(parts,{type:mime(r)}))}return URLS[r]||p}
window.files={
 exists:function(p){return p in F},mkdir:function(){},remove:function(p){delete F[p];flush(p)},
 readBase64:function(p){var c=F[p];if(c.length>1){c=F[p]=[btoa(c.map(atob).join(''))]}return c[0]},
 appendBase64:function(p,b){(F[p]=F[p]||[]).push(b);flush(p)},
 import:function(o,cb){var i=document.createElement('input');i.type='file';i.accept='audio/*';i.multiple=true;
  i.onchange=function(){Promise.all([].map.call(i.files,function(f){return new Promise(function(ok,no){var r=new FileReader();r.onload=function(){var p=o.to+f.name.replace(/[\/\\#?%]/g,'_');F[p]=[r.result.split(',')[1]];flush(p);ok(p)};r.onerror=no;r.readAsDataURL(f)})})).then(function(a){cb(a)},function(){cb(null,'Could not read file')})};
  i.oncancel=function(){cb([])};i.click()}};
var IMG={};
function image(p){var m=IMG[p];if(!m){m=IMG[p]=new Image();m.src=url(p)}return m.complete&&m.naturalWidth?m:null}
window.UIBezierPath=function(){var p=new Path2D(),o={p:p};o.moveTo=function(x,y){p.moveTo(x,y);return o};o.lineTo=function(x,y){p.lineTo(x,y);return o};o.close=function(){p.closePath();return o};o.oval=function(x,y,w,h){p.ellipse(x+w/2,y+h/2,w/2,h/2,0,0,7);return o};return o};
function grad(G,st){st.forEach(function(s,i){if(Array.isArray(s))G.addColorStop(s[0],s[1]);else G.addColorStop(i/(st.length-1),s)});return G}
function rr(x,y,w,h,r){g.beginPath();if(r>0){r=Math.min(r,w/2,h/2);g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}else g.rect(x,y,w,h)}
function stroke(col,w,o){g.strokeStyle=col;g.lineWidth=w||1;g.lineCap=o&&o.cap||'butt';g.lineJoin=o&&o.join||'miter'}
var C={save:function(){g.save()},restore:function(){g.restore()},translate:function(x,y){g.translate(x,y)},scale:function(x,y){g.scale(x,y)},
 alpha:function(a){g.globalAlpha*=Math.max(0,Math.min(1,a))},
 shadow:function(c,b,x,y){g.shadowColor=c;g.shadowBlur=b*S;g.shadowOffsetX=x*S;g.shadowOffsetY=y*S},
 fillRect:function(x,y,w,h,f,r){rr(x,y,w,h,r);g.fillStyle=f;g.fill()},
 strokeRect:function(x,y,w,h,c,l,r){rr(x,y,w,h,r);stroke(c,l);g.stroke()},
 clipRect:function(x,y,w,h,r){rr(x,y,w,h,r);g.clip()},
 clipPath:function(p){g.clip(p.p)},fillPath:function(p,f){g.fillStyle=f;g.fill(p.p)},strokePath:function(p,c,w,o){stroke(c,w,o);g.stroke(p.p)},
 circle:function(x,y,r,f,w){g.beginPath();g.arc(x,y,Math.max(0,r),0,7);if(w){stroke(f,w);g.stroke()}else{g.fillStyle=f;g.fill()}},
 line:function(a,b,c,d,col,w,o){stroke(col,w,o);g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke()},
 linearGradient:function(a,b,c,d,s){return grad(g.createLinearGradient(a,b,c,d),s)},
 radialGradient:function(x,y,r,s){return grad(g.createRadialGradient(x,y,0,x,y,r),s)},
 pattern:function(p,k){var m=image(p);if(!m)return'transparent';var t=g.createPattern(m,'repeat');t.setTransform(new DOMMatrix().scale(k||1));return t},
 image:function(p,x,y,w,h,a,s){var m=image(p);if(!m)return;g.save();if(a!=null)g.globalAlpha*=Math.max(0,Math.min(1,a));if(s)g.drawImage(m,s[0],s[1],s[2],s[3],x,y,w,h);else g.drawImage(m,x,y,w,h);g.restore()},
 text:function(t,x,y,o){o=o||{};g.font=(o.bold?'bold ':'')+(o.size||12)+'px sans-serif';g.textAlign=o.align||'left';t=String(t);if(o.maxWidth&&g.measureText(t).width>o.maxWidth){while(t&&g.measureText(t+'…').width>o.maxWidth)t=t.slice(0,-1);t+='…'}g.fillStyle=o.color||'#000';g.fillText(t,x,y)}};
window.UIFont={measure:function(t,o){g.save();g.font=(o&&o.bold?'bold ':'')+(o&&o.size||12)+'px sans-serif';var w=g.measureText(t).width;g.restore();return w}};
window.UIView=function(o){Object.assign(this,o);this.subviews=[]};
UIView.prototype.addSubview=function(v){this.subviews.push(v)};
UIView.animate=function(o,fn){var v=[];root.views.forEach(function walk(x){v.push([x,x.transform&&x.transform.translateX||0]);(x.subviews||[]).forEach(walk)});fn();v.forEach(function(p){var to=p[0].transform&&p[0].transform.translateX||0;if(to!==p[1])anims.push({v:p[0],a:p[1],b:to,t:performance.now(),d:o.duration*1000})})};
window.UIGameView=function(o){UIView.call(this,o)};UIGameView.prototype=Object.create(UIView.prototype);
window.UIViewController=function(o){Object.assign(this,o)};
function render(v){var f=v.frame,tx=v.transform&&v.transform.translateX||0,a=anims.filter(function(a){return a.v===v}).pop();if(a){var k=Math.min(1,(performance.now()-a.t)/a.d);tx=a.a+(a.b-a.a)*(1-(1-k)*(1-k));if(k>=1)anims.splice(anims.indexOf(a),1)}
 g.save();g.translate(f[0]+tx,f[1]);if(v.clipsToBounds){rr(0,0,f[2],f[3],v.cornerRadius);g.clip()}if(v.background)C.fillRect(0,0,f[2],f[3],v.background,v.cornerRadius);
 if(v.draw){g.save();v.draw(C);g.restore()}v.subviews.forEach(render);g.restore()}
var last=0,acc=0;
function loop(t){requestAnimationFrame(loop);var dt=Math.min(.1,(t-last)/1000);last=t;
 root.views.forEach(function(v){if(v.update&&v.running){v.acc=(v.acc||0)+dt;if(v.acc>=1/(v.fps||60)-.004){v.update(v.acc);v.acc=0}}});
 g.setTransform(S,0,0,S,0,0);C.fillRect(0,0,W,H,root.background);root.views.forEach(render)}
function touch(phase,e){var r=cv.getBoundingClientRect(),x=(e.clientX-r.left)*W/r.width,y=(e.clientY-r.top)*H/r.height;
 if(phase==='began'){touch.v=root.views.filter(function(v){var f=v.frame;return v.onTouch&&x>=f[0]&&x<=f[0]+f[2]&&y>=f[1]&&y<=f[1]+f[3]}).pop()}
 var v=touch.v;if(v)v.onTouch(phase,x-v.frame[0],y-v.frame[1]);if(phase==='ended'||phase==='cancelled')touch.v=null}
[['pointerdown','began'],['pointermove','moved'],['pointerup','ended'],['pointercancel','cancelled']].forEach(function(p){cv.addEventListener(p[0],function(e){if(e.isPrimary){e.preventDefault();touch(p[1],e)}})});
var au=new Audio();
window.UIMusic={onEnd:null,play:function(p,loop){au.src=url(p);au.loop=!!loop;au.play().catch(function(){})},stop:function(){au.pause()},seek:function(s){au.currentTime=s},
 get volume(){return au.volume},set volume(v){au.volume=v},get duration(){return au.duration||0}};
au.onended=function(){if(UIMusic.onEnd)UIMusic.onEnd()};
window.UISound={load:function(p){var a=new Audio(p);return{play:function(v){var b=a.cloneNode();b.volume=v==null?1:v;b.play().catch(function(){})}}}};
window.UIDeviceBatteryState={charging:2,unplugged:1};
var dev={batteryLevel:-1,batteryState:1};window.UIDevice={currentDevice:dev};
if(navigator.getBattery)navigator.getBattery().then(function(b){function u(){dev.batteryLevel=b.level;dev.batteryState=b.charging?2:1;if(dev.onBatteryChange)dev.onBatteryChange(b.level,dev.batteryState)}b.onlevelchange=b.onchargingchange=u;u()});
window.UIAlertView={show:function(o,cb){var d=document.createElement('div');d.className='alert';var box=document.createElement('div');d.appendChild(box);['title','message'].forEach(function(k){var e=document.createElement(k==='title'?'b':'p');e.textContent=o[k]||'';box.appendChild(e)});(o.buttons||['OK']).forEach(function(t,i){var b=document.createElement('button');b.textContent=t;b.onclick=function(){d.remove();cb&&cb(i)};box.appendChild(b)});document.body.appendChild(d)}};
var mods={};window.require=function(n){if(!mods[n]){var m={exports:{}};mods[n]=m;MODULES[n](m,m.exports)}return mods[n].exports};
window.UIApplication={run:function(vc){root=vc;requestAnimationFrame(loop)}};
function start(){require('main.js')}
var q=indexedDB.open('files',1);q.onupgradeneeded=function(){q.result.createObjectStore('f')};q.onerror=start;
q.onsuccess=function(){db=q.result;db.transaction('f').objectStore('f').openCursor().onsuccess=function(e){var c=e.target.result;if(c){F[c.key]=c.value;c.continue()}else start()}};
})();
