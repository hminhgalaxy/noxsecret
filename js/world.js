const $=id=>document.getElementById(id), {sin,cos,PI}=Math, clamp=T.MathUtils.clamp
const scene=new T.Scene(),camera=new T.PerspectiveCamera(62,1,.055,450)
const renderer=new T.WebGLRenderer({canvas:$('world'),antialias:true})
function resize(){
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.75))
 renderer.setSize(innerWidth,innerHeight,false)
 camera.aspect=innerWidth/innerHeight
 camera.updateProjectionMatrix()
}
resize();addEventListener('resize',resize)
scene.fog=new T.FogExp2(0xd9e3ee,.0068)
const sky=new T.Mesh(new T.SphereGeometry(350,32,16),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,
 vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec3 v;void main(){float f=smoothstep(-.12,.75,normalize(v).y);gl_FragColor=vec4(mix(vec3(.91,.94,.97),vec3(.29,.62,.88),f),1.);}'
}))
scene.add(sky,new T.HemisphereLight(0xfff7eb,0xbbb5c3,1.65))
const sun=new T.DirectionalLight(0xffedd3,2.05)
sun.position.set(6,10,-5);scene.add(sun)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.1,far:35})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.mapSize.set(512,512);sun.shadow.normalBias=.022
scene.add(sun.target)
const size=192
const tile=document.createElement('canvas');tile.width=tile.height=128
const g=tile.getContext('2d')
g.fillStyle='#88858c';g.fillRect(0,0,128,128)
g.fillStyle='#67656d';g.fillRect(25,30,81,81)
g.fillStyle='#b2afb6';g.fillRect(21,19,81,81)
g.fillStyle='#908e95';g.fillRect(21,23,81,79)
const map=new T.CanvasTexture(tile)
map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping
map.repeat.set(size,size);map.anisotropy=4
const base=new T.Mesh(new T.BoxGeometry(size,2,size),new T.MeshStandardMaterial({map,roughness:1}))
base.position.y=-1;base.receiveShadow=true;scene.add(base)
