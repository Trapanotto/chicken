// Alle Shader. Stufen schalten über #define: HDR (Nachbearbeitung), MIRROR (Spiegelung), SHADOW (Schattenkarte), NL (Zahl der Scheinwerfer)
const COMMON = `
uniform vec3 uCam,uZen,uHor,uSunC,uSunD,uCl,uCd,uKeyC,uKeyD,uAmb; uniform vec4 uW; // Nacht, Schnee, Nässe, Blitz
uniform float uDen,uT,uDark,uExp; uniform sampler2D tN;
float lapP(float z){return mod(-z,1260.);}
float tunnel(float z){float p=lapP(z);return smoothstep(232.,244.,p)*(1.-smoothstep(382.,394.,p));}
float gallery(float z){float p=lapP(z);return smoothstep(1008.,1016.,p)*(1.-smoothstep(1094.,1102.,p));}
vec3 skyBase(vec3 d){float y=max(d.y,0.);vec3 c=mix(uHor,uZen,1.-exp(-y*3.6));float s=max(dot(d,uSunD),0.);s*=s;float s4=s*s*s*s;return c+uSunC*(s*s*.16*exp(-y*4.)+s4*s4*.35);}
vec3 fogC(vec3 d,float tun){vec3 c=mix(uHor,uZen,.35);float s=max(dot(normalize(vec3(d.x,0.,d.z)),uSunD),0.);c=c*.72+uSunC*s*s*s*.10;return mix(c+uW.w*vec3(.25,.28,.36),vec3(.20,.135,.072),tun);}
vec3 tone(vec3 c){c*=uExp;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
#ifdef HDR
#define OUT(c) vec4(min(c,vec3(60.)),1.)
#else
#define OUT(c) vec4(tone(c),1.)
#endif
`;
const LIGHT = `
uniform vec4 uL[NL]; uniform vec4 uS; // uS: Huhn x,y,z, Schattenstärke
#ifdef SHADOW
uniform sampler2DShadow tS; uniform mat4 uSM; uniform float uSP;
float shadow(vec3 p){vec4 q=uSM*vec4(p,1.);vec3 s=q.xyz*.5+.5;if(s.x<.01||s.y<.01||s.x>.99||s.y>.99||s.z>1.)return 1.;s.z-=.0012;float a=0.;
 for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1)*2.-1.;a+=texture(tS,vec3(s.xy+o*uSP*.75,s.z));a+=texture(tS,vec3(s.xy+vec2(o.x+o.y,o.x-o.y)*uSP*1.1,s.z));}
 vec2 e=abs(s.xy-.5)*2.;return mix(a*.125,1.,smoothstep(.8,.98,max(e.x,e.y)));}
#else
float shadow(vec3 p){return 1.;}
#endif
// Kandelaber alle 60 m, im Tunnel Lampen alle 12 m
vec3 lamps(vec3 p,vec3 n,float tun,float gal){float P=lapP(p.z),q=mod(P,60.)-30.;vec3 l=vec3(-6.7,9.3,0.)-vec3(p.x,p.y,-q);float d=dot(l,l);l*=inversesqrt(d);
 float g=smoothstep(626.,634.,P)*(1.-smoothstep(804.,812.,P));vec3 c=vec3(1.,.74,.45)*uDark*46.*max(dot(n,l)*.85+.15,0.)*max(l.y,0.)/(d+8.)*(1.-g)*(1.-tun)*(1.-gal);
 c+=g*uDark*vec3(.62,.60,.56)*(max(n.y,0.)*.6+.4)*exp(-max(abs(p.x+22.)-12.,0.)*.12)*.42;
 float w=.72+.28*cos((P-6.)*.5236);c+=tun*vec3(1.,.70,.38)*w*(.36+.34*max(n.y,0.)+.22*abs(n.x))*.62;
 c+=gal*vec3(1.,.76,.48)*uDark*(.12+.22*max(n.y,0.));return c;}
// Scheinwerfer eines entgegenkommenden Fahrzeugs
float beam(vec4 L,vec3 p,out vec3 l){vec3 v=p-L.xyz;float z=max(v.z,.05),a=v.x/(z+.6),b=(v.y+z*.02)/(z+.6);l=-normalize(v);return L.w*exp(-a*a*5.-b*b*9.)*smoothstep(0.,1.4,v.z)*exp(-z*.05)*(3./(2.+z*.35));}
`;
export const VS_SOLID = `
layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 aC;layout(location=3)in vec4 aM;layout(location=4)in vec2 aU;layout(location=5)in vec4 iA;layout(location=6)in vec4 iB;layout(location=7)in vec4 iC;
uniform mat4 uVP;uniform int uMode;uniform mat4 uB[11];uniform float uZ; // 0 fest, 1 Exemplare, 2 Knochen
out vec3 vP,vN;out vec4 vC,vM,vT;out vec2 vU;
void main(){vec3 p=aP,n=aN;vT=vec4(1.,1.,1.,0.);
 if(uMode==1){p*=iC.xyy;float c=cos(iC.z),s=sin(iC.z);p.yz=vec2(p.y*c-p.z*s,p.y*s+p.z*c);n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c);if(iC.x<0.)n.x=-n.x;c=cos(iA.w);s=sin(iA.w);p.xz=vec2(p.x*c+p.z*s,p.z*c-p.x*s);n.xz=vec2(n.x*c+n.z*s,n.z*c-n.x*s);p+=iA.xyz;vT=iB;}
 else if(uMode==2){mat4 b=uB[int(aM.w+.5)];p=(b*vec4(p,1.)).xyz;n=normalize(mat3(b)*n);}
 else p.z+=uZ;
 vP=p;vN=n;vC=aC;vM=vec4(aM.x/255.,aM.y/255.*16.,aM.z,uMode==1?(int(aM.z+.5)==9?mod(iC.w,2.):aM.w):0.);vU=aU;
 // Unterste Atlaszeilen: pro Fahrzeug dieselbe Nummer auf Front und Heck.
 if(uMode==1 && aM.z==2. && aU.y<.286){float id=floor(iC.w*.5);vU+=vec2(mod(id,8.)/8.,-floor(id/8.)/56.);}
 gl_Position=uVP*vec4(p,1.);}`;
