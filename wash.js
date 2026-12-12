// Сетка состояния в координатах спрайта. Цвет и альфа силуэта берутся с оригинала.
const W=184,H=440,N=W*H
const colors=[[130,78,43],[31,22,29],[196,53,124],[169,147,141],[96,116,49],[143,44,74]]
const names=['Лика','Ася','Рина','Мора','Кира','Злата','Ника','Яна']
const special=[2,4,1,5,2,4,5,1]
const tasks=['Оттереть грязь','Удалить масло','Счистить краску','Убрать пыль','Счистить траву','Смыть косметику']
function canvas(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c
}
function rng(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
function field(random,size){
 const stride=Math.ceil(W/size)+1
 const a=Float32Array.from({length:stride*(Math.ceil(H/size)+1)},random)
 return (x,y)=>{
 x/=size;y/=size;let i=Math.floor(x)+Math.floor(y)*stride,u=x%1,v=y%1
 return (a[i]*(1-u)+a[i+1]*u)*(1-v)+(a[i+stride]*(1-u)+a[i+stride+1]*u)*v
 }}
const byte=()=>new Uint8Array(N)
// 0 волосы, 1 лицо, 2 корпус, 3 руки, 4 ноги, 5 обувь
function zone(id,x,y){
 const [cx,cy,r,bottom,shoe]=geometry[id]
 if(((x-cx)/r)**2+((y-cy)/(r*1.1))**2<1)return 1
 if(y<cy+r*1.15 || (y<bottom && Math.abs(x-cx)<r*1.75 && Math.abs(x-cx)>r*.8))return 0
 if(y>=shoe)return 5
 if(y>118 && y<250 && Math.abs(x-92)>40)return 3
 return y<236?2:4
}
function createWash(id,img){
 const base=canvas(460,1100),b=base.getContext('2d')
 const s=Math.min(450/img.width,1080/img.height)
 b.drawImage(img,(460-s*img.width)/2,(1100-s*img.height)/2,s*img.width,s*img.height)
 const layer=canvas(W,H),g=layer.getContext('2d',{willReadFrequently:true})
 g.drawImage(base,0,0,W,H)
 const alpha=g.getImageData(0,0,W,H).data,pixels=g.createImageData(W,H)
 const z=byte(),kind=byte(),dirt=byte(),foam=byte(),wet=byte(),tangle=byte(),grain=byte()
 const random=rng(521+id*563),big=field(random,20),small=field(random,5),fine=field(random,2)
 const spots=[[68+random()*48,143+random()*54,special[id],22],[94,295+random()*33,3,26]]
 for(let j=0;j<id+2;j++)spots.push([53+random()*78,103+random()*311,[0,3,special[id],4,1,2][j%6],9+random()*12])
 if(special[id]===5)spots.push([geometry[id][0],geometry[id][1]+6,5,13])
 const initial=new Float64Array(6)
 for(let i=0;i<N;i++){
 if(alpha[i*4+3]<100)continue
 let x=i%W,y=i/W|0,area=z[i]=zone(id,x,y),v=random(),m=big(x,y)*.4+small(x,y)*.31+fine(x,y)*.17+v*.12
 grain[i]=random()*255
 if(area===0)tangle[i]=255
 let type=0
 for(const [a,b,t,r] of spots)if(((x-a)/r)**2+((y-b)/r)**2<(m-.27)*4)type=t
 if(area===0)type=0
 kind[i]=type
 dirt[i]=Math.max(0,Math.min(255,Math.round((m-.31)*830+(type?73:0)+(area===0?37:0))))
 initial[type]+=dirt[i]
 }
 function paint(){
 const d=pixels.data
 for(let i=0;i<N;i++){
 const j=i*4,t=kind[i],n=grain[i],f=foam[i]/255,w=wet[i]/255,k=dirt[i]/255
 let a=k*(.55+n*.0014),color=colors[t],light=(n-120)*.24
 let r=color[0]+light,h=color[1]+light,l=color[2]+light
 if(tangle[i]&&n<60){a=Math.max(a,.46);r=h=62;l=70}
 if(w){let o=w*(n>247?.77:.32);a=a*(1-o)+o
 let v=n>247?200:17
 r=r*(1-o/a)+v*o/a;h=h*(1-o/a)+(v+23)*o/a;l=l*(1-o/a)+(v+55)*o/a}
 if(f){let o=f*(.62+n*.00138);a=a*(1-o)+o
 const v=190+n*.25
 r=r*(1-o/a)+v*o/a;h=h*(1-o/a)+(v-6)*o/a;l=l*(1-o/a)+(v+9)*o/a}
 d[j]=r;d[j+1]=h;d[j+2]=l;d[j+3]=a*alpha[j+3]
 }
 g.putImageData(pixels,0,0)
 }
 function render(target){
 paint();const ctx=target.getContext('2d')
 ctx.clearRect(0,0,target.width,target.height)
 for(const src of [base,layer])ctx.drawImage(src,0,0,target.width,target.height)
 }
 const radius=[28,25,26,21,24,32,31,23]
 function stroke(x,y,tool){
 let r=radius[tool]
 for(let j=Math.max(0,Math.floor(y-r));j<=Math.min(H-1,y+r);j++)
 for(let k=Math.max(0,Math.floor(x-r));k<=Math.min(W-1,x+r);k++){
 let i=j*W+k
 if(alpha[i*4+3]<100)continue
 let strength=Math.min(1,(1-((x-k)**2+(y-j)**2)/r**2)*1.6)
 if(strength<=0)continue
 let power=Math.ceil(strength*112/(1+id*.085)),hair=z[i]===0,t=kind[i]
 const remove=(map,amount)=>map[i]=Math.max(0,map[i]-Math.ceil(amount))
 switch(tool){
 case 0:
 if(dirt[i]||foam[i]||wet[i])wet[i]=Math.max(wet[i],strength*255)
 if(!hair && (t===3||t===0&&dirt[i]<155||t===1&&foam[i]>0))remove(dirt,power*1.4)
 remove(foam,power)
 break
 case 1:
 if(!hair && [0,3,5].includes(t))remove(dirt,power*(foam[i]?2:1))
 break
 case 2:
 if(!hair&&dirt[i])foam[i]=Math.min(255,foam[i]+power*2)
 break
 case 3:
 if(!hair&&(t===0||t===4||t===2&&foam[i]))remove(dirt,power*1.3)
 break
 case 4:
 if(hair&&dirt[i]){foam[i]=Math.min(255,foam[i]+power*2);remove(dirt,power)}
 break
 case 5:if(!hair&&!foam[i])remove(wet,power*2);break
 case 6:if(hair&&!foam[i])remove(wet,power*1.5);break
 case 7:if(hair&&!dirt[i]&&!wet[i]&&!foam[i])tangle[i]=0;break
 }
 }
 }
 const total=initial.reduce((a,b)=>a+b)
 const hairTotal=tangle.reduce((a,b)=>a+b)
 function status(){
 const left=new Float64Array(6),bare=new Float64Array(6)
 let hair=0,water=0,soap=0,knots=0,headWet=0
 for(let i=0;i<N;i++){
 if(z[i]===0){hair+=dirt[i];headWet+=wet[i]}else{
 left[kind[i]]+=dirt[i];water+=wet[i];if(!foam[i])bare[kind[i]]+=dirt[i]}
 soap+=foam[i];knots+=tangle[i]
 }
 // Допуск на мелкие края силуэта, чтобы не требовать попиксельного поиска.
 const tol=total*.001
 const clean=left.map((n,t)=>+(n<=Math.min(tol,initial[t]*.025)))
 const washed=hair<=tol, dry=water<=tol&&headWet<=tol&&soap<=tol,styled=knots<=hairTotal*.012
 const finished=clean.every(Boolean)&&washed&&dry&&styled
 const remain=(left.reduce((a,b)=>a+b)+hair)/total
 const percent=finished?100:Math.max(0,Math.min(99,Math.floor(90*(1-remain)+10*(1-knots/hairTotal)-Math.min(12,(soap+headWet+water)*20/total))))
 const next=!clean[0]||!clean[3]||!clean[5]?1:(!clean[2]&&bare[2]>0)||(!clean[1]&&bare[1]>0)?2:!clean[2]||!clean[4]?3:!washed?4:soap>tol||!clean[1]?0:water>tol?5:headWet>tol?6:7
 return {percent,next,finished,checks:[!!clean[0],!!clean[special[id]],washed&&soap<=tol,clean.every(Boolean)&&dry,finished]}
 }
 return {id,base,render,stroke,status,dirt,foam,wet,tangle,z,kind,alpha,radius}
}
