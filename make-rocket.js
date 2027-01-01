// node tools/make-rocket.js  ->  assets/avatar/rocket.glb (same door/ramp positions as buildShip)
const fs=require('fs'),TAU=Math.PI*2;
const C={white:[.93,.94,.97],panel:[.82,.84,.89],rose:[.86,.22,.43],navy:[.12,.16,.32],steel:[.6,.63,.7],dark:[.13,.13,.16],gold:[.86,.68,.4],glass:[.6,.82,1],warm:[1,.82,.5]};
const GLOW={glass:1,warm:1},parts={body:{},door:{}};
const tri=(n,m,a,b,c)=>(parts[n][m]=parts[n][m]||[]).push(...a,...b,...c);
const quad=(n,m,a,b,c,d)=>{tri(n,m,a,b,c);tri(n,m,a,c,d)};
function lathe(m,prof,seg=48){for(let i=0;i<prof.length-1;i++)for(let k=0;k<seg;k++){const p=(j,s)=>{const t=s/seg*TAU,[y,r]=prof[j];return[Math.cos(t)*r,y,Math.sin(t)*r]};quad('body',m,p(i,k),p(i+1,k),p(i+1,k+1),p(i,k+1))}}
function box(n,m,x,y,z,w,h,d,rx=0){const v=i=>{const px=(i&1?.5:-.5)*w,py=(i&2?.5:-.5)*h,pz=(i&4?.5:-.5)*d,c=Math.cos(rx),s=Math.sin(rx);return[x+px,y+py*c-pz*s,z+py*s+pz*c]};
[[4,5,7,6],[1,0,2,3],[5,1,3,7],[0,4,6,2],[6,7,3,2],[0,1,5,4]].forEach(f=>quad(n,m,...f.map(v)))}
// engine bell, hull with panel seams, bands, ogive nose, antenna
lathe('dark',[[.15,1.02],[.35,.85],[.6,.68],[.95,.58]]);lathe('gold',[[.88,.8],[.98,1.5],[1.1,1.55]]);
lathe('white',[[1.1,1.55],[2.2,1.55]]);lathe('rose',[[2.2,1.57],[2.75,1.57]]);lathe('white',[[2.75,1.55],[4.7,1.55]]);
lathe('navy',[[4.7,1.57],[5.0,1.57]]);lathe('white',[[5.0,1.55],[6.9,1.55]]);
[3.7,4.7,6.2,6.9].forEach(y=>lathe('steel',[[y-.02,1.555],[y,1.575],[y+.02,1.555]]));
const nose=[];for(let i=0;i<=16;i++){const t=i/16;nose.push([6.9+3.6*t,Math.max(.04,1.55*Math.pow(1-t*t,.75))])}lathe('rose',nose);
lathe('steel',[[10.45,.06],[11.2,.02]],8);lathe('warm',[[11.15,.02],[11.23,.07],[11.31,.005]],12);
// portholes
[-.6,.6].forEach(a=>{const disc=(m,r,o)=>{for(let k=0;k<32;k++){const p=t=>{const u=Math.cos(t)*r/1.55+a,R=1.55+o;return[Math.sin(u)*R,5.75+Math.sin(t)*r,Math.cos(u)*R]};tri('body',m,[Math.sin(a)*(1.55+o),5.75,Math.cos(a)*(1.55+o)],p(k/32*TAU),p((k+1)/32*TAU))}};disc('steel',.42,.03);disc('glass',.31,.06)});
// swept fins with feet (kept clear of the door at +z)
for(let i=0;i<3;i++){const a=Math.PI+(i-1)*TAU/3,s=Math.sin(a),c=Math.cos(a),P=(r,y,t)=>[s*r+c*t,y,c*r-s*t];
const o=[[1.45,3.9],[2.5,2],[3.05,.12],[2.5,.12],[1.45,1.3]];[.07,-.07].forEach(t=>{for(let k=1;k<4;k++)tri('body','rose',P(...o[0],t),P(...o[t>0?k:k+1],t),P(...o[t>0?k+1:k],t))});
o.forEach((p,k)=>{const q=o[(k+1)%5];quad('body','steel',P(...p,-.07),P(...q,-.07),P(...q,.07),P(...p,.07))})}
// door frame, lit doorway, ramp and rails
box('body','steel',0,2,1.51,1.5,2.35,.14);box('body','warm',0,2,1.5,1.12,2,.2);
box('body','steel',0,.5,3.15,1.6,.1,3.2,.327);[-.8,.8].forEach(x=>box('body','panel',x,.9,3.15,.05,.05,3.2,.327));
for(let z=1.9;z<4.6;z+=.45){const y=.5-(z-3.15)*.339;box('body','dark',0,y+.07,z,1.4,.025,.09,.327);[-.8,.8].forEach(x=>box('body','panel',x,y+.2,z,.04,.4,.04))}
box('door','white',0,2,1.62,1.14,2.04,.1);box('door','steel',.35,2,1.69,.1,.5,.06);box('door','glass',0,2.55,1.68,.4,.4,.03);
// GLB
const js={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0,1]}],nodes:[],meshes:[],materials:[],accessors:[],bufferViews:[],buffers:[{}]},bin=[];let len=0;
const names=Object.keys(C),lin=c=>c.map(v=>Math.pow(v,2.2));
names.forEach(n=>js.materials.push({name:n,doubleSided:true,pbrMetallicRoughness:{baseColorFactor:[...lin(C[n]),1],metallicFactor:/steel|gold/.test(n)?.8:.1,roughnessFactor:.45},...(GLOW[n]?{emissiveFactor:lin(C[n])}:{})}));
Object.entries(parts).forEach(([node,mats],ni)=>{const prims=Object.entries(mats).map(([m,a])=>{const f=new Float32Array(a),b=Buffer.from(f.buffer),mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];f.forEach((v,i)=>{mn[i%3]=Math.min(mn[i%3],v);mx[i%3]=Math.max(mx[i%3],v)});
js.bufferViews.push({buffer:0,byteOffset:len,byteLength:b.length});js.accessors.push({bufferView:js.bufferViews.length-1,componentType:5126,count:f.length/3,type:'VEC3',min:mn,max:mx});bin.push(b);len+=b.length;return{attributes:{POSITION:js.accessors.length-1},material:names.indexOf(m)}});
js.meshes.push({primitives:prims});js.nodes.push({name:node,mesh:ni})});
js.buffers[0].byteLength=len;let j=Buffer.from(JSON.stringify(js));j=Buffer.concat([j,Buffer.alloc((4-j.length%4)%4,32)]);
const u=(...v)=>{const b=Buffer.alloc(v.length*4);v.forEach((x,i)=>b.writeUInt32LE(x,i*4));return b};
fs.mkdirSync('assets/avatar',{recursive:true});fs.writeFileSync('assets/avatar/rocket.glb',Buffer.concat([u(0x46546C67,2,28+j.length+len,j.length,0x4E4F534A),j,u(len,0x004E4942),...bin]));
