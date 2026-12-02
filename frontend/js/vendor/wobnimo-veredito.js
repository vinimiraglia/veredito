/* Wobnimo 3D Mascot Engine (MIT License) — https://github.com/Pouryaak/wobnimo | 7 Veredito Specialists: mochi, pip, cap, drift, latte, volt, pebble */
"use strict";(()=>{var Mt=Object.defineProperty;var Et=(t,e,a)=>e in t?Mt(t,e,{enumerable:!0,configurable:!0,writable:!0,value:a}):t[e]=a;var c=(t,e,a)=>Et(t,typeof e!="symbol"?e+"":e,a);var $=()=>X(new Float32Array(16));function X(t){return t.fill(0),t[0]=t[5]=t[10]=t[15]=1,t}function N(t,e,a){let r=new Float32Array(16);for(let o=0;o<4;o++)for(let s=0;s<4;s++)r[o*4+s]=e[s]*a[o*4]+e[4+s]*a[o*4+1]+e[8+s]*a[o*4+2]+e[12+s]*a[o*4+3];return t.set(r),t}function te(t,e,a,r){return X(t),t[12]=e,t[13]=a,t[14]=r,t}function Ve(t,e,a,r){return X(t),t[0]=e,t[5]=a,t[10]=r,t}function K(t,e,a,r){let o=Math.cos(e),s=Math.sin(e),i=Math.cos(a),n=Math.sin(a),l=Math.cos(r),p=Math.sin(r);return X(t),t[0]=l*i,t[1]=p*i,t[2]=-n,t[4]=l*n*s-p*o,t[5]=p*n*s+l*o,t[6]=i*s,t[8]=l*n*o+p*s,t[9]=p*n*o-l*s,t[10]=i*o,t}function ae(t,e,a){let[r,o,s]=e,i=Math.cos(a),n=Math.sin(a),l=1-i;return X(t),t[0]=l*r*r+i,t[1]=l*r*o+n*s,t[2]=l*r*s-n*o,t[4]=l*r*o-n*s,t[5]=l*o*o+i,t[6]=l*o*s+n*r,t[8]=l*r*s+n*o,t[9]=l*o*s-n*r,t[10]=l*s*s+i,t}function be(t,e){let[a,r,o,s,i,n,l,p,d,f,m,u,b,w,k,x]=e,E=a*n-r*i,R=a*l-o*i,z=a*p-s*i,O=r*l-o*n,F=r*p-s*n,P=o*p-s*l,g=d*w-f*b,V=d*k-m*b,_=d*x-u*b,I=f*k-m*w,T=f*x-u*w,B=m*x-u*k,D=E*B-R*T+z*I+O*_-F*V+P*g;if(!D)return X(t);let y=1/D;return t[0]=(n*B-l*T+p*I)*y,t[1]=(o*T-r*B-s*I)*y,t[2]=(w*P-k*F+x*O)*y,t[3]=(m*F-f*P-u*O)*y,t[4]=(l*_-i*B-p*V)*y,t[5]=(a*B-o*_+s*V)*y,t[6]=(k*z-b*P-x*R)*y,t[7]=(d*P-m*z+u*R)*y,t[8]=(i*T-n*_+p*g)*y,t[9]=(r*_-a*T-s*g)*y,t[10]=(b*F-w*z+x*E)*y,t[11]=(f*z-d*F-u*E)*y,t[12]=(n*V-i*I-l*g)*y,t[13]=(a*I-r*V+o*g)*y,t[14]=(w*R-b*O-k*E)*y,t[15]=(d*O-f*R+m*E)*y,t}function ge(t,e){let[a,r,o]=e;return[t[0]*a+t[4]*r+t[8]*o+t[12],t[1]*a+t[5]*r+t[9]*o+t[13],t[2]*a+t[6]*r+t[10]*o+t[14]]}function ve(t,e){let[a,r,o]=e;return[t[0]*a+t[4]*r+t[8]*o,t[1]*a+t[5]*r+t[9]*o,t[2]*a+t[6]*r+t[10]*o]}var C=(t,e,a)=>Math.min(a,Math.max(e,t)),Q=(t,e,a)=>t+(e-t)*a,xe=(t,e,a)=>{let r=C((a-t)/(e-t),0,1);return r*r*(3-2*r)},_e=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;function re(t){let e=Math.floor(t*4294967295)>>>0||1;return()=>{e=e+1831565813>>>0;let a=e;return a=Math.imul(a^a>>>15,a|1),a^=a+Math.imul(a^a>>>7,a|61),((a^a>>>14)>>>0)/4294967296}}var S=class{constructor(e=0){this.x=e;c(this,"v",0)}step(e,a,r,o){let s=r*Math.PI*2;return this.v+=(s*s*(e-this.x)-2*o*s*this.v)*a,this.x+=this.v*a,this.x}};var Ct=[{round:0,open:1,weight:.34},{round:.08,open:.55,weight:.26},{round:.7,open:.85,weight:.24},{round:1,open:.5,weight:.16}],oe=class{constructor(e){this.random=e;c(this,"open",0);c(this,"round",0);c(this,"age",0);c(this,"length",0);c(this,"stress",0);c(this,"silence",0);c(this,"syllablesLeft",0);c(this,"wordsLeft",0);this.silence=.15+e()*.3}reset(){this.age=this.length=this.open=0,this.syllablesLeft=this.wordsLeft=0,this.silence=.12}update(e){if(this.silence>0){this.silence-=e,this.open=0;return}this.age+=e,this.age>=this.length&&this.next();let a=C(this.age/this.length,0,1);this.open=this.stress*Math.pow(Math.sin(Math.PI*a),.55)}next(){let e=this.random;this.age=0;let a=this.syllablesLeft===0;a&&(this.wordsLeft===0?(this.wordsLeft=3+Math.floor(e()*5),this.silence=this.length>0?.45+e()*.7:0):this.silence=.04+e()*.09,this.wordsLeft--,this.syllablesLeft=1+Math.floor(Math.pow(e(),1.6)*3)),this.syllablesLeft--;let r=a&&e()<.6,o=$t(Ct,e());this.length=.12+e()*.13,this.stress=o.open*(r?.85+e()*.15:.5+e()*.35),this.round=o.round}};function $t(t,e){for(let a of t){if(e<a.weight)return a;e-=a.weight}return t[0]}var H=["idle","thinking","listening","speaking","sleeping","working","error","surprised","celebrating","sad"],q=[...H,"happy"],J=Object.fromEntries(q.map((t,e)=>[t,e])),ye={idle:{lid:.06,squint:0,smile:.35,tilt:0,energy:1,flap:.05,glow:[.45,.7,1],exposure:1,wide:0,asym:0},thinking:{lid:.4,squint:0,smile:-.15,tilt:.22,energy:.6,flap:0,glow:[1,.55,.12],exposure:1,wide:0,asym:0},listening:{lid:0,squint:0,smile:.2,tilt:-.08,energy:.8,flap:.05,glow:[.25,1,.5],exposure:1,wide:.15,asym:0},speaking:{lid:.04,squint:.1,smile:.45,tilt:0,energy:1.2,flap:.1,glow:[.35,.82,1],exposure:1,wide:0,asym:0},sleeping:{lid:1,squint:0,smile:0,tilt:0,energy:.35,flap:0,glow:[.08,.09,.18],exposure:.84,wide:0,asym:0},working:{lid:.3,squint:.2,smile:.05,tilt:0,energy:1.3,flap:.18,glow:[.6,.45,1],exposure:1,wide:0,asym:0},error:{lid:.12,squint:.15,smile:-.45,tilt:.1,energy:.9,flap:.25,glow:[1,.16,.12],exposure:.97,wide:.2,asym:1},surprised:{lid:0,squint:0,smile:0,tilt:0,energy:1,flap:.55,glow:[.95,.95,1],exposure:1.04,wide:1,asym:0},celebrating:{lid:0,squint:1,smile:1,tilt:0,energy:1.8,flap:.9,glow:[1,.72,.2],exposure:1.08,wide:0,asym:0},sad:{lid:.42,squint:0,smile:-.85,tilt:-.32,energy:.35,flap:-.12,glow:[.22,.32,.7],exposure:.9,wide:0,asym:0},happy:{lid:0,squint:1,smile:1,tilt:0,energy:1.6,flap:.3,glow:[1,.42,.72],exposure:1.05,wide:0,asym:0}};var Rt={float:0,hop:.16,squash:1,snap:1,look:1,snapLook:0,talkSquash:0},se=.11,At=1.8,ie=class{constructor(e={},a=.5){c(this,"temperament");c(this,"state","idle");c(this,"pointer",null);c(this,"shown","idle");c(this,"previous","idle");c(this,"switched",10);c(this,"time",0);c(this,"since",0);c(this,"random");c(this,"yaw",new S);c(this,"pitch",new S);c(this,"roll",new S);c(this,"squash",new S);c(this,"hover");c(this,"face",{lid:new S,squint:new S,smile:new S(.3),tilt:new S,talk:new S,round:new S,gazeX:new S,gazeY:new S,flap:new S,energy:new S(1),exposure:new S(1),wide:new S,asym:new S});c(this,"weights");c(this,"glow",[...ye.idle.glow]);c(this,"jump",null);c(this,"look",{yaw:0,pitch:0,x:0,y:0});c(this,"saccade",{x:0,y:0,next:0});c(this,"nextLook",.6);c(this,"nextBlink");c(this,"blinkAge",-1);c(this,"nextHop");c(this,"nextSide",4);c(this,"side",1);c(this,"nextNod",2.5);c(this,"shake",{start:-10,amount:0,next:0});c(this,"sigh",{start:-10,next:0});c(this,"reactUntil",-1);c(this,"speech");c(this,"lastTalk",0);c(this,"syllableArmed",!0);c(this,"matrices",{a:$(),b:$()});c(this,"pose");this.temperament={...Rt,...e},this.random=re(a),this.speech=new oe(this.random),this.nextBlink=1+this.random()*3,this.nextHop=6+this.random()*6,this.hover=new S(this.temperament.float),this.weights=Object.fromEntries(q.map(r=>[r,new S(r==="idle"?1:0)])),this.pose={root:$(),minScale:1,lift:0,channels:{yaw:0,pitch:0,roll:0,flap:0,talk:0,energy:1},weights:Object.fromEntries(q.map(r=>[r,r==="idle"?1:0])),expression:"idle",faceA:[0,0,0,0],faceB:[0,0,0,0],faceC:[0,0,1,0],faceD:[0,0,0,0],glow:this.glow,exposure:1,events:[]}}setState(e){e!==this.state&&(this.state=e,this.since=0,e==="speaking"&&this.speech.reset(),this.nextLook=0)}poke(){this.hop(this.temperament.hop*1.5,this.random()<.5?1:-1),this.reactUntil=this.time+At}update(e){if(!(e>0))return;let a=Math.max(1,Math.ceil(e/(1/120)));for(let r=0;r<a;r++)this.step(e/a)}enter(e,a){let r=this.temperament;e==="surprised"?(this.hop(r.hop*.6,0),this.pitch.v+=1.2,this.startShake(a,.35,1/0)):e==="error"?(this.side=this.random()<.5?1:-1,this.squash.v-=2.5,this.startShake(a,1,a+2+this.random())):e==="celebrating"?this.nextHop=a:e==="sad"&&(this.sigh.next=a+1.2)}startShake(e,a,r){this.shake.start=e,this.shake.amount=a,this.shake.next=r}hop(e,a){if(this.jump)return;let r=this.temperament.float>0;this.jump={age:r?se:0,height:e,spin:a,lean:(this.random()-.5)*.3,air:.42+e*.45+(r?.25:0),landed:!1}}step(e){this.time+=e,this.since+=e,this.switched+=e;let a=this.time,r=this.random,o=this.temperament,s=this.pose.events,i=a<this.reactUntil?"happy":this.state;i!==this.shown&&(this.previous=this.shown,this.shown=i,this.switched=0,s.push(`enter:${i}`),this.enter(i,a));let n=ye[i];a>this.nextLook&&(this.look.yaw=(r()-.5)*.75,this.look.pitch=(r()-.5)*.24,this.look.x=C(this.look.yaw*2.2,-1,1),this.look.y=r()<.3?.6:r()<.2?-.6:0,this.nextLook=a+Q(1.4+r()*2.6,.45+r()*1.1,o.snapLook)),a>this.saccade.next&&(this.saccade.x=(r()-.5)*.22,this.saccade.y=(r()-.5)*.14,this.saccade.next=a+.25+r()*.7);let l=0,p=0,d=0,f=Math.sin(a*1.9)*.008,m=0,u=0,b=0,w=0,k=n.flap,x=1.3,E=.62,R=o.float,z=this.pointer,O=z&&(i==="idle"||i==="listening"||i==="speaking"||i==="surprised");switch(i){case"idle":l=this.look.yaw,p=this.look.pitch,d=-this.look.yaw*.16,m=this.look.x,u=this.look.y,a>this.nextHop&&(this.hop(o.hop*(.9+r()*.4),r()<.35?r()<.5?1:-1:0),this.nextHop=a+7+r()*7);break;case"thinking":{a>this.nextSide&&(this.side=-this.side,this.nextSide=a+3+r()*2);let v=this.side;l=.24*v+Math.sin(a*.9)*.05,p=.17+Math.sin(a*1.3)*.03,d=-.13*v,m=.7*v,u=.8,x=.9;break}case"listening":l=-.14,p=.02,d=.17,m=-.2,a>this.nextNod&&(this.pitch.v-=.9,this.nextNod=a+2+r()*2.5);break;case"speaking":{l=Math.sin(a*.7)*.12,d=Math.sin(a*.9)*.05,this.speech.update(e),b=this.speech.open,w=this.speech.round,p=.04+b*.07,f+=b*.014,k+=Math.sin(a*2.6)*.1,x=1.8;break}case"sleeping":p=-.3,d=.13,l=.06,f=Math.sin(a*1.15)*.016,b=.12+.1*Math.sin(a*1.15),w=.7,R*=.65,x=.55,E=.9,a>this.nextNod&&(this.pitch.v-=.5,this.nextNod=a+5+r()*4);break;case"working":l=Math.sin(a*.8)*.07,p=-.13+Math.abs(Math.sin(a*5.2))*.03,d=Math.sin(a*.6)*.04,m=Math.sin(a*1.6)*.45,u=-.55,k+=Math.sin(a*11)*.06,x=1.6;break;case"error":{a>this.shake.next&&this.startShake(a,.55,2.4+r()*1.4);let v=this.side;d=.16*v,l=-.1*v,p=.05,m=.45*v,u=.3,b=.16,x=1.5;break}case"surprised":p=.1,b=.42,w=1,x=2.2,E=.5;break;case"celebrating":l=Math.sin(a*3.1)*.22,d=Math.sin(a*6.2)*.1,p=.14,b=.6+.12*Math.sin(a*7),w=.05,k+=Math.sin(a*9)*.25,x=2,a>this.nextHop&&(this.hop(o.hop*1.25,r()<.3?r()<.5?1:-1:0),this.nextHop=a+.85+r()*.4);break;case"sad":{a>this.sigh.next&&(this.sigh.start=a,this.sigh.next=a+4+r()*2.5);let v=Math.sin(C((a-this.sigh.start)/1.7,0,1)*Math.PI);p=-.24+v*.1,l=Math.sin(a*.3)*.1,d=.08,m=-.15,u=-.65+v*.3,f+=v*.018,R*=.7,x=.7,E=.85;break}case"happy":l=Math.sin(a*2.2)*.18,d=Math.sin(a*4.4)*.12,p=.12,b=.5+.15*Math.sin(a*8),w=.2,a>this.nextHop&&(this.hop(o.hop*1.05,0),this.nextHop=a+1.05+r()*.4);break}O&&z&&(l=C(z.x,-1,1)*.55,p=C(-z.y,-1,1)*.32+(i==="speaking"?b*.07:0),d=-l*.12+(i==="listening"?.12:0),m=C(z.x*2,-1,1),u=C(-z.y*1.5,-1,1)),i!=="sleeping"&&(m+=this.saccade.x,u+=this.saccade.y),o.float>0&&(f+=Math.sin(a*1.5)*.035);let F=Q(x,x*3.2,o.snapLook)*o.snap,P=Q(E,.95,o.snapLook);this.yaw.step(l*o.look,e,F,P),this.pitch.step(p*o.look,e,F,P),this.roll.step(d,e,x*o.snap,E),this.hover.step(R,e,.6,.8);let g=this.face;g.lid.step(n.lid,e,2.2,.9),g.squint.step(n.squint,e,3,.8),g.smile.step(n.smile,e,2.4,.75),g.tilt.step(n.tilt*this.side,e,1.6,.8),g.talk.step(b,e,14,.8),g.round.step(w,e,6,.8),g.gazeX.step(m,e,7,.85),g.gazeY.step(u,e,7,.85),g.flap.step(k,e,2.4*o.snap,.5),g.energy.step(n.energy,e,.8,1),g.exposure.step(n.exposure,e,.4,1),g.wide.step(n.wide,e,5,.6),g.asym.step(n.asym*this.side,e,3,.8);for(let v of q)this.weights[v].step(v===i?1:0,e,1.6*o.snap,.95);let V=1-Math.exp(-e*4),_=i==="thinking"?.55+.45*Math.sin(a*4.2):i==="speaking"?.6+.6*g.talk.x:i==="working"?.75+.25*Math.sin(a*7):i==="error"?Math.sin(a*7)>0?1.1:.45:1;for(let v=0;v<3;v++)this.glow[v]=Q(this.glow[v],n.glow[v]*_,V);this.syllableArmed&&g.talk.x>.55&&this.lastTalk<=.55&&i==="speaking"&&(s.push("syllable"),this.syllableArmed=!1),g.talk.x<.35&&(this.syllableArmed=!0),this.lastTalk=g.talk.x;let I=0,T=0,B=0,D=0,y=this.jump;if(y)if(y.age+=e,y.age<se)D=.14;else{let v=(y.age-se)/y.air;v<1?(v<.06&&this.squash.x>.05&&(this.squash.v=-2.6),I=4*y.height*v*(1-v),T=y.spin*Math.PI*2*_e(C(v*1.08,0,1)),B=y.lean*Math.sin(v*Math.PI),D=v<.5?-.05:0):y.landed?y.age-se-y.air>.35&&(this.jump=null):(y.landed=!0,o.float===0&&(this.squash.v+=3.2,s.push("land")))}o.float>0&&(D*=.3),this.squash.step(D,e,3.2,.32),a>this.nextBlink&&(this.blinkAge=0,this.nextBlink=a+2.2+r()*3.5,r()<.2&&(this.nextBlink=a+.35));let Fe=0;this.blinkAge>=0&&(this.blinkAge+=e,Fe=Math.sin(C(this.blinkAge/.17,0,1)*Math.PI),this.blinkAge>.17&&(this.blinkAge=-1));let me=i==="sleeping",Pe=Math.sin(a*(me?1.15:2.1))*(me?.024:.01),Ie=this.squash.x*o.squash+g.talk.x*.05*o.talkSquash,ue=1+Ie*.55-Pe*.5,Te=1-Ie+Pe,Be=I+f+this.hover.x,{a:St,b:zt}=this.matrices,Z=this.pose.root;te(Z,0,Be,0),N(Z,Z,K(St,0,T,B)),N(Z,Z,Ve(zt,ue,Te,ue));let A=this.pose;A.minScale=Math.min(ue,Te),A.lift=Be,A.expression=i;let U=A.channels,je=this.shake.amount*Math.max(0,1-(a-this.shake.start)/.6);U.yaw=this.yaw.x+Math.sin(a*31)*.06*je,U.pitch=this.pitch.x,U.roll=this.roll.x+Math.sin(a*38)*.07*je,U.flap=g.flap.x,U.talk=g.talk.x,U.energy=g.energy.x;let Oe=0;for(let v of q)Oe+=Math.max(0,this.weights[v].x);for(let v of q)A.weights[v]=Math.max(0,this.weights[v].x)/(Oe||1);A.faceA=[me?0:Fe,g.lid.x,g.squint.x,g.smile.x],A.faceB=[g.talk.x,g.gazeX.x,g.gazeY.x,g.tilt.x],A.faceC=[J[this.shown],J[this.previous],C(this.switched/.35,0,1),this.switched<.3?1-this.switched/.3:0],A.faceD=[this.since,g.round.x,g.wide.x,g.asym.x],A.exposure=g.exposure.x}};var W=32,qt={z:0,bubble:1,sparkle:2,heart:3,note:4,arc:5,puff:6,ring:7,drop:8,spark:9,mote:10,feather:11,dot:12,exclaim:13,warning:14,confetti:15,cloud:16,star:17,gear:18},De={sleeping:[{glyph:"z",anchor:"top",rate:.55,offset:[.12,.04,.05],spread:.02,velocity:[.07,.13,0],jitter:.015,wobble:.05,life:[3,3.6],size:[.045,.12],rotation:-.2,spin:.12,color:"#7f88ad"}],thinking:[{glyph:"dot",anchor:"top",rate:1.1,offset:[.16,.02,.06],spread:.01,velocity:[.05,.11,0],jitter:.01,wobble:.02,life:[1.5,1.8],size:[.012,.04],color:"#a3abc9"}],listening:[{glyph:"arc",anchor:"ear",rate:1.5,offset:[-.4,0,.04],velocity:[.3,0,0],life:[1.05,1.2],size:[.1,.05],rotation:0,color:"#5cc489"}],syllable:[{glyph:"arc",anchor:"mouth",rate:2,offset:[.1,0,.06],mirror:!0,velocity:[.24,.02,.04],jitter:.02,life:[.55,.7],size:[.03,.085],rotation:0,color:"#6aaee6"}],"enter:happy":[{glyph:"sparkle",anchor:"top",rate:7,spread:.22,velocity:[0,.3,.05],jitter:.4,gravity:.5,drag:1.5,life:[.7,1.1],size:[.06,0],spin:2.4,color:"#ffc94d"},{glyph:"heart",anchor:"top",rate:2,spread:.12,velocity:[0,.32,.05],jitter:.15,wobble:.06,life:[1,1.3],size:[.045,.08],color:"#ff6b8f"}],happy:[{glyph:"sparkle",anchor:"top",rate:2.5,spread:.35,velocity:[0,.14,0],jitter:.1,life:[.6,.9],size:[.045,0],spin:1.6,color:"#ffd166"}],working:[{glyph:"gear",anchor:"top",rate:.7,offset:[.12,.02,.05],spread:.03,velocity:[.05,.1,0],jitter:.02,wobble:.02,life:[2,2.4],size:[.035,.065],spin:2.2,color:"#a99cf0"},{glyph:"dot",anchor:"top",rate:2.2,offset:[-.16,.06,.05],spread:.02,velocity:[-.06,.14,0],jitter:.03,life:[.8,1.1],size:[.015,.006],color:"#c7bfff",glow:!0}],"enter:error":[{glyph:"warning",anchor:"top",rate:1,offset:[.02,.12,.08],velocity:[0,.16,0],drag:2.2,life:[1.5,1.5],size:[.12,.1],color:"#ff4d3d"},{glyph:"spark",anchor:"top",rate:6,offset:[0,0,.05],velocity:[0,.4,0],jitter:1.3,gravity:1.6,life:[.25,.4],size:[.035,.015],color:"#ffd166",glow:!0,align:!0}],error:[{glyph:"puff",anchor:"top",rate:2.2,offset:[.02,.02,0],spread:.04,velocity:[0,.16,0],jitter:.05,wobble:.04,drag:.4,life:[1.3,1.7],size:[.04,.13],color:"#8b8fa3"}],"enter:surprised":[{glyph:"exclaim",anchor:"top",rate:1,offset:[.04,.14,.06],velocity:[0,.3,0],drag:3.5,life:[1.1,1.1],size:[.11,.08],rotation:-.15,color:"#ffcc33"},{glyph:"spark",anchor:"top",rate:8,offset:[0,.02,.04],spread:.04,velocity:[0,.5,0],jitter:1.1,drag:4,life:[.3,.42],size:[.05,.02],color:"#ffe08a",align:!0}],celebrating:[{glyph:"confetti",anchor:"top",rate:2.6,spread:.25,velocity:[0,.7,.05],jitter:.7,gravity:.9,drag:1.4,wobble:.06,life:[1.6,2.2],size:[.03,.026],spin:7,color:"#ff5d8f"},{glyph:"confetti",anchor:"top",rate:2.6,spread:.25,velocity:[0,.7,.05],jitter:.7,gravity:.9,drag:1.4,wobble:.06,life:[1.6,2.2],size:[.03,.026],spin:-6,color:"#ffc933"},{glyph:"confetti",anchor:"top",rate:2.6,spread:.25,velocity:[0,.7,.05],jitter:.7,gravity:.9,drag:1.4,wobble:.06,life:[1.6,2.2],size:[.03,.026],spin:8,color:"#4dc3ff"},{glyph:"confetti",anchor:"top",rate:2.6,spread:.25,velocity:[0,.7,.05],jitter:.7,gravity:.9,drag:1.4,wobble:.06,life:[1.6,2.2],size:[.03,.026],spin:-7,color:"#5ee08f"}],"enter:celebrating":[{glyph:"star",anchor:"top",rate:6,spread:.1,velocity:[0,.55,.05],jitter:.9,gravity:.6,drag:1.6,life:[.8,1.2],size:[.06,.02],spin:2,color:"#ffd23f"}],sad:[{glyph:"cloud",anchor:"top",rate:.42,offset:[-.12,.22,.02],velocity:[0,0,0],wobble:.015,life:[2.6,2.6],size:[.15,.15],color:"#9aa3bd"},{glyph:"drop",anchor:"top",rate:4,offset:[-.12,.16,.03],spread:.08,velocity:[0,-.25,0],gravity:1.2,life:[.45,.6],size:[.018,.014],color:"#6aa8ff",align:!0}],land:[{glyph:"puff",anchor:"feet",rate:7,spread:.1,velocity:[0,.05,0],jitter:.32,drag:3.5,life:[.45,.7],size:[.05,.12],color:"#c4cad9"}]};function Lt(t){let e=parseInt(t.replace("#",""),16);return[(e>>16&255)/255,(e>>8&255)/255,(e&255)/255]}function Ne(t,e){return t==="drop"?Math.atan2(e[0],-e[1]):Math.atan2(e[1],e[0])}var ne=class{constructor(e,a){this.character=e;this.random=a;c(this,"a",new Float32Array(W*4));c(this,"b",new Float32Array(W*4));c(this,"c",new Float32Array(W*4));c(this,"count",0);c(this,"emitters",{});c(this,"carry",new Map);c(this,"particles",[]);let r=e.spec.fx??{},o=new Set([...Object.keys(De),...Object.keys(r)].filter(s=>s!=="replace"));for(let s of o){let i=r[s]??[],n=r.replace?.includes(s)?i:[...De[s]??[],...i];this.emitters[s]=n.filter(l=>e.anchors[l.anchor])}}update(e,a,r){for(let s of this.emitters[a.expression]??[])this.emitContinuous(s,e*a.weights[a.expression],r);for(let s of this.emitters.ambient??[])this.emitContinuous(s,e,r);for(let s of a.events)for(let i of this.emitters[s]??[])this.burst(i,i.rate,r);let o=[];for(let s of this.particles){if(s.age+=e,s.age>=s.life)continue;let i=s.spec;s.vel[1]-=(i.gravity??0)*e;let n=Math.max(0,1-(i.drag??0)*e);for(let l=0;l<3;l++)s.vel[l]*=n,s.pos[l]+=s.vel[l]*e;i.wobble&&(s.pos[0]+=Math.cos(s.age*3.1+s.seed*6.28)*i.wobble*e*3),s.rot=i.align?Ne(i.glyph,s.vel):s.rot+(i.spin??0)*e,o.push(s)}this.particles=o.slice(-W),this.pack()}emitContinuous(e,a,r){let o=(this.carry.get(e)??this.random())+e.rate*a,s=Math.floor(o);this.carry.set(e,o-s),s>0&&this.burst(e,s,r)}burst(e,a,r){let o=this.character.anchors[e.anchor],s=this.random;for(let i=0;i<a;i++){let n=e.mirror&&i%2===1?-1:1,l=e.offset??[0,0,0],p=e.spread??0,d=[o.at[0]+l[0]*n+(s()-.5)*2*p,o.at[1]+l[1]+(s()-.5)*2*p,o.at[2]+l[2]+(s()-.5)*2*p],f=e.jitter??0,m=[e.velocity[0]*n+(s()-.5)*2*f,e.velocity[1]+(s()-.5)*f,e.velocity[2]+(s()-.5)*2*f];this.particles.push({pos:r.point(o.bone,d),vel:m,age:0,life:e.life[0]+(e.life[1]-e.life[0])*s(),size:e.size,rot:e.align?Ne(e.glyph,m):n<0?Math.PI-(e.rotation??0):(e.rotation??0)+(e.spin?s():0),spec:e,color:Lt(e.color),seed:s()})}}pack(){this.count=this.particles.length,this.particles.forEach((e,a)=>{let r=e.age/e.life,o=1-(1-r)*(1-r),s=xe(0,.12,r)*(1-xe(.62,1,r)),i=a*4;this.a.set([e.pos[0],e.pos[1],e.pos[2],e.size[0]+(e.size[1]-e.size[0])*o],i),this.b.set([qt[e.spec.glyph],s,e.rot,e.spec.glow?1:0],i),this.c.set([e.color[0],e.color[1],e.color[2],e.seed],i)})}};function j(t){let e=parseInt(t.replace("#",""),16),a=r=>Math.pow(r/255,2.2);return[a(e>>16&255),a(e>>8&255),a(e&255)]}var h=t=>{let e=Number(t.toFixed(5)).toString();return e.includes(".")||e.includes("e")?e:`${e}.0`},G=t=>`vec2(${h(t[0])}, ${h(t[1])})`,M=t=>`vec3(${h(t[0])}, ${h(t[1])}, ${h(t[2])})`;function He(t){let e=K($(),t[0],t[1],t[2]);return`mat3(${[0,1,2].map(r=>[e[r],e[4+r],e[8+r]]).flat().map(h).join(", ")})`}function Ue(t,e=!1){let a=["vec2 map(vec3 p) {","  vec2 r = vec2(1e9, 0.0);","  vec3 l;"],r=new Set,o=i=>(r.has(i)||(r.add(i),a.push(`  vec3 b${i} = (uBones[${i}] * vec4(p, 1.0)).xyz;`)),`b${i}`);t.spec.parts.forEach((i,n)=>{let l=o(t.boneIndex(i.bone,`parts[${n}]`)),p=i.at??[0,0,0],d=i.rot?`${He(i.rot)} * (${l} - ${M(p)})`:`${l} - ${M(p)}`;a.push(`  l = ${d};`);let f=h(t.materialId(i.material,`parts[${n}]`)),m=e?`if (uReveal.x > ${h(n)}) `:"";if(i.shape==="hem"){a.push(`  ${m}r.x = smax(r.x, ${h(i.y)} + ${h(i.amplitude)} * sin(atan(l.z, l.x) * ${h(i.waves)} + uTime * ${h(i.speed)}) - l.y, ${h(i.blend)});`);return}let u=i.clip?`max(${Ge(i)}, dot(l, ${M(Ft(i.clip.normal))}) - ${h(i.clip.offset??0)})`:Ge(i),b=h(i.blend??0);a.push(i.op==="sub"?`  ${m}opSub(r, ${u}, ${b});`:`  ${m}opAdd(r, ${u}, ${f}, ${b});`)});let s=Pt(t,o);return a.push(...e&&s.length?["  if (uReveal.y > 0.5) {",...s.map(i=>`  ${i}`),"  }"]:s),a.push("  r.x *= uScaleFix;","  return r;","}"),a.join(`
`)}function Ft(t){let e=Math.hypot(...t)||1;return[t[0]/e,t[1]/e,t[2]/e]}function Ge(t){switch(t.shape){case"sphere":return`sdSphere(l, ${h(t.radius)})`;case"ellipsoid":return`sdEllipsoid(l, ${M(t.radii)})`;case"roundBox":return`sdRoundBox(l, ${M(t.half)}, ${h(t.round)})`;case"capsule":return`sdCapsule(l, ${M(t.from)}, ${M(t.to)}, ${h(t.radius)})`;case"roundCone":return`sdRoundCone(l, ${M(t.from)}, ${M(t.to)}, ${h(t.r1)}, ${h(t.r2)})`;case"cylinder":return`sdCylinder(l, ${h(t.radius)}, ${h(t.half)}, ${h(t.round)})`;case"frame":return`sdFrame(l, ${G(t.half)}, ${h(t.corner)}, ${h(t.width)}, ${h(t.depth)})`;case"plate":return`sdPlate(l, ${G(t.half)}, ${h(t.corner)}, ${h(t.depth)})`;case"hem":throw new Error("unreachable")}}function Pt(t,e){let a=t.spec.eyes;if(!a)return[];let r=e(t.boneIndex(a.bone,"eyes")),o=[];if(a.kind==="ball"){let s=h(t.materialId(a.lid,"eyes.lid")),i=a.radius;a.at.forEach((n,l)=>{let p=l===0?"-1.0":"1.0";o.push(`  l = ${r} - ${M(n)};`,`  opAdd(r, length(l) - ${h(i)}, ${h(t.eyeIds[l])}, 0.0);`,"  {",`    float tilt = uFaceB.w * ${p};`,"    vec3 q = vec3(mat2(cos(tilt), sin(tilt), -sin(tilt), cos(tilt)) * l.xy, l.z);",`    float shell = length(q) - ${h(i*1.1)};`,`    float lid = clamp(uFaceA.y + uFaceD.w * ${p} * 0.38 - uFaceD.z * 0.1, 0.0, 1.0);`,`    float top = mix(${h(i*1.18)}, ${h(-i*.14)}, max(uFaceA.x, lid));`,`    float bottom = mix(${h(-i*1.18)}, ${h(-i*.02)}, uFaceA.z * 0.85);`,`    opAdd(r, min(max(shell, top - q.y), max(shell, q.y - bottom)), ${s}, 0.0);`,"  }")})}else{let s=h(t.materialId(a.material,"eyes.material")),[i,n,l]=a.radii;o.push("  float grow = 1.0 + 0.2 * uFaceD.z;"),a.at.forEach((p,d)=>{let f=d===0?"-1.0":"1.0";o.push(`  float open${d} = max(0.12, (1.0 - max(uFaceA.x, clamp(uFaceA.y + uFaceD.w * ${f} * 0.45, 0.0, 1.0))) * (1.0 - 0.6 * uFaceA.z));`,`  l = ${r} - ${M(p)} - vec3(uFaceB.y * ${h(i*.45)}, uFaceB.z * ${h(n*.3)}, 0.0);`,`  opAdd(r, sdEllipsoid(l, vec3(${h(i)} * grow, ${h(n)} * grow * open${d}, ${h(l)})), ${s}, 0.0);`)})}return o}var L=t=>M(j(t));function It(t,e){let a=t.glows?`uGlow * ${h(t.emitStrength??1)}`:t.emit?`${L(t.emit)} * ${h(t.emitStrength??1)}`:"vec3(0.0)";return`Material(uAlbedo[${e}], ${h(t.f0??.04)}, ${h(t.spec??.5)}, ${h(t.shininess??40)}, ${h(t.metal??0)}, ${h(t.rim??.5)}, ${h(t.sheen??0)}, ${h(t.sss??0)}, ${t.sssColor?L(t.sssColor):"vec3(0.0)"}, ${a}, ${h(t.gloss??.3)})`}var Xe=t=>t.map(e=>`k == ${e}`).join(" || ");function Ke(t,e=!1){let a=["Material getMaterial(float id, vec3 p, vec3 n) {","  int k = int(id + 0.5);","  Material m = material(vec3(0.5));"];return t.materials.forEach(({id:r,spec:o},s)=>a.push(`  ${s?"else ":""}if (k == ${r}) m = ${It(o,s)};`)),t.spec.paints?.forEach((r,o)=>{let s=t.boneIndex(r.bone,`paints[${o}]`),i=r.on.map(p=>t.materialId(p,`paints[${o}]`)),n=h(r.soft??.15),l=r.kind==="sphere"?`(length(q) - ${h(r.radius??.1)}) / ${h(r.radius??.1)}`:`q.z > 0.0 ? length(q.xy / ${G(r.radii??[.1,.1])}) - 1.0 : 1.0`;a.push(`  if (${Xe(i)}) {`,`    vec3 q = (uBones[${s}] * vec4(p, 1.0)).xyz - ${M(r.at)};`,`    float e = ${l};`,`    m.albedo = mix(m.albedo, ${L(r.color)}, (1.0 - smoothstep(-${n}, ${n}, e)) * ${h(r.opacity??1)}${e?" * uReveal.z":""});`,"  }")}),a.push(...Bt(t),...jt(t,e),"  return m;","}"),a.join(`
`)}function We(t){let e=["void surface(float id, vec3 p, inout vec3 n, inout Material m) {","  int k = int(id + 0.5);"];for(let{id:a,spec:r,name:o}of t.materials){let s=r.surface;if(!s)continue;let i=t.boneIndex(s.bone??"root",`materials.${o}.surface`),n=h(s.strength??.5);e.push(`  if (k == ${a}) {`,`    vec3 q = (uBones[${i}] * vec4(p, 1.0)).xyz * ${h(s.scale)};`,`    float detail = ${n} * (1.0 - smoothstep(0.25, 0.9, gPixel * ${h(s.scale)}));`,...Tt(s.kind,s.color),"  }")}return e.push("}"),e.join(`
`)}function Tt(t,e){let a=r=>[`    vec3 g = vec3(noise3(${r}), noise3(${r} + 17.3), noise3(${r} + 41.7)) - 0.5;`,"    g -= n * dot(g, n);"];switch(t){case"fur":return[...a("q"),"    n = normalize(n + g * 0.5 * detail);","    float clump = noise3(q * 0.23);","    m.albedo *= mix(1.0, 0.9 + 0.2 * clump, detail);"];case"scales":return["    float c = noise3(q);","    float e = 0.12;","    vec3 grad = vec3(noise3(q + vec3(e, 0, 0)), noise3(q + vec3(0, e, 0)), noise3(q + vec3(0, 0, e))) - c;","    grad -= n * dot(grad, n);","    n = normalize(n - grad * 2.2 * detail);","    float seam = 1.0 - smoothstep(0.03, 0.13, abs(c - 0.5));",`    m.albedo = mix(m.albedo, ${e?L(e):"m.albedo * 0.55"}, seam * 0.7 * detail);`,"    m.albedo *= 0.9 + 0.2 * noise3(q * 0.31) * detail;"];case"speckle":return["    float spot = smoothstep(0.66, 0.7, noise3(q)) * (0.6 + 0.4 * noise3(q * 0.37));",`    m.albedo = mix(m.albedo, ${e?L(e):"m.albedo * 0.6"}, spot * detail);`];case"ripple":return[...a("q"),"    n = normalize(n + g * 0.35 * detail);"]}}function Bt(t){let e=t.spec.eyes;if(e?.kind!=="ball")return[];let a=t.boneIndex(e.bone,"eyes"),r=[];return e.at.forEach((o,s)=>{r.push(`  if (k == ${t.eyeIds[s]}) {`,`    vec3 q = normalize((uBones[${a}] * vec4(p, 1.0)).xyz - ${M(o)});`,"    vec3 g = normalize(vec3(uFaceB.y * 0.5, uFaceB.z * 0.38, 1.0));","    vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), g));","    vec3 up = cross(g, right);","    vec2 s = vec2(dot(q, right), dot(q, up));","    float front = step(0.0, dot(q, g));",`    float aa = gPixel / ${h(e.radius)} + 0.02;`,"    float rr = length(s);",`    float iris = front - front * smoothstep(${h(e.irisSize)} - aa, ${h(e.irisSize)} + aa, rr);`,`    float ps = ${h(e.pupilSize)} * (1.0 - 0.4 * uFaceD.z);`,`    float pupil = front - front * smoothstep(ps - aa, ps + aa, length(s / vec2(${h(e.pupilAspect??1)}, 1.0)));`,`    vec3 irisCol = ${L(e.iris)} * (0.55 + 0.9 * smoothstep(${h(e.irisSize)}, 0.0, rr)) * (0.7 + 0.3 * hash12(floor(vec2(atan(s.y, s.x) * 9.0, rr * 30.0))));`,"    vec3 albedo = mix(vec3(0.82, 0.8, 0.78), irisCol, iris);","    albedo = mix(albedo, vec3(0.004), pupil);","    m = Material(albedo, 0.06, 2.4, 600.0, 0.0, 0.15, 0.0, 0.0, vec3(0.0), vec3(0.0), 1.0);","  }")}),r}function jt(t,e){let a=e?" * uReveal.y":"",r=t.spec.face;if(!r)return[];if(r.kind==="screen"){let n=t.boneIndex(r.bone,"face");return[`  if (k == ${t.materialId(r.material,"face.material")}) {`,`    vec2 q = (uBones[${n}] * vec4(p, 1.0)).xy - ${G(r.center)};`,`    m.emit += screenLight(q, ${L(r.color)}, ${h(r.cell)}, ${G(r.half)}, ${h(r.corner)})${a};`,"  }"]}let o=t.boneIndex(r.bone,"face"),s=r.on.map(n=>t.materialId(n,"face.on")),i=r.width;return[`  if (${Xe(s)}) {`,`    vec3 q = (uBones[${o}] * vec4(p, 1.0)).xyz - ${M(r.at)};`,"    if (q.z > -0.02) {",`      vec3 mo = mouth(q.xy, ${h(i)}, uFaceB.x * ${h(i*1.1)}, uFaceD.y, uFaceA.w, uFaceD.w, ${h(i*.12)}, gPixel * 0.8);`,`      float a = mo.x${a};`,`      vec3 inner = ${L(r.color)} * (1.25 - 0.5 * mo.z);`,`      m.albedo = mix(m.albedo, mix(inner, ${L(r.tongue)}, mo.y), a);`,"      m.spec *= 1.0 - 0.6 * a; m.sss *= 1.0 - a; m.sheen *= 1.0 - a; m.emit *= 1.0 - a;","    }","  }"]}var Ye=`
const vec3 KEY = vec3(-0.4485, 0.6997, 0.5562);
const vec3 FILL = vec3(0.8521, -0.1504, 0.5013);
const vec3 BACK = vec3(0.5529, 0.5529, -0.6233);

struct Material {
  vec3 albedo;
  float f0;
  float spec;
  float shininess;
  float metal;
  float rim;
  float sheen;
  float sss;
  vec3 sssColor;
  vec3 emit;
  float gloss;
};

Material material(vec3 albedo) {
  return Material(albedo, 0.04, 0.5, 40.0, 0.0, 0.5, 0.0, 0.0, vec3(0.0), vec3(0.0), 0.3);
}

/* the studio as seen in a reflection along r; gloss tightens the edges of the lights */
vec3 environment(vec3 r, float gloss) {
  float up = r.y;
  float horizon = 0.05 + 0.12 * smoothstep(-0.25, 0.3, up);
  float softbox = 1.1 * smoothstep(mix(0.42, 0.66, gloss), mix(0.78, 0.7, gloss), up) * smoothstep(-0.9, mix(-0.2, -0.75, gloss), r.z - 0.6 * abs(r.x));
  float window = 2.6 * smoothstep(mix(0.86, 0.95, gloss), mix(0.97, 0.965, gloss), dot(r, KEY));
  float strip = 0.5 * smoothstep(0.6, 0.85, -r.x) * smoothstep(-0.35, 0.05, up) * (1.0 - smoothstep(0.2, 0.5, up));
  float floorBounce = 0.06 * smoothstep(0.0, -0.6, up);
  return vec3(0.97, 0.99, 1.04) * (horizon + softbox + window + strip) + vec3(1.0, 0.92, 0.85) * floorBounce;
}

float softShadow(vec3 ro, vec3 rd, float tmin, float tmax, float k) {
  float res = 1.0;
  float t = tmin;
  for (int i = ZERO; i < 32; i++) {
    float h = map(ro + rd * t).x;
    res = min(res, k * h / t);
    t += clamp(h, 0.012, 0.2);
    if (res < 0.002 || t > tmax) break;
  }
  res = clamp(res, 0.0, 1.0);
  return res * res * (3.0 - 2.0 * res);
}

float ambientOcclusion(vec3 p, vec3 n) {
  float occ = 0.0, sca = 1.0;
  for (int i = ZERO; i < 5; i++) {
    float h = 0.012 + 0.12 * float(i) / 4.0;
    occ += (h - map(p + h * n).x) * sca;
    sca *= 0.85;
  }
  return clamp(1.0 - 2.2 * occ, 0.0, 1.0);
}

/* 0 where the body is thick behind the surface, 1 where light gets through */
float thinness(vec3 p, vec3 n) {
  float s = 0.0;
  for (int i = ZERO; i < 3; i++) {
    float h = 0.05 + 0.09 * float(i);
    s += clamp((map(p - n * h).x + h) / h, 0.0, 1.0);
  }
  return s / 3.0;
}

vec3 shade(Material m, vec3 p, vec3 n, vec3 v) {
  vec3 key = KEY;
  float sh = softShadow(p + n * 0.004, key, 0.01, 2.5, 9.0);
  float ao = ambientOcclusion(p, n);

  float ndl = dot(n, key);
  /* a little wrap so the terminator is soft, like a moulded part */
  float keyLight = max(0.0, (ndl + 0.12) / 1.12) * sh;
  float fill = max(0.0, dot(n, FILL));
  float sky = 0.5 + 0.5 * n.y;
  float ndv = max(0.0, dot(n, v));
  float fres = m.f0 + (1.0 - m.f0) * pow(1.0 - ndv, 5.0);
  vec3 r = reflect(-v, n);
  float specOcc = mix(ao, 1.0, 0.35) * mix(sh, 1.0, 0.6);
  vec3 env = environment(r, m.gloss) * fres * specOcc;
  float hi = m.spec * pow(max(0.0, dot(n, normalize(key + v))), m.shininess) * sh;
  float back = max(0.0, dot(n, BACK));
  float rim = m.rim * back * back * pow(1.0 - ndv, 1.6);
  float bounce = 0.1 * max(0.0, -n.y);

  float diffuse = (0.06 + 0.12 * sky) * ao + 1.2 * keyLight + 0.16 * fill * ao + bounce * ao;
  vec3 tint = vec3(1.0 - m.metal) + m.metal * m.albedo * 2.2;
  vec3 col = m.albedo * diffuse * (1.0 - fres * 0.6);
  col += (env + hi) * tint;
  col += rim * vec3(0.62, 0.78, 1.0) * (0.35 + m.albedo);
  /* velvet: fibres catch light at grazing angles */
  col += m.sheen * pow(1.0 - ndv, 2.5) * (0.4 + 0.6 * keyLight) * (m.albedo * 0.7 + 0.3);

  if (m.sss > 0.0) {
    float th = thinness(p, n);
    float through = pow(clamp(dot(v, -key) * 0.5 + 0.5, 0.0, 1.0), 2.0);
    col += m.sssColor * m.sss * (0.18 + 0.55 * th + 0.4 * through * th) * (0.55 + 0.45 * ao);
  }
  return col + m.emit;
}

vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
`;var Ze=`
vec3 calcNormal(vec3 p) {
  vec3 n = vec3(0.0);
  for (int i = ZERO; i < 4; i++) {
    vec3 e = 0.5773 * (2.0 * vec3(float(((i + 3) >> 1) & 1), float((i >> 1) & 1), float(i & 1)) - 1.0);
    n += e * map(p + 0.0006 * e).x;
  }
  return normalize(n);
}

vec4 over(vec4 top, vec4 under) { return top + under * (1.0 - top.a); }

void main() {
  vec2 uv = (2.0 * gl_FragCoord.xy - uResolution) / uResolution.y;
  float pitch = uCamera.w;
  vec3 target = vec3(0.0, uCamera.x, 0.0);
  vec3 ro = target + uCamera.y * vec3(0.0, sin(pitch), cos(pitch));
  vec3 fw = normalize(target - ro);
  vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(rt, fw);
  vec3 rd = normalize(fw + (uv.x * rt + uv.y * up) * uCamera.z);
  float pixelAngle = 2.0 * uCamera.z / uResolution.y;

  vec4 body = vec4(0.0);
  float hitT = -1.0;
  vec3 oc = ro - uBound.xyz;
  float b = dot(oc, rd);
  float disc = b * b - dot(oc, oc) + uBound.w * uBound.w;
  if (disc > 0.0) {
    float s = sqrt(disc);
    float t = max(-b - s, 0.0);
    float tEnd = -b + s;
    float nearest = 1e9;
    float nearestT = 0.0;
    for (int i = ZERO; i < 140; i++) {
      float d = map(ro + rd * t).x;
      float px = t * pixelAngle;
      if (d < 0.2 * px) { hitT = t; break; }
      float ratio = d / px;
      if (ratio < nearest) { nearest = ratio; nearestT = t; }
      t += d * 0.85;
      if (t > tEnd) break;
    }
    float coverage = hitT > 0.0 ? 1.0 : 1.0 - smoothstep(0.2, 1.0, nearest);
    if (coverage > 0.0) {
      float tt = hitT > 0.0 ? hitT : nearestT;
      vec3 p = ro + rd * tt;
      gPixel = tt * pixelAngle;
      vec3 n = calcNormal(p);
      float id = map(p).y;
      Material m = getMaterial(id, p, n);
      surface(id, p, n, m);
      vec3 col = pow(aces(shade(m, p, n, -rd) * uExposure), vec3(1.0 / 2.2));
      body = vec4(col * coverage, coverage);
      if (hitT < 0.0) hitT = tt;
    }
  }

  vec4 floorLayer = vec4(0.0);
  if (uFloor > 0.0 && body.a < 1.0 && rd.y < 0.0) {
    vec3 fp = ro + rd * (-ro.y / rd.y);
    float r = length(fp.xz - uBound.xz);
    float reach = uBound.w * 1.15;
    if (r < reach) {
      float sky = softShadow(fp + vec3(0.0, 0.002, 0.0), vec3(0.1191, 0.9800, 0.1588), 0.02, 3.0, 3.2);
      float contact = 1.0 - smoothstep(0.0, 0.28, map(fp).x);
      float dark = (1.0 - sky) * 0.4 + contact * contact * 0.32;
      dark *= 1.0 - smoothstep(reach * 0.45, reach, r);
      /* a shadow fades as what casts it rises */
      dark *= mix(1.0, 0.5, smoothstep(0.0, 0.45, uLift));
      /* the state's light pooling on the floor */
      vec3 pool = uGlow * uGlowPool * exp(-r * r * 5.0) * (1.0 - dark);
      floorLayer = vec4(uShadow * dark + pool, dark) * uFloor;
    }
  }

  vec4 front = vec4(0.0);
  vec4 back = vec4(0.0);
  float pixel = 2.0 / uResolution.y;
  for (int i = 0; i < uFxCount; i++) {
    vec4 A = uFxA[i];
    vec4 B = uFxB[i];
    vec3 d = A.xyz - ro;
    float z = dot(d, fw);
    if (z < 0.1) continue;
    float scale = 1.0 / (z * uCamera.z);
    vec2 q = (uv - vec2(dot(d, rt), dot(d, up)) * scale) / (A.w * scale);
    if (dot(q, q) > 2.0) continue;
    float cr = cos(B.z), sr = sin(B.z);
    q = mat2(cr, -sr, sr, cr) * q;
    vec2 g = glyph(int(B.x + 0.5), q, pixel / (A.w * scale));
    float a = g.x * B.y;
    if (a < 0.002) continue;
    vec3 col = mix(uFxC[i].rgb, vec3(1.0), clamp(g.y, 0.0, 1.0)) * (1.0 + min(g.y, 0.0));
    vec4 layer = B.w > 0.5 ? vec4(col * a, 0.0) : vec4(col * a, a);
    if (hitT > 0.0 && hitT < length(d)) back = over(layer, back);
    else front = over(layer, front);
  }

  fragColor = over(front, over(body, over(back, floorLayer)));
}
`;var Qe=`
/* q: point in mouth space (x right, y up); w: half width; open: lip
   separation in the same units; round: 0 for "ah"/"ee", 1 for "oo";
   smile: -1..1; crooked: -1..1 tilts and wobbles the line, as when something
   is wrong; t: half the stroke; px: a pixel in mouth units.
   Returns coverage, tongue coverage, and depth inside the mouth (0 at the lips, 1 deep). */
vec3 mouth(vec2 q, float w, float open, float round, float smile, float crooked, float t, float px) {
  float opened = smoothstep(0.0, 0.25 * w, open);
  w *= 1.0 - 0.3 * round * opened;
  open *= 1.0 + 0.1 * round;
  /* an "oo" pushes the lips forward and flattens the smile out of them */
  float bend = smile * 0.55 * (1.0 - 0.7 * round * opened);

  float u = clamp(q.x / w, -1.0, 1.0);
  float bulge = sqrt(max(1.0 - u * u, 0.0));
  float line = bend * w * u * u + crooked * w * (0.22 * u + 0.12 * sin(u * 6.0));
  float upper = line + open * (0.22 + 0.45 * round) * bulge;
  float lower = line - open * bulge;

  /* vertical distances are cheap and exact along y; the slope converts the
     antialiasing width so the steep sides near the corners stay crisp */
  float steep = abs(u) / max(bulge, 0.08);
  float slope = abs(2.0 * bend * u) + abs(crooked) * 0.9 + open / w * steep;
  float aa = px * sqrt(1.0 + min(slope * slope, 36.0));

  /* the lips taper toward the corners once the mouth is open */
  float lip = t * mix(1.0, sqrt(bulge), opened);
  float inside = max(q.y - upper, lower - q.y);
  float body = abs(q.x) <= w ? inside - lip : 1e3;
  /* round caps finish the closed stroke; an open mouth's lips already meet in a point */
  float cap = length(vec2(abs(q.x) - w, q.y - bend * w - crooked * w * (0.22 * sign(q.x) + 0.12 * sin(6.0 * sign(q.x))))) - t;
  float a = max(1.0 - smoothstep(-aa, aa, body), (1.0 - smoothstep(-px, px, cap)) * (1.0 - opened));

  /* a tongue resting on the lower lip, only inside the opening */
  float hole = 1.0 - smoothstep(-aa, aa, inside);
  vec2 tq = vec2(q.x / (w * (0.5 - 0.1 * round)), (q.y + open * 0.78) / max(0.42 * open, 1e-4));
  float tongue = (1.0 - smoothstep(-0.08, 0.08, length(tq) - 1.0)) * hole * smoothstep(0.08, 0.35, open / w);

  float depth = clamp(-inside / max(0.5 * open, 1e-4), 0.0, 1.0) * hole;
  return vec3(a, tongue, depth);
}
`;var Je=`
float fxSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}

float fxDot2(vec2 v) { return dot(v, v); }

float fxHeart(vec2 p) {
  p.x = abs(p.x);
  if (p.y + p.x > 1.0) return sqrt(fxDot2(p - vec2(0.25, 0.75))) - sqrt(2.0) / 4.0;
  return sqrt(min(fxDot2(p - vec2(0.0, 1.0)), fxDot2(p - 0.5 * max(p.x + p.y, 0.0)))) * sign(p.x - p.y);
}

float fxTeardrop(vec2 p, float r1, float r2, float h) {
  p.x = abs(p.x);
  float b = (r1 - r2) / h;
  float a = sqrt(1.0 - b * b);
  float k = dot(p, vec2(-b, a));
  if (k < 0.0) return length(p) - r1;
  if (k > a * h) return length(p - vec2(0.0, h)) - r2;
  return dot(p, vec2(a, b)) - r1;
}

float fxStar(vec2 p, float r, float rf) {
  const vec2 k1 = vec2(0.809016994375, -0.587785252292);
  const vec2 k2 = vec2(-k1.x, k1.y);
  p.x = abs(p.x);
  p -= 2.0 * max(dot(k1, p), 0.0) * k1;
  p -= 2.0 * max(dot(k2, p), 0.0) * k2;
  p.x = abs(p.x);
  p.y -= r;
  vec2 ba = rf * vec2(-k1.y, k1.x) - vec2(0.0, 1.0);
  float h = clamp(dot(p, ba) / dot(ba, ba), 0.0, r);
  return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y);
}

float fxTriangle(vec2 p, float r) {
  const float k = 1.7320508;
  p.x = abs(p.x) - r;
  p.y = p.y + r / k;
  if (p.x + k * p.y > 0.0) p = vec2(p.x - k * p.y, -k * p.x - p.y) / 2.0;
  p.x -= clamp(p.x, -2.0 * r, 0.0);
  return -length(p) * sign(p.y);
}

/* an exclamation mark, tapering toward its dot */
float fxExclaim(vec2 p) {
  float bar = fxSegment(p, vec2(0.0, -0.2), vec2(0.0, 0.8)) - mix(0.11, 0.19, clamp((p.y + 0.2), 0.0, 1.0));
  return min(bar, length(p - vec2(0.0, -0.66)) - 0.15);
}

/* coverage, highlight */
vec2 glyph(int g, vec2 p, float px) {
  float d = 1e9;
  float light = 0.0;
  float soft = 0.0;
  if (g == 0) {
    d = min(min(fxSegment(p, vec2(-0.6, 0.6), vec2(0.6, 0.6)), fxSegment(p, vec2(0.6, 0.6), vec2(-0.6, -0.6))), fxSegment(p, vec2(-0.6, -0.6), vec2(0.6, -0.6))) - 0.16;
  } else if (g == 1) {
    float ring = abs(length(p) - 0.82) - 0.07;
    float shine = length(p - vec2(-0.32, 0.36)) - 0.17;
    d = min(ring, shine);
    light = 1.0 - smoothstep(-px, px, shine);
    soft = 0.14 * (1.0 - smoothstep(0.75, 0.82, length(p)));
  } else if (g == 2) {
    vec2 q = abs(p);
    d = (sqrt(q.x) + sqrt(q.y) - 0.92) * 0.45;
    light = 1.0 - smoothstep(0.0, 0.35, length(p));
  } else if (g == 3) {
    d = fxHeart(p * 0.56 + vec2(0.0, 0.5)) / 0.56;
    light = (1.0 - smoothstep(-px, px, length(p - vec2(-0.38, 0.38)) - 0.13)) * 0.8;
  } else if (g == 4) {
    vec2 h = p - vec2(-0.28, -0.55);
    float head = (length(mat2(0.92, 0.39, -0.39, 0.92) * h / vec2(0.32, 0.23)) - 1.0) * 0.23;
    float stem = fxSegment(p, vec2(0.02, -0.5), vec2(0.02, 0.78)) - 0.07;
    float flag = fxSegment(p, vec2(0.02, 0.78), vec2(0.42, 0.36)) - 0.09;
    d = min(head, min(stem, flag));
  } else if (g == 5) {
    vec2 c = p - vec2(-1.1, 0.0);
    float a = atan(c.y, c.x);
    d = max(abs(length(c) - 1.45) - 0.1, (abs(a) - 0.48) * 1.45);
  } else if (g == 6) {
    float r = length(p);
    return vec2((1.0 - smoothstep(0.15, 1.0, r)) * 0.75, 0.25 + 0.35 * p.y);
  } else if (g == 7) {
    d = abs(length(p) - 0.84) - 0.06;
  } else if (g == 8) {
    d = fxTeardrop(p + vec2(0.0, 0.35), 0.55, 0.06, 1.05);
    light = (1.0 - smoothstep(-px, px, length(p - vec2(-0.2, -0.2)) - 0.12)) * 0.9;
  } else if (g == 9) {
    d = fxSegment(p, vec2(-1.0, 0.0), vec2(1.0, 0.0)) - 0.12 * (1.0 - abs(p.x) * 0.7);
    light = 0.6;
  } else if (g == 10) {
    float r = length(p);
    return vec2(exp(-r * r * 5.0), 1.0 - smoothstep(0.0, 0.3, r));
  } else if (g == 11) {
    d = (length(p / vec2(0.3, 0.95)) - 1.0) * 0.3;
    light = -0.35 * (1.0 - smoothstep(0.0, 0.05 + px, abs(p.x + 0.04 * p.y)));
  } else if (g == 13) {
    d = fxExclaim(p);
    light = 0.3 * (1.0 - smoothstep(-px, px, fxSegment(p, vec2(-0.05, 0.1), vec2(-0.05, 0.7)) - 0.035));
  } else if (g == 14) {
    d = fxTriangle(p - vec2(0.0, -0.12), 0.82) - 0.14;
    /* a white mark on the coloured sign */
    light = 1.0 - smoothstep(-px, px, fxExclaim((p - vec2(0.0, -0.08)) / 0.52) * 0.52);
  } else if (g == 15) {
    vec2 q = abs(p) - vec2(0.32, 0.78);
    d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.06;
    light = 0.35 * step(0.0, p.x);
  } else if (g == 16) {
    float c = min(min(length(p - vec2(-0.48, -0.08)) - 0.4, length(p - vec2(0.08, 0.18)) - 0.55), length(p - vec2(0.56, -0.1)) - 0.36);
    d = max(c, -p.y - 0.44);
    light = 0.45 * smoothstep(-0.2, 0.7, p.y) - 0.25 * (1.0 - smoothstep(-0.45, -0.1, p.y));
  } else if (g == 17) {
    d = fxStar(p, 0.92, 0.46) - 0.06;
    light = 0.5 * (1.0 - smoothstep(0.0, 0.45, length(p - vec2(-0.12, 0.18))));
  } else if (g == 18) {
    float r = length(p);
    float teeth = 0.66 + 0.2 * smoothstep(-0.25, 0.25, cos(atan(p.y, p.x) * 8.0));
    d = max(r - teeth, 0.26 - r);
    light = 0.3 * (1.0 - smoothstep(0.3, 0.7, length(p - vec2(-0.2, 0.25))));
  } else {
    d = length(p) - 0.9;
    light = 0.35 * (1.0 - smoothstep(0.0, 0.6, length(p - vec2(-0.3, 0.35))));
  }
  return vec2(max(1.0 - smoothstep(-px, px, d), soft), light);
}
`;var et=`
float sdSphere(vec3 p, float r) { return length(p) - r; }

float sdEllipsoid(vec3 p, vec3 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 1e-6);
}

float sdRoundBox(vec3 p, vec3 b, float r) {
  vec3 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}

float sdCapsule(vec3 p, vec3 a, vec3 b, float r) {
  vec3 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

float sdRoundCone(vec3 p, vec3 a, vec3 b, float r1, float r2) {
  vec3 ba = b - a;
  float l2 = dot(ba, ba);
  float rr = r1 - r2;
  float a2 = l2 - rr * rr;
  float il2 = 1.0 / l2;
  vec3 pa = p - a;
  float y = dot(pa, ba);
  float z = y - l2;
  vec3 xv = pa * l2 - ba * y;
  float x2 = dot(xv, xv);
  float y2 = y * y * l2;
  float z2 = z * z * l2;
  float k = sign(rr) * rr * rr * x2;
  if (sign(z) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
  if (sign(y) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
  return (sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}

/* along y, with rounded rims */
float sdCylinder(vec3 p, float r, float h, float rr) {
  vec2 d = vec2(length(p.xz) - r + rr, abs(p.y) - h + rr);
  return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)) - rr;
}

float sdRoundRect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

/* a rounded-rectangle ring in the xy plane, extruded along z: gaskets, bezels */
float sdFrame(vec3 p, vec2 b, float corner, float w, float depth) {
  float ring = abs(sdRoundRect(p.xy, b, corner)) - w;
  vec2 e = vec2(ring, abs(p.z) - depth);
  return min(max(e.x, e.y), 0.0) + length(max(e, 0.0));
}

float sdPlate(vec3 p, vec2 b, float corner, float depth) {
  vec2 e = vec2(sdRoundRect(p.xy, b, corner), abs(p.z) - depth);
  return min(max(e.x, e.y), 0.0) + length(max(e, 0.0));
}

float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}

float smax(float a, float b, float k) { return -smin(-a, -b, k); }

/* union that keeps the material of whichever surface is nearer */
void opAdd(inout vec2 r, float d, float id, float k) {
  float m = d < r.x ? id : r.y;
  r.x = k > 0.0 ? smin(r.x, d, k) : min(r.x, d);
  r.y = m;
}

void opSub(inout vec2 r, float d, float k) {
  r.x = k > 0.0 ? smax(r.x, -d, k) : max(r.x, -d);
}

float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}

/* smooth value noise, 0\u20131 */
float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash13(i), hash13(i + vec3(1, 0, 0)), f.x), mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), f.x), mix(hash13(i + vec3(0, 1, 1)), hash13(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
`;var tt=`
float sdBox2(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

float fxStarLed(vec2 p, float r, float rf) {
  const vec2 k1 = vec2(0.809016994375, -0.587785252292);
  const vec2 k2 = vec2(-k1.x, k1.y);
  p.x = abs(p.x);
  p -= 2.0 * max(dot(k1, p), 0.0) * k1;
  p -= 2.0 * max(dot(k2, p), 0.0) * k2;
  p.x = abs(p.x);
  p.y -= r;
  vec2 ba = rf * vec2(-k1.y, k1.x) - vec2(0.0, 1.0);
  float h = clamp(dot(p, ba) / dot(ba, ba), 0.0, r);
  return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y);
}

float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}

/* how lit a shape is at distance d: 1 inside, falling off over soft */
float lit(float d, float soft) { return 1.0 - smoothstep(-0.35, soft, d); }

float faceEyes(vec2 c, float soft) {
  vec2 g = vec2(uFaceB.y * 2.2, uFaceB.z * 1.4);
  float blink = uFaceA.x;
  float v = 0.0;
  for (int i = 0; i < 2; i++) {
    float side = i == 0 ? -1.0 : 1.0;
    float lid = clamp(uFaceA.y + uFaceD.w * side * 0.4, 0.0, 1.0);
    float closeTop = max(blink * 0.48, lid * 0.42);
    float closeBottom = max(blink * 0.48, uFaceA.z * 0.4);
    float cx = side * 4.5 + g.x;
    float top = 3.5 + 0.8 * uFaceD.z + g.y - 4.0 * closeTop;
    float bottom = -0.5 - 0.5 * uFaceD.z + g.y + 4.0 * closeBottom;
    float h = max((top - bottom) * 0.5, 0.32);
    float d = sdBox2(c - vec2(cx, (top + bottom) * 0.5), vec2(1.5 + 0.3 * uFaceD.z, h)) - 0.15;
    v = max(v, lit(d, soft));
  }
  return v;
}

/* a mouth of two lips, like the painted ones: open is in LED rows */
float faceMouth(vec2 c, float open, float round, float smile, float soft) {
  float opened = smoothstep(0.0, 0.8, open);
  float w = 3.4 - 1.4 * round * opened;
  vec2 m = c - vec2(0.0, -3.7 + 0.25 * open);
  float u = clamp(m.x / w, -1.0, 1.0);
  float bulge = sqrt(max(1.0 - u * u, 0.0));
  float line = smile * 0.9 * u * u;
  float inside = max(m.y - line - open * (0.2 + 0.45 * round) * bulge, line - open * bulge - m.y);
  float body = abs(m.x) <= w ? inside : 1e3;
  float rim = min(abs(body), length(vec2(abs(m.x) - w, m.y - smile * 0.9))) - 0.42;
  return max(lit(rim, soft), lit(body, soft) * 0.12 * opened);
}

float faceZ(vec2 c, vec2 at, float s, float soft) {
  vec2 p = (c - at) / s;
  float d = min(min(sdSegment(p, vec2(-1, 1), vec2(1, 1)), sdSegment(p, vec2(1, 1), vec2(-1, -1))), sdSegment(p, vec2(-1, -1), vec2(1, -1)));
  return lit(d * s - 0.32, soft);
}

bool is(float state, float id) { return abs(state - id) < 0.5; }

float faceFor(float state, vec2 c, float t, float soft) {
  float v = 0.0;
  if (is(state, E_THINKING)) {
    /* heavy-lidded eyes looking up, three dots pulsing in turn */
    v = faceEyes(c, soft);
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float pulse = 0.5 + 0.5 * sin(t * 4.2 - fi * 1.1);
      float d = length(c - vec2(-2.4 + fi * 2.4, -4.4)) - 0.62;
      v = max(v, lit(d, soft) * (0.25 + 0.75 * pulse * pulse));
    }
  } else if (is(state, E_LISTENING)) {
    /* alert eyes over a live equaliser */
    v = faceEyes(c, soft);
    for (int i = 0; i < 7; i++) {
      float fi = float(i);
      float level = abs(sin(t * (5.0 + fi * 1.3) + fi * 1.7)) * (0.55 + 0.45 * sin(t * 2.3 + fi));
      float d = sdBox2(c - vec2(-4.5 + fi * 1.5, -4.6), vec2(0.42, 0.45 + 1.6 * level));
      v = max(v, lit(d, soft) * 0.9);
    }
  } else if (is(state, E_SPEAKING)) {
    /* the same two-lip mouth as the painted faces; closed, the lips meet in one bar */
    v = max(faceEyes(c, soft), faceMouth(c, uFaceB.x * 3.4, uFaceD.y, 0.0, soft));
  } else if (is(state, E_SLEEPING)) {
    /* closed eyes and rising z's */
    for (int i = 0; i < 2; i++) {
      float cx = i == 0 ? -4.5 : 4.5;
      float d = min(sdSegment(c, vec2(cx - 1.6, 1.4), vec2(cx, 0.6)), sdSegment(c, vec2(cx, 0.6), vec2(cx + 1.6, 1.4))) - 0.38;
      v = max(v, lit(d, soft));
    }
    for (int i = 0; i < 3; i++) {
      float k = fract(t * 0.22 + float(i) / 3.0);
      float fade = smoothstep(0.0, 0.15, k) * (1.0 - smoothstep(0.7, 1.0, k));
      v = max(v, faceZ(c, vec2(7.6 + k * 3.2, 1.2 + k * 5.0), 0.5 + k * 0.55, soft) * fade);
    }
  } else if (is(state, E_WORKING)) {
    /* narrowed eyes over a progress bar that fills, empties and fills again */
    v = faceEyes(c, soft);
    float rim = abs(sdBox2(c - vec2(0.0, -4.6), vec2(4.6, 0.95))) - 0.3;
    float fill = fract(t * 0.3) * 8.4;
    float bar = sdBox2(c - vec2(-4.2 + fill * 0.5, -4.6), vec2(fill * 0.5, 0.35));
    v = max(v, max(lit(rim, soft) * 0.55, lit(bar, soft)));
  } else if (is(state, E_ERROR)) {
    /* X eyes and a zigzag mouth */
    for (int i = 0; i < 2; i++) {
      vec2 e = c - vec2(i == 0 ? -4.5 : 4.5, 1.5);
      float d = min(sdSegment(e, vec2(-1.5, -1.5), vec2(1.5, 1.5)), sdSegment(e, vec2(-1.5, 1.5), vec2(1.5, -1.5))) - 0.42;
      v = max(v, lit(d, soft));
    }
    float zig = 1e3;
    for (int i = 0; i < 4; i++) {
      float x0 = -3.6 + float(i) * 1.8;
      zig = min(zig, sdSegment(c, vec2(x0, -4.6 + (i % 2 == 0 ? 0.6 : -0.6)), vec2(x0 + 1.8, -4.6 + (i % 2 == 0 ? -0.6 : 0.6))));
    }
    v = max(v, lit(zig - 0.4, soft));
  } else if (is(state, E_SURPRISED)) {
    /* round eyes with pinned pupils, and a little "o" */
    for (int i = 0; i < 2; i++) {
      vec2 e = c - vec2(i == 0 ? -4.5 : 4.5, 1.4);
      float ring = abs(length(e) - 2.0) - 0.42;
      v = max(v, max(lit(ring, soft), lit(length(e) - 0.62, soft)));
    }
    v = max(v, lit(abs(length(c - vec2(0.0, -4.7)) - 1.05) - 0.4, soft));
  } else if (is(state, E_CELEBRATING)) {
    /* star eyes that throb, and a wide open grin */
    float throb = 1.0 + 0.12 * sin(t * 9.0);
    for (int i = 0; i < 2; i++) {
      vec2 e = (c - vec2(i == 0 ? -4.5 : 4.5, 1.6)) / throb;
      v = max(v, lit(fxStarLed(e, 2.2, 0.48) * throb - 0.1, soft));
    }
    v = max(v, faceMouth(c - vec2(0.0, 0.6), 2.6, 0.0, 0.7, soft));
  } else if (is(state, E_SAD)) {
    /* eyes cut away at the outer top, a frown, and a tear now and then */
    for (int i = 0; i < 2; i++) {
      float side = i == 0 ? -1.0 : 1.0;
      float cx = side * 4.5;
      float box = sdBox2(c - vec2(cx, 1.0), vec2(1.5, 1.6)) - 0.15;
      float slope = (c.y - 1.9) + 0.55 * (c.x - cx) * side;
      v = max(v, lit(max(box, slope), soft));
    }
    float frown = max(abs(length(c - vec2(0.0, -7.2)) - 2.6) - 0.4, -(c.y + 5.4));
    v = max(v, lit(frown, soft));
    float k = fract(t * 0.35);
    float tear = length((c - vec2(-5.4, -0.6 - k * 5.0)) / vec2(0.8, 1.0)) - 0.6;
    v = max(v, lit(tear, soft) * smoothstep(0.0, 0.1, k) * (1.0 - smoothstep(0.6, 0.9, k)));
  } else if (is(state, E_HAPPY)) {
    /* ^ ^ and a smile */
    for (int i = 0; i < 2; i++) {
      float cx = i == 0 ? -4.5 : 4.5;
      float d = min(sdSegment(c, vec2(cx - 1.7, 0.4), vec2(cx, 2.2)), sdSegment(c, vec2(cx, 2.2), vec2(cx + 1.7, 0.4))) - 0.5;
      v = max(v, lit(d, soft));
    }
    float d = min(min(sdSegment(c, vec2(-3.0, -3.0), vec2(-1.3, -4.6)), sdSegment(c, vec2(-1.3, -4.6), vec2(1.3, -4.6))), sdSegment(c, vec2(1.3, -4.6), vec2(3.0, -3.0))) - 0.45;
    v = max(v, lit(d, soft));
  } else {
    v = faceEyes(c, soft);
  }
  return v;
}

/* the face at c, cross-faded from the previous state and glitched on a switch */
float face(vec2 c, float soft) {
  float row = floor(c.y);
  float tick = floor(uTime * 24.0);
  /* an error keeps glitching now and then */
  float glitch = max(uFaceC.w, is(uFaceC.x, E_ERROR) ? 0.6 * step(0.86, hash12(vec2(floor(uTime * 8.0), 7.7))) : 0.0);
  c.x += (hash12(vec2(row, tick)) - 0.5) * 7.0 * glitch * step(0.6, hash12(vec2(row * 1.7, tick)));
  float now = faceFor(uFaceC.x, c, uFaceD.x, soft);
  float before = faceFor(uFaceC.y, c, uFaceD.x, soft);
  float v = mix(before, now, uFaceC.z);
  return v * (1.0 - glitch * 0.45 * hash12(vec2(tick, 3.1)));
}

/* the emitted light of the matrix at a point on the screen (screen-local, in units) */
vec3 screenLight(vec2 q, vec3 color, float cell, vec2 extent, float corner) {
  vec2 c = q / cell;
  vec2 cellCentre = floor(c) + 0.5;
  vec2 f = fract(c) - 0.5;
  /* round LEDs, averaged out when one is smaller than a couple of pixels */
  float dotMask = 1.0 - smoothstep(0.26, 0.4, length(f));
  float footprint = gPixel / cell;
  dotMask = mix(dotMask, 0.5, smoothstep(0.18, 0.45, footprint));
  float led = face(cellCentre, 0.25);
  float glow = face(c, 1.6);
  float edge = smoothstep(0.0, 0.05, -sdRoundRect(q, extent, corner));
  /* a faint glare across the glass */
  float glare = 0.025 * smoothstep(0.1, 0.0, abs(q.x * 0.7 + q.y - extent.y * 0.35));
  vec3 lit = color * (led * dotMask * 2.1 + glow * 0.2) + glare + vec3(0.012, 0.016, 0.03) * dotMask;
  return lit * edge;
}
`;var we=class extends Error{constructor(e,a){super(`${e}: ${a}`),this.name="SpecError"}};function at(t){let e=f=>{throw new we(t.id,f)},a=[{name:"root",pivot:[0,0,0],index:0,parentIndex:-1}],r=new Map([["root",0]]);t.bones.forEach((f,m)=>{r.has(f.name)&&e(`bone "${f.name}" is declared twice`);let u=f.parent??"root",b=r.get(u);b===void 0&&e(`bone "${f.name}" names parent "${u}", which is not declared before it`),r.set(f.name,m+1),a.push({...f,index:m+1,parentIndex:b})});let o=Object.entries(t.materials).map(([f,m],u)=>({name:f,id:u+1,spec:m})),s=new Map(o.map(f=>[f.name,f.id])),i=[o.length+1,o.length+2],n=(f,m)=>r.get(f)??e(`${m} names bone "${f}", which does not exist`),l=(f,m)=>s.get(f)??e(`${m} names material "${f}", which does not exist`);o.forEach(f=>{f.spec.shadeOf!==void 0&&l(f.spec.shadeOf,`materials.${f.name}.shadeOf`)}),t.parts.forEach((f,m)=>{n(f.bone,`parts[${m}]`),l(f.material,`parts[${m}]`)}),t.paints?.forEach((f,m)=>{n(f.bone,`paints[${m}]`),f.on.forEach(u=>l(u,`paints[${m}]`))});let p=a.map(()=>[]);for(let[f,m]of Object.entries(t.acting??{}))for(let[u,b]of Object.entries(m)){let w=n(u,`acting.${f}`);for(let[k,x]of Object.entries(b))p[w].push([f,k,x])}let d={};for(let[f,m]of Object.entries(t.anchors??{}))d[f]={bone:n(m.bone,`anchors.${f}`),at:m.at};for(let[f,m]of Object.entries(t.fx??{}))f!=="replace"&&m.forEach((u,b)=>{d[u.anchor]||e(`fx.${f}[${b}] names anchor "${u.anchor}", which does not exist`)});return{spec:t,bones:a,boneIndex:n,materials:o,materialId:l,eyeIds:i,acting:p,anchors:d}}var le={uResolution:"vec2",uTime:"float",uCamera:"vec4",uBound:"vec4",uBones:"mat4[]",uScaleFix:"float",uFaceA:"vec4",uFaceB:"vec4",uFaceC:"vec4",uFaceD:"vec4",uGlow:"vec3",uShadow:"vec3",uFloor:"float",uLift:"float",uGlowPool:"float",uExposure:"float",uAlbedo:"vec3[materials]",uFxA:"vec4[fx]",uFxB:"vec4[fx]",uFxC:"vec4[fx]",uFxCount:"int",uReveal:"vec3"};function rt(t,e){return Object.entries(le).map(([a,r])=>r==="mat4[]"?`uniform mat4 ${a}[${t}];`:r==="vec3[materials]"?`uniform vec3 ${a}[${Math.max(1,e)}];`:r==="vec4[fx]"?`uniform vec4 ${a}[${W}];`:`uniform ${r} ${a};`).join(`
`)}var ot=`#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`,Ot=()=>q.map(t=>`#define E_${t.toUpperCase()} ${h(J[t])}`).join(`
`)+`
`;function st(t,e={}){let a=at(t),r=e.reveal??!1,o=["#version 300 es","precision highp float;","precision highp int;",rt(a.bones.length,a.materials.length),"out vec4 fragColor;","float gPixel = 0.001;","#define ZERO (min(int(uTime), 0))",et,Ue(a,r),Ye,t.face?.kind==="screen"?Ot()+tt:"",t.face?.kind==="mouth"?Qe:"",Ke(a,r),We(a),Je,Ze].join(`
`);return{spec:t,bones:a.bones,acting:a.acting,anchors:a.anchors,fragment:o,materials:a.materials.map(s=>s.name),albedo:new Float32Array(a.materials.flatMap(s=>j(s.spec.color))),stats:{parts:t.parts.length+(t.eyes?2:0),bones:a.bones.length,materials:a.materials.length,shaderLines:o.split(`
`).length},reveal:r}}var Vt=48,ce=128,_t=null,pe=class t{constructor(){c(this,"canvas",document.createElement("canvas"));c(this,"gl");c(this,"programs",new Map);c(this,"parallel");c(this,"lastSyncBuild",1/0);let e=this.canvas.getContext("webgl2",{alpha:!0,premultipliedAlpha:!0,antialias:!1,depth:!1,stencil:!1,powerPreference:"high-performance"});if(!e)throw new Error("WebGL2 is not available");this.gl=e,this.parallel=e.getExtension("KHR_parallel_shader_compile"),this.parallel||requestAnimationFrame(()=>setTimeout(()=>this.lastSyncBuild=-1/0)),e.enable(e.SCISSOR_TEST),e.clearColor(0,0,0,0),this.canvas.addEventListener("webglcontextlost",a=>a.preventDefault()),this.canvas.addEventListener("webglcontextrestored",()=>{this.programs.clear(),e.enable(e.SCISSOR_TEST),e.clearColor(0,0,0,0)})}static shared(){return _t??(_t=new t)}program(e){let a=this.programs.get(e);if(a==="failed")return null;if(a&&"program"in a)return a;if(!a){if(!this.parallel){let o=performance.now();if(o-this.lastSyncBuild<Vt)return null;this.lastSyncBuild=o}let r=this.start(e);return this.programs.set(e,r),this.parallel?null:this.finish(e,r)}return this.parallel&&!this.gl.getProgramParameter(a.building,this.parallel.COMPLETION_STATUS_KHR)?null:this.finish(e,a)}reserve(e,a){let r=Math.ceil(e/ce)*ce,o=Math.ceil(a/ce)*ce;r>this.canvas.width&&(this.canvas.width=r),o>this.canvas.height&&(this.canvas.height=o)}start(e){let{gl:a}=this,r=(n,l)=>{let p=a.createShader(n);return a.shaderSource(p,l),a.compileShader(p),p},o=r(a.VERTEX_SHADER,ot),s=r(a.FRAGMENT_SHADER,e.fragment),i=a.createProgram();return a.attachShader(i,o),a.attachShader(i,s),a.linkProgram(i),{building:i,vertex:o,fragment:s}}finish(e,{building:a,vertex:r,fragment:o}){let{gl:s}=this;if(!s.getProgramParameter(a,s.LINK_STATUS)){let l=s.getShaderInfoLog(o)||s.getProgramInfoLog(a);throw this.programs.set(e,"failed"),new Error(`${e.spec.id}: shader failed to build
${l}`)}s.deleteShader(r),s.deleteShader(o);let i=Object.fromEntries(Object.keys(le).map(l=>[l,s.getUniformLocation(a,le[l].includes("[")?`${l}[0]`:l)])),n={program:a,uniforms:i,character:e};return this.programs.set(e,n),n}};var ke=(t,e)=>[t[0]+e[0],t[1]+e[1],t[2]+e[2]],Se=(t,e)=>[t[0]-e[0],t[1]-e[1],t[2]-e[2]],he=(t,e)=>[t[0]*e,t[1]*e,t[2]*e],it=(t,e)=>t[0]*e[0]+t[1]*e[1]+t[2]*e[2],nt=(t,e)=>[t[1]*e[2]-t[2]*e[1],t[2]*e[0]-t[0]*e[2],t[0]*e[1]-t[1]*e[0]],ze=t=>Math.hypot(t[0],t[1],t[2]);function ee(t){let e=ze(t)||1;return[t[0]/e,t[1]/e,t[2]/e]}var lt=["rx","ry","rz"];function Dt(t,e){if(typeof t=="number")return t;let[a,r=0,o=0,s=0]=t;return a+r*Math.sin(e*o*Math.PI*2+s)}var fe=class{constructor(e,a=e.map(()=>[])){this.bones=e;this.acting=a;c(this,"world");c(this,"inverse");c(this,"tips");c(this,"spun");c(this,"scratch",{t:$(),r:$(),j:$(),inv:$()});this.world=e.map(()=>$()),this.inverse=new Float32Array(e.length*16),this.tips=e.map(()=>null),this.spun=e.map(()=>({rx:0,ry:0,rz:0}))}point(e,a){return ge(this.world[e],a)}update(e,a,r,o,s){let{t:i,r:n,j:l,inv:p}=this.scratch;this.world[0].set(e);for(let d=1;d<this.bones.length;d++){let f=this.bones[d],m={rx:f.rest?.rx??0,ry:f.rest?.ry??0,rz:f.rest?.rz??0};for(let b of lt){for(let[k,x]of f.drive?.[b]??[])m[b]+=a[k]*x;let w=f.wave?.[b];w&&(m[b]+=w[0]*a.energy*Math.sin(o*w[1]*Math.PI*2+w[2]))}for(let[b,w,k]of this.acting[d]){let x=r[b];x<.001&&!(Array.isArray(k)&&k[4])||(m[w]+=x*Dt(k,o),Array.isArray(k)&&k[4]&&(this.spun[d][w]+=x*k[4]*s))}for(let b of lt)m[b]+=this.spun[d][b];let u=this.world[d];N(u,this.world[f.parentIndex],te(i,...f.pivot)),N(u,u,K(n,m.rx,m.ry,m.rz)),f.jiggle&&N(u,u,this.jiggle(d,u,s,l,p))}for(let d=0;d<this.bones.length;d++)this.inverse.set(be(p,this.world[d]),d*16)}jiggle(e,a,r,o,s){let{axis:i,length:n,freq:l,damping:p,maxAngle:d=.9}=this.bones[e].jiggle,f=ge(a,[0,0,0]),m=ke(f,he(ee(ve(a,i)),n)),u=this.tips[e];if((!u||!(r>0))&&(u=this.tips[e]=u??{x:m,v:[0,0,0]},!(r>0)))return ae(o,[0,1,0],0);let b=l*Math.PI*2;for(let z=0;z<3;z++)u.v[z]+=(b*b*(m[z]-u.x[z])-2*p*b*u.v[z])*r,u.x[z]+=u.v[z]*r;u.x=ke(f,he(ee(Se(u.x,f)),n)),be(s,a);let w=ee(ve(s,Se(u.x,f))),k=ee(i),x=nt(k,w),E=ze(x);if(E<1e-6)return ae(o,[0,1,0],0);let R=C(Math.atan2(E,it(k,w)),0,d);return ae(o,he(x,1/E),R)}};var ct=.2,Nt=.1,Ht=[1e6,1,1],de=class{constructor(e){this.canvas=e;c(this,"gpu",pe.shared());c(this,"target");c(this,"character",null);let a=e.getContext("2d");if(!a)throw new Error("Canvas 2D is not available");this.target=a}load(e){this.character=e,this.gpu.program(e)}render(e){let a=this.character&&this.gpu.program(this.character);if(!a)return!1;let{gpu:r}=this,{gl:o}=r,{width:s,height:i}=e;(this.canvas.width!==s||this.canvas.height!==i)&&(this.canvas.width=s,this.canvas.height=i),r.reserve(s,i),o.viewport(0,0,s,i),o.scissor(0,0,s,i),o.clear(o.COLOR_BUFFER_BIT),o.useProgram(a.program);let n=a.uniforms,{spec:l}=a.character,p=e.pose,d=p.lift;return o.uniform2f(n.uResolution,e.width,e.height),o.uniform1f(n.uTime,e.time),o.uniform4f(n.uCamera,l.frame.target,l.frame.radius*e.framing/ct,ct,Nt),o.uniform4f(n.uBound,0,l.bound.y+d,0,l.bound.radius),o.uniformMatrix4fv(n.uBones,!1,e.bones),o.uniform1f(n.uScaleFix,p.minScale),o.uniform4fv(n.uFaceA,p.faceA),o.uniform4fv(n.uFaceB,p.faceB),o.uniform4fv(n.uFaceC,p.faceC),o.uniform4fv(n.uFaceD,p.faceD),o.uniform3fv(n.uGlow,p.glow),o.uniform3fv(n.uShadow,e.shadow),o.uniform1f(n.uFloor,e.floor),o.uniform1f(n.uLift,d),o.uniform1f(n.uExposure,e.exposure*p.exposure),o.uniform3fv(n.uAlbedo,e.albedo),o.uniform1f(n.uGlowPool,l.glowPool??0),o.uniform4fv(n.uFxA,e.fx.a),o.uniform4fv(n.uFxB,e.fx.b),o.uniform4fv(n.uFxC,e.fx.c),o.uniform1i(n.uFxCount,e.fx.count),a.character.reveal&&o.uniform3fv(n.uReveal,e.reveal??Ht),o.drawArrays(o.TRIANGLES,0,3),this.target.globalCompositeOperation="copy",this.target.drawImage(r.canvas,0,r.canvas.height-i,s,i,0,0,s,i),!0}dispose(){this.character=null}};var Gt=/^#[0-9a-f]{6}$/i;function Ut(t,e,a,r){if(!e.includes(a))throw new Error(`${t}: palette names material "${a}". Materials are: ${e.join(", ")}.`);if(!Gt.test(r))throw new Error(`${t}: palette colour for "${a}" must look like #rrggbb, got "${r}".`)}function Xt(t,e){let a=Object.keys(t.materials),r=new Map;for(let[o,s]of Object.entries(e))Ut(t.id,a,o,s),r.set(o,j(s));for(let[o,s]of Object.entries(t.materials)){let i=s.shadeOf;if(!i||r.has(o)||!(i in e))continue;let n=j(t.materials[i].color),l=j(s.color),p=r.get(i);r.set(o,[0,1,2].map(d=>Math.min(1,n[d]>.001?p[d]*l[d]/n[d]:l[d])))}return r}function Me(t,e){let a=t.albedo.slice();if(!e)return a;for(let[r,o]of Xt(t.spec,e))a.set(o,t.materials.indexOf(r)*3);return a}var Ee=class{constructor(){c(this,"members",new Set);c(this,"frame",0);c(this,"last",0);c(this,"time",0);c(this,"quality",1);c(this,"slow",0);c(this,"fast",0);c(this,"loop",e=>{this.frame=requestAnimationFrame(this.loop);let a=Math.max(0,e-this.last),r=Math.min(a/1e3,1/20);this.adapt(a),this.last=e,this.time+=r;for(let o of this.members)o.active&&o.tick(r,this.time,this.quality)})}add(e){this.members.add(e),this.start()}delete(e){this.members.delete(e),this.members.size||this.stop()}start(){this.frame||typeof requestAnimationFrame>"u"||(this.last=performance.now(),this.frame=requestAnimationFrame(this.loop))}stop(){cancelAnimationFrame(this.frame),this.frame=0}adapt(e){e>22&&e<200?this.slow++:this.slow=Math.max(0,this.slow-1),e<17.5?this.fast++:this.fast=0,this.slow>20?(this.quality=Math.max(.55,this.quality*.85),this.slow=0):this.fast>120&&this.quality<1&&(this.quality=Math.min(1,this.quality*1.08),this.fast=0)}},Ce=new Ee;var $e=[1e6,1,1],Kt=new WeakMap,Wt=new WeakMap;function pt(t,e={}){let a=e.reveal?Wt:Kt,r=a.get(t);return r||a.set(t,r=st(t,e)),r}var Y=class{constructor(e,a,r={}){this.canvas=e;c(this,"character");c(this,"brain");c(this,"rig");c(this,"fx");c(this,"renderer");c(this,"options");c(this,"shown",$e);c(this,"seed");c(this,"palette");c(this,"albedo");c(this,"visible",!0);c(this,"paused",!1);c(this,"time",0);c(this,"reducedMotion");c(this,"stillFrames",0);c(this,"drawn",!1);c(this,"listeners",{poke:new Set,state:new Set,ready:new Set});c(this,"cleanup",[]);c(this,"source");if(this.seed=r.seed??Math.random(),this.palette=r.palette,this.options={interactive:r.interactive??!0,effects:r.effects??!0,speed:r.speed??1,maxPixelRatio:r.maxPixelRatio??2,shadow:r.shadow??[.05,.06,.12],floor:r.floor??1,exposure:r.exposure??1,framing:r.framing??1,respectReducedMotion:r.respectReducedMotion??!0,revealable:r.revealable??!1},this.renderer=new de(e),this.load(a,r.state??"idle"),e.setAttribute("role","img"),this.reducedMotion=typeof matchMedia=="function"?matchMedia("(prefers-reduced-motion: reduce)"):null,typeof IntersectionObserver<"u"){let o=new IntersectionObserver(([s])=>this.visible=s.isIntersecting);o.observe(e),this.cleanup.push(()=>o.disconnect())}this.options.interactive&&this.listen(),Ce.add(this)}get state(){return this.brain.state}get spec(){return this.source}get stats(){return this.character.stats}setState(e){if(!H.includes(e))throw new Error(`Unknown state "${e}". Expected one of ${H.join(", ")}.`);e!==this.brain.state&&(this.brain.setState(e),this.stillFrames=0,this.label(),this.emit("state",e))}setSpec(e,a){this.palette=a,this.load(e,this.brain.state)}setPalette(e){this.albedo=Me(this.character,e),this.palette=e,this.stillFrames=0}setSpeed(e){this.options.speed=Math.max(0,e)}setEffects(e){this.options.effects=e}reveal(e){if(!this.options.revealable)throw new Error("reveal() needs a mascot created with { revealable: true }");this.shown=e?[e.parts??$e[0],e.face===!1?0:1,e.paints===!1?0:1]:$e,this.stillFrames=0}poke(){this.brain.poke(),this.stillFrames=0,this.emit("poke",void 0)}pause(){this.paused=!0}play(){this.paused=!1}on(e,a){return this.listeners[e].add(a),()=>this.listeners[e].delete(a)}get active(){return!this.visible||this.paused?!1:!this.still||this.stillFrames<2}tick(e,a,r){let o=this.still,s=e*this.options.speed;if(o)for(let d=0;d<90;d++)this.brain.update(1/60);else this.brain.update(s),this.time+=s;let i=o?0:this.time,n=this.brain.pose;this.rig.update(n.root,n.channels,n.weights,i,o?0:s),!o&&this.options.effects?this.fx.update(s,n,this.rig):this.fx.count=0,n.events.length=0;let l=Math.min(devicePixelRatio||1,this.options.maxPixelRatio)*r,p=this.renderer.render({pose:n,bones:this.rig.inverse,fx:this.fx,albedo:this.albedo,time:i,width:Math.max(1,Math.round(this.canvas.clientWidth*l)),height:Math.max(1,Math.round(this.canvas.clientHeight*l)),shadow:this.options.shadow,floor:this.options.floor,exposure:this.options.exposure,framing:this.options.framing,reveal:this.shown});p&&o&&this.stillFrames++,p&&!this.drawn&&(this.drawn=!0,this.emit("ready",void 0))}get ready(){return this.drawn}dispose(){Ce.delete(this),this.cleanup.forEach(e=>e()),this.listeners.poke.clear(),this.listeners.state.clear(),this.listeners.ready.clear(),this.renderer.dispose()}load(e,a){this.source=e,this.character=pt(e,{reveal:this.options.revealable}),this.albedo=Me(this.character,this.palette),this.renderer.load(this.character),this.brain=new ie(e.motion,this.seed),this.brain.setState(a),this.rig=new fe(this.character.bones,this.character.acting),this.fx=new ne(this.character,re(this.seed+.37)),this.stillFrames=0,this.label()}get still(){return this.options.respectReducedMotion&&(this.reducedMotion?.matches??!1)}emit(e,a){for(let r of this.listeners[e])r(a)}label(){this.canvas.hasAttribute("data-own-label")||this.canvas.setAttribute("aria-label",`${this.source.name}, ${this.brain.state}`)}listen(){let e=o=>{let s=this.canvas.getBoundingClientRect(),i=Math.max(s.width,1),n=(o.clientX-(s.left+s.width/2))/(i*1.1),l=(o.clientY-(s.top+s.height*.45))/(i*1.1);this.brain.pointer=Math.hypot(n,l)<3?{x:n,y:l}:null},a=()=>this.brain.pointer=null,r=()=>this.poke();window.addEventListener("pointermove",e,{passive:!0}),document.addEventListener("pointerleave",a),this.canvas.addEventListener("click",r),this.cleanup.push(()=>{window.removeEventListener("pointermove",e),document.removeEventListener("pointerleave",a),this.canvas.removeEventListener("click",r)})}};function Re(t,e,a={}){let r=document.createElement("canvas");r.style.cssText="display:block;width:100%;height:100%;touch-action:manipulation",t.append(r);let o=new Y(r,e,a),s=o.dispose.bind(o);return o.dispose=()=>{s(),r.remove()},o}var Yt={submitted:"thinking",streaming:"speaking",error:"error",idle:"idle"};function Ae(t,e,a=1400){if(e==="ready"){t.state==="speaking"||t.state==="thinking"?(t.setState("celebrating"),setTimeout(()=>t.state==="celebrating"&&t.setState("idle"),a)):t.setState("idle");return}t.setState(Yt[e]??"idle")}var Zt=["character","state","status","seed","speed","palette","interactive","effects","framing","floor"];function qe(t){if(!t)return;let e=t.split(";").map(a=>a.split(":").map(r=>r.trim())).filter(([a,r])=>a&&r);return e.length?Object.fromEntries(e):void 0}function Le(t,e="wobnimo-mascot"){if(typeof customElements>"u"||customElements.get(e))return;let a=new Map(t.map(o=>[o.id,o]));class r extends HTMLElement{constructor(){super();c(this,"instance",null);c(this,"custom",null);c(this,"canvas");let i=this.attachShadow({mode:"open"});i.innerHTML="<style>:host{display:inline-block;width:160px;height:160px;position:relative}canvas{display:block;width:100%;height:100%;touch-action:manipulation}</style>",this.canvas=document.createElement("canvas"),i.append(this.canvas)}get mascot(){return this.instance}get state(){return this.getAttribute("state")??"idle"}set state(i){this.setAttribute("state",i)}get spec(){return this.custom??a.get(this.getAttribute("character")??"")??null}set spec(i){this.custom=i,this.rebuild()}connectedCallback(){this.rebuild()}disconnectedCallback(){this.instance?.dispose(),this.instance=null}attributeChangedCallback(i,n,l){if(n===l||!this.isConnected)return;let p=this.instance;i==="status"&&p&&l?Ae(p,l):i==="state"&&p&&H.includes(l)?p.setState(l):i==="speed"&&p?p.setSpeed(Number(l??1)):i==="effects"&&p?p.setEffects(l!=="false"):i==="palette"&&p?p.setPalette(qe(l)):i==="character"&&p&&this.spec?p.setSpec(this.spec,qe(this.getAttribute("palette"))):this.rebuild()}rebuild(){if(!this.isConnected)return;this.instance?.dispose(),this.instance=null;let i=this.spec;if(!i){console.warn(`<${e}>: unknown character "${this.getAttribute("character")}". Registered: ${[...a.keys()].join(", ")}.`);return}let n=this.getAttribute("seed"),l=new Y(this.canvas,i,{state:H.includes(this.state)?this.state:"idle",seed:n===null?void 0:Number(n),speed:Number(this.getAttribute("speed")??1),palette:qe(this.getAttribute("palette")),interactive:this.getAttribute("interactive")!=="false",effects:this.getAttribute("effects")!=="false",framing:Number(this.getAttribute("framing")??1),floor:Number(this.getAttribute("floor")??1)});l.on("poke",()=>this.dispatchEvent(new CustomEvent("poke",{bubbles:!0,composed:!0}))),l.on("state",d=>this.dispatchEvent(new CustomEvent("statechange",{detail:d,bubbles:!0,composed:!0}))),l.on("ready",()=>this.dispatchEvent(new CustomEvent("ready",{bubbles:!0,composed:!0}))),this.instance=l;let p=this.getAttribute("status");p&&Ae(l,p)}}c(r,"observedAttributes",Zt),customElements.define(e,r)}var ht={id:"mochi",name:"Mochi",tagline:"Translucent jelly that squashes and splashes, with a propeller sprout",accent:"#1fae8a",frame:{target:.56,radius:.8},bound:{y:.5,radius:.82},motion:{hop:.17,squash:1.9,snap:.9,talkSquash:1.3},materials:{jelly:{color:"#3fcf9f",f0:.06,spec:1.6,shininess:140,rim:.7,sss:.55,sssColor:"#9effd9",gloss:.9},bead:{color:"#120d18",f0:.06,spec:2.2,shininess:400,rim:.2,gloss:1},leaf:{color:"#5bbf3a",f0:.04,spec:.7,shininess:50,rim:.6,sss:.25,sssColor:"#c8ff7a"}},bones:[{name:"body",pivot:[0,0,0],drive:{rx:[["pitch",-.35]],ry:[["yaw",.55]],rz:[["roll",.6]]}},{name:"sprout",parent:"body",pivot:[0,.83,-.02],jiggle:{axis:[0,1,0],length:.16,freq:2.2,damping:.09}}],parts:[{bone:"body",shape:"sphere",at:[0,.41,0],radius:.42,material:"jelly"},{bone:"body",shape:"ellipsoid",at:[0,.17,0],radii:[.5,.17,.47],blend:.24,material:"jelly"},{bone:"body",shape:"roundCone",from:[0,.62,0],to:[0,.83,-.02],r1:.17,r2:.035,blend:.22,material:"jelly"},{bone:"sprout",shape:"capsule",from:[0,-.02,0],to:[0,.09,0],radius:.014,material:"leaf"},{bone:"sprout",shape:"ellipsoid",at:[-.065,.11,0],rot:[0,.3,.5],radii:[.075,.018,.042],blend:.015,material:"leaf"},{bone:"sprout",shape:"ellipsoid",at:[.07,.12,0],rot:[0,-.3,-.45],radii:[.08,.018,.045],blend:.015,material:"leaf"}],paints:[{bone:"body",on:["jelly"],kind:"sphere",at:[-.25,.32,.31],radius:.07,color:"#ff8fa8",soft:.6,opacity:.8},{bone:"body",on:["jelly"],kind:"sphere",at:[.25,.32,.31],radius:.07,color:"#ff8fa8",soft:.6,opacity:.8}],eyes:{kind:"bead",bone:"body",at:[[-.14,.43,.385],[.14,.43,.385]],radii:[.045,.066,.03],material:"bead"},face:{kind:"mouth",bone:"body",on:["jelly"],at:[0,.32,.4],width:.065,color:"#173528",tongue:"#ff7d97"},anchors:{top:{bone:"body",at:[.16,.86,.1]},mouth:{bone:"body",at:[0,.32,.42]},ear:{bone:"body",at:[-.42,.45,0]},feet:{bone:"root",at:[0,.05,.25]}},acting:{idle:{sprout:{rz:[0,.1,.6,0]}},thinking:{sprout:{rx:-.15,ry:[0,0,0,0,7]}},listening:{sprout:{rx:-.4,rz:.15}},speaking:{sprout:{rz:[0,.2,2.4,0]}},sleeping:{sprout:{rx:.85,rz:.35}},working:{sprout:{ry:[0,0,0,0,3]}},error:{sprout:{rx:.45,rz:[.3,.15,12,0]}},surprised:{sprout:{rx:-.3}},celebrating:{sprout:{ry:[0,0,0,0,18]}},sad:{sprout:{rx:1.1,rz:.5}},happy:{sprout:{ry:[0,0,0,0,16]}}},fx:{replace:["land"],land:[{glyph:"drop",anchor:"feet",rate:7,spread:.18,velocity:[0,.65,.05],jitter:.7,gravity:3.2,life:[.45,.6],size:[.035,.022],color:"#55d6ad",align:!0}],"enter:happy":[{glyph:"drop",anchor:"top",rate:5,velocity:[0,.7,.05],jitter:.9,gravity:3,life:[.5,.7],size:[.035,.02],color:"#6fe3bd",align:!0}]}};var ft={id:"pip",name:"Pip",tagline:"Sings with a real beak, snaps its head like a bird, flaps",accent:"#e8892a",frame:{target:.66,radius:.86},bound:{y:.62,radius:.92},motion:{hop:.13,squash:1.1,snap:1.25,snapLook:1,talkSquash:.5},materials:{feather:{color:"#f4a63c",f0:.03,spec:.22,shininess:14,rim:.9,sheen:.55},wing:{color:"#d8692a",shadeOf:"feather",f0:.03,spec:.25,shininess:16,rim:.8,sheen:.5},beak:{color:"#ff7a45",f0:.05,spec:.9,shininess:70,rim:.4,gloss:.6},feet:{color:"#e9683b",f0:.04,spec:.6,shininess:40,rim:.3},mouth:{color:"#6b1a26",f0:.04,spec:.6,shininess:40,rim:0},tongue:{color:"#ff7f91",f0:.05,spec:1,shininess:60,rim:.2,gloss:.6}},bones:[{name:"body",pivot:[0,0,0],drive:{rz:[["roll",.3]],rx:[["pitch",-.12]]}},{name:"head",parent:"body",pivot:[0,.62,0],drive:{rx:[["pitch",-1]],ry:[["yaw",.9]],rz:[["roll",.8]]}},{name:"beak",parent:"head",pivot:[0,.14,.33],drive:{rx:[["talk",-.24]]}},{name:"jaw",parent:"head",pivot:[0,.14,.33],drive:{rx:[["talk",.8]]}},{name:"tuft",parent:"head",pivot:[0,.5,.04],rest:{rx:.25},jiggle:{axis:[0,1,0],length:.14,freq:3,damping:.14}},{name:"wingL",parent:"body",pivot:[-.38,.6,-.02],drive:{rz:[["flap",-1.5]]},wave:{rz:[.04,.8,0]},jiggle:{axis:[0,-1,0],length:.3,freq:3.2,damping:.3,maxAngle:.5}},{name:"wingR",parent:"body",pivot:[.38,.6,-.02],drive:{rz:[["flap",1.5]]},wave:{rz:[-.04,.8,1.1]},jiggle:{axis:[0,-1,0],length:.3,freq:3.2,damping:.3,maxAngle:.5}},{name:"tail",parent:"body",pivot:[0,.3,-.36],rest:{rx:-.95},jiggle:{axis:[0,1,0],length:.18,freq:2.6,damping:.18}}],parts:[{bone:"body",shape:"ellipsoid",at:[0,.42,0],radii:[.45,.41,.42],material:"feather"},{bone:"head",shape:"sphere",at:[0,.18,.03],radius:.35,blend:.18,material:"feather"},{bone:"head",shape:"ellipsoid",at:[0,.14,.37],radii:[.05,.03,.035],material:"mouth"},{bone:"beak",shape:"ellipsoid",at:[0,0,.06],rot:[.12,0,0],radii:[.076,.056,.1],clip:{normal:[0,-1,0]},material:"beak"},{bone:"beak",shape:"ellipsoid",at:[0,0,.06],rot:[.12,0,0],radii:[.064,.048,.088],clip:{normal:[0,-1,0],offset:.003},material:"mouth"},{bone:"jaw",shape:"ellipsoid",at:[0,0,.045],radii:[.064,.04,.08],clip:{normal:[0,1,0]},material:"beak"},{bone:"jaw",shape:"ellipsoid",at:[0,0,.045],radii:[.053,.032,.068],clip:{normal:[0,1,0],offset:.003},material:"mouth"},{bone:"jaw",shape:"ellipsoid",at:[0,.002,.04],radii:[.034,.01,.042],material:"tongue"},{bone:"tuft",shape:"roundCone",from:[0,-.04,0],to:[.015,.12,.03],r1:.045,r2:.01,blend:.03,material:"feather"},{bone:"tuft",shape:"roundCone",from:[0,-.04,-.02],to:[-.05,.08,-.05],r1:.035,r2:.008,blend:.03,material:"feather"},{bone:"tuft",shape:"roundCone",from:[0,-.04,-.02],to:[.06,.07,-.04],r1:.03,r2:.008,blend:.03,material:"feather"},{bone:"wingL",shape:"ellipsoid",at:[-.02,-.17,0],rot:[0,0,-.18],radii:[.08,.23,.2],blend:.02,material:"wing"},{bone:"wingR",shape:"ellipsoid",at:[.02,-.17,0],rot:[0,0,.18],radii:[.08,.23,.2],blend:.02,material:"wing"},{bone:"tail",shape:"ellipsoid",at:[0,.1,0],radii:[.14,.12,.035],blend:.04,material:"wing"},{bone:"root",shape:"capsule",from:[-.15,.03,.12],to:[-.2,.025,.25],radius:.026,material:"feet"},{bone:"root",shape:"capsule",from:[-.15,.03,.12],to:[-.12,.025,.26],radius:.026,material:"feet"},{bone:"root",shape:"capsule",from:[-.15,.03,.12],to:[-.15,.06,.02],radius:.03,blend:.02,material:"feet"},{bone:"root",shape:"capsule",from:[.15,.03,.12],to:[.2,.025,.25],radius:.026,material:"feet"},{bone:"root",shape:"capsule",from:[.15,.03,.12],to:[.12,.025,.26],radius:.026,material:"feet"},{bone:"root",shape:"capsule",from:[.15,.03,.12],to:[.15,.06,.02],radius:.03,blend:.02,material:"feet"}],paints:[{bone:"body",on:["feather"],kind:"ellipse",at:[0,.3,0],radii:[.29,.28],color:"#fde7c0",soft:.07},{bone:"head",on:["feather"],kind:"sphere",at:[-.22,.08,.27],radius:.075,color:"#ff8c8c",soft:.6,opacity:.75},{bone:"head",on:["feather"],kind:"sphere",at:[.22,.08,.27],radius:.075,color:"#ff8c8c",soft:.6,opacity:.75}],eyes:{kind:"ball",bone:"head",at:[[-.14,.24,.3],[.14,.24,.3]],radius:.078,iris:"#4a2a12",irisSize:.72,pupilSize:.42,lid:"feather"},anchors:{top:{bone:"head",at:[.14,.5,.1]},mouth:{bone:"head",at:[0,.13,.47]},ear:{bone:"head",at:[-.32,.22,0]},feet:{bone:"root",at:[0,.02,.12]},chest:{bone:"body",at:[0,.45,.32]}},acting:{idle:{tail:{rx:[0,.14,1.3,0]}},thinking:{wingR:{rz:1.05,rx:-.95,ry:-.35},tuft:{rx:.25},tail:{rx:[0,.08,.5,0]}},listening:{wingL:{rz:-1.1,rx:-.55},tuft:{rx:-.4},head:{rz:.12}},speaking:{head:{rx:[-.14,.05,1.1,0]},wingL:{rz:[-.18,.14,2.3,0]},wingR:{rz:[.18,.14,2.3,1.2]},tail:{rx:[0,.22,2.3,.5]}},sleeping:{wingL:{ry:.5,rz:.12},wingR:{ry:-.5,rz:-.12},tuft:{rx:.75}},working:{wingL:{rz:[-.4,.18,6,0],rx:-.6},wingR:{rz:[.4,.18,6,Math.PI],rx:-.6},head:{rx:[.1,.07,5.2,0]}},error:{wingL:{rz:[-1,.1,12,0]},wingR:{rz:[1,.1,12,1]},tuft:{rx:-.5},tail:{rx:-.45}},surprised:{wingL:{rz:-1.7},wingR:{rz:1.7},tuft:{rx:-.6},tail:{rx:-.5}},celebrating:{wingL:{rz:[-1.4,.5,9,0]},wingR:{rz:[1.4,.5,9,0]},tail:{rx:[0,.3,6,0]},tuft:{rx:[0,.25,6,0]}},sad:{wingL:{rz:.25},wingR:{rz:-.25},tuft:{rx:.9},tail:{rx:.5}},happy:{wingL:{rz:[-.9,.75,7,0]},wingR:{rz:[.9,.75,7,0]},tail:{rx:[0,.3,5,0]},tuft:{rx:[0,.2,5,0]}}},fx:{replace:["syllable"],syllable:[{glyph:"note",anchor:"mouth",rate:1,offset:[.12,-.03,.02],velocity:[.2,.13,.05],jitter:.06,wobble:.07,life:[1.1,1.5],size:[.045,.075],rotation:-.15,color:"#f08a3c"}],happy:[{glyph:"note",anchor:"mouth",rate:1.6,velocity:[0,.24,.05],jitter:.25,wobble:.07,life:[1,1.3],size:[.04,.07],rotation:.15,color:"#e8664a"}],"enter:happy":[{glyph:"feather",anchor:"chest",rate:4,spread:.12,velocity:[0,.18,.12],jitter:.45,gravity:.12,drag:1.4,wobble:.14,life:[1.8,2.4],size:[.05,.05],spin:1.6,color:"#f6b04a"}]}};var dt={id:"cap",name:"Cap",tagline:"A little toadstool with a glossy red cap that wobbles when it walks",accent:"#e0393e",frame:{target:.4,radius:.59},bound:{y:.39,radius:.5},motion:{hop:.12,squash:1.2,snap:1,talkSquash:.5},materials:{cap:{color:"#e53935",f0:.06,spec:1.5,shininess:120,rim:.6,gloss:.75,sss:.15,sssColor:"#ff8a80"},gills:{color:"#efe2cf",f0:.02,spec:.2,shininess:10,rim:.3},stem:{color:"#fbf3e4",f0:.03,spec:.5,shininess:30,rim:.6,sss:.3,sssColor:"#fff8ec"},bead:{color:"#1a1414",f0:.06,spec:2.2,shininess:400,rim:.2,gloss:1}},bones:[{name:"body",pivot:[0,0,0],drive:{rx:[["pitch",-.3]],ry:[["yaw",.5]],rz:[["roll",.4]]}},{name:"cap",parent:"body",pivot:[0,.42,0],drive:{rx:[["pitch",-.4]],rz:[["roll",.5]]},jiggle:{axis:[0,1,0],length:.2,freq:2.6,damping:.18,maxAngle:.3}}],parts:[{bone:"body",shape:"roundCone",from:[0,.12,0],to:[0,.4,0],r1:.2,r2:.16,clip:{normal:[0,-1,0]},material:"stem"},{bone:"cap",shape:"ellipsoid",at:[0,.06,0],radii:[.42,.28,.42],clip:{normal:[0,-1,0],offset:.02},material:"cap"},{bone:"cap",shape:"ellipsoid",at:[0,.05,0],radii:[.4,.04,.4],blend:.03,material:"gills"}],paints:[...[[0,.33,.05,.08],[-.22,.24,.2,.07],[.24,.22,.2,.065],[-.08,.2,.33,.055],[.12,.3,-.18,.07],[-.341,.196,-.136,.06],[.38,.173,-.058,.05]].map(([t,e,a,r])=>({bone:"cap",on:["cap"],kind:"sphere",at:[t,e,a],radius:r,color:"#fff8ee",soft:.12})),{bone:"body",on:["stem"],kind:"sphere",at:[-.13,.22,.14],radius:.045,color:"#ff9eb0",soft:.6,opacity:.8},{bone:"body",on:["stem"],kind:"sphere",at:[.13,.22,.14],radius:.045,color:"#ff9eb0",soft:.6,opacity:.8}],eyes:{kind:"bead",bone:"body",at:[[-.07,.29,.165],[.07,.29,.165]],radii:[.028,.042,.018],material:"bead"},face:{kind:"mouth",bone:"body",on:["stem"],at:[0,.21,.19],width:.04,color:"#4a2a22",tongue:"#ff7d97"},anchors:{top:{bone:"cap",at:[.1,.38,0]},mouth:{bone:"body",at:[0,.21,.21]},ear:{bone:"body",at:[-.2,.3,0]},feet:{bone:"root",at:[0,.02,.15]}},acting:{thinking:{cap:{rz:.15}},sleeping:{cap:{rx:.2,rz:.15}},error:{cap:{rz:[0,.12,9,0]}},surprised:{cap:{rx:-.15}},sad:{cap:{rx:.3}},celebrating:{cap:{rz:[0,.15,4,0]}}},fx:{land:[{glyph:"mote",anchor:"top",rate:6,spread:.2,velocity:[0,.2,0],jitter:.2,wobble:.08,life:[1,1.5],size:[.025,.01],color:"#ffe8a3",glow:!0}]}};var mt={id:"drift",name:"Drift",tagline:"A sleepy blue cloud that floats along to the music in its headphones",accent:"#4f7cff",frame:{target:.63,radius:.84},bound:{y:.6,radius:.69},motion:{float:.18,hop:.1,squash:1.3,snap:.75,talkSquash:.8},materials:{cloud:{color:"#9db8ff",f0:.03,spec:.35,shininess:20,rim:1.1,sss:.55,sssColor:"#dbe6ff",sheen:.3},band:{color:"#20253a",f0:.06,spec:1.4,shininess:120,rim:.4,gloss:.7},cup:{color:"#4f7cff",f0:.08,spec:1.6,shininess:160,rim:.5,gloss:.8},cushion:{color:"#2a2f45",f0:.03,spec:.3,shininess:20,rim:.3,sheen:.6}},bones:[{name:"body",pivot:[0,0,0],drive:{rx:[["pitch",-.4]],ry:[["yaw",.6]],rz:[["roll",.7]]},wave:{rz:[.04,.35,0]}},{name:"phones",parent:"body",pivot:[0,.55,0],wave:{rz:[.03,1.1,0]}}],parts:[{bone:"body",shape:"sphere",at:[0,.52,0],radius:.32,material:"cloud"},{bone:"body",shape:"sphere",at:[-.3,.42,0],radius:.22,blend:.12,material:"cloud"},{bone:"body",shape:"sphere",at:[.31,.43,0],radius:.23,blend:.12,material:"cloud"},{bone:"body",shape:"sphere",at:[-.14,.72,-.03],radius:.2,blend:.12,material:"cloud"},{bone:"body",shape:"sphere",at:[.16,.74,-.04],radius:.22,blend:.12,material:"cloud"},{bone:"body",shape:"ellipsoid",at:[0,.34,0],radii:[.5,.12,.3],blend:.1,material:"cloud"},{bone:"phones",shape:"capsule",from:[-.47,0,0],to:[-.4,.26,0],radius:.028,material:"band"},{bone:"phones",shape:"capsule",from:[-.4,.26,0],to:[-.18,.42,0],radius:.028,blend:.02,material:"band"},{bone:"phones",shape:"capsule",from:[-.18,.42,0],to:[.18,.42,0],radius:.028,blend:.02,material:"band"},{bone:"phones",shape:"capsule",from:[.18,.42,0],to:[.4,.26,0],radius:.028,blend:.02,material:"band"},{bone:"phones",shape:"capsule",from:[.4,.26,0],to:[.47,0,0],radius:.028,material:"band"},{bone:"phones",shape:"cylinder",at:[-.5,-.04,0],rot:[0,0,Math.PI/2],radius:.12,half:.05,round:.025,material:"cup"},{bone:"phones",shape:"cylinder",at:[.5,-.04,0],rot:[0,0,Math.PI/2],radius:.12,half:.05,round:.025,material:"cup"},{bone:"phones",shape:"cylinder",at:[-.44,-.04,0],rot:[0,0,Math.PI/2],radius:.1,half:.025,round:.02,material:"cushion"},{bone:"phones",shape:"cylinder",at:[.44,-.04,0],rot:[0,0,Math.PI/2],radius:.1,half:.025,round:.02,material:"cushion"}],paints:[{bone:"body",on:["cloud"],kind:"sphere",at:[-.2,.46,.27],radius:.06,color:"#ff9ec4",soft:.6,opacity:.75},{bone:"body",on:["cloud"],kind:"sphere",at:[.2,.46,.27],radius:.06,color:"#ff9ec4",soft:.6,opacity:.75}],eyes:{kind:"ball",bone:"body",at:[[-.11,.56,.27],[.11,.56,.27]],radius:.05,iris:"#1d2550",irisSize:.8,pupilSize:.5,lid:"cloud"},face:{kind:"mouth",bone:"body",on:["cloud"],at:[0,.45,.31],width:.06,color:"#24305e",tongue:"#ff8fae"},anchors:{top:{bone:"body",at:[.18,.98,.05]},mouth:{bone:"body",at:[0,.45,.33]},ear:{bone:"phones",at:[-.56,-.04,0]},center:{bone:"body",at:[0,.5,0]}},acting:{idle:{phones:{rz:[0,.04,1.6,0]}},thinking:{phones:{rz:.12},body:{rz:.06}},listening:{phones:{rz:-.12}},speaking:{phones:{rz:[0,.05,2.2,0]}},sleeping:{phones:{rz:.18},body:{rz:.1}},working:{phones:{rz:[0,.06,3.2,0]}},celebrating:{phones:{rz:[0,.12,3,0]}},sad:{phones:{rz:-.1},body:{rx:.1}}},fx:{idle:[{glyph:"note",anchor:"ear",rate:.6,velocity:[-.12,.25,.04],jitter:.08,wobble:.05,life:[1.4,1.8],size:[.05,.03],color:"#4f7cff"}],sleeping:[{glyph:"cloud",anchor:"top",rate:.5,velocity:[.05,.12,0],jitter:.04,life:[2,2.5],size:[.04,.08],color:"#dbe6ff"}]}};var ut={id:"latte",name:"Latte",tagline:"A cheerful coffee cup with latte-art foam and a curl of steam for hair",accent:"#b7794b",frame:{target:.43,radius:.68},bound:{y:.41,radius:.57},motion:{hop:.1,squash:.7,snap:1,talkSquash:.4},materials:{cup:{color:"#f4efe6",f0:.06,spec:1.6,shininess:140,rim:.6,gloss:.85},band:{color:"#c9854f",f0:.05,spec:1,shininess:80,rim:.5,gloss:.6},coffee:{color:"#6b3f22",f0:.04,spec:1.2,shininess:90,rim:.3,gloss:.7},foam:{color:"#f2dcc0",f0:.03,spec:.4,shininess:20,rim:.4,sss:.3,sssColor:"#fff3e2"},steam:{color:"#ffffff",f0:.02,spec:.2,shininess:10,rim:1.4,sss:.7,sssColor:"#ffffff",emit:"#ffffff",emitStrength:.08},bead:{color:"#2a1a10",f0:.06,spec:2.2,shininess:400,rim:.2,gloss:1}},bones:[{name:"body",pivot:[0,-.08,0],drive:{rx:[["pitch",-.3]],ry:[["yaw",.6]],rz:[["roll",.5]]},wave:{rz:[.02,.5,0]}},{name:"handle",parent:"body",pivot:[.31,.36,0],drive:{rz:[["flap",.4]]}},{name:"steam",parent:"body",pivot:[0,.58,0],wave:{rz:[.12,.6,0]},jiggle:{axis:[0,1,0],length:.2,freq:1.6,damping:.12,maxAngle:.6}}],parts:[{bone:"body",shape:"cylinder",at:[0,.33,0],radius:.3,half:.25,round:.05,material:"cup"},{bone:"body",shape:"cylinder",at:[0,.64,0],radius:.25,half:.1,round:.02,op:"sub",blend:.015,material:"cup"},{bone:"body",shape:"cylinder",at:[0,.55,0],radius:.255,half:.012,round:.008,material:"coffee"},{bone:"body",shape:"ellipsoid",at:[0,.562,0],radii:[.2,.022,.2],material:"foam"},{bone:"body",shape:"cylinder",at:[0,.2,0],radius:.305,half:.05,round:.012,material:"band"},{bone:"handle",shape:"frame",at:[.07,-.02,0],half:[.08,.1],corner:.08,width:.025,depth:.03,rot:[Math.PI/2,0,0],material:"cup"},{bone:"steam",shape:"capsule",from:[0,0,0],to:[-.05,.12,0],radius:.045,material:"steam"},{bone:"steam",shape:"capsule",from:[-.05,.12,0],to:[.03,.22,0],radius:.035,blend:.04,material:"steam"},{bone:"steam",shape:"capsule",from:[.03,.22,0],to:[-.01,.3,0],radius:.022,blend:.03,material:"steam"}],paints:[{bone:"body",on:["foam"],kind:"sphere",at:[-.035,.584,.02],radius:.05,color:"#b98257",soft:.25},{bone:"body",on:["foam"],kind:"sphere",at:[.035,.584,.02],radius:.05,color:"#b98257",soft:.25},{bone:"body",on:["foam"],kind:"sphere",at:[0,.584,.08],radius:.035,color:"#b98257",soft:.3},{bone:"body",on:["cup"],kind:"sphere",at:[-.19,.34,.24],radius:.05,color:"#ffa4a4",soft:.6,opacity:.7},{bone:"body",on:["cup"],kind:"sphere",at:[.19,.34,.24],radius:.05,color:"#ffa4a4",soft:.6,opacity:.7}],eyes:{kind:"bead",bone:"body",at:[[-.1,.42,.3],[.1,.42,.3]],radii:[.032,.048,.02],material:"bead"},face:{kind:"mouth",bone:"body",on:["cup"],at:[0,.33,.305],width:.05,color:"#4a2a18",tongue:"#ff8a8a"},anchors:{top:{bone:"steam",at:[0,.34,0]},mouth:{bone:"body",at:[0,.33,.32]},ear:{bone:"body",at:[-.32,.45,0]},feet:{bone:"root",at:[0,.02,.2]}},acting:{thinking:{steam:{rz:.4}},listening:{steam:{rz:-.3}},speaking:{handle:{rz:[.1,.15,1.4,0]}},sleeping:{steam:{rz:.9,rx:.3}},working:{steam:{ry:[0,0,0,0,6]}},error:{steam:{rz:[0,.4,9,0]}},surprised:{steam:{rx:-.3}},celebrating:{steam:{ry:[0,0,0,0,12]}},sad:{steam:{rz:1.1,rx:.5}}},fx:{ambient:[{glyph:"puff",anchor:"top",rate:.8,velocity:[0,.15,0],jitter:.04,wobble:.06,life:[1.2,1.6],size:[.03,.07],color:"#ffffff"}]}};function bt(t){let e=t<0?"L":"R";return[{name:`shoulder${e}`,parent:"body",pivot:[.385*t,.47,.02],drive:{rz:[["flap",.5*t]]}},{name:`fore${e}`,parent:`shoulder${e}`,pivot:[0,-.17,0],jiggle:{axis:[0,-1,0],length:.16,freq:3.2,damping:.35,maxAngle:.3}}]}function gt(t){let e=t<0?"L":"R";return[{bone:`shoulder${e}`,shape:"sphere",radius:.074,material:"trim"},{bone:`shoulder${e}`,shape:"capsule",from:[0,-.02,0],to:[0,-.15,0],radius:.058,material:"shell"},{bone:`fore${e}`,shape:"sphere",radius:.052,material:"trim"},{bone:`fore${e}`,shape:"capsule",from:[0,-.02,0],to:[0,-.12,0],radius:.052,material:"shell"},{bone:`fore${e}`,shape:"sphere",at:[0,-.175,0],radius:.066,material:"trim"},{bone:`fore${e}`,shape:"sphere",op:"sub",blend:.012,at:[0,-.235,.012],radius:.036,material:"trim"}]}function vt(t){let e=t<0?"L":"R";return[{bone:`ear${e}`,shape:"cylinder",rot:[0,0,1.5708],radius:.112,half:.03,round:.018,material:"trim"},{bone:`ear${e}`,shape:"cylinder",at:[.045*t,0,0],rot:[0,0,1.5708],radius:.058,half:.035,round:.018,material:"trim"},{bone:`ear${e}`,shape:"sphere",at:[.035*t,.078,0],radius:.02,material:"metal"},{bone:`ear${e}`,shape:"sphere",at:[.035*t,-.078,0],radius:.02,material:"metal"}]}var xt={id:"volt",name:"Volt",tagline:"LED face, claw hands, gear ears, a sprung antenna",accent:"#3b63d9",frame:{target:.86,radius:1.02},bound:{y:.86,radius:1.12},motion:{hop:.16,squash:1,snap:1},glowPool:.35,materials:{shell:{color:"#2f56c4",f0:.05,spec:.7,shininess:70,rim:.55,gloss:.55},trim:{color:"#c3cce3",f0:.07,spec:.8,shininess:90,metal:.25,rim:.4,gloss:.5},metal:{color:"#8f98ae",f0:.45,spec:1,shininess:120,metal:.85,rim:.3,gloss:.7},rubber:{color:"#151a28",f0:.03,spec:.15,shininess:12,rim:.2},screen:{color:"#03060c",f0:.045,spec:1.6,shininess:260,rim:.1,gloss:1},bulb:{color:"#f2f5ff",f0:.04,spec:.6,shininess:40,rim:.3,glows:!0,emitStrength:1.4,sss:.4,sssColor:"#ffffff"},lamp:{color:"#e9eeff",f0:.05,spec:1,shininess:80,glows:!0,emitStrength:1.1,gloss:.9},ring:{color:"#d8e4ff",f0:.04,spec:.4,shininess:30,glows:!0,emitStrength:1.6}},bones:[{name:"body",pivot:[0,0,0],drive:{ry:[["yaw",.2]],rz:[["roll",.25]]}},{name:"head",parent:"body",pivot:[0,.64,0],drive:{rx:[["pitch",-1]],ry:[["yaw",.8]],rz:[["roll",.75]]}},{name:"antenna",parent:"head",pivot:[0,.755,0],jiggle:{axis:[0,1,0],length:.26,freq:2.3,damping:.11}},{name:"earL",parent:"head",pivot:[-.585,.37,0]},{name:"earR",parent:"head",pivot:[.585,.37,0]},...bt(-1),...bt(1)],parts:[{bone:"body",shape:"roundBox",at:[0,.32,0],half:[.35,.27,.28],round:.22,material:"shell"},{bone:"body",shape:"roundBox",at:[0,.38,.27],half:[.15,.08,.03],round:.06,material:"rubber"},{bone:"body",shape:"sphere",at:[0,.38,.285],radius:.04,material:"lamp"},{bone:"body",shape:"plate",op:"sub",blend:.006,at:[0,.225,.3],half:[.075,.009],corner:.009,depth:.03,material:"shell"},{bone:"body",shape:"plate",op:"sub",blend:.006,at:[0,.19,.295],half:[.075,.009],corner:.009,depth:.03,material:"shell"},{bone:"body",shape:"plate",op:"sub",blend:.006,at:[0,.155,.27],half:[.06,.009],corner:.009,depth:.03,material:"shell"},{bone:"body",shape:"roundBox",at:[-.17,.035,.05],half:[.11,.035,.14],round:.035,material:"trim"},{bone:"body",shape:"roundBox",at:[.17,.035,.05],half:[.11,.035,.14],round:.035,material:"trim"},{bone:"body",shape:"cylinder",at:[0,.62,0],radius:.075,half:.06,round:.02,material:"metal"},{bone:"head",shape:"roundBox",at:[0,.37,0],half:[.56,.37,.35],round:.17,material:"shell"},{bone:"head",shape:"roundBox",op:"sub",blend:.035,at:[0,.37,.41],half:[.45,.28,.1],round:.12,material:"shell"},{bone:"head",shape:"plate",at:[0,.37,.31],half:[.45,.28],corner:.12,depth:.012,material:"screen"},{bone:"head",shape:"cylinder",at:[-.555,.37,0],rot:[0,0,1.5708],radius:.122,half:.012,round:.006,material:"ring"},{bone:"head",shape:"cylinder",at:[.555,.37,0],rot:[0,0,1.5708],radius:.122,half:.012,round:.006,material:"ring"},...vt(-1),...vt(1),{bone:"head",shape:"cylinder",at:[0,.745,0],radius:.065,half:.025,round:.012,material:"trim"},{bone:"antenna",shape:"capsule",from:[0,0,0],to:[0,.2,0],radius:.016,material:"metal"},{bone:"antenna",shape:"sphere",at:[0,.25,0],radius:.055,material:"bulb"},...gt(-1),...gt(1)],face:{kind:"screen",bone:"head",material:"screen",center:[0,.37],half:[.44,.27],corner:.11,cell:.034,color:"#c4ecff"},anchors:{top:{bone:"head",at:[.3,.78,.1]},mouth:{bone:"head",at:[0,.22,.34]},ear:{bone:"head",at:[-.66,.37,0]},feet:{bone:"root",at:[0,.02,.06]},antenna:{bone:"antenna",at:[0,.25,0]}},acting:{idle:{shoulderL:{rz:[-.08,.04,.45,0],rx:[0,.06,.35,1]},shoulderR:{rz:[.08,.04,.45,1.6],rx:[0,.06,.35,2.4]},foreL:{rx:-.25},foreR:{rx:-.25}},thinking:{shoulderR:{rx:-1.5,ry:-.8,rz:-.1},foreR:{rx:[-.95,.1,1.8,0]},shoulderL:{rx:-1,ry:.8,rz:-.3},foreL:{rx:-.8},earL:{rx:[0,0,0,0,5]},earR:{rx:[0,0,0,0,-5]}},listening:{shoulderL:{rx:.1,ry:.3,rz:-2.8},foreL:{rx:-.6},shoulderR:{rz:.14,rx:.05},foreR:{rx:-.3},earL:{rx:[.3,.15,.8,0]}},speaking:{shoulderL:{rx:[-.55,.32,.72,0],rz:[-.28,.12,.5,0]},foreL:{rx:[-.85,.38,1.44,.6]},shoulderR:{rx:[-.45,.32,.72,2.2],rz:[.28,.12,.5,1]},foreR:{rx:[-.95,.38,1.44,2.8]},earL:{rx:[0,0,0,0,1.4]},earR:{rx:[0,0,0,0,-1.4]}},sleeping:{shoulderL:{rz:-.03,rx:-.3},shoulderR:{rz:.03,rx:-.3},foreL:{rx:-.4},foreR:{rx:-.4}},working:{shoulderL:{rx:-.85,rz:-.12},shoulderR:{rx:-.85,rz:.12},foreL:{rx:[-.95,.2,6,0]},foreR:{rx:[-.95,.2,6,Math.PI]},earL:{rx:[0,0,0,0,3]},earR:{rx:[0,0,0,0,-3]}},error:{shoulderL:{rz:[-.95,.1,11,0],rx:-.2},shoulderR:{rz:[.95,.1,11,1],rx:-.2},foreL:{rx:-1.1},foreR:{rx:-1.1}},surprised:{shoulderL:{rz:-1.55,rx:-.3},shoulderR:{rz:1.55,rx:-.3},foreL:{rx:-.35},foreR:{rx:-.35}},celebrating:{shoulderL:{rz:[-2.55,.28,4,0]},shoulderR:{rz:[2.55,.28,4,Math.PI]},foreL:{rz:[.2,.4,8,0]},foreR:{rz:[-.2,.4,8,Math.PI]},earL:{rx:[0,0,0,0,12]},earR:{rx:[0,0,0,0,-12]}},sad:{shoulderL:{rz:.04,rx:.22},shoulderR:{rz:-.04,rx:.22},foreL:{rx:-.05},foreR:{rx:-.05}},happy:{shoulderL:{rz:[-2.5,.22,2.2,0]},foreL:{rz:[.1,.5,4.2,0]},shoulderR:{rz:[2.5,.22,2.2,1.5]},foreR:{rz:[-.1,.5,4.2,2]},earL:{rx:[0,0,0,0,10]},earR:{rx:[0,0,0,0,-10]}}},fx:{replace:["syllable"],syllable:[{glyph:"arc",anchor:"mouth",rate:2,offset:[.5,.1,-.1],mirror:!0,velocity:[.26,.02,.02],jitter:.02,life:[.55,.7],size:[.04,.1],rotation:0,color:"#6aaee6"}],thinking:[{glyph:"ring",anchor:"antenna",rate:1.3,velocity:[0,.02,0],life:[.9,1.1],size:[.03,.17],color:"#ffb347",glow:!0}],listening:[{glyph:"ring",anchor:"antenna",rate:1.1,velocity:[0,0,0],life:[1,1.2],size:[.2,.03],color:"#62e39a",glow:!0}],land:[{glyph:"spark",anchor:"feet",rate:6,spread:.12,velocity:[0,.6,0],jitter:1.1,gravity:3,life:[.25,.42],size:[.035,.02],color:"#ffd27a",glow:!0,align:!0}],"enter:happy":[{glyph:"spark",anchor:"antenna",rate:8,velocity:[0,.5,0],jitter:1.4,gravity:2,life:[.3,.5],size:[.04,.02],color:"#ffe08a",glow:!0,align:!0}]}};var yt={id:"pebble",name:"Pebble",tagline:"A penguin chick in a knitted scarf: satin coat, waddling walk, flippers that flap when it is happy",accent:"#3d5a9e",frame:{target:.56,radius:.76},bound:{y:.52,radius:.74},motion:{hop:.12,squash:1.2,snap:1.05,talkSquash:.45},materials:{coat:{color:"#27324f",f0:.04,spec:.7,shininess:46,rim:1,sheen:.55,gloss:.35,surface:{kind:"fur",scale:130,strength:.28,bone:"head"}},bodyCoat:{color:"#27324f",shadeOf:"coat",f0:.04,spec:.7,shininess:46,rim:1,sheen:.55,gloss:.35,surface:{kind:"fur",scale:130,strength:.28}},flipper:{color:"#222b45",shadeOf:"coat",f0:.04,spec:.8,shininess:50,rim:.9,sheen:.5,gloss:.4},beak:{color:"#ffa53d",f0:.05,spec:1,shininess:80,rim:.4,gloss:.6},mouth:{color:"#5d1a22",f0:.04,spec:.5,shininess:30,rim:0},feet:{color:"#ff9b3d",f0:.04,spec:.7,shininess:50,rim:.35,gloss:.4,sss:.25,sssColor:"#ffc68a"},knit:{color:"#e8433f",f0:.02,spec:.15,shininess:10,rim:.7,sheen:.7,surface:{kind:"scales",scale:42,strength:.75,color:"#a8242a"}},knitStripe:{color:"#fff2e6",f0:.02,spec:.15,shininess:10,rim:.6,sheen:.7}},bones:[{name:"body",pivot:[0,0,0],drive:{ry:[["yaw",.2]],rz:[["roll",.35]]},wave:{rz:[.035,.9,0]}},{name:"head",parent:"body",pivot:[0,.6,.01],drive:{rx:[["pitch",-1]],ry:[["yaw",.8]],rz:[["roll",.7]]}},{name:"beak",parent:"head",pivot:[0,.12,.27],drive:{rx:[["talk",-.22]]}},{name:"jaw",parent:"head",pivot:[0,.12,.27],drive:{rx:[["talk",.75]]}},{name:"tuft",parent:"head",pivot:[0,.42,.02],rest:{rx:-.2},jiggle:{axis:[0,1,0],length:.1,freq:3.4,damping:.15}},{name:"flipperL",parent:"body",pivot:[-.3,.5,0],rest:{rz:-.2},drive:{rz:[["flap",-1.4]]},jiggle:{axis:[0,-1,0],length:.26,freq:3.4,damping:.3,maxAngle:.45}},{name:"flipperR",parent:"body",pivot:[.3,.5,0],rest:{rz:.2},drive:{rz:[["flap",1.4]]},jiggle:{axis:[0,-1,0],length:.26,freq:3.4,damping:.3,maxAngle:.45}},{name:"scarf",parent:"body",pivot:[.13,.56,.25],rest:{rz:.12,rx:-.15},jiggle:{axis:[0,-1,0],length:.2,freq:2.4,damping:.16,maxAngle:.7}},{name:"tail",parent:"body",pivot:[0,.1,-.27],rest:{rx:-1.2},jiggle:{axis:[0,1,0],length:.08,freq:3,damping:.2}}],parts:[{bone:"body",shape:"ellipsoid",at:[0,.34,-.01],radii:[.32,.34,.29],material:"bodyCoat"},{bone:"head",shape:"sphere",at:[0,.16,0],radius:.28,blend:.14,material:"coat"},{bone:"body",shape:"ellipsoid",at:[0,.575,.005],radii:[.3,.078,.28],material:"knit"},{bone:"scarf",shape:"roundBox",at:[0,-.1,.01],half:[.05,.1,.018],round:.016,material:"knit"},{bone:"scarf",shape:"roundBox",at:[0,-.195,.01],half:[.052,.018,.02],round:.012,material:"knitStripe"},{bone:"head",shape:"ellipsoid",at:[0,.12,.29],radii:[.035,.02,.025],material:"mouth"},{bone:"beak",shape:"ellipsoid",at:[0,0,.035],rot:[.15,0,0],radii:[.05,.034,.05],clip:{normal:[0,-1,0]},material:"beak"},{bone:"beak",shape:"ellipsoid",at:[0,0,.035],rot:[.15,0,0],radii:[.041,.028,.042],clip:{normal:[0,-1,0],offset:.003},material:"mouth"},{bone:"jaw",shape:"ellipsoid",at:[0,0,.026],radii:[.043,.025,.044],clip:{normal:[0,1,0]},material:"beak"},{bone:"jaw",shape:"ellipsoid",at:[0,0,.026],radii:[.035,.019,.036],clip:{normal:[0,1,0],offset:.003},material:"mouth"},{bone:"tuft",shape:"roundCone",from:[0,-.03,0],to:[.01,.07,.02],r1:.035,r2:.008,blend:.03,material:"coat"},{bone:"tuft",shape:"roundCone",from:[0,-.03,0],to:[-.04,.05,-.02],r1:.028,r2:.007,blend:.03,material:"coat"},{bone:"flipperL",shape:"ellipsoid",at:[-.02,-.16,.02],rot:[0,0,-.12],radii:[.045,.2,.11],blend:.02,material:"flipper"},{bone:"flipperR",shape:"ellipsoid",at:[.02,-.16,.02],rot:[0,0,.12],radii:[.045,.2,.11],blend:.02,material:"flipper"},{bone:"tail",shape:"ellipsoid",at:[0,.05,0],radii:[.08,.07,.025],blend:.03,material:"bodyCoat"},...[-1,1].flatMap(t=>[{bone:"root",shape:"ellipsoid",at:[t*.13,.03,.17],rot:[0,t*.25,0],radii:[.1,.03,.11],material:"feet"},...[-1,0,1].map(e=>({bone:"root",shape:"sphere",at:[t*.16+e*.055,.03,.26-Math.abs(e)*.02],radius:.034,blend:.03,material:"feet"}))])],paints:[{bone:"body",on:["bodyCoat"],kind:"ellipse",at:[0,.3,.08],radii:[.24,.27],color:"#f8f6f0",soft:.12},{bone:"head",on:["coat"],kind:"sphere",at:[-.1,.13,.22],radius:.14,color:"#f8f6f0",soft:.12},{bone:"head",on:["coat"],kind:"sphere",at:[.1,.13,.22],radius:.14,color:"#f8f6f0",soft:.12},{bone:"head",on:["coat"],kind:"ellipse",at:[0,.02,.1],radii:[.17,.08],color:"#f8f6f0",soft:.2},{bone:"head",on:["coat"],kind:"sphere",at:[-.17,.06,.2],radius:.05,color:"#ff9eb0",soft:.6,opacity:.8},{bone:"head",on:["coat"],kind:"sphere",at:[.17,.06,.2],radius:.05,color:"#ff9eb0",soft:.6,opacity:.8},{bone:"scarf",on:["knit"],kind:"ellipse",at:[0,-.12,0],radii:[.08,.018],color:"#fff2e6",soft:.15}],eyes:{kind:"ball",bone:"head",at:[[-.1,.18,.23],[.1,.18,.23]],radius:.066,iris:"#1d2233",irisSize:.8,pupilSize:.5,lid:"coat"},anchors:{top:{bone:"head",at:[.12,.44,.06]},mouth:{bone:"head",at:[0,.11,.36]},ear:{bone:"head",at:[-.3,.18,0]},feet:{bone:"root",at:[0,.02,.17]},chest:{bone:"body",at:[0,.4,.3]}},acting:{idle:{tail:{rz:[0,.2,.9,0]}},thinking:{flipperR:{rz:1.2,rx:-1.1,ry:-.3},head:{rz:.1}},listening:{flipperL:{rz:-.9,rx:-.3},tuft:{rx:-.35}},speaking:{flipperL:{rz:[-.15,.15,1.8,0]},flipperR:{rz:[.15,.15,1.8,1.5]}},sleeping:{flipperL:{ry:.6,rz:.2},flipperR:{ry:-.6,rz:-.2},tuft:{rx:.5}},working:{flipperL:{rx:[-.7,.15,6,0],rz:.2},flipperR:{rx:[-.7,.15,6,Math.PI],rz:-.2},head:{rx:.12}},error:{flipperL:{rz:[-1.25,.08,13,0]},flipperR:{rz:[1.25,.08,13,1]},tuft:{rx:-.6}},surprised:{flipperL:{rz:-1.6,rx:-.3},flipperR:{rz:1.6,rx:-.3},tuft:{rx:-.7}},celebrating:{flipperL:{rz:[-1.1,.55,8,0]},flipperR:{rz:[1.1,.55,8,0]},tail:{rz:[0,.4,4,0]}},sad:{flipperL:{rz:.18},flipperR:{rz:-.18},tuft:{rx:.8},scarf:{rx:.1}},happy:{flipperL:{rz:[-.8,.6,9,0]},flipperR:{rz:[.8,.6,9,0]},tail:{rz:[0,.35,5,0]}}},fx:{replace:["land"],land:[{glyph:"puff",anchor:"feet",rate:8,spread:.12,velocity:[0,.06,0],jitter:.34,drag:3.5,life:[.5,.75],size:[.05,.12],color:"#eef4ff"}],celebrating:[{glyph:"sparkle",anchor:"top",rate:3,spread:.4,velocity:[0,-.05,0],jitter:.08,wobble:.08,life:[1.4,1.8],size:[.04,.01],spin:1.2,color:"#dff0ff"}]}};var wt=[ht,ft,dt,mt,ut,xt,yt];function Qt(){if(typeof document>"u")return!1;try{return!!document.createElement("canvas").getContext("webgl2")}catch{return!1}}function kt(){return Qt()?(Le(wt,"wobnimo-mascot"),!0):!1}var Jt=kt();typeof window<"u"&&(window.__VEREDITO_WOBNIMO__={ready:Jt,characters:wt,init:kt,mount:Re});})();
