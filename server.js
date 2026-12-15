'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer, WebSocket } = require('ws');
const PORT = Number(process.env.PORT || 3000);
const ROOT = path.join(__dirname, 'public');
const rooms = new Map();
const mime = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.glb':'model/gltf-binary','.gltf':'model/gltf+json'};
const server = http.createServer((req,res)=>{
  let pathname = decodeURIComponent((req.url || '/').split('?')[0]);
  if (pathname === '/') pathname = '/index.html';
  const file = path.resolve(ROOT, '.' + pathname);
  if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(file,(err,data)=>{ if(err){res.writeHead(404,{'content-type':'text/plain'});return res.end('Not found');}
    res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream','cache-control':'no-cache'});res.end(data); });
});
const wss = new WebSocketServer({server, maxPayload: 16 * 1024});
const send=(ws,obj)=>{if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify(obj));};
const broadcast=(room,obj,except=null)=>{for(const p of room.players.values())if(p.ws!==except)send(p.ws,obj);};
const publicPlayers=room=>[...room.players.values()].map(p=>({id:p.id,name:p.name,team:p.team,x:p.x,z:p.z,yaw:p.yaw,hp:p.hp,alive:p.alive,weapon:p.weapon}));
function roomState(room){return {type:'roomState',code:room.code,status:room.status,mode:room.mode,capacity:50,players:publicPlayers(room),leader:room.leader};}
function leave(ws){const r=ws.room;if(!r)return;r.players.delete(ws.playerId);broadcast(r,{type:'left',id:ws.playerId});if(r.players.size===0)rooms.delete(r.code);else{if(r.leader===ws.playerId)r.leader=r.players.keys().next().value;broadcast(r,roomState(r));}ws.room=null;ws.playerId=null;}
function safeName(v){return String(v||'Player').replace(/[^a-zA-Z0-9 _-]/g,'').trim().slice(0,16)||'Player';}
function join(ws,msg){leave(ws);const code=String(msg.code||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8)||crypto.randomBytes(3).toString('hex').toUpperCase();let r=rooms.get(code);if(!r){r={code,status:'lobby',mode:msg.mode==='tdm'?'tdm':'br',leader:null,players:new Map()};rooms.set(code,r);}if(r.status==='playing'||r.players.size>=50)return send(ws,{type:'error',message:'Room full hai ya match start ho chuka hai.'});
 const id=crypto.randomUUID();const name=safeName(msg.name);const team=r.mode==='tdm'?r.players.size%2:[...r.players.values()].reduce((n,p)=>Math.max(n,p.team+1),0);const p={id,name,team,x:(Math.random()-.5)*4,z:(Math.random()-.5)*4,yaw:0,hp:100,alive:true,weapon:'AK-74',ws};r.players.set(id,p);if(!r.leader)r.leader=id;ws.room=r;ws.playerId=id;send(ws,{type:'joined',self:{id,name,team},room:roomState(r)});broadcast(r,{type:'joinedPeer',player:{id,name,team,x:p.x,z:p.z,yaw:0,hp:100,alive:true,weapon:p.weapon}},ws);broadcast(r,roomState(r));}
function onMessage(ws,m){if(!m||typeof m.type!=='string')return;switch(m.type){case'join':return join(ws,m);case'leave':return leave(ws);case'start':{const r=ws.room;if(!r)return;if(r.leader!==ws.playerId)return send(ws,{type:'error',message:'Sirf room leader START kar sakta hai.'});if(r.players.size<1)return; r.status='playing';broadcast(r,{type:'matchStart',players:publicPlayers(r),mode:r.mode});broadcast(r,roomState(r));return;}case'move':{const r=ws.room,p=r&&r.players.get(ws.playerId);if(!p||r.status!=='playing')return;p.x=Math.max(-180,Math.min(180,Number(m.x)||0));p.z=Math.max(-180,Math.min(180,Number(m.z)||0));p.yaw=Number(m.yaw)||0;p.weapon=m.weapon==='UMP'?'UMP':'AK-74';broadcast(r,{type:'move',id:p.id,x:p.x,z:p.z,yaw:p.yaw,weapon:p.weapon},ws);return;}case'shot':{const r=ws.room,p=r&&r.players.get(ws.playerId);if(!p||r.status!=='playing'||!p.alive)return;broadcast(r,{type:'shot',id:p.id,x:p.x,z:p.z,yaw:p.yaw,weapon:p.weapon},ws);return;}case'damage':{const r=ws.room,target=r&&r.players.get(String(m.target));if(!r||r.status!=='playing'||!target||!target.alive||target.id===ws.playerId)return;const a=r.players.get(ws.playerId);if(!a||!a.alive||a.team===target.team)return;const now=Date.now();if(now-(a.lastHit||0)<80)return;if(Math.hypot(a.x-target.x,a.z-target.z)>25)return;a.lastHit=now;target.hp=Math.max(0,target.hp-(a.weapon==='UMP'?15:20));if(target.hp===0)target.alive=false;broadcast(r,{type:'health',id:target.id,hp:target.hp,alive:target.alive});return;}case'chat':{const r=ws.room;if(r)broadcast(r,{type:'chat',name:r.players.get(ws.playerId)?.name||'Player',text:String(m.text||'').slice(0,120)});return;}default:return;}}
wss.on('connection',ws=>{ws.on('message',raw=>{try{onMessage(ws,JSON.parse(raw.toString()));}catch(e){send(ws,{type:'error',message:'Invalid message'});}});ws.on('close',()=>leave(ws));ws.on('error',()=>leave(ws));send(ws,{type:'hello',maxPlayers:50});});
server.listen(PORT,'0.0.0.0',()=>console.log(`Luciferog SentaX online listening on ${PORT}`));