export const FS_DEPTH = `void main(){}`;
export const FS_SOLID = COMMON + LIGHT + `
in vec3 vP,vN;in vec4 vC,vM,vT;in vec2 vU;out vec4 o;uniform sampler2D tA;uniform int uFP;
vec3 env(vec3 r,vec3 p,float rough,float tun,float gal){vec3 c;float y=r.y;
 vec3 s=skyBase(vec3(r.x,abs(y),r.z));
#ifdef HDR
 if(y>0.){vec2 q=r.xz/(y+.22);float n=textureLod(tN,q*vec2(.12,.05)+uT*.0009,1.+rough*4.).r;s=mix(s,mix(uCl,uCd,smoothstep(.5,.75,n))*1.1,smoothstep(.44,.6,n)*smoothstep(.02,.3,y)*.85);}
#endif
 float b=.03+rough*.45;vec3 g=uAmb*.16+uHor*.05;float tr=.10+.05*sin(r.x*17.)+.03*sin(r.x*41.);c=mix(mix(g,uAmb*.10,.5),s,smoothstep(tr-b,tr+b,y));c=mix(g,c,smoothstep(-b,b*.6,y));
 if(tun>.01){float t=(6.-p.y)/max(y,.08);vec2 q=p.xz+r.xz*t;float w=.35+rough*2.5;float a=exp(-pow((q.x+5.2)/w,2.))+exp(-pow((q.x-2.9)/w,2.));float z=abs(mod(-q.y,12.)-6.);a*=smoothstep(1.2+w,.6,z);vec3 T=mix(vec3(.10,.075,.045),vec3(.30,.215,.125),smoothstep(-.1,.5,y))+vec3(1.,.74,.44)*a*step(0.,y)*3.*(1.-rough*.7);c=mix(c,T,tun);}
 return c*(1.-gal*.65);}
void main(){vec3 C=vC.rgb*vC.rgb,P=vP,V=uCam-P;float D=length(V);V/=D;vec3 N=normalize(vN);float rough=vC.a,metal=vM.x,e=vM.y;int k=int(vM.z+.5);vec3 em=vec3(0.);
 float tun=tunnel(P.z)*step(P.y,7.4)*step(-10.4,P.x)*step(P.x,23.1),gal=gallery(P.z)*step(P.x,7.6)*step(P.y,6.6)*step(-10.,P.x),occ=1.;
 if(k==1)C*=vT.rgb;
 else if(k==2){vec2 q=vU;if(vM.w>.5)q.y-=vT.w*96./float(textureSize(tA,0).y);C=texture(tA,q).rgb;C=C*C;em=C*e*(.35+.65*uDark);}
 else if(k==8)em=C*C*e*(.55+.45*uDark);
 else if(k==11||k==12)em=vec3(.025,.33,3.8)*max(0.,vT.w*(k==11?-1.:1.));
 else if(k==9)em=C*e*(.35+2.*vM.w);
 else if(k==0)em=C*e*(.25+.75*uDark);
 else if(k>=3&&k<=7){vec2 q=k==7?P.xz+P.y*vec2(.8,-.6):k==5?P.xz:abs(N.y)>.6?P.xz:abs(N.x)>.6?P.zy:P.xy;float n=texture(tN,q*(k==7?.004:.19)).r,m=texture(tN,q*(k==7?.021:.031)+.3).g;
  if(k==4){C*=.55+.5*n+.35*m;C*=1.-.35*smoothstep(1.2,0.,P.y)*m;rough=mix(rough,.5,uW.z*.5);}
  else if(k==5){C*=mix(vec3(.55,.62,.5),vec3(1.25,1.15,.9),m)*(.55+.8*n);occ=.8+.2*n;}
  else if(k==6){C*=.6+.8*n;occ=.75;}
  else if(k==3){float y=P.y;vec2 g=abs(fract(vec2(P.z/3.,y/1.24)+.5)-.5)*vec2(3.,1.24);float s=smoothstep(.012,.03+D*.002,min(g.x,g.y));if(y<2.48){C=mix(vec3(.62,.58,.49),vec3(.42,.38,.31),m*.8)*mix(.45,1.,s)*(.75+.3*smoothstep(0.,1.4,y+n));rough=.32;}else if(y<2.68){C=vec3(.62,.03,.02);rough=.4;}else{C=vec3(.36,.33,.28)*(.45+.55*n+.35*m)*(.8+.2*smoothstep(.0,.05,abs(fract(P.z/15.)-.5)));rough=.9;}}
  else{float h=P.y+n*160.-80.,sl=N.y+m*.35-.15;C=mix(vec3(.085,.085,.095)*(.5+n),vec3(.020,.034,.022),smoothstep(330.,170.,h));C=mix(C,vec3(.52,.56,.64),smoothstep(190.-120.*uW.y,360.-120.*uW.y,h)*smoothstep(.34,.60,sl));}
  if(k!=3)C=mix(C,vec3(.78,.82,.90),uW.y*smoothstep(.25,.62,N.y+n*.25)*(1.-tun)*(1.-gal)*(k==7?.3:.92));
 }
 if(dot(N,V)<-.15&&k!=6)N=-N;
 // Alpen: eigenes Licht, weicher Dunst
 if(k==7){float l=max(dot(N,normalize(vec3(-.75,.45,.45))),0.),b=max(dot(N,uSunD)+.25,0.);vec3 c=C*(uAmb*.95+uKeyC*l*1.25+uSunC*b*.45);float f=clamp(1.-exp(-D*(.00008+uDen*.030))+.45*exp(-max(P.y,0.)*.011),0.,1.);vec3 fc=mix(skyBase(normalize(vec3(-V.x,.05,-V.z))),fogC(-V,0.),.45);o=OUT(mix(c,fc,f)+uW.w*.05);return;}
 float nv=max(dot(N,V),0.),sh=1.;
 if(tun<.99)sh=shadow(P+N*.012);
 float open=(1.-tun)*(1.-gal*.85);
 vec3 amb=mix(uAmb*(.62+.38*N.y),vec3(0.),tun)*(1.-gal*.62)*occ+uW.w*vec3(.35,.4,.5)*open*(.6+.4*N.y);
 amb*=mix(1.,.45+.55*smoothstep(-.1,.7,P.y),step(N.y,.2));
 vec3 L=amb+uKeyC*max(dot(N,uKeyD),0.)*sh*open+uSunC*max(dot(N,uSunD)*.7+.3,0.)*.16*open*occ+lamps(P,N,tun,gal);
 vec3 R=reflect(-V,N);float gl=mix(260.,6.,rough),sp=0.;vec3 S=uKeyC*open*sh*pow(max(dot(R,uKeyD),0.),gl)*(1.-rough)*2.;
 for(int i=0;i<NL;i++){if(uL[i].w<=0.)continue;vec3 l;float b=beam(uL[i],P,l);if(b<.002)continue;L+=vec3(1.,.90,.74)*b*(max(dot(N,l),0.)*.8+(k==6||uFP>0?.12:0.));S+=vec3(1.,.90,.74)*b*pow(max(dot(R,l),0.),gl)*(1.-rough)*2.;}
 float f5=pow(1.-nv,5.);float F0=k==1?.055:k==10?.07:.04;vec3 F=mix(vec3(F0),C,metal)+(1.-F0)*f5*(1.-rough*.85);
 vec3 E=env(R,P,rough,tun,gal)*(1.-rough*.5);
#ifdef HDR
 if((k==1||k==10)&&D<42.){
   float closeUp=open*(1.-smoothstep(12.,42.,D));
   float ridge=.09+.23*textureLod(tN,R.xz*.37+P.xz*.003,2.).r;
   float band=smoothstep(-.06,.055,R.y)*(1.-smoothstep(ridge-.04,ridge+.04,R.y));
   E*=1.-closeUp*.56*band;
   E+=uAmb*closeUp*.26*smoothstep(.01,.09,R.y)*(1.-smoothstep(.09,.15,R.y));
   if(k==10)L*=1.-.28*closeUp;
 }
#endif
 if(k==1)E*=.35+.65*smoothstep(.1,.7,P.y);
 vec3 c=C*(1.-metal)*L*(1.-F0)+E*F*mix(1.,.35,step(.7,rough))+S*mix(vec3(k==1||k==10?.5:.16),C,metal)+em;
 if(uFP>0)c+=C*uSunC*pow(1.-nv,3.)*.25*open;
 float dn=mix(uDen,.0042,tun),f=1.-exp(-D*dn*(1.+D*dn*.6));f*=mix(1.,.86,smoothstep(8.,60.,P.y));if(e>1.)f*=.6;
 o=OUT(mix(c,fogC(-V,tun),f));}`;

