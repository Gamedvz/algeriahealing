'use strict';
const SH = {};
// ---------- shared lighting ----------
SH.common = `
uniform vec3 uCam,uSun,uSunCol,uAmb,uGnd,uFog,uFogSun; uniform float uFogD,uTime,uNight; uniform vec4 uLampP[3]; uniform vec3 uHeadP,uHeadD;uniform float uHeadI,uRich;
uniform sampler2DShadow tShadow; uniform mat4 uSM0,uSM1; uniform float uShTex,uShOn;
float shTap(vec3 p,float ox){ return texture(tShadow,vec3(p.x*.5+ox,p.y,p.z)); }
// slow cloud shadows drifting over the whole landscape
float cloudSh(vec3 P){ if(uRich<.5) return 1.; vec2 q=P.xz+vec2(uTime*3.2,uTime*1.9); float n=sin(q.x*.0117+sin(q.y*.0071)*1.6)+sin(q.y*.0139+sin(q.x*.0083+2.)*1.4)+.5*sin((q.x+q.y)*.031); return mix(.42,1.,smoothstep(-1.25,-.25,n)); }
float shadowRaw(vec3 P,vec3 N);
float shadowAt(vec3 P,vec3 N){ return shadowRaw(P,N)*cloudSh(P); }
float shadowRaw(vec3 P,vec3 N){
  if(uShOn<.5) return 1.;
  float nl=clamp(dot(N,uSun),0.,1.); vec3 Q=P+N*(.03+.05*(1.-nl));
  vec3 a=(uSM0*vec4(Q,1.)).xyz*.5+.5; vec2 e=abs(a.xy-.5);
  float t=uShTex;
  if(max(e.x,e.y)<.485&&a.z<1.){ a.z-=.0007; return (shTap(a+vec3(-t,-t*.4,0.),0.)+shTap(a+vec3(t*.4,-t,0.),0.)+shTap(a+vec3(t,t*.4,0.),0.)+shTap(a+vec3(-t*.4,t,0.),0.))*.25; }
  Q=P+N*(.18+.2*(1.-nl)); a=(uSM1*vec4(Q,1.)).xyz*.5+.5; e=abs(a.xy-.5); float m=max(e.x,e.y);
  if(m<.49&&a.z<1.){ a.z-=.0012; float s=(shTap(a+vec3(-t,-t*.4,0.),.5)+shTap(a+vec3(t,t*.4,0.),.5)+shTap(a+vec3(t*.4,-t,0.),.5)+shTap(a+vec3(-t*.4,t,0.),.5))*.25; return mix(s,1.,smoothstep(.40,.49,m)); }
  return 1.;
}
vec3 skyAmb(vec3 N){ return mix(uGnd,uAmb,N.y*.5+.5); }
vec3 local(vec3 P,vec3 N,float wrap){
  vec3 s=vec3(0.);
  if(uHeadI>0.){ vec3 L=P-uHeadP; float d=length(L); L/=d; float c=dot(L,uHeadD); float k=smoothstep(.80,.985,c)*.85+smoothstep(.5,.95,c)*.15; s+=vec3(1.,.96,.88)*uHeadI*k/(1.+d*.12+d*d*.0065)*clamp((dot(N,-L)+wrap)/(1.+wrap),0.,1.); }
  for(int i=0;i<3;i++) if(uLampP[i].w>0.){ vec3 L=uLampP[i].xyz-P; float d2=dot(L,L); L*=inversesqrt(d2); s+=vec3(1.,.68,.36)*uLampP[i].w/(1.+d2*.16)*clamp((dot(N,L)+wrap)/(1.+wrap),0.,1.)*clamp(L.y*2.+.4,0.,1.); }
  return s;
}
vec3 fogged(vec3 c,vec3 P){
  vec3 d=P-uCam; float l=length(d); d/=l; float h=clamp(1.-(d.y)*1.8,.35,1.7); float f=1.-exp(-l*uFogD*h-pow(l*uFogD*.55,2.)); float s=max(dot(d,uSun),0.);
  return mix(c,uFog+uFogSun*(pow(s,6.)*.55+pow(s,40.)*.5),f);
}
float ggx(vec3 N,vec3 V,vec3 L,float r){ vec3 H=normalize(V+L); float a=r*r,a2=a*a,nh=max(dot(N,H),0.),d=nh*nh*(a2-1.)+1.; float k=(r+1.)*(r+1.)*.125,nl=max(dot(N,L),0.),nv=max(dot(N,V),1e-3); return a2/(3.1416*d*d+1e-5)*nl/(4.*(nv*(1.-k)+k)*(nl*(1.-k)+k)); }
`;

