/* Pintura con cuerpo.
   Cada punto del lienzo guarda ocho bandas de color (absorción K/S, teoría de Kubelka-Munk) y un grosor.
   El pincel es un manojo de cerdas: cada una lleva su carga y su color, suelta pintura y recoge la que pisa.
   La física va en la CPU; WebGL2 sólo ilumina el relieve.

   Viene de «¿De qué color es lo blanco?» (blanco/pintura.js). Aquí se añade:
   - cubre: cuánto tapa cada pigmento. Se guarda absorción (8 bandas) y dispersión (1) por separado,
     así que los pigmentos fuertes tiñen más y las capas finas dejan ver lo que hay debajo.
   - seca(): la pintura pasa a ser fondo, con su relieve, y se puede pintar encima sin arrastrarla.
   - zona: máscara opcional; el pincel solo pinta donde vale 1.
   Para Óleo se añade:
   - antes(x0,y0,x1,y1): aviso opcional justo antes de tocar una parte de la superficie. Con él se deshace y se guarda.
   - zoom: cuánto se ha acercado la vista, para dibujar con más detalle.
   - cuerpo: cuánto se marca el relieve al iluminarlo. En la paleta, menos, para ver bien el color.
   - pasta: cuánta pintura carga el pincel (1 a 4). Con más, deja más cuerpo y dura lo mismo.
   - incl: cuánto se tumba el lápiz (0 de pie, 1 tumbado; null si no hay lápiz). Tumbado, el pincel apoya la panza y abre más.
   - agua: cuánta trementina lleva el pincel (0 a 1). Con ella la pintura se aclara hasta quedar en aguada, sin relieve; se gasta con la
     pintura, así que la mezcla no se espesa sola. Sobre pintura fresca disuelve y levanta; sobre una aguada que ya agarra, aclara hasta bajo.
     Apunta en fresco cuándo se dio cada punto.
   - moja2: solo en la paleta; cuánta trementina hay en cada punto de las mezclas, que el pincel puede coger de ahí.
   - gotas: opcional; los chorreones que bajan por el lienzo. Con el pincel empapado salen solos y escurre() los mueve.
   - fresco: opcional; por cada punto, el instante (reloj) de la aguada que aún no ha secado. Cuadro se encarga de secarla.
   - formas de pincel: new Pincel('plano' | 'redondo' | 'abanico'). Sin forma, la lengua de gato de siempre. */
{
const B=8,C=9,lim=(v,a,b)=>v<a?a:v>b?b:v,mez=(a,b,t)=>a+(b-a)*t;
const azar=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};

/* ---- color ---- */
/* reflectancia aproximada de cada pigmento a 420, 460 … 700 nm.
   Ultramar, cobalto, viridiana y cadmio están ajustados por cómo mezclan (rebajados con blanco, entre ellos y con granza),
   a partir de óleos medidos con espectrofotómetro: Asadi Shahmirzadi, Babaei y Seidel, «A Multispectral Dataset of Oil
   and Watercolor Paints», 2020 (doi 10.2352/ISSN.2470-1173.2020.5.MAAP-107, CC BY 4.0). Las curvas se leyeron de sus
   gráficas, quitando el reflejo de la superficie, que apaga las mezclas si se cuenta como color. La fuerza con que
   tiñe cada uno no viene en el artículo: es una elección. Por eso no hay que retocarlos mirando solo el montón.
   La quinacridona imita la muestra de pantalla del óleo Van Gogh de Royal Talens (366); la granza (331) es aproximada. */
const ESPECTRO={
  blanco:[.80,.90,.93,.94,.94,.94,.94,.94],
  amarillo:[.05,.055,.27,.80,.89,.91,.91,.91],
  ocre:[.065,.085,.14,.29,.46,.51,.53,.56],
  bermellon:[.05,.05,.05,.06,.18,.68,.80,.84],
  ultramar:[.16,.197,.1,.023,.012,.015,.034,.091],
  cobalto:[.247,.275,.27,.042,.007,.021,.333,.7],
  laca:[.20,.18,.09,.055,.10,.44,.70,.80],
  viridiana:[.014,.056,.087,.057,.02,.006,.028,.074],   // casi negra en masa; con granza, negro cromático
  naranja:[.05,.05,.055,.12,.55,.80,.86,.88],
  cadmio:[.032,.026,.161,.508,.715,.839,.898,.918],
  quinacridona:[.088,.072,.034,.022,.057,.356,.63,.762],
  granza:[.039,.033,.021,.017,.022,.118,.311,.476],
  sombra:[.04,.045,.055,.08,.115,.14,.16,.18],
  negro:[.046,.046,.043,.040,.037,.036,.036,.036]};
