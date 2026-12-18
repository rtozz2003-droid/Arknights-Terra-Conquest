import * as T from 'three'
import {Paint} from '../effects.js'

const tau=2*Math.PI,{sin,cos}=Math
const pearl=0xecffff,sea=0x61ffef,sun=0xffeca1

// The two translucent surfaces use local coordinates. The wave lies just
// above the hex. The shoal sits behind the diadem and tilts with the head.
const vertexShader=`
  varying vec2 point;
  void main(){
    point=position.xy;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`

const surface=`
  vec4 shade(vec2 p){
    p/=0.56;
    float r=length(p);
    float a=atan(p.y,p.x+.00001);
    float tide=phase+2.*a;
    // Uneven, broken foam. Use the pixel footprint to soften the small
    // scallops as the board zooms out.
    float aa=clamp(fwidth(r)*.64,.002,.095);
    float eddy=sin(6.*a+phase)+.53*sin(13.*a-2.*phase)+.3*cos(29.*a+3.*phase);
    float edge=.727+.054*cos(phase)+.030*eddy+.015*sin(17.*a+eddy);
    float crest=abs(r-edge);
    float thread=1.-smoothstep(.003,.015+aa,crest);
    float foam=.58+.25*sin(5.*a+phase)+.17*cos(9.*a-2.*phase);
    float lace=thread*foam+.37*exp(-crest*21.);
    float gold=.5+.5*cos(tide+1.2*r);
    float current=.455+.061*sin(3.*a-phase+r*3.)+.016*eddy;
    float light=exp(-12.*abs(r-current))*pow(gold,3.);
    float caustic=.5+.5*sin(r*21.-phase*2.+eddy*.56);
    float rim=1.-smoothstep(.74,1.,r);
    float depth=smoothstep(.05,.73,r);
    vec3 c=mix(vec3(.025,.35,.46),vec3(.05,.84,.83),depth);
    c+=caustic*vec3(.01,.065,.068);
    c=mix(c,vec3(1.,.9,.54),light*.92);
    c=mix(c,mix(vec3(.61,1.,1.),vec3(1.,.98,.76),pow(gold,5.)),min(1.,lace*1.65));
    float alpha=(.095+.27*depth+.085*caustic)*rim+.22*light+.66*lace;
    return vec4(c,min(.96,alpha)*(1.-smoothstep(.91,1.,r)));
  }`

const crown=`
  vec4 shade(vec2 p){
    p.y+=.305;
    float r=length(p);
    float a=atan(p.x,p.y+.00001);
    float u=a/2.84+.5;
    float gate=smoothstep(0.,.115,u)*(1.-smoothstep(.885,1.,u));
    // A procession of fork-tailed little rays follows a half-circle.
    // Two fish pass each station in one breath. Wrapping at the dimmed
    // ends avoids a discontinuity when the animation repeats.
    float school=u*9.-phase*.318309886;
    float wave=sin(3.*a+2.*phase);
    vec2 q=vec2((fract(school)-.5)*4.14,(r-.548-.01*wave)/.037);
    float fin=abs(q.y)*(1.+.13*sin(6.*phase+5.*a));
    float wing=max(q.x+.92*fin+.84*fin*fin-1.,-q.x-.36-.34*fin*fin);
    float tail=max(-1.02-q.x,max(.67*(q.x+.22)+fin-.072,-fin-1.3*(q.x+.82)));
    float d=min(wing,tail);
    float aa=clamp(.55*fwidth(r)/.037,.052,.65);
    float fish=gate*(1.-smoothstep(-aa,aa,d));
    float shimmer=gate*exp(-.94*dot(q,q));
    float ray=pow(.5+.5*cos(14.*a+.61*sin(phase+a*3.)),6.);
    float veil=(1.-smoothstep(.38,.712,r))*smoothstep(-.115,.14,p.y);
    float mist=veil*(.35+.19*ray+.055*wave);
    vec3 blue=mix(vec3(.05,.84,.88),vec3(.83,1.,.95),ray*.58);
    vec3 c=mix(blue,vec3(.9,1.,.99),min(1.,fish*1.52+shimmer*.55));
    c+=vec3(.085,.024,-.115)*max(0.,cos(3.*a-phase))*fish;
    return vec4(c,min(1.,mist+.38*shimmer+.93*fish));
  }`