// ---------- terrain ----------
SH.terrainV = `
layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aM; uniform mat4 uVP; out vec3 vP; out vec3 vN; out vec4 vM; out float vI;
void main(){ vP=aP; vN=aN.xyz; vM=aM; vI=aN.w; gl_Position=uVP*vec4(aP,1.); }`;
SH.terrainF = SH.common + `
in vec3 vP; in vec3 vN; in vec4 vM; in float vI; out vec4 o; uniform sampler2DArray tGround; uniform vec3 uPal[8]; uniform float uDrift,uSnow,uHi,uLava,uWet; uniform vec3 uPave;
vec4 g(vec2 u,float l){ return texture(tGround,vec3(u,l)); }
void main(){
  vec3 N=normalize(vN); float dist=length(vP-uCam); vec2 w=vP.xz;
  float mac=g(w*.0071,3.).g, mac2=g(w*.031+.3,0.).g; float nearK=1.-smoothstep(18.,60.,dist);
  vec4 dirt=g(w*.21,0.), dirt2=g(w*.047+.37,0.);
  vec4 grs=g(w*.30,1.), grs2=g(w*.071+.2,1.);
  vec3 an=abs(N); vec3 tw=pow(an,vec3(5.)); tw/=tw.x+tw.y+tw.z; vec4 rk=g(vP.zy*.11,2.)*tw.x+g(vP.xz*.11,2.)*tw.y+g(vP.xy*.11,2.)*tw.z; float sw=tw.x/(tw.x+tw.z+1e-4); vec4 rk2=mix(g(vP.xy*.027+.5,2.),g(vP.zy*.027+.5,2.),sw);
  vec4 df=g(w*.085+.1,3.);
  vec3 cD=mix(uPal[0],uPal[1],dirt.g*.62+dirt2.g*.38); cD*=.62+.62*dirt.r; cD*=.80+.40*g(w*.013,2.).g;
  float lat=vI*4.,ln=0.; if(uRich>.5){ float q=abs(lat+(dirt2.r-.5)*1.1+sin(w.y*.043)*.5); ln=exp(-q*q*.62); float q2=abs(lat-2.7+(dirt2.g-.5)*1.6+sin(w.y*.031+2.)*.7); float l2=exp(-q2*q2*1.6)*.6; float stk=g(vec2(lat*.31,w.y*.0085),0.).g; cD*=.70+.52*stk; cD=mix(cD,mix(uPal[1],vec3(.62,.50,.36),.45)*(.72+.42*dirt.g),clamp(ln+l2,0.,1.)*.62); cD*=1.-.30*smoothstep(.55,.9,g(vec2(lat*.9,w.y*.021)+.4,0.).g)*ln; }
  vec3 cG=mix(uPal[2],uPal[3],clamp(grs.g*.6+grs2.g*.5+(mac-.6)*.9,0.,1.)); cG*=.45+.85*mix(.55,grs.r,nearK); cG=mix(cG,cG*vec3(1.22,1.05,.72),smoothstep(.45,.75,mac2)*.55); cG*=.78+.44*g(w*.0033+.4,1.).g*1.4;
  vec3 cR=mix(uPal[4],uPal[5],clamp(rk.g*.6+rk2.g*.5-.05,0.,1.)); cR*=.55+.6*rk.r; cR*=.93+.10*sin(vP.y*1.1+rk2.r*1.5+mac*3.);
  vec3 cS=mix(uPal[6],uPal[7],clamp(df.g*.7+mac*.4-.15,0.,1.));
  float nHd=dirt.r; vec2 nD=mix(dirt.ba,vec2(.5),ln*.55),nG=mix(vec2(.5),grs.ba,.8),nR=rk.ba,nS=mix(vec2(.5),df.ba,.55);
  float drift=clamp(uDrift*smoothstep(.42,.72,mac*.55+mac2*.55+(uSnow>.5?.12:0.)),0.,1.);
  vec3 col=mix(cG,cS,drift); vec2 nn=mix(nG,nS,drift); float rough=.95;
  float tr=smoothstep(.32,.68,vM.x+(dirt.r-.45)*.45-(grs.r-.4)*.22*nearK); if(uSnow>.5) tr*=.62; if(uRich>.5) tr*=1.-.85*smoothstep(.80,1.,abs(vI))*smoothstep(.40,.60,mac2*.75+grs2.g*.35-(1.-vM.x)*-.25)*(1.-ln);
  col=mix(col,cD,tr); nn=mix(nn,nD,tr);
  float ck=smoothstep(.30,.62,vM.y+(rk.r-.45)*.3); col=mix(col,cR,ck); nn=mix(nn,nR,ck);
  // paved streets: small setts on the road, a pale kerb, larger slabs on the pavement
  float pv=uPave.x>0.?(1.-smoothstep(.91,.99,vI))*smoothstep(.55,.8,vN.y):0.; if(pv>0.){ float e=vI*8.,nr=1.-smoothstep(9.,34.,dist),wk=smoothstep(.0,.06,e); vec2 q=mix(w*vec2(2.6,4.2),w*vec2(1.05,1.05),step(.03,e)); q.x+=.5*mod(floor(q.y),2.); vec2 id=floor(q),f=abs(fract(q)-.5); float jn=smoothstep(.40,.48,max(f.x,f.y))*nr,rn=fract(sin(dot(id,vec2(12.99,78.23)))*43758.5); vec3 p=uPave*mix(.60,1.18,wk)*(1.+(rn-.5)*.26*nr)*(.80+.34*mac2+.12*dirt.r)*(1.-.42*jn); p=mix(p,vec3(.80,.78,.73),smoothstep(-.03,.02,e)*(1.-smoothstep(.20,.26,e))); col=mix(col,p,pv); nn=mix(nn,vec2(.5),pv*.85); }
  float wet=max(vM.w,uWet*(.45+.55*smoothstep(.35,.6,mac2)))*(1.-ck*.5); col*=mix(1.,.42,wet); rough=mix(rough,.28,wet);
  float ice=uRich>.5||uPave.x>0.?0.:smoothstep(.2,.8,vI)*(1.-ck); col=mix(col,mix(vec3(.24,.46,.58),vec3(.62,.80,.88),clamp(rk.g*.7+mac*.5-.1,0.,1.))*(.8+.35*rk2.r),ice*.85); nn=mix(nn,mix(vec2(.5),rk.ba,.35),ice); wet=max(wet,ice*.75);
  // worn racing line and tyre ruts
  float rut=smoothstep(.75,1.,vM.x)*smoothstep(.45,.75,g(vec2(w.x*.055,w.y*.009),0.).g); col*=1.-.20*rut;
  vec2 t=(nn-.5)*2.*(uHi>.5?1.25:.9)*(1.-smoothstep(30.,130.,dist)*.75); vec3 T=normalize(vec3(1.,0.,0.)-N*N.x),Bt=cross(T,N); if(ck>.5&&an.y<.7){ T=normalize(cross(vec3(0.,1.,0.),N)); Bt=cross(N,T);} N=normalize(N+T*t.x+Bt*t.y);
  vec3 V=normalize(uCam-vP); float sh=shadowAt(vP,normalize(vN)); float ao=vM.z*mix(1.,.62+.5*mix(mix(grs.r,dirt.r,tr),rk.r,ck),.8);
  float nl=max(dot(N,uSun),0.); if(uSnow>.5) nl=mix(nl,(nl+.35)/1.35,.5);
  vec3 lit=uSunCol*nl*sh+skyAmb(N)*ao; lit+=local(vP,N,.15);
  vec3 c=col*lit;
  if(uHi>.5){ float sp=ggx(N,V,uSun,mix(rough,.42,uSnow*(1.-ck)))*sh; c+=uSunCol*sp*mix(.045,.12,max(wet,uSnow*.8)); if(uSnow>.5&&dist<25.){ float gl=step(.9965,fract(sin(dot(floor(w*70.),vec2(12.99,78.23)))*43758.5+dot(V,vec3(3.1,1.7,2.3))*3.)); c+=uSunCol*gl*sh*.9*(1.-dist/25.); }
    if(wet>.05){ vec3 R=reflect(-V,N); c+=skyAmb(R)*.16*wet*pow(1.-max(dot(N,V),0.),3.)*3.; c+=(skyAmb(R)*.30+uSunCol*sh*.10*pow(max(dot(R,uSun),0.),6.))*wet*(1.-tr)*(1.-ck)*smoothstep(.45,.75,g(w*vec2(.12,.035),0.).r)*(.25+pow(1.-max(dot(N,V),0.),2.)); } }
  if(uLava>.5){ vec4 lv=g(w*.043+.2,2.); float lk=smoothstep(.34,.10,lv.r)*smoothstep(.50,.66,mac2+.1*mac)*(1.-tr); c+=vec3(7.,1.5,.16)*lk*(.75+.25*sin(uTime*1.4+w.x*.3+w.y*.2)); c+=vec3(.55,.12,.02)*smoothstep(.44,.66,mac2)*(1.-tr)*.35; }
  o=vec4(fogged(c,vP),1.);
}`;

