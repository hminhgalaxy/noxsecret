const $=id=>document.getElementById(id), {sin,cos,PI}=Math, clamp=T.MathUtils.clamp
const scene=new T.Scene(),camera=new T.PerspectiveCamera(62,1,.055,760)
const renderer=new T.WebGLRenderer({canvas:$('world'),antialias:true})
function resize(){
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
 renderer.setSize(innerWidth,innerHeight,false)
 camera.aspect=innerWidth/innerHeight
 camera.updateProjectionMatrix()
}
resize();addEventListener('resize',resize)
scene.fog=new T.FogExp2(0xcde5ec,.0052)
const sky=new T.Mesh(new T.SphereGeometry(680,32,16),new T.ShaderMaterial({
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
Object.assign(sun.shadow.camera,{left:-19,right:19,top:19,bottom:-19,near:.1,far:64})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.022
scene.add(sun.target)