export const VS_ROAD = `layout(location=0)in vec3 aP;uniform mat4 uVP;uniform float uZ,uCz;out vec3 vP;void main(){vec3 p=vec3(aP.x,0.,aP.z+(aP.y>.5?uCz:uZ));if(aP.y<.5)p.y=.002;vP=p;gl_Position=uVP*vec4(p,1.);}`;
export const FS_ROAD = COMMON + LIGHT + `
in vec3 vP;out vec4 o;uniform vec4 uC[8],uBl;uniform vec2 uRes;uniform sampler2D tR;uniform float uFar;
#define Q(n) (float(n)/1260.)
float line(float x,float c,float w,float a){float d=abs(x-c)-w*.5;return 1.-smoothstep(-a,a,d);}
float dash(float P,float len,float per,float a){float q=mod(P,per);return smoothstep(-a,a,q)*(1.-smoothstep(len-a,len+a,q));}
void main(){vec3 P=vP,V=uCam-P;float D=length(V);V/=D;vec2 p=P.xz;float lp=lapP(P.z),tun=tunnel(P.z),gal=gallery(P.z)*step(P.x,7.6);
 float aa=max(fwidth(P.x),.004)*.8,az=max(fwidth(P.z),.01);
 vec4 n0=texture(tN,p*Q(1134)),n1=texture(tN,p*Q(252)+.37),n2=texture(tN,p*vec2(Q(63),Q(21))),n3=texture(tN,p*Q(38)+.71);
 // Asphalt: Körnung, Flickstellen, Reifenspuren, Risse
 float ln=P.x<7.?mod(P.x+7.68,4.24)-2.12:mod(P.x-8.4,3.7)-1.85,rut=exp(-pow((abs(ln)-.82)/.36,2.));
 float patchy=smoothstep(.50,.62,n2.g),gr=n0.r*.6+n1.r*.4;vec3 C=vec3(.082,.080,.078)*(.42+.85*gr)*(.82+.36*n3.r);C*=mix(1.,.72,patchy*.7)*mix(1.,.80,rut*.6);
 {float s=exp(-D*.16);C*=1.+(n0.a-.5)*.7*s;C+=vec3(.075,.072,.068)*smoothstep(.80,.98,n0.a)*s;}
 float seam=line(P.x,.80,.03,aa)+line(P.x,-3.44,.025,aa);C*=1.-.35*clamp(seam,0.,1.);
 float cr=smoothstep(.007,.0,abs(n3.g-.5+(n1.g-.5)*.16))*smoothstep(.45,.6,n2.r);C*=1.-.55*cr;
 // Nässe und Pfützen
 float wet=uW.z*(1.-tun*.62)*(1.-gal*.5),pud=smoothstep(.66-.20*wet,.73-.14*wet,n3.r*.62+n2.b*.30+rut*.10)*step(.12,wet)*smoothstep(.1,.5,wet);C*=mix(1.,.52,wet*.8);
 // Markierungen
 float rs=smoothstep(631.,633.,lp)*(1.-smoothstep(807.,809.,lp)),da=az*.7,m=0.;float d6=dash(lp,6.,18.,da);
 m=max(m,line(P.x,-7.68,.20,aa)*mix(1.,dash(lp,3.,6.,da),rs));m=max(m,line(P.x,5.04,.20,aa));m=max(m,(line(P.x,-3.44,.15,aa)+line(P.x,.80,.15,aa))*d6);
 m=max(m,line(P.x,8.45,.20,aa)+line(P.x,19.3,.20,aa)+(line(P.x,12.05,.15,aa)+line(P.x,15.55,.15,aa))*d6);
 if(rs>.5){m=max(m,line(P.x,-13.0,.15,aa)*smoothstep(655.,662.,lp)*(1.-smoothstep(778.,784.,lp))*dash(lp,3.,6.,da));if(P.x<-19.)m=max(m,dash(lp-632.-88.,.12,3.4,az*.5)*smoothstep(-33.6,-33.5,P.x)*(1.-smoothstep(-28.5,-28.4,P.x))*step(718.,lp)*step(lp,764.));}
 m*=.72+.35*smoothstep(.25,.6,n1.r);C=mix(C,vec3(.60,.58,.53)*mix(1.,.62,wet),clamp(m,0.,1.)*.9);
 // Schnee am Rand und als Schleier
 float sn=uW.y*(1.-tun)*(1.-gal);if(sn>.01){float s=smoothstep(.75,.25,rut*1.1+(1.-smoothstep(.0,1.6,min(abs(P.x+8.9),abs(P.x-6.4))))*-.9+n1.r*.5-.05)*smoothstep(.25,.6,n2.r+n0.g*.25+.25);s*=.72;C=mix(C,vec3(.62,.67,.75),s*sn);wet*=1.-s*sn*.8;pud*=1.-s*sn;}
 // Blutlache nach dem Unfall
 if(uBl.z>.01){vec2 d=p-uBl.xy;d.y*=.62;float b=smoothstep(uBl.z,uBl.z*.86,length(d)+(n1.r-.5)*.55*uBl.z+(n0.r-.5)*.05);C=mix(C,vec3(.13,.002,.002),b*.94);pud=max(pud,b);wet=max(wet,b*.7);}
 // Relief
 float hf=exp(-D*.10),b1=mix(.80,.05,pud)*mix(1.,.45,clamp(m,0.,1.));vec2 g=(n0.gb-.5)*b1*hf*1.5+(n1.gb-.5)*b1*.5*exp(-D*.03)+(n2.gb-.5)*.025;
 vec3 N=normalize(vec3(g.x,1.,g.y));float rough=mix(mix(.62,.34,wet),.05,pud);
 // Schatten unter Fahrzeugen und Huhn
 float ao=1.;for(int i=0;i<8;i++){vec2 d=max(abs(p-uC[i].xy)-uC[i].zw+vec2(.22,.25),0.);ao*=1.-.90*exp(-dot(d,d)*3.2);}
 float sh=1.,hy=max(uS.y,0.);if(tun<.99)sh=shadow(vec3(P.x,.0,P.z));
 {vec2 d=p-uS.xz;float r=.13+hy*.12;ao*=1.-uS.w*.62*exp(-dot(d,d)/(r*r))/(1.+hy*2.5);
#ifndef SHADOW
 vec2 k=-uKeyD.xz/uKeyD.y;float t=clamp(dot(d-k*hy,k)/dot(k,k),0.,.62);vec2 q=d-k*(hy+t);float w=.12*(1.-t*.7);sh*=1.-uS.w*.75*exp(-dot(q,q)/(w*w))*(1.-tun);
#endif
 }
 float open=(1.-tun)*(1.-gal*.85);
 vec3 L=uAmb*(1.-tun)*(1.-gal*.62)*ao+uKeyC*max(dot(N,uKeyD),0.)*sh*open*mix(ao,1.,.4)+lamps(P,N,tun,gal)*ao+uW.w*vec3(.35,.4,.5)*open;
 vec3 S=vec3(0.),HL=vec3(1.,.90,.74);float a=rough*rough+.004,nv=max(dot(N,V),.02);
 S+=uKeyC*open*sh*pow(max(dot(reflect(-V,N),uKeyD),0.),mix(18.,240.,1.-rough))*(1.-rough)*.8;
 for(int i=0;i<NL;i++){if(uL[i].w<=0.)continue;vec3 l;float b=beam(uL[i],P,l);L+=HL*b*.42*ao;
  vec3 lv=uL[i].xyz-P;float d2=dot(lv,lv);l=lv*inversesqrt(d2);if(lv.z>0.)continue;vec3 H=normalize(l+V);float nh=max(dot(N,H),0.),aw=a+.012,t=nh*nh*(aw*aw-1.)+1.,G=aw*aw/(3.14*t*t);float f=.03+.97*pow(1.-max(dot(H,V),0.),5.);S+=HL*uL[i].w*G*f*(.35+wet)*22./(d2+16.);}
 // Spiegelung
 float F=.022+.978*pow(1.-max(V.y,0.),5.);F*=mix(.30+.5*wet,1.,pud)*mix(.35,1.,wet);vec3 R;vec3 r=reflect(-V,N);
#ifdef MIRROR
 vec2 q=gl_FragCoord.xy/uRes+vec2(N.x,-abs(N.z)*.6)*(.10+.5/(1.+D*.25))*vec2(1.,1.3);float bl=mix(.050,.004,pud)*(1.-.5*smoothstep(10.,80.,D));float jt=n0.a*.8;
 R=textureLod(tR,q,mix(2.4,0.,pud)).rgb*.28;for(int i=1;i<4;i++){float s=(float(i)-jt)*bl;float lod=mix(2.6,.3,pud);R+=(textureLod(tR,q+vec2(0.,s),lod).rgb+textureLod(tR,q-vec2(0.,s),lod).rgb)*.12;}
#else
 r.y=abs(r.y);R=skyBase(r)*smoothstep(.02,.16,r.y+.03*sin(r.x*30.))*.9+uAmb*.06;R=mix(R,uCd,.25);if(tun>.0)R=mix(R,vec3(.20,.14,.08),tun);R*=(1.-gal*.6)*mix(.35,1.,ao);
#endif
 vec3 c=C*L+S+R*F;
 float dn=mix(uDen,.0042,tun),f=1.-exp(-D*dn*(1.+D*dn*.6));o=OUT(mix(c,fogC(-V,tun),max(f,smoothstep(uFar*.72,uFar,D))));}`;