// ---------- instanced props and vegetation ----------
SH.propV = `
layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec2 aUV; layout(location=3) in vec4 aC; layout(location=4) in vec4 iP; layout(location=5) in vec2 iA;
uniform mat3 uR; uniform mat4 uVP; uniform float uTime,uWind,uFadeA,uFadeB; uniform vec3 uCam; out vec3 vP; out vec3 vN; out vec3 vUV; out vec3 vC; out vec3 vL;
void main(){
  float c=cos(iA.x),s=sin(iA.x); vec3 p=uR*aP*iP.w; p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c); vec3 n=uR*aN.xyz; n=vec3(n.x*c+n.z*s,n.y,-n.x*s+n.z*c);
  float w=aN.w*uWind; vec3 P=p+iP.xyz; float ph=iP.x*.31+iP.z*.17; P.xz+=w*iP.w*vec2(sin(uTime*1.7+ph)+.5*sin(uTime*4.3+ph*3.+aP.x*2.),cos(uTime*1.3+ph)*.7+.35*sin(uTime*5.1+aP.z*3.))*.16;
  float d=distance(iP.xyz,uCam); if(uFadeB>0.){ float f=1.-smoothstep(uFadeA,uFadeB,d); P=mix(iP.xyz,P,vec3(1.,f,1.)); if(f<=.01) P=vec3(0.,-9999.,0.); }
  vP=P; vN=n; vUV=vec3(aUV,aC.w); vC=aC.xyz/255.*iA.y; vL=aP; gl_Position=uVP*vec4(P,1.);
}`;
SH.propF = SH.common + `
in vec3 vP; in vec3 vN; in vec3 vUV; in vec3 vC; in vec3 vL; out vec4 o; uniform sampler2DArray tLeaf,tGround; uniform vec3 uTint; uniform vec3 uRock[2]; uniform float uSnow,uA2C,uAlbedo;
void main(){
  vec3 N=normalize(vN),V=normalize(uCam-vP); float l=floor(vUV.z+.5); vec3 c=pow(clamp(vC,0.,1.5),vec3(2.2)); float a=1.,tr=0.,em=0.,rough=.9; vec3 T=vec3(0.);
  if(l<8.){ vec4 t=texture(tLeaf,vec3(vUV.xy,l)); float aa=t.a; if(uA2C>.5){ a=clamp((aa-.42)/max(fwidth(aa),.0001)+.5,0.,1.); if(a<.02) discard; } else if(aa<.42) discard; c*=pow(t.rgb,vec3(2.2))*1.75*uTint; tr=l==0.?.30:l==3.?.12:l>4.5?.6:.38; if(dot(N,V)<0.&&l>0.) N=normalize(N+V*.8); }
  else { if(l==249.){ // a house front: vUV in metres, windows every 2.6 m, floors of 3.3 m above a ground floor of 4.6 m
      float k=floor(vUV.x/520.),u=vUV.x-k*520.,v=vUV.y-4.6,aa=max(fwidth(vUV.x),fwidth(vUV.y))*.8+.004,nr=1.-smoothstep(.05,.16,aa),X=mod(u,2.6)-1.3; vec3 wall=c,st=k<.5?vec3(.03,.16,.42):k<1.5?vec3(.03,.22,.13):k<2.5?vec3(.20,.09,.04):vec3(.03,.28,.34); float ci=floor(u/2.6);
      #define BX(p,h) smoothstep(-aa,aa,(h)-abs(p))
      vec3 R=reflect(-V,N); vec3 gls=mix(vec3(.02,.03,.04),uFog*.55,.25+.45*clamp(R.y+.35,0.,1.));
      if(v>0.){ float fl=floor(v/3.3),y=v-fl*3.3,h=fract(sin(ci*12.7+fl*41.3+k*7.+floor(vUV.x*.013))*4375.5),in1=BX(y-1.32,1.20); float wn=BX(X,.48)*in1,so=(BX(X,1.02)-BX(X,.52))*in1; if(h>.68){ so=BX(X,.52)*in1; wn=0.; } float sl=mix(.86,.72+.28*step(.4,fract(y*8.)),nr);
        c=mix(c,wall*1.10,BX(X,.64)*BX(y-1.36,1.36)*.8); c=mix(c,gls,wn); c=mix(c,vec3(.75),wn*BX(X,.03)); c=mix(c,st*sl,so); c*=1.-.22*(1.-smoothstep(.0,.16,y))-.10*BX(y-3.22,.05); }
      else { float y=vUV.y,Z=mod(u,5.2)-2.6,h=fract(sin(floor(u/5.2)*17.3+k*3.+floor(vUV.x*.011))*2917.3),d=y<2.3?abs(Z)-1.85:length(vec2(Z,(y-2.3)))-1.85,a2=1.-smoothstep(-aa,aa,d); vec3 sp=h<.35?mix(st*1.2,vec3(.32,.34,.35),h*2.)*(.75+.25*step(.45,fract(y*6.)*nr+.45*(1.-nr))):mix(vec3(.05,.04,.03),vec3(.62,.36,.14),.25+.35*fract(h*7.)); if(h>=.35) sp=mix(sp,gls,.35); if(h>=.35&&y>1.95&&y<2.55) sp=mix(h<.6?vec3(.55,.05,.05):h<.8?vec3(.02,.24,.13):vec3(.05,.15,.40),vec3(.75),step(.5,fract(Z*1.6))*nr+.5*(1.-nr)); sp*=mix(1.,.45,smoothstep(-.45,0.,d)); c=mix(wall*mix(.80,1.,smoothstep(0.,1.4,y)),sp,a2); c=mix(c,wall*1.08,(1.-smoothstep(-aa,aa,abs(d-.16)-.10))*.8); if(y<.35) c*=.72; }
    } else if(l==248.){ float aa=fwidth(vUV.x)*.5,y=vUV.y,b=abs(mod(vUV.x,.15)-.075); vec3 iron=vec3(.025,.03,.035); if(aa<.03){ if(b>.013&&y<.93&&y>.06&&abs(y-.72)>.015) discard; c=iron; } else c=mix(iron,c,.62); }
    else if(l==251.){ float b=texture(tGround,vec3(vUV.x*.9,vUV.y*.22,2.)).r; c*=vec3(.42,.34,.27)*(.35+1.1*b); }
    else if(l==252.){ vec3 q=vP*.21; vec3 w=pow(abs(N),vec3(4.)); w/=w.x+w.y+w.z; vec4 tx=texture(tGround,vec3(q.zy,2.))*w.x+texture(tGround,vec3(q.xz,2.))*w.y+texture(tGround,vec3(q.xy,2.))*w.z; c*=mix(uRock[0],uRock[1],clamp(tx.g*1.15-.05,0.,1.))*(.55+.65*tx.r); vec2 t=(tx.ba-.5)*1.5; N=normalize(N+vec3(t.x,0.,t.y)); c*=.72+.28*smoothstep(-.6,.5,vL.y); if(uRich>.5) c=mix(c,vec3(.10,.16,.035)*(.5+tx.r),smoothstep(.55,.9,N.y+(tx.g-.5)*.9)*.75); }
    else if(l==253.){ em=1.; } else if(l==254.){ float b=texture(tGround,vec3(vUV.x*.11,vUV.y*.7,2.)).g; c*=.45+.8*b; } else if(l==250.&&uSnow<-9.) rough=.5; }
  if(uAlbedo>.5){ o=vec4(sqrt(c*(.55+.45*max(N.y,0.))),a); return; }
  float sn=uSnow>.5&&l!=253.&&l!=1.?smoothstep(l<8.?.25:.45,l<8.?.75:.8,N.y+(l<8.?vC.x*.18-.16:0.)):0.; c=mix(c,vec3(.82,.88,.95),sn*(l<8.?.72:.92));
  float sh=shadowAt(vP,l<8.?uSun:N), nl=dot(N,uSun); vec3 lit=uSunCol*sh*mix(max(nl,0.),(max(nl,0.)*.55+.12+.40*clamp(nl*.5+.5,0.,1.)),step(.01,tr));
  if(tr>0.) lit+=uSunCol*sh*tr*pow(clamp(dot(-V,uSun),0.,1.),3.)*1.4;
  float ao=l<8.?mix(.62,1.,clamp(vC.x*1.1,0.,1.)):.92; lit+=(l<8.?mix(skyAmb(N),uAmb,.45)*1.25:skyAmb(N))*ao+local(vP,N,l<8.?.5:.1);
  vec3 f=c*lit; if(em>0.) f=c*(uNight>.5?9.:1.5); else if(l>=250.&&l!=252.) f+=uSunCol*ggx(N,V,uSun,.55)*sh*.04;
  o=vec4(fogged(f,vP),a);
}`;
SH.propDepthF = `in vec3 vUV; uniform sampler2DArray tLeaf; void main(){ if(vUV.z<8.&&texture(tLeaf,vUV).a<.4) discard; }`;

