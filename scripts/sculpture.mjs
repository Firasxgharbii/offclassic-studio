// Orthographic surface sampling with a monochrome studio reflection map.
import sharp from 'sharp'
const size=2100, pixels=Buffer.alloc(size*size,9), depth=new Float32Array(size*size).fill(-10)
const {sin,cos,PI,exp}=Math
function center(t){
 const x=sin(t)+2*sin(2*t), y=cos(t)-2*cos(2*t)
 return [.92*x+.39*y,.39*x-.92*y,-1.15*sin(3*t)]
}
function unit(v){const length=Math.hypot(...v);return v.map(n=>n/length)}
for(let i=0;i<30000;i++){
 const t=2*PI*i/30000, p=center(t)
 const [a,b,c]=unit(center(t+.0001).map((v,j)=>v-p[j]))
 const [u,v]=unit([b,-a])
 const phase=132*t, r=.86+.012*cos(phase)
 const slope=1.58*sin(phase)/Math.hypot(4+cos(3*t),3.45*cos(3*t))
 for(let j=0;j<2600;j++){
  const angle=j*2*PI/2600, h=cos(angle), k=sin(angle)
  const x=u*h-c*v*k,y=v*h+c*u*k,z=(a*v-b*u)*k
  const X=Math.round(1050+264*(p[0]+r*x)),Y=Math.round(1090+264*(p[1]+r*y))
  const index=X+Y*size,Z=p[2]+r*z
  if(Z<=depth[index])continue
  depth[index]=Z
  const f=1/Math.sqrt(1+slope*slope)
  const nx=(x+slope*a)*f,ny=(y+slope*b)*f,nz=(z+slope*c)*f
  const l=2*nz*(.42*nx+.88*ny+.2*nz)-.2
  const band=(d,w)=>exp(-(((l-d)/w)**2))
  const light=14+185*band(-.55,.31)+85*band(-.36,.08)+240*band(.32,.062)+100*band(.65,.19)+140*(1-Math.abs(nz))**4
  pixels[index]=Math.min(255,light*(.77+.15*Z+.07*cos(phase)))
 }
}
await sharp(pixels,{raw:{width:size,height:size,channels:1}}).resize(1500).webp({quality:94}).toFile('public/form.webp')
