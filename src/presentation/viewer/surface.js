// The shader operates in display RGB to match the finish chips and the offline poster.
export const vertexShader = `
 #ifdef KEYS
 attribute vec3 legend;
 varying vec3 keyPrint;
 #endif
 varying vec3 n;
 varying vec3 pt;
 varying vec3 pos;
 varying vec2 xy;
 varying vec3 localN;
 void main(){
   xy=uv;pt=position;localN=normal;
   #ifdef KEYS
     keyPrint=legend;
   #endif
   n=normalize(normalMatrix*normal);
   vec4 p=vec4(position,1.);
   #ifdef USE_INSTANCING
      p=instanceMatrix*p;
      n=normalize(normalMatrix*mat3(instanceMatrix)*normal);
   #endif
   vec4 v=modelViewMatrix*p;
   pos=v.xyz;
   gl_Position=projectionMatrix*v;
 }`
export const fragmentShader = `
 precision highp float;
 #ifdef KEYS
 varying vec3 keyPrint;
 #endif
 varying vec3 n;
 varying vec3 pt;
 varying vec3 pos;
 varying vec2 xy;
 varying vec3 localN;
 uniform vec3 pigment;
 uniform float finish;
 uniform vec3 ink;
 uniform vec4 tile;
 uniform sampler2D atlas;
 uniform float split;
 uniform float flash;
 uniform float selectPart;
 float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))))-.5;}
 void main(){
   vec3 N=normalize(n);
   vec3 V=normalize(-pos);
   vec3 L=normalize(vec3(-.47,.64,.71));
   vec3 R=reflect(-V,N);
   float facing=clamp(dot(N,V),0.,1.);
   vec3 base=pigment;
   float light=.648+.296*dot(N,L)+.058*N.y+.03*max(0.,N.z);
   float shine=.041*pow(max(0.,dot(R,L)),10.)+.064*pow(1.-facing,3.);
   float occ=1.;
   float noise=grain(gl_FragCoord.xy)*.017;
   if(finish==1.){ // PBT
     float depth=smoothstep(.105,.437,pt.z);
     occ=mix(.41+.26*split,1.,depth);
     occ*=1.-.10*(1.-split)*smoothstep(.78,1.,abs(xy.x*2.-1.))*(1.-depth);
     if(localN.z>.6){
       #ifdef KEYS
         vec2 uv=keyPrint.xy+clamp(xy,.001,.999)*tile.zw;
       #else
         vec2 uv=tile.xy+clamp(xy,.001,.999)*tile.zw;
       #endif
       float printed=smoothstep(.04,.91,texture2D(atlas,uv,-.42).a)*smoothstep(.6,.85,localN.z);
       base=mix(base,ink,printed);shine*=1.-.75*printed;
     }
     light+=.017*smoothstep(.90,.995,localN.z);
     noise*=1.42;
     #ifdef KEYS
       base=mix(base,vec3(1.,.37,.11),keyPrint.z*.76);
     #else
       base=mix(base,vec3(1.,.37,.11),flash*.76);
     #endif
   }
   if(finish==2.||finish==4.||finish==5.){
     float band=pow(max(0.,1.-abs(R.x+.60)*1.16),6.);
     shine+=.117*band+.12*pow(1.-facing,3.)+.08*pow(max(0.,dot(R,L)),26.);
     noise*=1.65;
     if(finish==4.){
       float line=fract(atan(pt.z,pt.x)*12.);
       float groove=smoothstep(.0,.18,line)*(1.-smoothstep(.21,.85,line));
       light*=.76+.30*groove;
       shine+=.10*groove;
     }
     if(finish==5.){
       float fade=length(vec2(max(0.,abs(pt.x)-7.92),max(0.,abs(pt.y)-2.42)));
       occ=mix(.45+.35*split,1.,smoothstep(.0,.32,fade));
     }
   }
   if(finish==3.) {occ=.79+.21*split;shine*=1.4;}
   if(finish==6.) {light=1.;shine=0.;noise=0.;}
   vec3 color=(base*max(.18,light)+shine+noise)*occ;
   color=mix(color,vec3(1.,.36,.09),selectPart*.23);
   gl_FragColor=vec4(color,1.);
 }`