// distant trees: camera-facing cards showing a pre-rendered tree
SH.impV = `
layout(location=0) in vec2 aQ; layout(location=4) in vec4 iP; layout(location=5) in vec2 iA; uniform mat4 uVP; uniform vec3 uCam; uniform float uNear,uFar; uniform vec4 uBox; out vec3 vP; out vec2 vUV; out float vT; out vec3 vR;
void main(){ vec3 d=uCam-iP.xyz; float l=length(d); vec2 f=normalize(d.xz); vec3 r=vec3(f.y,0.,-f.x); float s=iP.w; vec3 P=iP.xyz+r*(aQ.x*uBox.x*s*(iA.y>1.?1.:-1.))+vec3(0.,(uBox.y+(aQ.y*.5+.5)*uBox.z)*s,0.); if(l<uNear||l>uFar) P=vec3(0.,-9999.,0.); vP=P; vUV=vec2(aQ.x*.5+.5,aQ.y*.5+.5); vT=iA.y; vR=normalize(r*aQ.x*.9+vec3(f.x,0.,f.y)*.55+vec3(0.,.55,0.)); gl_Position=uVP*vec4(P,1.); }`;
SH.impF = SH.common + `
in vec3 vP; in vec2 vUV; in float vT; in vec3 vR; out vec4 o; uniform sampler2D tImp; uniform vec3 uTint; uniform float uSnow,uA2C;
void main(){ vec4 t=texture(tImp,vUV,-.6); float a=1.; if(uA2C>.5){ a=clamp((t.a-.36)/max(fwidth(t.a),.0001)+.5,0.,1.); if(a<.02) discard; } else if(t.a<.36) discard; vec3 c=t.rgb/max(t.a,.3); c=c*c*uTint*vT*vT; vec3 N=normalize(vR);
 if(uSnow>.5) c=mix(c,vec3(.80,.86,.94),smoothstep(.10,.30,dot(t.rgb,vec3(.4)))*.62);
 float sh=shadowAt(vP,uSun); vec3 V=normalize(uCam-vP); vec3 lit=uSunCol*sh*(max(dot(N,uSun),0.)*.72+.24+.45*pow(clamp(dot(-V,uSun),0.,1.),2.))+mix(skyAmb(N),uAmb,.45)*1.25*mix(.6,1.,vUV.y)+local(vP,N,.5); o=vec4(fogged(c*lit,vP),a); }`;

