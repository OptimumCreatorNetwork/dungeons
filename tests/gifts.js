// a stand-in for Creator Studio's overlay server, and a check of every action through it
const http=require('http'),crypto=require('crypto'),fs=require('fs'),path=require('path');let pw;for(const m of ['playwright','/opt/npm-tools/node_modules/playwright']){try{pw=require(m);break}catch{}}const ROOT=path.join(__dirname,'..'),SHOT=process.env.SHOTS||require('os').tmpdir();
const socks=new Set();const st=http.createServer((q,r)=>{r.writeHead(404);r.end()});
st.on('upgrade',(req,s)=>{const a=crypto.createHash('sha1').update(req.headers['sec-websocket-key']+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+a+'\r\n\r\n');socks.add(s);s.on('error',()=>{});send({kind:'init',config:{},now:Date.now()})});
const send=(m)=>{const b=Buffer.from(JSON.stringify(m)),n=b.length;const h=n<126?Buffer.from([0x81,n]):Buffer.from([0x81,126,n>>8,n&255]);for(const s of socks)s.write(Buffer.concat([h,b]))};
const G=(name,coins,count,end,who='Jade')=>send({kind:'gift',gift:{key:who+'|'+name,user:{username:who,nickname:who},name,image:'',coins,count,end}});
const types={html:'text/html',js:'text/javascript',json:'application/json',png:'image/png',woff2:'font/woff2'};
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end()}else{r.writeHead(200,{'content-type':types[f.split('.').pop()]||'application/octet-stream'});r.end(d)}})});
(async()=>{await new Promise(r=>st.listen(7477,'127.0.0.1',r));await new Promise(r=>srv.listen(0,r));
const b=await pw.chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--mute-audio']});const p=await b.newPage({viewport:{width:960,height:540}});
p.on('pageerror',e=>console.log('ERR',e.stack));p.on('console',m=>{if(m.type()==='error'&&!/404/.test(m.text()))console.log('CON',m.text().slice(0,300))});
await p.addInitScript(()=>localStorage.setItem('od:fx','0'));
await p.goto('http://127.0.0.1:'+srv.address().port+'/index.html');await p.waitForFunction(()=>window.game&&window.game.$scene,null,{timeout:60000,polling:200});
await p.evaluate(()=>{const K=$K;K.Dungeon.hero=null;K.StartScene.curClass=K.HeroClass.WARRIOR;K.InterlevelScene.noStory=true;K.InterlevelScene.mode=K.InterlevelScene_Mode.DESCEND;K.Game.switchScene(K.InterlevelScene)});
const S=()=>p.evaluate(()=>{const h=$K.Dungeon.hero;return {hp:h.HP,w:h.belongings.$weapon&&h.belongings.$weapon.name(),a:h.belongings.$armor&&h.belongings.$armor.name(),floor:$K.Dungeon.depth,held:ODHeld(),scene:game.$scene.constructor.$key,banner:(document.querySelector('.od-b')||{}).textContent,pos:h.$pos,bag:[...h.belongings.backpack.items].map(i=>i.name()).join(',')}});
const w=(ms)=>p.waitForTimeout(ms);await p.waitForFunction(()=>game.$scene instanceof $K.GameScene&&$K.Dungeon.hero.$ready,null,{timeout:60000,polling:200});await w(1500);
await p.keyboard.press('g');await w(300);await p.screenshot({path:SHOT+'/panel.png'});await p.click('.od-p input[type=checkbox]');await w(1200);console.log('panel state:',await p.textContent('.od-p .st'));await p.click('.od-p button.go');
console.log('start',await S());
G('GG',1,1,false);await w(900);console.log('GG x1 (hurt)',await S());G('GG',1,3,false);await w(700);G('GG',1,3,true);await w(700);console.log('GG to x3, then end',await S());
await p.screenshot({path:SHOT+'/banner.png'});
G('Rose',1,1,true);await w(900);console.log('Rose (heal)',await S());
G('Finger Heart',5,1,true);await w(900);console.log('drop weapon',await S());G('Finger Heart',5,1,true,'Sam');await w(900);console.log('drop again',await S());
G('Perfume',20,1,true);await w(900);console.log('armour',await S());
await p.evaluate(()=>{window.__t0=$K.Actor.now});G('Ice Cream Cone',1,1,true);await w(900);const a=await S();await p.screenshot({path:SHOT+'/frozen.png'});await p.keyboard.press('d');await p.keyboard.press('a');await w(2500);const c=await S();console.log('frozen',a.held,c.held,'moved',a.pos!==c.pos,'turns passed',await p.evaluate(()=>$K.Actor.now-window.__t0));await w(3000);console.log('after',(await S()).held);
G('Doughnut',30,1,true);for(let i=0;i<6;i++){await w(2500);const s=await S();console.log('run',s.floor,s.scene,s.held);if(s.floor===2&&s.scene==='GameScene')break}
for(const s of socks)s.destroy();socks.clear();await w(2500);G('GG',1,1,true,'Reconnect');await w(900);console.log('after reconnect',await S());
await p.evaluate(()=>{const K=$K;K.Dungeon.depth=4;K.InterlevelScene.mode=K.InterlevelScene_Mode.DESCEND;K.Statistics.deepestFloor=4;K.Game.switchScene(K.InterlevelScene)});await w(6000);G('Doughnut',30,1,true,'Boss');await w(1500);console.log('boss floor run',await S());
await p.evaluate(()=>window.postMessage({type:'optimum-dungeon',action:'heal',by:'Embed'},'*'));await w(900);console.log('postMessage',(await S()).banner);
await b.close();process.exit()})().catch(e=>{console.log(e);process.exit(1)});