const ks=R=>Float32Array.from(R,r=>(1-r)*(1-r)/(2*r)),refl=k=>1+k-Math.sqrt(k*k+2*k);
/* poder cubriente aproximado: 1 tapa, 0 es un cristal */
const CUBRE={blanco:1,cadmio:.64,quinacridona:.35,granza:.3,amarillo:.8,ocre:.75,bermellon:1,naranja:.9,ultramar:.16,cobalto:.2,laca:.35,viridiana:.24,sombra:.6,negro:.8};
const PIG=Object.fromEntries(Object.entries(ESPECTRO).map(([n,r])=>[n,Float32Array.from([...ks(r).map(k=>k*CUBRE[n]),CUBRE[n]])]));
/* bandas -> sRGB lineal, con luz D65 y observador CIE 1931 */
const M=(()=>{const x=[.1344,.2908,.0049,.2904,.9163,.8544,.1649,.0114],y=[.004,.06,.323,.954,.87,.381,.061,.0041],z=[.6456,1.6692,.272,.0203,.0017,.0002,0,0],
  D=[93.4,117.8,109.4,104.4,95.8,87.7,80.2,71.6],w=[.9505,1,1.089],
  F=[x,y,z].map((c,j)=>{const f=c.map((v,i)=>v*D[i]),s=f.reduce((a,b)=>a+b);return f.map(v=>v/s*w[j])});
  return[[3.2406,-1.5372,-.4986],[-.9689,1.8758,.0415],[.0557,-.2040,1.0570]].map(r=>Float32Array.from({length:B},(_,i)=>r[0]*F[0][i]+r[1]*F[1][i]+r[2]*F[2][i]))})();
const GAMMA=Uint8Array.from({length:4097},(_,i)=>{const v=i/4096;return Math.round(255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055))});
const lineal=k=>{const o=[0,0,0];for(let b=0;b<B;b++){const r=refl(k[b]/k[B]);o[0]+=M[0][b]*r;o[1]+=M[1][b]*r;o[2]+=M[2][b]*r}return o.map(v=>lim(v,0,1))};
const css=k=>'rgb('+lineal(k).map(v=>GAMMA[v*4096|0]).join()+')';
const mezcla=o=>{const k=new Float32Array(C);let s=0;for(const n in o){s+=o[n];for(let b=0;b<C;b++)k[b]+=PIG[n][b]*o[n]}for(let b=0;b<C;b++)k[b]/=s;return k};
/* claridad, saturación y matiz (CIELAB, D65) */
const lab=k=>{const[r,g,b]=lineal(k),f=t=>t>.008856?Math.cbrt(t):7.787*t+16/116,X=f((.4124*r+.3576*g+.1805*b)/.9505),Y=f(.2126*r+.7152*g+.0722*b),Z=f((.0193*r+.1192*g+.9505*b)/1.089);
  const L=116*Y-16,A=500*(X-Y),Q=200*(Y-Z);return{L,a:A,b:Q,C:Math.hypot(A,Q),h:(Math.atan2(Q,A)*180/Math.PI+360)%360}};

/* ---- superficie ---- */
const VS=`#version 300 es
in vec2 p;out vec2 u;void main(){u=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0,1);}`;
const FS=`#version 300 es
precision highp float;in vec2 u;out vec4 o;
uniform sampler2D C,A,T;uniform vec2 t;uniform vec3 L;uniform float trama,brillo,cuerpo;
float g(vec2 q){float h=texture(A,q).r;return h*2.6*cuerpo+texture(T,q*t/256.).r*trama*exp(-h*2.2);}
void main(){vec2 e=1./t;
  float h=g(u),x=g(u+vec2(e.x,0))-g(u-vec2(e.x,0)),y=g(u+vec2(0,e.y))-g(u-vec2(0,e.y));
  vec3 n=normalize(vec3(-x*.62,-y*.62,1.));
  float s=0.;vec2 d=normalize(L.xy)*e;float k=L.z/length(L.xy);
  for(int i=1;i<9;i++){float r=float(i)*1.25;s=max(s,(g(u+d*r)-h)*1.05-r*k);}
  float luz=max(dot(n,L),0.)/L.z,som=1.-.5*smoothstep(0.,1.4,s);
  vec3 c=pow(texture(C,u).rgb,vec3(2.2));
  float grueso=smoothstep(.08,.62,texture(A,u).r);
  c*=.40+.60*min(luz,1.9)*som;
  vec3 m=normalize(L+vec3(0,0,1));
  float b=pow(max(dot(n,m),0.),46.)-pow(m.z,46.);
  c+=max(b,0.)*brillo*(.1+.9*grueso)*som*vec3(1.,.96,.88);
  o=vec4(pow(c,vec3(1./2.2)),1);}`;
/* trama de la tela: hilos que pasan por encima y por debajo */
const TR=(()=>{const r=azar(11),a=new Float32Array(65536),v=Array.from({length:128},()=>r()),w=Array.from({length:128},()=>r());
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){const i=x>>2,j=y>>2,fx=Math.sin(((x&3)+.5)/4*Math.PI),fy=Math.sin(((y&3)+.5)/4*Math.PI);
    a[y*256+x]=lim(((i+j)&1?fx*(.75+.5*v[i]):fy*(.75+.5*w[j]))*.8+r()*.16,0,1)}return a})();