// ---------- runners ----------
SH.racerV = `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aB; uniform mat4 uVP; uniform vec4 uBones[51]; uniform vec4 uPull,uPullA,uSway; uniform float uPullM,uDrop,uFlap; out vec3 vP; out vec3 vN; out vec3 vL; flat out int vM;
vec3 xf(int b,vec4 p){ int k=b*3; return vec3(dot(uBones[k],p),dot(uBones[k+1],p),dot(uBones[k+2],p)); }
void main(){ int m=int(aB.x+.5),a=int(aB.y+.5),b=int(aB.z+.5); float w=aB.w/255.; vec4 p=vec4(aP,1.),n=vec4(aN,0.); vP=mix(xf(a,p),xf(b,p),w); vN=mix(xf(a,n),xf(b,n),w); vL=aP; vM=m;
  // hair trails behind the head, hems flap in the wind of the run
  float hr=m==0?clamp((.60-aP.y)*5.,0.,1.)+clamp((-.095-aP.z)*7.,0.,1.):0.; float hem=m==4||m==5?smoothstep(.15,.05,aP.y)*step(.03,aP.y)*.35+(abs(aP.x)>.15?smoothstep(.30,.27,aP.y)*.25:0.):m==6?smoothstep(-.20,-.32,aP.y)*.4:0.;
  vP+=uSway.xyz*(hr+hem)+vN*hem*uFlap*sin(uSway.w*26.+aP.x*22.+aP.z*17.);
  // loose waistband while the shorts hang low
  if(m==6&&uDrop>0.) vP+=vN*.016*smoothstep(.07,.0,abs(aP.y-(.01-uDrop)))+vec3(0.,-.012,0.)*uDrop*8.*smoothstep(-.30,-.12,aP.y);
  // cloth or hair in somebody's fist: stretched out to his hand
  if(uPull.w>0.){ bool on=uPullM<1.5?(m==6||m==15):uPullM<2.5?(m==4||m==5||((m==1||m==3)&&aP.z<-.05&&aP.y<.4)):m==0; if(on){ float k=pow(clamp(1.-distance(aP,uPullA.xyz)/uPullA.w,0.,1.),1.35)*uPull.w; vP=mix(vP,uPull.xyz,k*.94); } }
  gl_Position=uVP*vec4(vP,1.); }`;
SH.racerF = SH.common + `
in vec3 vP; in vec3 vN; in vec3 vL; flat in int vM; out vec4 o; uniform vec4 uMat[16]; uniform float uDirt,uFade,uDropF,uTurbo; uniform vec3 uDirtC; uniform sampler2DArray tGround; uniform vec3 uSkyR,uHorR;
void main(){
  if(uFade<1.&&fract(dot(floor(gl_FragCoord.xy),vec2(.754877,.569840)))>uFade) discard;
  vec3 N=normalize(vN),V=normalize(uCam-vP); if(dot(N,V)<0.) N=-N; vec4 mt=uMat[vM]; vec3 c=mt.rgb; float r=mt.a,metal=0.,cloth=0.;
  if(vM==14) metal=1.; if(vM==4||vM==5||vM==6||vM==8||vM==9||vM==11||vM==15) cloth=1.;
  if(vM==7) c*=vec3(.80,.74,.72);
  if(vM==0){ float s=sin(vL.x*420.+sin(vL.y*60.)*2.)*sin(vL.z*380.+vL.y*90.); N=normalize(N+vec3(s*.16,s*.05,s*.16)); c*=.86+.20*s; }
  if(cloth>.5){ vec3 q=vL*vec3(9.,5.,9.); float f1=sin(q.x*1.7+q.y*2.3+sin(q.y*3.1+q.z*2.)*1.4),f2=sin(q.y*6.1+q.z*4.+sin(q.x*3.)*1.7); N=normalize(N+vec3(f1*.10,f2*.09,f1*f2*.08)); c*=.90+.10*f1*f2; vec4 wv=texture(tGround,vec3(vL.xy*7.,1.)); c*=.86+.22*wv.r; }
  // under the shorts: boxers with hearts
  if(vM==6&&uDropF>0.){ float e=vL.y-(.01-uDropF); if(e>0.){ vec2 q=vec2(atan(vL.x,vL.z)*(abs(vL.x)>.09?1.5:2.2),vL.y*15.); q.x*=1.6; vec2 id=floor(q); q=fract(q+vec2(mod(id.y,2.)*.5,0.))-.5; q*=1.25; q.y-=.10; float hx=abs(q.x),ht=q.x*q.x*1.6+pow(q.y*1.25-sqrt(hx)*.55,2.); c=mix(vec3(.86,.86,.82),vec3(.72,.03,.06),1.-smoothstep(.085,.11,ht)); if(vL.y>-.012) c=vec3(.05,.09,.30); } else if(e>-.022) c=mt.rgb*1.7+.06; }
  if(vM==12||vM==13||vM==2) c*=.75+.5*texture(tGround,vec3((vL.xy+vL.z)*5.,0.)).r;
  float dt=uDirt*smoothstep(.35,.75,texture(tGround,vec3((vL.zy+vL.x*.6)*1.4,0.)).g+(.55-vL.y)*(vM==2||vM>10?.40:.12)); if(vM!=10&&vM!=1&&vM!=3){ c=mix(c,uDirtC,dt*.7); r=mix(r,.95,dt); }
  float sh=shadowAt(vP,N),nl=max(dot(N,uSun),0.); vec3 R=reflect(-V,N); float fr=pow(1.-max(dot(N,V),0.),5.);
  vec3 F0=metal>.5?c:vec3(.04); vec3 F=F0+(1.-F0)*fr; vec3 env=mix(uGnd*.8,mix(uHorR,uSkyR,smoothstep(.0,.7,R.y)),smoothstep(-.18,.10,R.y)); float gl=1.-r;
  float ao=.62+.38*clamp(N.y*.5+.75,0.,1.); vec3 lo=local(vP,N,.1); vec3 lit=uSunCol*nl*sh+skyAmb(N)*ao+lo; if(vM==7) lit+=uSunCol*sh*vec3(.10,.035,.018)*max(0.,.35+.65*dot(N,uSun))*(1.-nl); vec3 f=c*lit*(1.-metal*.85);
  f+=uSunCol*sh*ggx(N,V,uSun,max(r,.09))*F*1.15; f+=env*F*gl*gl*ao*(metal>.5?1.5:1.7); f+=lo*F*gl*.5;
  if(vM==10) f=c*lit*.3+env*(.25+fr)*1.25*mix(vec3(1.),c*3.,.6)+uSunCol*sh*ggx(N,V,uSun,.12)*.25;
  f+=uSunCol*sh*fr*.10*clamp(dot(-V,uSun)+.4,0.,1.);
  if(uTurbo>0.) f+=vec3(1.4,.62,.12)*uTurbo*pow(1.-max(dot(N,V),0.),2.2)*1.3;
  o=vec4(fogged(f,vP),1.);
}`;
SH.nullF = `void main(){}`;