function layer(parent,name,w,h,fragment,order){
  const material=new T.ShaderMaterial({
    vertexShader,transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{phase:{value:0},power:{value:0}},
    fragmentShader:`
      uniform float phase,power;
      varying vec2 point;
      ${fragment}
      void main(){
        vec4 paint=shade(point);
        gl_FragColor=sRGBTransferEOTF(vec4(paint.rgb,paint.a*power));
        #include <colorspace_fragment>
      }`
  })
  material.forceSinglePass=true
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),material)
  mesh.name=name
  mesh.renderOrder=order
  mesh.visible=false
  mesh.scale.setScalar(0)
  parent.add(mesh)
  return mesh
}

// Three small fish with tapered wakes. Their paths are genuinely spatial:
// they dip in front of the boots and rise behind the dress.
function swim(paint,phase,lift,glide,power){
  const ink=[pearl,sea,sun]
  for(let i=0;i<3;i++){
    const a=phase+i*tau/3+.19*sin(phase+i)
    const radius=.50+.014*sin(2*phase+i)
    const at=(t,w=0,h=0)=>[
      (radius+w)*cos(t)-.023*glide,
      .37+lift*.58-.2*cos(t)+.059*sin(t*2+i+phase)+h,
      (radius+w)*sin(t)
    ]
    const color=ink[i],size=i===2?.8:1
    const tip=at(a+.094*size),joint=at(a-.032*size)
    const flap=.022*sin(phase*5+i)
    for(const sign of [-1,1]){
      paint.tri(tip,joint,at(a-.067*size,sign*.036*size,flap+sign*.022),color,power)
      paint.tri(joint,at(a-.104*size,sign*.022,.012*sign),at(a-.075*size),color,power*.84)
    }
    paint.gem(at(a+.01),.019*size,.016,pearl,power)
    const span=.99+.23*sin(phase+2*i)+.28*glide
    // Cross two tapering ribbons so even the grazing gallery view sees
    // a continuous thread. Reuse the previous edge at each bend.
    let prev,upper,lower
    for(let j=0;j<=18;j++){
      const u=j/18,t=a-.032*size-u*span
      const width=(1-u)*.004+.0008
      const next=at(t),hi=at(t,0,width),lo=at(t,0,-width)
      if(j){
        const alpha=power*(1-u)*.79
        paint.line(prev,next,width+.00023,color,alpha,width)
        paint.quad(upper,lower,lo,hi,color,alpha)
      }
      prev=next;upper=hi;lower=lo
    }
  }
  // Occasional flecks rise on either side, then dissolve before head height.
  for(let i=0;i<12;i++){
    const t=(phase/tau+i*.381966)%1
    const a=i*2.4+.26*sin(phase+i)
    const r=.45+.065*sin(phase*2+i)
    const sparkle=sin(Math.PI*t)**2*(.55+.45*cos(phase*3+i))
    const p=[r*cos(a)-.023*glide,.094+t*(.8+lift),r*sin(a)]
    paint.gem(p,.014+.009*sparkle,.018+.026*sparkle,i%4?pearl:sun,power*sparkle)
    paint.gem(p,.036,.006,sea,power*sparkle*.84)
  }
}

export function singerAura(model){
  const pool=layer(model,'tide',1.12,1.12,surface,4)
  pool.rotation.x=-Math.PI/2
  pool.position.y=.042
  const halo=layer(model.getObjectByName('head'),'shoal',1.46,.9,crown,5)
  halo.rotation.y=Math.PI/2
  halo.position.set(-.13,.405,0)
  const fish=new Paint(model,false,2048)
  fish.mesh.name='wake'
  fish.mesh.renderOrder=6
  function show(mesh,angle,power,scale){
    mesh.visible=power>.001
    mesh.scale.setScalar(mesh.visible?scale:0)
    mesh.material.uniforms.phase.value=angle
    mesh.material.uniforms.power.value=power
  }
  return {
    frame(phase,lift,rise,shine,glide,cast){
      // Everything uses the rig clock, including scrubs and skipped frames.
      const angle=phase-tau*Math.floor(phase/tau)
      // The raid scales up the figure, but not the hex. Keep the same
      // footprint and let the shoal stay attached to the larger crown.
      const footprint=1/Math.max(1,model.parent?.scale.x||1)
      show(pool,angle,rise*(1-.38*cast),(.25+.75*rise)*footprint)
      show(halo,angle,shine*(1-.21*cast),.85+.15*shine)
      fish.mesh.scale.set(footprint,1,footprint)
      const previous=fish.count
      fish.count=0
      if(rise>.001)swim(fish,angle,lift,glide,rise*(1-.68*cast))
      // Precise gallery bounds read the whole buffer, including unused slots.
      if(fish.count<previous)fish.pos.array.fill(0,fish.count*3,previous*3)
      fish.flush()
    },
    dispose(){
      for(const mesh of [pool,halo]){
        mesh.removeFromParent()
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
      fish.dispose()
    }
  }
}