export const VS_FULL = `out vec2 vQ;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vQ=p;gl_Position=vec4(p,1.,1.);}`;
export const FS_SKY = COMMON + `
in vec2 vQ;out vec4 o;uniform mat3 uR;uniform vec2 uTan;uniform vec4 uBolt;uniform float uFogK;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){vec3 d=normalize(uR*vec3(vQ*uTan,-1.));float y=max(d.y,0.);vec3 c=skyBase(d);
 float s=max(dot(d,uSunD),0.);c+=uSunC*(smoothstep(.9993,.9997,s)*7.*(1.-uW.x)*(1.-uFogK));
 if(uW.x>.25){vec2 g=vec2(atan(d.x,-d.z)*70.,d.y*80.),i=floor(g);float h=h21(i);vec2 f=fract(g)-.5-(vec2(h21(i+7.),h21(i+3.))-.5)*.7;c+=smoothstep(.09,.0,length(f))*step(.90,h)*(h-.86)*9.*(uW.x-.25)*smoothstep(.02,.2,y)*(.75+.25*sin(uT*3.+h*90.))*vec3(.8,.9,1.);
  vec3 M=normalize(vec3(.42,.36,-.8));float m=dot(d,M);c+=vec3(.75,.82,1.)*uW.x*(smoothstep(.99955,.99975,m)*(1.1-.5*texture(tN,d.xy*9.).r)*1.6+pow(max(m,0.),220.)*.12+pow(max(m,0.),18.)*.05);}
 // zwei Wolkenschichten, zum Horizont hin gestreckt
 vec2 p=d.xz/(y+.13);vec2 q=mat2(.985,.17,-.17,.985)*p*vec2(.10,.032)+vec2(uT*.0009,0.);float w=texture(tN,q*.6).g;
 float f=texture(tN,q+w*.10).r*.52+texture(tN,q*2.3-w*.08).g*.28+texture(tN,q*5.9+.2).r*.13+texture(tN,q*13.).b*.07;
 float cov=smoothstep(.455-.10*uFogK,.60-.06*uFogK,f),th=smoothstep(.50,.74,f);float near=pow(s,5.);
 vec3 cl=mix(uCl,uCd,th)+uSunC*near*(.42*(1.-th)+.05)+uW.w*vec3(.9,1.,1.3)*(1.-.5*th)*exp(-pow((atan(d.x,-d.z)-uBolt.x)*1.4,2.));cl*=mix(.75,1.15,texture(tN,q*3.1+.5).g);
 c=mix(c,cl,cov*smoothstep(.0,.09,y)*.93);
 if(uBolt.y>0.){float a=atan(d.x,-d.z)-uBolt.x,z=0.,k=1.;for(int i=0;i<5;i++){z+=(texture(tN,vec2(y*.9*k+uBolt.z,.3+float(i)*.17)).r-.5)*.20/k;k*=2.1;}float e=abs(a-z);c+=vec3(.7,.8,1.)*uBolt.y*(.0016/(e*e*18.+.0009)*.35)*smoothstep(.55,.35,y)*smoothstep(-.02,.0,d.y);}
 float hz=exp(-y*mix(14.,3.,uFogK));c=mix(c,fogC(d,0.),hz*mix(.35,.97,uFogK));o=OUT(c);}`;