const T8=new Uint8Array(B),LS=64,CUAD=Float32Array.from({length:256},(_,i)=>(i/255)**2);
class Superficie{
  constructor(cv,W,H,o={}){Object.assign(this,{cv,W,H,trama:o.trama??.5,brillo:o.brillo??.5,cuerpo:o.cuerpo??1,luz:[-.62,-.5,.6]});
    this.k=new Float32Array(W*H*C);this.h=new Float32Array(W*H);this.hs=new Float32Array(W*H);this.alto=new Float32Array(W*H);this.zona=null;
    const F=Uint8Array.from({length:B},(_,b)=>Math.round(255*Math.sqrt(refl(o.fondo[b]/o.fondo[B]))));this.base=F;this.sec=new Uint8Array(W*H*B);for(let i=0;i<W*H;i++)this.sec.set(F,i*B);
    this.rgb=new Uint8Array(W*H*4);
    /* lo que hay que volver a dibujar, por losas: así dos cosas lejanas no obligan a rehacer lo que hay entre medias */
    this.lc=Math.ceil(W/LS);this.lr=new Int16Array(this.lc*Math.ceil(H/LS)*4);this.ls=[];
    this.gl=cv.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true});
    if(this.gl)this.prepara();else{this.c2=cv.getContext('2d');cv.width=W;cv.height=H}
    cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>{this.prepara();this.sucio(0,0,W,H)});
    this.sucio(0,0,W,H)}
  prepara(){const g=this.gl,P=g.createProgram();for(const[t,s]of[[g.VERTEX_SHADER,VS],[g.FRAGMENT_SHADER,FS]]){const h=g.createShader(t);g.shaderSource(h,s);g.compileShader(h);if(!g.getShaderParameter(h,g.COMPILE_STATUS))console.error(g.getShaderInfoLog(h));g.attachShader(P,h)}
    g.linkProgram(P);g.useProgram(P);this.U=n=>g.getUniformLocation(P,n);
    g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);
    const a=g.getAttribLocation(P,'p');g.enableVertexAttribArray(a);g.vertexAttribPointer(a,2,g.FLOAT,false,0,0);g.pixelStorei(g.UNPACK_ALIGNMENT,1);
    const tex=(u,n,r)=>{const t=g.createTexture();g.activeTexture(g.TEXTURE0+u);g.bindTexture(g.TEXTURE_2D,t);g.uniform1i(this.U(n),u);
      for(const f of[g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,f,g.LINEAR);for(const w of[g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,w,r)};
    tex(0,'C',g.CLAMP_TO_EDGE);g.texStorage2D(g.TEXTURE_2D,1,g.RGBA8,this.W,this.H);
    tex(1,'A',g.CLAMP_TO_EDGE);g.texStorage2D(g.TEXTURE_2D,1,g.R16F,this.W,this.H);
    tex(2,'T',g.REPEAT);g.texImage2D(g.TEXTURE_2D,0,g.R16F,256,256,0,g.RED,g.FLOAT,TR);
    g.uniform2f(this.U('t'),this.W,this.H)}
  sucio(x0,y0,x1,y1){const{lc,lr,ls}=this;x0=Math.max(0,x0|0);y0=Math.max(0,y0|0);x1=Math.min(this.W,Math.ceil(x1));y1=Math.min(this.H,Math.ceil(y1));if(!(x1>x0&&y1>y0))return;
    for(let v=y0/LS|0;v*LS<y1;v++)for(let u=x0/LS|0;u*LS<x1;u++){const i=(v*lc+u)*4,a=Math.max(x0,u*LS),b=Math.max(y0,v*LS),c=Math.min(x1,u*LS+LS),d=Math.min(y1,v*LS+LS);
      if(!lr[i+2]){ls.push(i);lr[i]=a;lr[i+1]=b;lr[i+2]=c;lr[i+3]=d}
      else{if(a<lr[i])lr[i]=a;if(b<lr[i+1])lr[i+1]=b;if(c>lr[i+2])lr[i+2]=c;if(d>lr[i+3])lr[i+3]=d}}}
  mide(){const c=this.cv,d0=Math.min(devicePixelRatio||1,2),z=this.zoom||1,d=z>1?Math.max(d0,Math.min(d0*z,this.W*1.7/c.clientWidth)):d0,w=Math.round(c.clientWidth*d),h=Math.round(c.clientHeight*d);if(this.gl&&w&&(w!==this.cv.width||h!==this.cv.height)){this.cv.width=w;this.cv.height=h;this.rever=true}}
  /* capa de pintura de grosor h sobre el fondo seco (Kubelka-Munk con espesor) */
  capa(i,b){const g=this.sec[i*B+b]/255,Rg=g*g,h=this.h[i];if(h<=.002)return Rg;
    const S=this.k[i*C+B],q=this.k[i*C+b]/S,R=1+q-Math.sqrt(q*q+2*q),I=1/R,z=S*h*CUERPO*(I-R);if(z>7)return R;
    const E=Math.exp(-z),u=Rg-R,v=Rg-I;return(E*I*u-R*v)/(E*u-v)}
  /* lo mismo que capa(), con las ocho bandas seguidas: es lo que más se repite al pintar */
  colorea(x0,y0,x1,y1){const{W,h,hs,alto,rgb,k,sec}=this,[m0,m1,m2]=M;
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=y*W+x,n=i*4,hi=h[i],s=i*B;let r=0,v=0,a=0;
      if(hi<=.002)for(let b=0;b<B;b++){const R=CUAD[sec[s+b]];r+=m0[b]*R;v+=m1[b]*R;a+=m2[b]*R}
      else{const J=i*C,S=k[J+B],e=S*hi*CUERPO*2;
        for(let b=0;b<B;b++){const q=k[J+b]/S,f=Math.sqrt(q*q+2*q),z=e*f;let R=1+q-f;
          if(z<=7){const Rg=CUAD[sec[s+b]],I=1+q+f,E=Math.exp(-z),u=Rg-R,w=Rg-I;R=(E*I*u-R*w)/(E*u-w)}
          r+=m0[b]*R;v+=m1[b]*R;a+=m2[b]*R}}
      alto[i]=hi+hs[i];rgb[n]=GAMMA[lim(r,0,1)*4096|0];rgb[n+1]=GAMMA[lim(v,0,1)*4096|0];rgb[n+2]=GAMMA[lim(a,0,1)*4096|0];rgb[n+3]=255}}
  /* deja secar: lo pintado pasa a ser fondo */
  seca(relieve=.55){for(let i=0;i<this.h.length;i++)if(this.h[i]>.002)this.fija(i,this.hs[i]*.4+this.h[i]*relieve);this.sucio(0,0,this.W,this.H)}
  /* seca un solo punto; r: el relieve que queda */
  fija(i,r){for(let b=0;b<B;b++)T8[b]=Math.round(255*Math.sqrt(lim(this.capa(i,b),0,1)));this.sec.set(T8,i*B);this.hs[i]=r;this.h[i]=0}
  /* guarda y repone el estado entero, para tener varios cuadros en un mismo lienzo */
  saca(){const{k,h,hs,sec,zona}=this;return{k,h,hs,sec,zona}}
  mete(e){Object.assign(this,e);this.sucio(0,0,this.W,this.H)}
  nuevo(){const n=this.W*this.H,sec=new Uint8Array(n*B);for(let i=0;i<n;i++)sec.set(this.base,i*B);return{k:new Float32Array(n*C),h:new Float32Array(n),hs:new Float32Array(n),sec,zona:null}}
  pinta(){const{gl:g,ls,lr,W,H,rever}=this;if(!ls.length&&!rever)return;
    let l=[],X0=W,Y0=H,X1=0,Y1=0;
    for(const i of ls){const q=[lr[i],lr[i+1],lr[i+2],lr[i+3]];lr[i+2]=0;this.colorea(...q);l.push(q);X0=Math.min(X0,q[0]);Y0=Math.min(Y0,q[1]);X1=Math.max(X1,q[2]);Y1=Math.max(Y1,q[3])}
    ls.length=0;this.rever=false;
    if(!g){this.c2.putImageData(new ImageData(new Uint8ClampedArray(this.rgb.buffer),W,H),0,0);return}
    if(l.length>48)l=[[X0,Y0,X1,Y1]];
    if(l.length){g.pixelStorei(g.UNPACK_ROW_LENGTH,W);
      for(const[u,f,t,d]of[[g.TEXTURE0,g.RGBA,g.UNSIGNED_BYTE,this.rgb],[g.TEXTURE1,g.RED,g.FLOAT,this.alto]]){g.activeTexture(u);
        for(const[x,y,X,Y]of l){g.pixelStorei(g.UNPACK_SKIP_PIXELS,x);g.pixelStorei(g.UNPACK_SKIP_ROWS,y);g.texSubImage2D(g.TEXTURE_2D,0,x,y,X-x,Y-y,f,t,d)}}
      for(const p of[g.UNPACK_ROW_LENGTH,g.UNPACK_SKIP_PIXELS,g.UNPACK_SKIP_ROWS])g.pixelStorei(p,0)}
    const w=this.cv.width,a=this.cv.height;g.viewport(0,0,w,a);const n=Math.hypot(...this.luz);g.uniform3f(this.U('L'),this.luz[0]/n,this.luz[1]/n,this.luz[2]/n);
    g.uniform1f(this.U('trama'),this.trama);g.uniform1f(this.U('brillo'),this.brillo);g.uniform1f(this.U('cuerpo'),this.cuerpo);
    if(rever){g.drawArrays(g.TRIANGLES,0,3);return}
    /* solo se ilumina lo que ha cambiado, y un margen: la sombra de un relieve llega a doce puntos */
    g.enable(g.SCISSOR_TEST);
    for(const[x,y,X,Y]of l){const u=Math.max(0,Math.floor((x-12)*w/W)),v=Math.max(0,Math.floor((H-Y-12)*a/H));g.scissor(u,v,Math.min(w,Math.ceil((X+12)*w/W))-u,Math.min(a,Math.ceil((H-y+12)*a/H))-v);g.drawArrays(g.TRIANGLES,0,3)}
    g.disable(g.SCISSOR_TEST)}
  /* un montón de pintura recién salido del tubo */
  monton(x,y,r,q,s=1){const R=azar(s*97),f=[R()*6,R()*6,R()*6];
    for(let j=Math.max(0,y-r*1.4|0);j<Math.min(this.H,y+r*1.4);j++)for(let i=Math.max(0,x-r*1.4|0);i<Math.min(this.W,x+r*1.4);i++){
      const a=Math.atan2(j-y,i-x),d=Math.hypot(i-x,j-y)/(r*(1+.09*Math.sin(a*2+f[0])+.06*Math.sin(a*3+f[1])+.03*Math.sin(a*7+f[2])));if(d>=1)continue;
      const n=j*this.W+i,z=Math.sqrt(1-d*d)*(r*.17)+.35*Math.sin(d*9+a*1.0+f[1])*(1-d);this.h[n]=Math.max(.3,z);for(let b=0;b<C;b++)this.k[n*C+b]=q[b]}
    this.sucio(x-r*1.5,y-r*1.5,x+r*1.5,y+r*1.5)}
  /* pasar la espátula: queda la mancha en los poros de la tela */
  raspa(f=.05){for(let i=0;i<this.h.length;i++)this.h[i]*=f*(.5+1.6*(1-TR[((i/this.W|0)&255)*256+(i%this.W&255)]));this.sucio(0,0,this.W,this.H)}
  /* limpiar con un trapo el hueco de una forma: dentro(x,y). resto: lo que queda */
  reserva(dentro,x0,y0,x1,y1,resto=.03){for(let y=y0|0;y<y1;y++)for(let x=x0|0;x<x1;x++)if(dentro(x,y))this.h[y*this.W+x]*=resto;this.sucio(x0,y0,x1,y1)}
  /* los chorreones: bajan t milisegundos, dejan un reguero fino y acaban en una gota. Devuelve si queda alguno */
  escurre(t){const{W,H,h,k,fresco:fr}=this;
    for(const g of this.gotas){
      g.pausa-=t;if(g.pausa>0)continue;
      let n=g.resto+t*g.v*(.25+.75*g.queda/g.largo);g.resto=n%1;n=Math.min(n|0,40);if(!n)continue;
      const ancho=g.r+3,y0=g.y;this.antes?.(g.x-ancho-4,y0-2,g.x+ancho+4,y0+n+ancho+2);
      for(;n-->0&&g.queda>0;){g.y++;g.queda--;if(g.y>=H-2){g.queda=0;break}
        g.x+=(TR[(g.y&255)*256+(g.x&255)]-.5)*.22+Math.sin(g.y*.05+g.f)*.07;
        const R=g.r*1.3,fin=g.queda<R*2,r=fin?Math.max(g.r*.8*(g.queda>R),R*Math.sqrt(Math.max(.02,1-(g.queda/R-1)**2))):g.r*(.8+.2*Math.sin(g.y*.031+g.f)),alto=.0115*g.L*(fin?1.5:Math.min(1,(g.largo-g.queda)/12));
        for(let X=Math.max(1,Math.ceil(g.x-r));X<=Math.min(W-2,g.x+r);X++){const j=g.y*W+X,J=j*C,u=(X-g.x)/r,q=(1-u*u)*(.7+.6*(1-TR[(g.y&255)*256+(X&255)]));
          if(h[j]>.02)for(let b=0;b<C;b++)g.k[b]+=(k[J+b]-g.k[b])*.004;      // disuelve un poco la pintura que cruza
          const pon=h[j]<.05?Math.max(0,alto*q-h[j]*.45):alto*q*.15;if(pon<2e-5)continue;
          const m=pon/(pon+Math.min(h[j],.34)*.55+1e-5);for(let b=0;b<C;b++)k[J+b]+=(g.k[b]-k[J+b])*m;
          h[j]+=pon;if(fr&&h[j]<.06)fr[j]=this.reloj}}
      if(Math.random()<.012)g.pausa=80+Math.random()*500;                    // se para, se carga y sigue
      this.sucio(g.x-ancho-4,y0-2,g.x+ancho+4,g.y+3)}
    this.gotas=this.gotas.filter(g=>g.queda>0);return this.gotas.length>0}
  limpia(){this.h.fill(0);this.sucio(0,0,this.W,this.H)}
}

