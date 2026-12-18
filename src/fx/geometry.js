// Local frame: f follows the attack, s is sideways, h is vertical.
// These helpers write triangles into the two existing opaque/glow batches.
export const TAU=Math.PI*2
const {sin,cos}=Math
export const saturate=x=>Math.max(0,Math.min(1,x))
export const sine=x=>sin(Math.PI*saturate(x))
export const out=x=>1-(1-saturate(x))**3
export const lift=(p,h)=>[p[0],p[1]+h,p[2]]
export const mix=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k]
export function offset(p,angle,f,s=0,h=0){
  const x=cos(angle),z=sin(angle)
  return [p[0]+f*x-s*z,p[1]+h,p[2]+f*z+s*x]
}
export const aim=(p,q)=>Math.atan2(q[2]-p[2],q[0]-p[0])
export const pearl=0xfffae3,inkBlack=0x171628

// A four-sided, bevelled point oriented along an arbitrary 3D vector.
// Use true perpendiculars so blades retain width in an edge-on view.
export function point(b,tail,tip,r,base,edge,alpha=1,waist=.35){
  if(r<.001||alpha<.008)return
  const dx=tip[0]-tail[0],dy=tip[1]-tail[1],dz=tip[2]-tail[2]
  const length=Math.hypot(dx,dy,dz)
  if(length<.002)return
  const a=Math.atan2(dz,dx),p=mix(tail,tip,waist)
  const left=offset(p,a,0,-r),right=offset(p,a,0,r)
  const f=-dy*r*.68/length,h=Math.hypot(dx,dz)*r*.68/length
  const high=offset(p,a,f,0,h),low=offset(p,a,-f,0,-h)
  b.tri(left,high,tip,base,alpha)
  b.tri(high,right,tip,edge,alpha*.94)
  b.tri(right,low,tip,base,alpha*.86)
  b.tri(low,left,tip,inkBlack,alpha*.83)
  b.tri(high,left,tail,edge,alpha*.82)
  b.tri(right,high,tail,base,alpha)
  b.tri(low,right,tail,inkBlack,alpha*.78)
  b.tri(left,low,tail,base,alpha*.85)
}

// Elliptical bands may be tilted out of the ground plane. The near and
// far halves differ in luminosity, and can be occluded by the figurines.
export function hoop(b,p,a,r,h,w,col,alpha,tilt=0,start=0,span=TAU,n=14){
  if(r<=0||h<=0||alpha<.008)return
  const dx=sin(tilt),dy=cos(tilt)
  function at(t,k){return offset(p,a,dx*(h-k)*sin(t),(r-k)*cos(t),dy*(h-k)*sin(t))}
  let u=at(start,0),v=at(start,w)
  for(let i=1;i<=n;i++){
    const t=start+span*i/n
    const x=at(t,0),y=at(t,w)
    b.quad(u,v,y,x,col,alpha*(.82+.18*cos(t)))
    u=x;v=y
  }
}

// Tapered open strip with a bright cutting edge and a translucent back.
// The callback supplies the moving spine, the cross section can roll.
export function ribbon(b,g,path,a,r,roll,ink,edge,alpha,steps=10){
  if(alpha<.008||r<.001)return
  let previous,lip
  for(let i=0;i<=steps;i++){
    const u=i/steps,p=path(u),w=r*(.035+.965*Math.pow(sine(u),.64))
    const t=roll+(u-.5)*.74
    const rim=offset(p,a,0,w*cos(t),w*sin(t))
    const back=offset(p,a,0,-w*cos(t),-w*sin(t))
    const line=mix(rim,back,.18)
    if(i){
      b.tri(previous[0],previous[1],back,ink,alpha*.96,alpha*.14,alpha*.14)
      b.tri(previous[0],back,rim,ink,alpha*.96,alpha*.14,alpha*.96)
      g.quad(previous[0],lip,line,rim,edge,alpha)
    }
    previous=[rim,back]
    lip=line
  }
}

// A branching surface fracture follows the actual height of its tile.
export function fracture(b,g,p,a,reach,ink,edge,alpha,count=5){
  for(let i=0;i<count;i++){
    const angle=a+i*TAU/count+.17*sin(i*17)
    const len=reach*(.7+.3*cos(i*7.41))
    const knee=offset(p,angle,len*.52,.084*(i%2?1:-1),.012)
    const end=offset(p,angle,len,0,.018)
    b.line(p,knee,.068,inkBlack,alpha,.042)
    b.line(knee,end,.041,inkBlack,alpha,.002)
    b.line(knee,offset(knee,angle,len*.17,-.12),.023,ink,alpha,.002)
    g.line(lift(p,.01),lift(knee,.01),.024,edge,alpha,.012)
    g.line(lift(knee,.01),lift(end,.01),.012,edge,alpha,0)
  }
}