// Leuchtpunkte: additive Scheiben; uMir = 1 zeichnet sie als Streifen auf der nassen Strasse
export const VS_GLOW = `layout(location=0)in vec4 aA;layout(location=1)in vec4 aB;uniform mat4 uVP;uniform vec3 uRt,uUp,uCam;uniform float uMir,uPx,uDen;out vec2 vQ;out vec3 vC;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec3 p=aA.xyz;float d=distance(p,uCam);float s=max(aA.w*(1.+d*.004),d*uPx);vC=aB.rgb*exp(-d*uDen*.55)*min(1.,(aA.w*aA.w*4.)/(s*s)+.15);vQ=q;
 if(uMir>.5){p.y=-p.y;vec3 w=p+uRt*q.x*s*.8+vec3(0.,1.,0.)*q.y*s*(1.5+d*.02);vec4 c=uVP*vec4(w,1.);float t=uCam.y/(uCam.y+aA.y);vec4 g=uVP*vec4(mix(uCam,aA.xyz,t)*vec3(1.,0.,1.)+vec3(0.,.03,0.),1.);c.z=g.z/g.w*c.w;gl_Position=c;}
 else gl_Position=uVP*vec4(p+(uRt*q.x+uUp*q.y)*s,1.);}`;
export const FS_GLOW = `in vec2 vQ;in vec3 vC;out vec4 o;uniform float uMir,uK;void main(){float r=dot(vQ,vQ);if(r>1.)discard;float e=1.-r,a;if(uMir>.5)a=exp(-vQ.x*vQ.x*9.)*(1.-abs(vQ.y))*e*.5;else{a=e*e*e*.16+exp(-r*42.)*.95;a+=max(0.,1.-abs(vQ.y)*22.)*e*e*.10;}o=vec4(vC*a*uK,0.);}`;