/* ---- pincel ---- */
const CUERPO=13;
const N=96,CAP=150,PUNTA=62;
/* cerdas(i,azar): [a lo ancho, a lo largo], de -1 a 1 · ancho(p): cuánto abre según la presión · lar: cuánto apoya a lo largo
   deja: pintura que suelta · toca: cuánto le cuesta llegar a la tela · punta: entra fino y se va abriendo
   tumba: cuánto ensancha al tumbarlo · salta: cuánto se despegan los mechones a ratos */
const FORMAS={
  /* filo recto: el ancho casi no cambia y los bordes salen limpios */
  plano:{cerdas:(i,r)=>[lim(((i*.61803)%1)*2-1+(r()-.5)*.03,-1,1),r()*2-1],ancho:p=>.84+.16*p,lar:.13,deja:1,toca:.1,tumba:.35},
  /* mechón en punta: apenas apoyado, una línea; apretando, se abre */
  redondo:{cerdas:(i,r)=>{const a=r()*6.283,d=Math.sqrt((i*.7548+r()*.02)%1);return[d*Math.cos(a),d*Math.sin(a)]},ancho:p=>.1+.8*p**1.35,lar:1,deja:.62,toca:.22,tumba:.5,punta:true},
  /* mechones sueltos en arco: rayas finas con aire entre ellas */
  abanico:{cerdas:(i,r)=>{const m=i%15,g=Math.sin(m*12.99)*.5,c=(m+.5)/15*2-1+g*.09,w=c+(r()+r()-1)*(.05+.09*Math.abs(Math.sin(m*3.7)));return[w,-w*w*2.2+1+(r()-.5)*.9,m*2.4+r()*.35]},ancho:p=>.76+.28*p,lar:.2,deja:.6,toca:-.06,tumba:.3,salta:.34}};