// ---------- sky ----------
SH.fsV = `out vec2 vU; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); vU=p; gl_Position=vec4(p*2.-1.,1.,1.); }`;
SH.skyF = `
in vec2 vU; out vec4 o; uniform mat4 uIVP; uniform vec3 uCam,uSun,uSunCol,uSkyC,uHorC,uFog,uFogSun; uniform float uTime,uClouds,uNight; uniform sampler2DArray tGround;
float n(vec2 p){ return texture(tGround,vec3(p,3.)).g; }
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
void main(){
  vec4 q=uIVP*vec4(vU*2.-1.,1.,1.); vec3 d=normalize(q.xyz/q.w-uCam); float y=max(d.y,0.),s=max(dot(d,uSun),0.);
  vec3 c=mix(uHorC,uSkyC,1.-exp(-y*3.4)); c=mix(c,uFog,exp(-y*14.)*.75); c+=uFogSun*(pow(s,5.)*.35+pow(s,64.)*.7);
  float a=1.;
  if(uNight>.5){ vec2 u=d.xz/(d.y+.35)*90.; vec2 id=floor(u); float r=h(id); vec2 f=fract(u)-.5-(vec2(h(id+3.),h(id+7.))-.5)*.7; c+=smoothstep(.11,.0,length(f))*step(.86,r)*(r-.8)*9.*(.6+.4*sin(uTime*2.+r*90.))*smoothstep(.03,.25,d.y)*vec3(.8,.9,1.)*.32;
    float m=smoothstep(.99955,.99968,s); float tex=n(d.xy*9.)*.5+.6; c=mix(c,vec3(1.5,1.6,1.7)*tex,m); c+=vec3(.25,.33,.5)*pow(s,350.)*.6; }
  else c+=uSunCol*(smoothstep(.99965,.99985,s)*14.+pow(s,900.)*1.2);
  if(d.y>.01){ vec2 u=d.xz/(d.y+.12)*.055+uTime*.0009; float f=texture(tGround,vec3(u,2.)).g*.55+texture(tGround,vec3(u*2.7+.3,2.)).g*.28+texture(tGround,vec3(u*.4+.1,0.)).g*.5; float k=smoothstep(.98-uClouds*.62,1.22-uClouds*.35,f)*smoothstep(.01,.16,d.y);
    float lt=.62+.5*clamp(f-texture(tGround,vec3(u-uSun.xz*.012,2.)).g*.55-.35,-.3,.8); vec3 cl=mix(uHorC*.72,uSunCol*.36+uHorC*.34,lt)+uSunCol*pow(s,12.)*.25; c=mix(c,cl,k*.82); a=1.-k*.75; }
  o=vec4(c,a);
}`;

// ---------- far mountains ----------
SH.mtV = `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; uniform mat4 uVP; uniform vec3 uCam; uniform float uDrop; out vec3 vP; out vec3 vN; out float vH; void main(){ vH=aP.y; vP=vec3(aP.x+uCam.x,aP.y+uCam.y-uDrop,aP.z+uCam.z); vN=aN; gl_Position=uVP*vec4(vP,1.); }`;
SH.mtF = SH.common + `
in vec3 vP; in vec3 vN; in float vH; out vec4 o; uniform vec3 uValley,uRock[2]; uniform float uSnowline,uTop; uniform sampler2DArray tGround; uniform vec3 uOff;
void main(){ vec3 N=normalize(vN); vec3 W=vP-uCam; vec4 t=texture(tGround,vec3(W.xz*.0011,2.)),t2=texture(tGround,vec3(vec2(atan(W.x,W.z)*3.,vH*.0016),2.)); N=normalize(N+vec3((t.b-.5)+(t2.b-.5),0.,(t.a-.5)+(t2.a-.5))*1.3);
 float h=vH/uTop+(t.g-.5)*.22; vec3 c=mix(uRock[0],uRock[1],t2.g)*.9; c=mix(uValley*(.55+.7*t.g),c,smoothstep(.12,.34,h+(1.-N.y)*.25)); float sn=smoothstep(uSnowline,uSnowline+.16,h+N.y*.18-.12); c=mix(c,vec3(.80,.86,.94),sn);
 vec3 lit=uSunCol*max(dot(N,uSun),0.)+skyAmb(N); vec3 f=c*lit; vec3 d=normalize(W); float l=length(W); float k=1.-exp(-l*(.00012+uFogD*.10)-(1.-smoothstep(-.12,.16,d.y))*(.55+uFogD*120.)*smoothstep(300.,1500.,l)); if(uRich>.5) k*=mix(.52,1.,1.-smoothstep(-.10,.05,d.y)); float s=max(dot(d,uSun),0.); o=vec4(mix(f,uFog+uFogSun*(pow(s,6.)*.55),clamp(k,0.,.985)),1.); }`;