// Teilchen: 0 Gischt, 1 Tropfen, 2 Feder
export const VS_PART = `layout(location=0)in vec4 aA;layout(location=1)in vec4 aB;layout(location=2)in vec4 aC;uniform mat4 uVP;uniform vec3 uRt,uUp;out vec2 vQ;out vec4 vC;out vec2 vK;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vQ=q;vC=aB;vK=aC.yz;float c=cos(aC.x),s=sin(aC.x);q*=vec2(aC.w,1.);q=vec2(q.x*c-q.y*s,q.x*s+q.y*c)*aA.w;gl_Position=uVP*vec4(aA.xyz+uRt*q.x+uUp*q.y,1.);}`;
export const FS_PART = COMMON + `in vec2 vQ;in vec4 vC;in vec2 vK;out vec4 o;void main(){float r=dot(vQ,vQ),a;vec3 c=vC.rgb;if(vK.x<.5){if(r>1.)discard;float n=texture(tN,vQ*.16+vK.y).r;a=(1.-r)*(1.-r)*smoothstep(.15,.75,n+.25*(1.-r));}else if(vK.x<1.5){if(r>1.)discard;a=1.-r*r;c*=.55+1.3*exp(-dot(vQ-vec2(-.3,.35),vQ-vec2(-.3,.35))*7.);}else{float w=(1.-vQ.y*vQ.y)*(.75+.25*vQ.y);if(abs(vQ.x)>w)discard;a=1.;c*=.65+.35*smoothstep(0.,.12,abs(vQ.x))+.2*vQ.y;}
#ifdef HDR
 o=vec4(c,vC.a*a);
#else
 o=vec4(tone(c),vC.a*a);
#endif
}`;
// Regen und Schnee: ganz auf der Grafikkarte, ohne Daten
export const VS_RAIN = COMMON + `uniform mat4 uVP;uniform vec3 uRt,uUp;uniform vec4 uP;out vec2 vQ;out float vA; // uP: Schnee, Stärke, Tempo
vec3 h3(float n){return fract(sin(vec3(n,n+17.3,n+41.7)*vec3(12.9898,78.233,37.719))*43758.5453);}
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float id=float(gl_InstanceID);vec3 r=h3(id*.731+1.),B=uP.x>.5?vec3(15.,8.,17.):vec3(14.,9.,20.);vec3 v=uP.x>.5?vec3(.5+sin(id)*.4,-1.5-r.x*.8,.6):vec3(.7,-10.5-r.x*3.,.8);
 vec3 o=vec3(uCam.x-B.x*.5,uCam.y-B.y*.42,uCam.z-B.z*.93);vec3 p=r*B+v*uT;if(uP.x>.5)p.x+=sin(uT*1.3+id)*.35;p=mod(p-o,B)+o;float d=distance(p,uCam);
 float cv=max(tunnel(p.z),gallery(p.z)*step(p.x,7.6));vA=p.y<0.||(cv>.3&&p.y<9.)?0.:smoothstep(.5,2.,d)*(1.-smoothstep(12.,17.,d))*(.5+.5*r.y);vQ=q;vec3 w;
 if(uP.x>.5)w=p+(uRt*q.x+uUp*q.y)*(.012+.012*r.z);else{vec3 t=normalize(v+vec3(0.,0.,uP.z));w=p+uRt*q.x*(.0022+d*.00045)+t*q.y*(.16+.10*r.z);}
 gl_Position=vA<=0.?vec4(2.,2.,2.,1.):uVP*vec4(w,1.);}`;