class Pincel{
  constructor(forma){this.forma=FORMAS[forma]||null;const r=azar(5);this.o=new Float32Array(N);this.v=new Float32Array(N);this.z=new Float32Array(N);this.L=new Float32Array(N);this.q=new Float32Array(N*C).fill(.05);this.f=new Float32Array(N);
    for(let i=0;i<N;i++){this.o[i]=lim(((i*.61803)%1)*2-1+(r()-.5)*.03,-1,1);this.v[i]=(r()*2-1)*Math.sqrt(1-this.o[i]**2*.8);this.z[i]=r();this.f[i]=r()*6.28;if(this.forma){const[a,b,c]=this.forma.cerdas(i,r);this.o[i]=a;this.v[i]=b;if(c!=null)this.f[i]=c}}
    this.R=22;this.suelta=null;this.pasta=1;this.salto=2.2;this.incl=null;this.agua=0;this.colmo=0}
  /* para arrepentirse de una pincelada */
  estado(){return[this.L.slice(),this.q.slice(),this.pasta,this.agua]}
  vuelve(s){this.S=null;this.L.set(s[0]);this.q.set(s[1]);this.pasta=s[2];this.agua=s[3]||0}
  /* cuánto de aguada tiene lo que suelta: 0, pintura del tubo; 1, trementina teñida */
  get magra(){const w=this.agua;return w<.02?0:lim(1.25*w/(w+.3*Math.min(1,this.carga)*Math.sqrt(this.pasta)),0,1)}
  get carga(){let s=0;for(const l of this.L)s+=l;return s/N}
  color(){const k=new Float32Array(C);for(let i=0;i<N;i++)for(let b=0;b<C;b++)k[b]+=this.q[i*C+b]/N;return k}
  /* una pizca: añade t partes de pintura al pincel ya cargado */
  pizca(q,t){for(let i=0;i<N;i++){this.L[i]=Math.max(this.L[i],.75);for(let b=0;b<C;b++)this.q[i*C+b]=mez(this.q[i*C+b],q[b],t)}}
  moja(q,carga=1,resto=.003){for(let i=0;i<N;i++){this.L[i]=carga*(.62+.55*this.z[(i*37)%N]);for(let b=0;b<C;b++)this.q[i*C+b]=mez(q[b],this.q[i*C+b],resto)}}
  trapo(){this.pasta=1;this.agua=0;for(let i=0;i<N;i++){this.L[i]*=.02}}
  /* R en puntos de la superficie; pelo: una cerda que se escapa */
  baja(S,x,y,p,R=this.R,pelo=0){this.S=S;this.r=R;if(this.a!=null)this.ult=this.a;this.a=null;this.x=this.mx=x;this.y=this.my=y;this.p=p;this.resto=0;this.d=this.dw=0;this.ux=this.uy=null;this.pelo=pelo;if(!this.forma)this.paso(x,y,p*.8)}
  mueve(x,y,p){/* con forma, espera a saber hacia dónde va: así entra ya bien puesto */
    if(this.forma&&this.a==null&&Math.hypot(x-this.x,y-this.y)<Math.max(2,this.r*.14)){this.p=Math.max(this.p,p);return}
    const nx=mez(this.x,x,.7),ny=mez(this.y,y,.7);if(Math.hypot(nx-this.x,ny-this.y)<.4)return;
    const kx=(this.x+nx)/2,ky=(this.y+ny)/2;this.tramo(this.mx,this.my,this.x,this.y,kx,ky,this.p,p);this.mx=kx;this.my=ky;this.x=nx;this.y=ny;this.p=p}
  sube(){if(this.S&&this.forma&&this.a==null)this.toque();else if(this.S&&this.d>2)this.tramo(this.mx,this.my,(this.mx+this.x)/2,(this.my+this.y)/2,this.x,this.y,this.p,this.p*.25);this.S=null}
  /* un toque sin arrastrar: deja su huella */
  toque(){this.a=this.ult??-1.57;this.d=this.r*2;const a=this.a;for(let i=0;i<8;i++){if(this.forma.punta)this.a=a+i*.8;this.paso(this.x,this.y,this.p*(.65+.05*i))}this.a=a}
  tramo(ax,ay,cx,cy,bx,by,p0,p1){const l=Math.hypot(cx-ax,cy-ay)+Math.hypot(bx-cx,by-cy);if(!l)return;/* un pincel muy gordo avanza a pasos más largos, y en cada uno deja en proporción */
    const e=lim(this.r*.07,Math.min(1,this.salto),this.salto===2.2?Math.max(2.2,this.r*.045):this.salto),f0=Math.max(1,e/Math.max(2.2,this.salto));let s=e-this.resto;
    for(;s<=l;s+=e){const t=s/l,u=1-t,a=Math.atan2(u*(cy-ay)+t*(by-cy),u*(cx-ax)+t*(bx-cx));
      let g=0;/* el pincel no tiene delante ni detrás: al volver sobre lo andado no da la vuelta, y de lado gira despacio, como en la mano */
      if(this.a==null)this.a=a;else{const k=a-this.a,c=Math.cos(k);if(this.fija)this.canto=1-lim(Math.abs(c)/.4,0,1);else{const q=Math.atan(Math.tan(k));g=q*(.15+.85*c*c)*Math.min(1,e/(this.r*.6))}}
      const x=u*u*ax+2*u*t*cx+t*t*bx,y=u*u*ay+2*u*t*cy+t*t*by,p=mez(p0,p1,t),X=this.ux??x,Y=this.uy??y;
      /* si gira, pasos intermedios: la punta de fuera recorre más que el centro */
      const m=Math.min(12,Math.ceil(Math.abs(g)*this.r/1.6)||1);for(let i=1;i<=m;i++){this.a+=g/m;this.d+=e/m;this.paso(mez(X,x,i/m),mez(Y,y,i/m),p,f0/m)}
      this.ux=x;this.uy=y}
    this.resto=l-(s-e)}
  paso(x,y,p,f1=1){/* un pincel gordo pisa muchos más puntos: carga más pintura en proporción. Sin esto se vacía y se ensucia antes de mezclar */
    const s1=mez(1,f1,.75),cabe=Math.max(1,this.r/21)**2.3;const S=this.S,{W,H,k,h,zona:Z}=S,{o,v,z,L,q,f}=this,a=this.a??-.6,tx=Math.cos(a),ty=Math.sin(a),nx=-ty,ny=tx;
    const I=this.incl||0,pa=1+(this.pasta-1)*1.6,F=this.forma,lar=F?F.lar+(1-F.lar)*.3*I:.34+.3*I,R=F?this.r*F.ancho(F.punta?p*lim(.25+this.d/(this.r*1.8),0,1):p)*(1+F.tumba*I):this.r*(.5+.62*p)*(1+.7*I),deja=F?F.deja:1,toca=F?F.toca:0,salta=F&&F.salta||0,ds=this.d/this.r,n=Math.round(lim(this.r*2.4,20,N)),rk=Math.max(1.15,R*2/n*1.55),rr=rk*rk,fr=S.fresco,ya=S.reloj||1,mj=S.moja2,A=this.magra*(mj?.7:1),es=(1-A)**2,rt=(S.trama>0?1:.08)*(1-.45*A),sec=A&&S.bajo?S.sec:null,bajo=S.bajo;
    /* lo recorrido desde el último paso, en radios: gasta trementina y pintura a la vez */
    const an=lim((this.d-this.dw)/this.r,0,.5),va=A&&!mj?1-an*(.003+.0045*this.agua)/Math.max(this.agua,.02):1;this.dw=this.d;let hm=0,sm=0;
    if(S.antes){const m=R*((this.pelo?1.7:F?1.35:1.2)+I)+rk*2+4;S.antes(x-m,y-m,x+m,y+m)}
    for(let i=0;i<n;i++){
      const w=o[i]+Math.sin(this.d*.012+f[i])*.035,bx=x+nx*w*R+tx*v[i]*R*lar,by=y+ny*w*R+ty*v[i]*R*lar;
      const gr=pa>1?lim(1+(pa-1)*.32*(z[(i*53)%N]*2-1.1),.12,3):1;const l=L[i],llega=l*1.9+p*.95-.62-z[i]*.42+toca+A*.4*(1-Math.min(1,l))+(salta?salta*(Math.sin(ds*.55+f[i]*1.7)+Math.sin(ds*.21+f[i]*3.1))*.5:0),borde=Math.abs(w)>.84?1.45:1;let pone=0,coge=0;
      const x0=Math.max(1,Math.ceil(bx-rk)),x1=Math.min(W-2,Math.floor(bx+rk)),y0=Math.max(1,Math.ceil(by-rk)),y1=Math.min(H-2,Math.floor(by+rk)),qi=i*C;
      for(let Y=y0;Y<=y1;Y++)for(let X=x0,dy=(Y-by)*(Y-by),ty0=(Y&255)*256;X<=x1;X++){const D=((X-bx)*(X-bx)+dy)/rr;if(D>=1)continue;
        const j=Y*W+X;if(Z&&!Z[j])continue;const hj=h[j];if(llega+.75*rt+Math.min(hj,.5)*1.65<=0)continue;const c=lim((llega+(TR[ty0+(X&255)]-.5)*1.5*rt+Math.min(hj,.5)*(.7+1.1*Math.max(0,.5-l)))*2.2,0,1)*(1-D);if(c<=.01)continue;
        const saca=hj*Math.min(.6,c*.13*s1*(1+2.4*A)),q0=hj-saca,J=j*C;let mete=l*c*.125*borde*s1*pa*gr*deja,gasta=mete;
        /* con trementina la pintura es un velo que se mete en los poros. Si pisa pintura fresca, la disuelve: limpio, el pincel se la lleva; cargado, la corre */
        if(A){const tope=.024*(.25+.75*Math.min(1,l))*(1.45-1.1*TR[(Y&255)*256+(X&255)]),corre=saca*A*Math.min(.85,l*.95);
          mete=mete*es+l*c*.008*s1*deja*A*Math.max(0,1-hj/tope)+corre;gasta=gasta*es+l*c*.004*s1*deja*A+corre;
          if(mj){if(hj>.004){const m=mj[j]*Math.exp(-((ya-fr[j]+65535)%65535)/80);hm+=c*m;sm+=c;mj[j]=m+(this.agua-m)*c*.12}else mj[j]=this.agua;fr[j]=ya}
          else if(fr&&q0+mete<.06)fr[j]=ya;
          /* la aguada que ya agarra, pero no se ha fijado con Secar, se vuelve a soltar */
          if(sec){const s=j*B;if(sec[s]!==bajo[s]||sec[s+3]!==bajo[s+3]||sec[s+6]!==bajo[s+6]){const t=c*A*.075*s1*(1.15-Math.min(1,l));
            for(let b=0;b<B;b++){const g=bajo[s+b]-sec[s+b];if(g){const R=lim((sec[s+b]/255)**2,.01,.99),K=(1-R)*(1-R)/(2*R)*.4;q[qi+b]+=(K-q[qi+b])*t*.05/(l+.05);sec[s+b]=Math.floor(sec[s+b]+g*t+Math.random())}}
            q[qi+B]+=(.4-q[qi+B])*t*.05/(l+.05);coge+=t*.006}}}
        else if(mj){if(hj>.004){hm+=c*mj[j]*Math.exp(-((ya-fr[j]+65535)%65535)/80);sm+=c}}
        else if(fr&&fr[j]&&q0+mete>.03)fr[j]=0;      // pintura con cuerpo encima: ya no es aguada
        if(saca>1e-5){const t=saca/(saca+(l*PUNTA*.25*pa+.3)*cabe**.75);for(let b=0;b<C;b++)q[qi+b]+=(k[J+b]-q[qi+b])*t}
        if(mete>1e-6){const t=mete/(mete+Math.min(q0,.34)*.55+1e-5);for(let b=0;b<C;b++)k[J+b]+=(q[qi+b]-k[J+b])*t}
        h[j]=q0+mete;pone+=gasta;coge+=saca}
      L[i]=lim(l*va+(coge-pone)/(CAP*pa*(coge>pone?1:cabe))*(n/60),0,1.3);
      /* la cerda abre surco: aparta un poco de pintura hacia fuera */
      const cx=Math.round(bx),cy=Math.round(by);if(cx>3&&cy>3&&cx<W-4&&cy<H-4){const s=w>0?1:-1,g=rk*1.3+1,j=cy*W+cx,m=Math.round(cy+ny*s*g)*W+Math.round(cx+nx*s*g),u=h[j]*.055*p*borde*f1;
        if(m>=0&&m<h.length&&u>1e-4&&!(Z&&!(Z[m]&&Z[j]))){const t=u/(u+h[m]+1e-5);for(let b=0;b<C;b++)k[m*C+b]+=(k[j*C+b]-k[m*C+b])*t;h[j]-=u;h[m]+=u}}}
    if(mj){if(sm)this.agua=lim(this.agua+(hm/sm-this.agua)*Math.min(.03,an*.4),0,1)}
    else if(A){this.agua*=va;if(this.agua<.02)this.agua=0;
      /* empapado, lo que sobra se junta y escurre */
      if(S.gotas&&this.agua>.72&&S.gotas.length<24){this.colmo+=an*(this.agua-.72)*2.1*Math.min(1,this.r/24)*(.5+p);
        if(this.colmo>1){this.colmo=-Math.random()*.9;const u=(Math.abs(ny)>.4?Math.sign(ny)*(.55+.4*Math.random()):Math.random()*1.6-.8)*R,g=Math.random();
          S.gotas.push({x:x+nx*u,y:Math.round(y+ny*u),r:lim(this.r*.12,2.2,6.5)*(.75+.5*g),largo:0,queda:Math.round((.12+.5*g*g)*H*(.4+2*(this.agua-.72))),v:.09+.12*Math.random(),f:g*9,pausa:120+Math.random()*500,resto:0,L:.35+.65*Math.min(1,this.carga),k:this.color()});const z=S.gotas.at(-1);z.largo=z.queda}}}
    let E=R*((F?1.35:1.15)+I)+rk+4;
    if(this.pelo&&this.d>this.r&&this.d<this.r*9){const w=this.pelo*(1.25+.22*Math.sin(this.d*.03)),X=Math.round(x+nx*w*R),Y=Math.round(y+ny*w*R);E=R*1.6+6;
      for(const[i,j]of[[0,0],[1,0],[0,1]]){const m=(Y+j)*W+X+i;if(!(Z&&!Z[m])&&X>1&&Y>1&&X<W-2&&Y<H-2){const u=.07*Math.min(1,this.carga*2),t=u/(u+h[m]*.3+1e-5);for(let b=0;b<C;b++)k[m*C+b]+=(q[b]-k[m*C+b])*t;h[m]+=u}}}
    S.sucio(x-E,y-E,x+E,y+E)}
}
window.Pintura={PIG,CUBRE,lab,TR,Superficie,Pincel,mezcla,css,lineal,azar,lim,mez};
}