// ---------- water ----------
SH.waterV = `layout(location=0) in vec3 aP; layout(location=1) in vec2 aE; uniform mat4 uVP; out vec3 vP; out vec2 vE; void main(){ vP=aP; vE=aE; gl_Position=uVP*vec4(aP,1.); }`;
SH.waterF = SH.common + `
in vec3 vP; in vec2 vE; out vec4 o; uniform sampler2DArray tGround; uniform vec3 uSkyR,uHorR;
void main(){ vec2 f=vec2(uTime*.55,0.); vec4 a=texture(tGround,vec3(vP.xz*.13+f*.5,0.)),b=texture(tGround,vec3(vP.xz*.31+f*.9+.4,3.)),c2=texture(tGround,vec3(vP.xz*.07+f*.35,2.)); vec2 n=((a.ba-.5)+(b.ba-.5)*1.4)*.42; vec3 N=normalize(vec3(n.x,1.,n.y)),V=normalize(uCam-vP),R=reflect(-V,N); float fr=.04+.96*pow(1.-max(dot(N,V),0.),4.);
 vec3 sky=mix(uHorR,uSkyR,smoothstep(0.,.6,R.y)); float sh=shadowAt(vP,vec3(0.,1.,0.)); vec3 deep=vec3(.035,.075,.07)*(uSunCol*.35*sh+uAmb)+local(vP,N,.3)*.05; vec3 c=mix(deep,sky*.85,fr)+uSunCol*sh*ggx(N,V,uSun,.12)*.35; float foam=smoothstep(.62,1.,a.r*.6+c2.g*.7)*.35+smoothstep(.72,1.,abs(vE.x)+a.r*.25)*.6; c=mix(c,vec3(.75)*(uSunCol*.3*sh+uAmb)+local(vP,N,.3)*.4,clamp(foam,0.,1.)*.75); o=vec4(fogged(c,vP),1.-smoothstep(.86,1.,abs(vE.x))*.9); if(o.a<.05) discard; }`;

// ---------- particles and weather ----------
SH.partV = `layout(location=0) in vec2 aQ; layout(location=4) in vec4 iP; layout(location=5) in vec4 iC; layout(location=6) in vec2 iK; uniform mat4 uVP; uniform vec3 uCx,uCy; out vec2 vQ; out vec4 vC; out vec3 vP; flat out float vK; void main(){ float a=iK.x,c=cos(a),s=sin(a); vec2 q=vec2(aQ.x*c-aQ.y*s,aQ.x*s+aQ.y*c)*iP.w; vP=iP.xyz+uCx*q.x+uCy*q.y; vQ=aQ; vC=iC; vK=iK.y; gl_Position=uVP*vec4(vP,1.); }`;
SH.partF = SH.common + `in vec2 vQ; in vec4 vC; in vec3 vP; flat in float vK; out vec4 o; uniform sampler2DArray tGround;
void main(){ float r=length(vQ),a; if(r>1.) discard; vec3 lit=uSunCol*.42*shadowAt(vP,uSun)+uAmb*.8+local(vP,normalize(uCam-vP),.6)*.6; if(vK<.5){ float n=texture(tGround,vec3(vQ*.13+vC.xy*3.+vC.a*.2,3.)).r*.7+texture(tGround,vec3(vQ*.22+vC.yz*5.,2.)).g*.8; a=vC.a*smoothstep(1.,.15,r)*smoothstep(.25,.95,n+(1.-r)*.4); lit+=uSunCol*.25*pow(max(dot(normalize(vP-uCam),uSun),0.),4.); } else if(vK<1.5){ a=vC.a*step(r,.8+.2*sin(atan(vQ.y,vQ.x)*3.+vC.x*40.)); } else { a=vC.a; lit=vec3(6.,3.,1.); } o=vec4(fogged(vC.rgb*lit,vP),a); }`;
// beams of light between the trees: soft strips lying along the sun direction, always turned to the camera
SH.shaftV = `layout(location=0) in vec2 aQ; layout(location=4) in vec4 iP; layout(location=5) in float iT; uniform mat4 uVP; uniform vec3 uCam,uSun; uniform float uTime; out vec2 vQ; out float vA; out vec3 vP; void main(){ vec3 c=iP.xyz+uSun*7.5; vec3 s=normalize(cross(uSun,uCam-c)); vec3 P=iP.xyz+uSun*(aQ.y*.5+.5)*17.+s*aQ.x*iP.w*(1.+.35*aQ.y); float d=length(uCam-c); vP=P; vQ=aQ; vA=iT*smoothstep(3.5,11.,d)*smoothstep(72.,40.,d)*(.72+.28*sin(uTime*.35+iP.z)); gl_Position=uVP*vec4(P,1.); }`;
SH.shaftF = SH.common + `in vec2 vQ; in float vA; in vec3 vP; out vec4 o; void main(){ vec3 V=normalize(vP-uCam); float a=vA*pow(max(0.,1.-abs(vQ.x)),1.6)*smoothstep(-1.,-.55,vQ.y)*smoothstep(1.,.1,vQ.y); a*=.35+1.1*pow(clamp(dot(V,uSun),0.,1.),2.); o=vec4(uSunCol*.30*cloudSh(vP),a*.42); }`;
SH.snowV = `layout(location=0) in vec2 aQ; layout(location=4) in vec4 iP; uniform mat4 uVP; uniform vec3 uCam,uCx,uCy,uVel; uniform float uTime,uSize,uRain,uCalm; out vec2 vQ; out float vA; void main(){ vec3 b=vec3(34.,22.,34.); vec3 w=uRain>.5?vec3(uTime*2.5,-uTime*(15.+iP.w*5.),uTime*1.):vec3(sin(uTime*.7+iP.w*30.)*.6+uTime*1.1,-uTime*(1.6+iP.w),uTime*.4)*uCalm; vec3 p=mod(iP.xyz*b+w-uCam,b)-b*.5; float d=length(p); vec3 v=uVel*.012; if(uRain>.5) v+=vec3(.05,-.34,.02); vec3 P=uCam+p; vec2 sv=vec2(dot(v,uCx),dot(v,uCy)); vec2 q=aQ*uSize*(.6+iP.w*.9); P+=uCx*q.x+uCy*q.y+v*aQ.y*.9; vQ=aQ; vA=smoothstep(16.,10.,d)*smoothstep(.6,2.2,d); gl_Position=uVP*vec4(P,1.); }`;
SH.snowF = `in vec2 vQ; in float vA; out vec4 o; uniform vec3 uAmb,uSunCol,uTintW; void main(){ float r=length(vQ); o=vec4((uAmb+uSunCol*.25)*uTintW,vA*smoothstep(1.,.2,r)*.8); }`;