export const FS_RAIN = COMMON + `in vec2 vQ;in float vA;uniform vec4 uP;out vec4 o;void main(){float a=uP.x>.5?smoothstep(1.,.2,dot(vQ,vQ))*.85:(1.-vQ.x*vQ.x)*(1.-vQ.y*vQ.y)*.30;vec3 c=uP.x>.5?uAmb*1.6+uKeyC*.7+.05:uAmb*1.25+uHor*.35+vec3(.06,.055,.05);
#ifdef HDR
 o=vec4(c,a*vA*uP.y);
#else
 o=vec4(tone(c),a*vA*uP.y);
#endif
}`;

// Nachbearbeitung
export const FS_DOWN = `in vec2 vQ;out vec4 o;uniform sampler2D tC;uniform vec3 uPx;void main(){vec2 u=vQ*.5+.5;vec3 c=vec3(0.);float w=0.;for(int i=0;i<4;i++){vec2 s=vec2(i&1,i>>1)*2.-1.;vec3 t=min(texture(tC,u+s*uPx.xy).rgb,vec3(24.));float l=max(t.r,max(t.g,t.b)),k=uPx.z>.5?1./(1.+l):1.;if(uPx.z>.5)t*=smoothstep(.55,1.9,l);c+=t*k;w+=k;}o=vec4(c/w,1.);}`;
export const FS_UP = `in vec2 vQ;out vec4 o;uniform sampler2D tC;uniform vec3 uPx;void main(){vec2 u=vQ*.5+.5;vec3 c=texture(tC,u).rgb*4.;for(int i=0;i<4;i++){vec2 s=vec2(i&1,i>>1)*2.-1.;c+=texture(tC,u+s*uPx.xy).rgb*2.;c+=texture(tC,u+vec2(s.x+s.y,s.x-s.y)*uPx.xy).rgb;}o=vec4(c/16.*uPx.z,1.);}`;
export const FS_COMP = COMMON + `in vec2 vQ;out vec4 o;uniform sampler2D tC,tB;uniform vec4 uF;uniform vec3 uV; // Unschärfe, Tropfen, Seitenverhältnis, Abblende; Fluchtpunkt, Korn
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec2 u=vQ*.5+.5,U=u;float dr=0.;
#ifdef LENS
 if(uF.y>.02){for(int k=0;k<2;k++){vec2 g=u*vec2(uF.z,1.)*(k==0?5.5:12.);g.y+=k==0?uT*.05:0.;vec2 i=floor(g),f=fract(g)-.5;vec2 h=vec2(h1(i+3.1+float(k)*9.),h1(i+8.7));float t=fract(uT*(.10+.12*h.x)+h.y),r=(k==0?.13:.10)*(.5+h.x)*smoothstep(0.,.08,t)*(1.-smoothstep(.55,1.,t))*step(h1(i+1.7),uF.y*.42);vec2 d=(f-(h-.5)*.6)*vec2(1.,.82);float l=length(d);if(l<r){float z=sqrt(1.-l*l/(r*r));u-=d*(1.-z*.55)*.55/(k==0?5.5:12.)*3.;dr=1.-z;}}}
#endif
 vec3 c;vec2 e=u-uV.xy;float q=dot(e,e);
 if(uF.x>.02){c=vec3(0.);float j=h1(gl_FragCoord.xy+floor(fract(uT)*61.)*17.);for(int i=0;i<8;i++){float t=(float(i)+j)/8.;c+=texture(tC,u-e*t*uF.x*.16*smoothstep(.02,.5,q)).rgb;}c*=.125;}else c=texture(tC,u).rgb;
 c+=texture(tB,U).rgb*.55;c*=1.-dr*.16;vec2 v=(U-.5)*vec2(1.05,.95);c*=1.-dot(v,v)*.62;c=tone(c);
 // leichte Farbstimmung: kühle Tiefen, warme Lichter
 float l=dot(c,vec3(.3,.6,.1));c=mix(vec3(l),c,1.10);c+=mix(vec3(-.006,.000,.012),vec3(.012,.004,-.010),smoothstep(.1,.7,l));c+=(h1(gl_FragCoord.xy+floor(fract(uT*3.1)*61.)*37.)-.5)*uV.z;o=vec4(c*uF.w,1.);}`;