// ---------- post ----------
SH.brightF = `in vec2 vU; out vec4 o; uniform sampler2D t; uniform vec2 px; uniform float uTh; void main(){ vec4 a=texture(t,vU+px*vec2(-1.,-1.)),b=texture(t,vU+px*vec2(1.,-1.)),c=texture(t,vU+px*vec2(-1.,1.)),d=texture(t,vU+px); vec4 m=min((a+b+c+d)*.25,vec4(24.)); float l=max(m.r,max(m.g,m.b)); vec3 k=m.rgb*max(l-uTh,0.)/max(l,.001); o=vec4(k,m.a); }`;
SH.downF = `in vec2 vU; out vec4 o; uniform sampler2D t; uniform vec2 px; void main(){ o=(texture(t,vU)*4.+texture(t,vU+px*vec2(-1.,-1.))+texture(t,vU+px*vec2(1.,-1.))+texture(t,vU+px*vec2(-1.,1.))+texture(t,vU+px))/8.; }`;
SH.upF = `in vec2 vU; out vec4 o; uniform sampler2D t; uniform vec2 px; void main(){ vec4 s=texture(t,vU+px*vec2(-1.,0.))+texture(t,vU+px*vec2(1.,0.))+texture(t,vU+px*vec2(0.,1.))+texture(t,vU+px*vec2(0.,-1.)); s+=2.*(texture(t,vU+px*vec2(-.5,.5))+texture(t,vU+px*vec2(.5,.5))+texture(t,vU+px*vec2(.5,-.5))+texture(t,vU+px*vec2(-.5,-.5))); o=s/12.; }`;
SH.raysF = `in vec2 vU; out vec4 o; uniform sampler2D t; uniform vec2 uS; uniform float uAsp; void main(){ vec2 d=(uS-vU)/22.*.85; vec2 p=vU; float s=0.,w=1.; for(int i=0;i<22;i++){ p+=d; float a=texture(t,p).a; vec2 e=(p-uS)*vec2(uAsp,1.); s+=a*w*smoothstep(.75,.0,length(e)); w*=.945; } o=vec4(vec3(s/12.),1.); }`;
SH.finalF = `
in vec2 vU; out vec4 o; uniform sampler2D t,tB,tR; uniform vec2 px; uniform float uVig,uBloom,uRay,uBlur,uT,uSat,uExp,uFlash,uHurt,uAA; uniform vec3 uRayC,uLift; uniform vec2 uC;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
float L(vec3 c){ c=c/(1.+c); return dot(c,vec3(.3,.6,.1)); }
void main(){
  vec2 d=vU-uC; float r=length(d*vec2(1.5,1.)); vec3 c=texture(t,vU).rgb;
  if(uAA>.5){ vec3 a=texture(t,vU+px*vec2(-.5,-.5)).rgb,b=texture(t,vU+px*vec2(.5,-.5)).rgb,e=texture(t,vU+px*vec2(-.5,.5)).rgb,f=texture(t,vU+px*vec2(.5,.5)).rgb; float la=L(a),lb=L(b),le=L(e),lf=L(f),lm=L(c),mn=min(lm,min(min(la,lb),min(le,lf))),mx=max(lm,max(max(la,lb),max(le,lf))); if(mx-mn>max(.035,mx*.12)){ vec2 q=vec2(-((la+lb)-(le+lf)),((la+le)-(lb+lf))); float k=1./(min(abs(q.x),abs(q.y))+max((la+lb+le+lf)*.03,.008)); q=clamp(q*k,-6.,6.)*px; c=.5*(texture(t,vU+q*(1./3.-.5)).rgb+texture(t,vU+q*(2./3.-.5)).rgb); } }
  float bl=uBlur*smoothstep(.20,.85,r); if(bl>.002){ vec3 s=c; float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5); for(int i=1;i<=7;i++) s+=texture(t,vU-d*bl*(float(i)-j)/7.).rgb; c=s/8.; }
  c+=texture(tB,vU).rgb*uBloom; c+=uRayC*texture(tR,vU).r*uRay;
  c*=uExp; c=aces(c); c=pow(c,vec3(1./2.2)); float g=dot(c,vec3(.3,.59,.11)); c=mix(vec3(g),c,uSat); c=mix(c,c*c*(3.-2.*c),.22); c+=uLift*(1.-g)*.6;
  c*=1.-uVig*smoothstep(.35,1.1,r); c+=(fract(sin(dot(gl_FragCoord.xy+uT,vec2(12.9898,78.233)))*43758.5)-.5)*.016; c=mix(c,vec3(1.),uFlash); c=mix(c,c*vec3(1.,.55,.48),uHurt*smoothstep(.25,.9,r));
  o=vec4(c,1.);
}`;
