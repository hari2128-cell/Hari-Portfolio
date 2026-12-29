// A moving local road origin keeps the steering, road mesh and gate in one coordinate space.
(()=>{
const T=window.THREE;
if(!T)return;
const canvas=document.createElement('canvas');
canvas.className='highway';
canvas.setAttribute('aria-hidden','true');
const gl=canvas.getContext('webgl2',{alpha:true,antialias:true});
if(!gl)return;
const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
canvas.hidden=true;
drive.insertBefore(canvas,drive.querySelector('.lights'));
const scene=new T.Scene(),camera=new T.PerspectiveCamera(47,1,.1,155);
scene.fog=new T.FogExp2(0x7a8790,.021);
function put(parent,obj,x=0,y=0,z=0){
    parent.add(obj);obj.position.set(x,y,z);
    return obj;
}
const surface=(color,metalness=.2)=>new T.MeshStandardMaterial({color,metalness,roughness:.32});
const light=color=>new T.MeshBasicMaterial({color});
const mesh=(group,geo,mat,...pos)=>put(group,new T.Mesh(geo,mat),...pos);
const unit=new T.BoxGeometry();
function box(group,mat,x,y,z,w,h,d){
    const o=mesh(group,unit,mat,x,y,z);
    o.scale.set(w,h,d);return o;
}
scene.add(new T.HemisphereLight(0xfff6e4,0x8299c0,2));
put(scene,new T.DirectionalLight(0xffedce,3.4),4,9,3);
put(scene,new T.DirectionalLight(0x6ceaff,2),-6,3,-5);
// A soft horizon and long light strips give the lacquer continuous reflections
// even when opened directly from disk, where WebGL cannot sample file URLs.
const studio=document.createElement('canvas');
studio.width=512;studio.height=256;
const sky=studio.getContext('2d');
const gradient=sky.createLinearGradient(0,0,0,256);
for(const [y,c] of [[0,'#48659a'],[.35,'#d2e8ff'],[.46,'#fff0d4'],[.5,'#202533'],[.59,'#151723'],[.62,'#535362'],[1,'#09101a']])gradient.addColorStop(y,c);
sky.fillStyle=gradient;sky.fillRect(0,0,512,256);
for(let i=0;i<50;i++){
    sky.fillStyle=i%3?'#12203b':'#486080';
    sky.fillRect(i*11,129-14*Math.sin(i*3.24),9,29);
}
sky.fillStyle='#ffffff';
for(let i=0;i<5;i++)sky.fillRect(14+i*101,70+i%2*36,65,6);
const env=new T.CanvasTexture(studio);
env.mapping=T.EquirectangularReflectionMapping;
env.colorSpace=T.SRGBColorSpace;
scene.environment=env;
const paintwork=new T.MeshPhysicalMaterial({color:0xf34d07,metalness:.63,roughness:.21,clearcoat:1,clearcoatRoughness:.12});
const rubber=surface(0x0e0e12,.02),glass=surface(0x111c29,.78),carbon=surface(0x10141b,.53);
rubber.roughness=.85;
glass.roughness=.12;
const silver=surface(0xb8c1cd,.83),lamp=light(0xff4020),edge=light(0x88ffff),white=light(0xfdfbe9);
const car=put(scene,new T.Group());
const daylight=light(0xcefbff),gunmetal=surface(0x424857,.69),red=surface(0xc71208);
function line(group,mat,r,points){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    return mesh(group,new T.TubeGeometry(path,points.length*5,r,8,false),mat);
}
function oval(group,mat,x,y,z,w,h,d){
    const o=mesh(group,new T.SphereGeometry(1,32,16),mat,x,y,z);
    o.scale.set(w,h,d);
    return o;
}
// Smooth transverse profiles, lofted along the wheelbase. The bottom edge
// climbs around each tyre rather than intersecting the wheel.
function loft(rows,material,cabin=false){
    const controls=rows.map(([z,w,base,top])=>new T.Vector3(z,w,top));
    const path=new T.CatmullRomCurve3(controls);
    const verts=[],indices=[],n=144,m=56;
    for(let i=0;i<=n;i++){
        const {x:z,y:w,z:h}=path.getPoint(i/n);
        const interval=Math.min(rows.length-2,Math.floor(i/n*(rows.length-1)));
        const floor=T.MathUtils.lerp(rows[interval][2],rows[interval+1][2],i/n*(rows.length-1)-interval);
        const gap=Math.abs(Math.abs(z)-1.39);
        const arch=gap<.455?Math.sqrt(.455**2-gap**2)+.389:floor;
        const base=cabin?floor:Math.max(floor,arch);
        const crest=cabin?0:.088*Math.exp(-gap*gap*3.6);
        const profile=cabin?
            [[0,h],[.55,h-.018],[.76,h-.065],[.83,h-.12],[.935,floor+.085],[1,floor],[.92,floor-.04],[0,floor-.04]]:
            [[0,h],[.39,h-.015],[.63,h-.03],[.82,h+crest-.017],[.95,h+crest-.065],[1,h+crest-.15],[.982,base+.34*(h-base)],[.967,base],[.84,base-.025],[0,base-.025]];
        const points=profile.slice(1).reverse().map(([x,y])=>[-x,y]).concat(profile);
        const curve=new T.CatmullRomCurve3(points.map(([x,y])=>new T.Vector3(x*w,y,z)),true);
        for(let k=0;k<m;k++){
            const p=curve.getPoint(k/m);
            verts.push(p.x,p.y,p.z);
            if(i){
                const a=(i-1)*m+k,b=(i-1)*m+(k+1)%m;
                indices.push(a,a+m,b,b,a+m,b+m);
            }
        }
    }
    for(let k=1;k<m-1;k++)indices.push(0,k,k+1,n*m,n*m+k+1,n*m+k);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    geo.setIndex(indices);geo.computeVertexNormals();
    material.side=T.DoubleSide;
    mesh(car,geo,material);
}
loft([[-2.32,.69,.26,.48],[-2.27,.90,.2,.61],[-2.11,1,.18,.72],[-1.92,1.043,.17,.82],[-1.39,1.067,.16,.912],[-.94,1.038,.17,.91],[-.2,.996,.18,.86],[.42,1.012,.18,.875],[.9,1.072,.18,.94],[1.39,1.098,.18,.968],[1.96,1.063,.2,.99],[2.18,1.008,.25,.94],[2.26,.90,.31,.84]],paintwork);
loft([[-1.16,.74,.83,.915],[-.94,.835,.83,.99],[-.39,.84,.82,1.31],[-.1,.834,.82,1.394],[.45,.85,.83,1.389],[.79,.846,.86,1.32],[1.52,.77,.9,1.063],[1.68,.736,.92,1.01]],glass,true);
oval(car,paintwork,0,1.369,.17,.712,.061,.665);
const tires=[];
const tireGeo=new T.LatheGeometry([[.26,-.152],[.327,-.151],[.377,-.134],[.392,-.103],[.392,.103],[.377,.134],[.327,.151],[.26,.152]].map(([r,y])=>new T.Vector2(r,y)),56);
const spokeGeo=new T.BoxGeometry(.022,.024,.215);
const spokeMatrix=new T.Object3D();
const brakeRotor=surface(0x77777e,.75);
for(const side of [-1,1]){
    const rail=(mat,r,...pts)=>line(car,mat,r,pts.map(([x,y,z])=>[side*x,y,z]));
    rail(paintwork,.038,[.82,.893,-1.07],[.729,1.176,-.62],[.64,1.354,-.24],[.627,1.394,.15],[.65,1.356,.58],[.77,1.18,1.01],[.85,.998,1.47]);
    rail(paintwork,.063,[.68,1.327,.67],[.788,1.122,.91],[.84,.9,1.03]);
    rail(carbon,.013,[.857,.884,-.9],[.863,.88,0],[.853,.923,.85]);
    rail(carbon,.005,[.83,.888,-.86],[1.012,.735,-.82],[.992,.349,-.7],[.99,.323,.39],[1.039,.666,.715],[1.015,.854,.74]);
    rail(carbon,.045,[.993,.195,-.96],[.986,.176,.07],[1.023,.188,.91]);
    rail(paintwork,.023,[1.025,.246,-.95],[1.028,.23,.26],[1.075,.34,.87]);
    rail(carbon,.028,[.84,.91,-.739],[1.06,.994,-.74]);
    oval(car,paintwork,side*1.092,1.014,-.735,.119,.059,.106);
    oval(car,carbon,side*1.029,.73,.39,.012,.019,.084);
    rail(carbon,.039,[.82,.79,2.247],[.978,.796,2.191],[1.023,.817,2.042]);
    rail(daylight,.019,[.54,.613,-2.282],[.794,.641,-2.274],[.957,.676,-2.163],[1.003,.718,-2.031]);
    rail(carbon,.027,[.51,.59,-2.305],[.72,.619,-2.292],[.94,.65,-2.195]);
    rail(carbon,.079,[.57,.36,-2.299],[.741,.363,-2.295],[.864,.425,-2.252]);
    rail(carbon,.034,[0,.21,-2.34],[.756,.202,-2.324],[.988,.201,-2.15]);
    for(const z of [-1.39,1.39]){
        const wheel=put(car,new T.Group(),side*.925,.397,z);
        tires.push(wheel);
        mesh(wheel,tireGeo,rubber).rotation.z=Math.PI/2;
        mesh(wheel,new T.CylinderGeometry(.303,.303,.259,48),carbon).rotation.z=Math.PI/2;
        mesh(wheel,new T.CylinderGeometry(.237,.237,.266,48),brakeRotor).rotation.z=Math.PI/2;
        for(const r of [.296,.274,.067,.039])mesh(wheel,new T.TorusGeometry(r,.009,6,48),r===.274?carbon:silver,side*.151).rotation.y=Math.PI/2;
        const spokes=new T.InstancedMesh(spokeGeo,silver,20);
        wheel.add(spokes);
        for(let k=0;k<20;k++){
            const a=Math.floor(k/2)*Math.PI/5,offset=k%2?.11:-.11;
            spokeMatrix.position.set(side*.15,.17*Math.sin(a+offset),.17*Math.cos(a+offset));
            spokeMatrix.rotation.x=-a-offset*1.68;
            spokeMatrix.updateMatrix();spokes.setMatrixAt(k,spokeMatrix.matrix);
        }
        oval(car,red,side*1.063,.41,z+.18,.017,.115,.051);
        mesh(wheel,new T.CylinderGeometry(.062,.062,.324,24),gunmetal).rotation.z=Math.PI/2;
        const arch=[];
        for(let j=0;j<=24;j++){
            const a=Math.PI*j/24;
            arch.push([side*(z<0?1.045:1.072),.386+.451*Math.sin(a),z+.45*Math.cos(a)]);
        }
        line(car,carbon,.019,arch);
    }
}
// Recessed rear fascia, wraparound light bar, deck lip and diffuser.
oval(car,carbon,0,.347,-2.318,.52,.112,.042);
for(let k=0;k<3;k++)box(car,gunmetal,0,.29+k*.049,-2.36,.79,.008,.008);
oval(car,carbon,0,.684,2.24,.973,.137,.071);
line(car,carbon,.036,[[-.96,.981,2.14],[-.64,.974,2.196],[0,.95,2.22],[.64,.974,2.196],[.96,.981,2.14]]);
line(car,lamp,.021,[[-1.02,.763,2.059],[-.93,.738,2.258],[-.61,.713,2.303],[0,.706,2.319],[.61,.713,2.303],[.93,.738,2.258],[1.02,.763,2.059]]);
oval(car,carbon,0,.294,2.2,.93,.146,.126);
for(const side of [-1,1]){
    for(let j=0;j<5;j++)box(car,lamp,side*(.544+j*.068),.655,2.308-j*.006,.034,.057,.015).rotation.z=-side*.48;
    for(const dx of [-.093,.093]){
        mesh(car,new T.TorusGeometry(.073,.013,8,36),silver,.688*side+dx,.316,2.323);
        mesh(car,new T.CircleGeometry(.067,32),rubber,.688*side+dx,.316,2.32);
    }
}
for(let k=-3;k<=3;k++)box(car,carbon,k*.132,.195,2.245,.022,.125,.237);
const plate=document.createElement('canvas');
plate.width=256;plate.height=64;
const plateInk=plate.getContext('2d');
plateInk.fillStyle='#162231';plateInk.fillRect(0,0,256,64);
plateInk.font='bold 46px monospace';plateInk.fillStyle='white';plateInk.fillText('HS • 01',27,50);
const badge=new T.CanvasTexture(plate);
badge.colorSpace=T.SRGBColorSpace;
mesh(car,new T.PlaneGeometry(.44,.12),new T.MeshBasicMaterial({map:badge}),0,.505,2.282);
const brakeGlow=put(car,new T.PointLight(0xff2816,0,3),0,.52,2.42);
const beams=put(car,new T.SpotLight(0xc0efff,52,15,.55,.7),0,.6,-2.25);
beams.target=put(car,new T.Object3D(),0,0,-9);
const shade=document.createElement('canvas');
shade.width=shade.height=128;
const shadeCtx=shade.getContext('2d');
const shadeRamp=shadeCtx.createRadialGradient(64,64,30,64,64,64);
shadeRamp.addColorStop(0,'#000e');shadeRamp.addColorStop(.52,'#000a');shadeRamp.addColorStop(1,'#0000');
shadeCtx.fillStyle=shadeRamp;shadeCtx.fillRect(0,0,128,128);
const shadow=mesh(scene,new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),transparent:true,depthWrite:false}),0,.035);
shadow.rotation.x=-Math.PI/2;shadow.scale.set(1.64,3.17,1);
const strip=new T.PlaneGeometry(1,160,1,100);
strip.rotateX(-Math.PI/2);
const bands=[];
function band(width,offset,y,mat){
    const obj=mesh(scene,strip.clone(),mat,0,y,-56);
    obj.frustumCulled=false;
    bands.push({geo:obj.geometry,width,offset});
}
// Fine-grained asphalt and directional tread marks share one repeating texture.
const asphalt=document.createElement('canvas');
asphalt.width=asphalt.height=512;
const ink=asphalt.getContext('2d');
const grain=ink.createImageData(512,512);
for(let i=0;i<grain.data.length;i+=4){
    const x=(i/4)%512;
    const y=Math.floor(i/2048);
    const across=(x-256)*14/512;
    const tread=Math.abs(Math.abs(across-4*Math.round(across/4))-.91);
    const aggregate=Math.random()*39+Math.random()*17;
    const n=40+aggregate-13*Math.exp(-tread*tread*6)+4*Math.sin(x*5+y*.035);
    grain.data.set([n,n,n+7,255],i);
}
ink.putImageData(grain,0,0);
// Long seams and fine aggregate follow the direction of travel.
for(const x of [181,330]){
    ink.fillStyle='#0c101955';ink.fillRect(x,0,1,512);
    ink.fillStyle='#c5d6db2b';ink.fillRect(x+1,0,1,512);
}
for(let i=0;i<720;i++){
    ink.fillStyle=i%2?'#c0c8d612':'#050a111e';
    ink.fillRect(Math.random()*512,Math.random()*512,.8,2+Math.random()*36);
}
const asphaltMap=new T.CanvasTexture(asphalt);
asphaltMap.wrapT=T.RepeatWrapping;
asphaltMap.repeat.y=16;
asphaltMap.colorSpace=T.SRGBColorSpace;
asphaltMap.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
const pavement=new T.MeshStandardMaterial({map:asphaltMap,roughness:.95});
band(14,0,0,pavement);
for(const side of [-1,1]){
    band(.105,side*6,.023,white);
    band(.55,side*6.58,.02,rubber);
    band(.12,side*6.44,.89,silver);
}
const dashes=new T.InstancedMesh(unit,white,54);
const bollards=new T.InstancedMesh(unit,edge,54);
scene.add(dashes,bollards);
dashes.frustumCulled=bollards.frustumCulled=false;
const dummy=new T.Object3D();
function place(batch,i,x,y,z,w,h,d,angle){
    dummy.position.set(x,y,z);dummy.rotation.set(0,angle,0);dummy.scale.set(w,h,d);
    dummy.updateMatrix();batch.setMatrixAt(i,dummy.matrix);
}
const gate=put(scene,new T.Group());
for(const side of [-1,1]){
    box(gate,rubber,side*5.65,3,0,.54,6,.58);
    box(gate,edge,side*5.65,3,.31,.14,6,.04);
}
box(gate,rubber,0,6,0,11.86,.63,.56);
box(gate,edge,0,5.85,.31,11.56,.13,.05);
const cup=put(scene,new T.Group());
const gold=surface(0xffb32c,.32);
gold.emissive.setHex(0xb66008);
for(const [y,r] of [[.2,.73],[.43,.21],[1,.17],[2.27,.88]]){
    mesh(cup,new T.TorusGeometry(r,.034,8,48),light(0xffe287),0,y).rotation.x=Math.PI/2;
}
const profile=[[0,0],[.72,0],[.72,.2],[.46,.32],[.18,.42],[.13,1],[.63,1.27],[.82,1.7],[.88,2.28],[.8,2.28],[.68,1.7],[0,1.42]];
mesh(cup,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),48),gold);
for(const side of [-1,1])mesh(cup,new T.TorusGeometry(.44,.064,8,32),gold,side*.84,1.82);
const track=s=>3.4*Math.sin(s*.035)+5*Math.sin(s*.019);
function batch(mat,n,geo=unit){
    const b=new T.InstancedMesh(geo,mat,n);
    b.frustumCulled=false;
    b.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(b);
    return b;
}
const steel=surface(0x566076);
// Extrude a corrugated steel cross-section, sharing the road's bend samples.
const railProfile=[[6.55,.26],[6.36,.4],[6.51,.58],[6.36,.75],[6.5,.89]];
const railGeo=new T.BufferGeometry(), railIndices=[];
const railPoints=new T.BufferAttribute(new Float32Array(2*101*railProfile.length*3),3);
const centers=new Float32Array(101);
for(let row=0;row<=100;row++){
    for(let side=0;side<2;side++){
        railProfile.forEach(([x,y],k)=>{
            const i=(row*2+side)*railProfile.length+k,j=i+2*railProfile.length;
            railPoints.setXYZ(i,side?x:-x,y,24-row*1.6);
            if(row<100 && k>0)railIndices.push(i-1,i,j,j,j-1,i-1);
        });
    }
}
railGeo.setAttribute('position',railPoints);
railGeo.setIndex(railIndices);
railGeo.computeVertexNormals();
const alloy=surface(0x89959f,.55);
alloy.side=T.DoubleSide;
mesh(scene,railGeo,alloy).frustumCulled=false;
const roadStuds=batch(light(0xffe6ac),54);
const posts=batch(steel,64), bulbs=batch(light(0xfff3bc),32);
const reflectors=batch(light(0xffc88a),54);
// Mount reflective arrows only on the outside of a turn.
const signFace=document.createElement('canvas');
signFace.width=signFace.height=128;
const signInk=signFace.getContext('2d');
signInk.fillStyle='#ffd34a';signInk.fillRect(0,0,128,128);
signInk.fillStyle='#111615';signInk.fillRect(4,4,120,120);
signInk.fillStyle='#ffd34a';
signInk.fill(new Path2D('M21 12H64L111 64L64 116H21L68 64Z'));
const arrowMap=new T.CanvasTexture(signFace);
arrowMap.colorSpace=T.SRGBColorSpace;
const signs=batch(new T.MeshBasicMaterial({map:arrowMap}),10,new T.PlaneGeometry());
const signSupports=batch(steel,10);
const pulse=batch(light(0xa0faff),18);
const scenery=batch(steel,130), lights=batch(edge,90);
// Low roadside scrub fades into the photographed ridgeline.
const foliage=new T.SphereGeometry(1,24,12);
const leaves=foliage.attributes.position;
for(let i=0;i<leaves.count;i++){
    const k=1+.083*Math.sin(leaves.getX(i)*57+leaves.getY(i)*41);
    leaves.setXYZ(i,leaves.getX(i)*k,leaves.getY(i)*k,leaves.getZ(i)*k);
}
foliage.computeVertexNormals();
const vegetation=batch(new T.MeshLambertMaterial({color:0x294027}),32,foliage);
const blades=batch(white,24),bladeMatrix=new T.Object3D();
const sun=put(scene,new T.PointLight(0xffdda5,0,11),0,5,0);

// Curved spans, motorized decorations and signal lights beyond the shoulder.
const lampColors=new T.Color();
const startLights=put(scene,new T.Group());
for(let j=0;j<5;j++){
    const signal=mesh(startLights,new T.SphereGeometry(.225,10,8),light(0xff4a2a),(j-2)*.73,4.95,0);
    box(startLights,carbon,(j-2)*.73,4.95,-.28,.72,.78,.22);
}
const railCars=put(scene,new T.Group());
for(let i=-2;i<3;i++){
    box(railCars,silver,i*5.2,0,0,5,1.35,1.2);
    box(railCars,glass,i*5.2,.13,.63,4.88,.58,.04);
    box(railCars,edge,i*5.2,-.34,.63,4.88,.1,.04);
}
const railBridge=box(scene,steel,0,6.8,-44,100,.5,2.5);
const cogs=[];
for(const sign of [-1,1]){
    const cog=put(scene,new T.Group(),sign*10,4,-16);
    mesh(cog,new T.TorusGeometry(2.3,.44,6,32),steel);
    mesh(cog,new T.TorusGeometry(1.94,.04,4,32),edge);
    for(let i=0;i<5;i++)box(cog,steel,0,0,0,.22,4.3,.24).rotation.z=i*Math.PI/5;
    cogs.push(cog);
}
const flow=batch(light(0xbcefff),84);
const plane=put(scene,new T.Group());
box(plane,silver,0,0,0,4,.35,.35);
box(plane,silver,0,0,0,.68,.13,4.5);
box(plane,silver,-1.66,.33,0,.63,.6,.14);
function animateDecor(t,sec){
    const stage=biome;
    startLights.visible=stage===0 && t<1.65;
    if(startLights.visible){
        startLights.position.z=-23+9*t;
        startLights.position.x=bend(startLights.position.z);
        startLights.children.forEach((node,i)=>{
            if(i%2===0)node.material.color.set(t>1.15?0x79ff9e:t>i*.115?0xff4122:0x381d1b);
        });
    }
    railCars.visible=railBridge.visible=stage===1 && t<2.4;
    railBridge.position.z=-72+35*t;
    railCars.position.set(-24+t*21,7.72,railBridge.position.z);
    plane.visible=stage===0 || stage===4;
    plane.position.set(t*9-24,9+Math.sin(t),-42);
    plane.rotation.x=.38;
    flow.visible=stage===9;
    if(flow.visible){
        for(let i=0;i<84;i++){
            const z=-18-i%16;
            place(flow,i,bend(z)-9.6+Math.sin(i),8-(t*6+i*.43)%9,z,.06,.96,.1,0);
        }
        flow.instanceMatrix.needsUpdate=true;
    }
    for(let j=0;j<2;j++){
        const cog=cogs[j];
        cog.visible=stage===6;
        cog.rotation.z=(j?1:-1)*t;
        cog.position.z=-29+t*6.4;
    }
    // The moving scanner follows the length of the car as the result resolves.
    if(!finished && t>=2.3 && t<=2.95){
        scanner.visible=true;
        scanner.position.z=-2.5+5*(t-2.3)/.65;
    }else scanner.visible=false;
}
const scanner=box(scene,new T.MeshBasicMaterial({color:0x96ffff,transparent:true,opacity:.23,depthWrite:false}),0,1,0,4.1,2,.04);

const moving=[];
for(const side of [-1,1]){
    // Reuse the coupe's curved panels, not the lights or the steering rig.
    const auto=put(scene,new T.Group());
    const body=surface(side===1?0x345786:0x808792,.62);
    for(const panel of car.children){
        if(!panel.isMesh || panel.geometry.type==='TubeGeometry' && panel.material!==lamp)continue;
        const part=panel.clone();
        if(part.material===paintwork)part.material=body;
        // At this distance exhaust tips, vents and the plate are subpixel.
        part.userData.nearOnly=['BoxGeometry','TorusGeometry','CircleGeometry','PlaneGeometry'].includes(panel.geometry.type);
        auto.add(part);
    }
    // Keep the silhouette at distance, reserving wheel detail for overtakes.
    for(const tire of tires){
        const wheel=tire.clone();
        wheel.children.slice(2).forEach(part=>part.userData.nearOnly=true);
        auto.add(wheel);
    }
    auto.add(shadow.clone());
    auto.scale.set(.92,.96,.94);
    moving.push(auto);
}
const finishLine=put(scene,new T.Group());
const checks=new T.InstancedMesh(unit,white,48);
for(let i=0;i<48;i++)place(checks,i,(i%24-11.5)*.55,.025,Math.floor(i/24)*.55,.55,.01,.55,0);
for(let i=0;i<48;i++)checks.setColorAt(i,new T.Color((i+Math.floor(i/24))%2?0xffffff:0x141622));
finishLine.add(checks);
const audience=batch(light(0xffefb6),480);
const stands=batch(steel,18);
const arrow=put(gate,new T.Group());
const beam=box(gate,new T.MeshBasicMaterial({color:0x84fbff,transparent:true,opacity:.45}),0,3,0,11,.07,.24);
[-1,1].forEach(sign=>box(arrow,edge,sign*3,1.2,0,5.2,.12,.1));
const flash=put(scene,new T.PointLight(0xffffff,0,14),2,5,2);
const smooth=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x);};
let pos=0;
const bend=z=>track(pos-z)-track(pos);
const angle=z=>Math.atan((bend(z+.2)-bend(z-.2))/.4);
// Build each covered stretch once in route coordinates. Moving its origin
// keeps the portal, roof lamps and shoulder aligned through every curve.
const passages=[[3,-9,126],[5,1,27],[7,-4,38],[10,0,34],[12,-8,15]].map(([leg,from,to])=>{
    const start=leg*legLength+from,end=leg*legLength+to;
    const root=put(scene,new T.Group());
    const shell=[],colors=[],lamps=[];
    const tint=new T.Color();
    function panel(s,d,x,y,u,v,color){
        const a=track(s),b=track(d),z=start-s,w=start-d;
        const verts=color?shell:lamps;
        verts.push(a+x,y,z,a+u,v,z,b+u,v,w, b+u,v,w,b+x,y,w,a+x,y,z);
        if(color){
            tint.set(color);
            for(let i=0;i<6;i++)colors.push(tint.r,tint.g,tint.b);
        }
    }
    for(let s=start;s<end;s+=2){
        const d=Math.min(end,s+2);
        const seam=(s-start)%8===0;
        panel(s,d,-5,7.6,5,7.6,seam?0x465162:0x29303e);
        for(const sign of [-1,1]){
            const x=sign*7.12;
            panel(s,d,x,-.2,x,5.5,seam?0x536171:0x82909d);
            panel(s,d,x,5.5,sign*5,7.6,seam?0x414e60:0x313b4b);
            panel(s,d,x*.992,1.31,x*.992,1.48);
            panel(s,d,x*.992,1.5,x*.992,2.24,0x313743);
            if(!seam)panel(s,d,sign*3.7,7.56,sign*4.09,7.56);
        }
    }
    const concrete=new T.BufferGeometry();
    concrete.setAttribute('position',new T.Float32BufferAttribute(shell,3));
    concrete.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    concrete.computeVertexNormals();
    mesh(root,concrete,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}));
    const strips=new T.BufferGeometry();
    strips.setAttribute('position',new T.Float32BufferAttribute(lamps,3));
    mesh(root,strips,new T.MeshBasicMaterial({color:leg===3?0xffdfaf:0xb6edff,side:T.DoubleSide}));
    for(const dist of [start,end]){
        box(root,steel,track(dist),8,start-dist,18,1.26,.76);
        for(const side of [-1,1])box(root,steel,track(dist)+side*8,3.68,start-dist,1.98,7.5,.76);
    }
    return {root,start,end};
});
function movePassages(origin){
    let cover=0;
    for(const {root,start,end} of passages){
        root.visible=start-pos<138 && pos-end<24;
        if(!root.visible)continue;
        root.position.set(-origin,0,pos-start);
        cover=Math.max(cover,smooth((pos-start+6)/12)*smooth((end-pos+5)/10));
    }
    return cover;
}
const wetTint=new T.Color(0x909ac1);
function surroundings(t,sec,wet,cover){
    let np=0,nb=0,ns=0,nl=0,nv=0,nt=0;

    const stadium=pos>(last+1)*legLength-52;
    animateDecor(t,sec);
    pavement.roughness=.91-wet*.67;
    pavement.metalness=.04+wet*.28;
    pavement.color.set(0xffffff).lerp(wetTint,wet);
    asphaltMap.offset.y=(pos%10)/10;
    sun.intensity=(26+wet*70+cover*66)*(1+.52*Math.cos(pos*Math.PI/8));
    sun.color.copy(edge.color);
    beams.intensity=46+cover*85+wet*36;
    for(let i=0;i<16;i++){
        const z=(pos%16)+16-i*16;
        if(z>16 || z< -124)continue;
        // Place the next zone ahead, then let its entrance pass the camera naturally.
        const zone=Math.max(0,Math.min(last,Math.floor((pos-z)/legLength)));
        const city=zone===7,bridge=zone===1;
        if(passages.some(p=>pos-z>=p.start-1 && pos-z<=p.end+1))continue;
        const x=bend(z),a=angle(z);
        for(const side of [-1,1]){
            const bx=x+side*6.76;
            place(posts,np++,bx,3,z,.105,6,.105,a);
            place(posts,np++,bx-side*.83,6,z,1.76,.11,.13,a);
            place(bulbs,nb++,bx-side*1.6,5.94,z,.87,.09,.28,a);
            bulbs.setColorAt(nb-1,lampColors.setScalar(.13+.87*smooth((z+42)/26)));
            if(bridge || zone===5){
                const h=bridge?16:10;
                place(scenery,ns++,x+side*7,h/2,z,.45,h,.53,a);
                place(lights,nl++,x+side*6.75,3.4,z,.11,6.8,.27,a);
                if(side===1)place(scenery,ns++,x,h,z,14.6,.38,.5,a);
                place(scenery,ns,bend(z-8)+side*7,h*.7,z-8,.12,.12,18,angle(z-8));
                dummy.rotation.x=bridge?side*.44:.08;
                dummy.updateMatrix();scenery.setMatrixAt(ns++,dummy.matrix);
            }
            if(city || stadium){
                place(lights,nl++,x+side*6.45,1.4,z,.09,.14,16.1,a);

            }
            if(zone===2 || zone===9){
                const tx=x+side*11;
                place(vegetation,nv++,tx,-.57,z,2.48,1.42+Math.sin(z*.05)*.36,3.71,a);
            }
        }
        if(zone===8){
            const x0=x+12;
            place(scenery,ns++,x0,4,z,.5,8,.5,0);
            const step=3;
            for(let j=0;j<step && nt<24;j++){
                const b=(pos*.038)+j*2*Math.PI/step;
                bladeMatrix.position.set(x0+1.65*Math.sin(b),8+1.65*Math.cos(b),z);
                bladeMatrix.rotation.z=-b;
                bladeMatrix.scale.set(.23,3.4,.18);
                bladeMatrix.updateMatrix();blades.setMatrixAt(nt++,bladeMatrix.matrix);
            }
        }
    }
    if(bulbs.instanceColor)bulbs.instanceColor.needsUpdate=true;
    posts.count=np;bulbs.count=nb;scenery.count=ns;lights.count=nl;vegetation.count=nv;blades.count=nt;
    let signCount=0;
    for(let j=0;j<10;j++){
        const z=(pos%12)+4-j*12;
        const curve=angle(z)-angle(z-22);
        if(Math.abs(curve)<.063)continue;
        const dir=Math.sign(curve),x=bend(z)-dir*6.65;
        place(signSupports,signCount,x,1.25,z,.08,1.1,.08,0);
        place(signs,signCount++,x,1.75,z+.09,.79*dir,.79*dir,1,angle(z)+dir*.28);
    }
    signs.count=signSupports.count=signCount;
    pulse.visible=!finished && t<2.95;
    pulse.material.color.copy(edge.color).multiplyScalar(.9*(1-smooth((t-2.4)/.55)));
    for(let j=0;pulse.visible && j<18;j++){
        const z=distanceAt(t)-104+Math.floor(j/2)*1.2;
        place(pulse,j,bend(z)+(j%2?-1:1)*1.95,.035,z,.085,.012,.78,angle(z));
    }
    moving.forEach((other,j)=>{
        // Recycle traffic beyond the fog, never at a checkpoint boundary.
        const z=-103+((pos*.37+j*60+12)%127);
        other.visible=pos-z<legLength*(last+1)-32 && z<20;
        if(!other.visible)return;
        other.position.set(bend(z)+(j?-4:4),0,z);other.rotation.y=angle(z);
        const near=z> -18;
        const changed=other.userData.near!==near;
        other.userData.near=near;
        for(const part of other.children){
            if(changed && part.userData.nearOnly)part.visible=near;
            if(!part.isGroup)continue;
            part.rotation.x=-(pos-z)/.392;
            if(!changed)continue;
            for(const detail of part.children){
                if(detail.userData.nearOnly)detail.visible=near;
            }
        }
    });
    finishLine.visible=stadium;
    finishLine.position.z=pos-(last+1)*legLength-48;
    finishLine.position.x=bend(finishLine.position.z);
    finishLine.rotation.y=angle(finishLine.position.z);
    audience.visible=stands.visible=stadium;
    if(stadium){
        for(let i=0;i<18;i++){
            const side=i%2?1:-1,row=Math.floor(i/2);
            place(stands,i,side*(8+row*.88),row*.66,finishLine.position.z-15,1,.75,68,0);
        }
        for(let i=0;i<480;i++){
            const row=i%9,side=i%2?1:-1,z=finishLine.position.z+i*71%68-48;
            const size=Math.cos(i*13+sec*8)>.92?.22:.075;
            place(audience,i,side*(8+row*.88),.73+row*.66,z,size,size,.1,0);
        }
        audience.instanceMatrix.needsUpdate=stands.instanceMatrix.needsUpdate=true;
    }
    for(const item of [posts,bulbs,reflectors,signs,signSupports,pulse,scenery,lights,vegetation,blades]){
        if(item.count && item.visible)item.instanceMatrix.needsUpdate=true;
    }
}
// Drop internal resolution only after sustained slow frames, never on a single hitch.
let lastW,lastH,quality=1,previousFrame=0,slowFrames=0;
const consoleBar=drive.querySelector('.console');
let barHeight=consoleBar.offsetHeight;
new ResizeObserver(()=>{
    barHeight=consoleBar.offsetHeight;
    if(onScreen)paint();
}).observe(consoleBar);
const platform=put(scene,new T.Group());
mesh(platform,new T.CylinderGeometry(1.45,1.65,.34,48),carbon);
mesh(platform,new T.TorusGeometry(1.49,.042,8,64),light(0xffce65)).rotation.x=Math.PI/2;
const focus=new T.Vector3(),cameraTarget=new T.Vector3();
// Match the panorama waterline to the camera's projected horizon.

const haze=['#ecac88','#75769b','#acccdf','#32374b','#e4aa85','#b77968','#92635a','#423970','#b3cfdd','#a5afad','#334877','#685989'].map(c=>new T.Color(c));
const fills=['#ffdbc4','#b4beff','#fff1dc','#74a7ff','#ffdaa9','#ffc291','#ffb88e','#9589ff','#ffefdb','#e3edff','#899cff','#ffe2a2'].map(c=>new T.Color(c));
const sunLight=scene.children.find(o=>o.isDirectionalLight);
const ambient=scene.children.find(o=>o.isHemisphereLight);
const field=mesh(scene,new T.PlaneGeometry(240,240),new T.ShaderMaterial({
    uniforms:{density:{value:0}},
    transparent:true,depthWrite:false,
    vertexShader:`varying vec3 world;
        void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
    fragmentShader:`varying vec3 world;
        uniform float density;
        void main(){float depth=length(world.xz);
        gl_FragColor=vec4(.18,.25,.12,.89*density*(1.-smoothstep(8.,42.,depth)));}`
}),0,-1.45,-40);
field.rotation.x=-Math.PI/2;
const earth=new Set([2,8,9]);
const shoulder=new T.MeshLambertMaterial({color:0x272833});
for(const side of [-1,1]){
    band(1.2,7.04*side,-.065,shoulder);
}
const tunnelHaze=new T.Color(0x324056);
function alignSky(w,h,yaw,mix,cover,wet){
    const prev=Math.max(0,biome-1);
    scene.fog.color.copy(haze[prev]).lerp(haze[biome],mix).lerp(tunnelHaze,cover*.78);
    scene.fog.density=.018+.009*wet+.004*cover;
    sunLight.color.copy(fills[prev]).lerp(fills[biome],mix);
    ambient.color.copy(sunLight.color);
    const daylight=sunLight.color.r;
    sunLight.intensity=(1.9+daylight*.65)*(1-cover*.82);
    ambient.intensity=(.76+daylight*.52)*(1-cover*.38);
    paintwork.envMapIntensity=(.57+.26*daylight)*(1-cover*.5);
    glass.envMapIntensity=.58+.17*daylight;
    field.visible=earth.has(biome) || mix<1 && earth.has(prev);
    field.material.uniforms.density.value=(earth.has(prev)?1-mix:0)+(earth.has(biome)?mix:0);

    const horizonY=.5-(camera.position.y-focus.y)/Math.hypot(camera.position.z-focus.z,camera.position.x-focus.x)*camera.projectionMatrix.elements[5]/2;
    const height=Math.max(h*.96,w*.42);
    const width=height*3;
    const x=(w-width)*(.43+.14*Math.sin(yaw)+.07*Math.sin(pos*.008));
    const y=h*Math.min(.53,horizonY+.04)-height*.68;
    skyline.style.transform='translate3d('+x+'px,'+y+'px,0)';
}
const events=[.55,-.97,.74,-.32,1.32,-.68,2.34,-1.18,.4,.88,-.58,.33];
const elevation=[1.46,1.8,2.48,1.47,1.65,1.35,1.76,1.54,4.65,2.86,1.4,1.6];
const transitionColor=new T.Color();
function render(progress,speed,t,sec,mix,wet){
    const w=sceneWidth,h=panoramaHeight-barHeight;
    if(!w || h<=0)return;
    const now=performance.now(),delta=now-previousFrame;
    previousFrame=now;
    if(playing() && delta<120){
        slowFrames=delta>27 ? slowFrames+1 : Math.max(0,slowFrames-2);
    }else slowFrames=0;
    if(slowFrames>=24 && quality>.78){
        quality=.78;
        lastW=0;
    }
    if(w!==lastW||h!==lastH){
        // Cap the backing buffer on high-DPI phones and large external displays.
        const ratio=quality*Math.min(devicePixelRatio,w<761?1.2:1.35,Math.sqrt(1800000/(w*h)));
        renderer.setDrawingBufferSize(w,h,ratio);
        canvas.style.height=h+'px';
        camera.aspect=w/h;lastW=w;lastH=h;
        const artHeight=Math.max(h*.96,w*.42);
        skyline.style.width=3*artHeight+'px';
        skyline.style.height=artHeight+'px';
    }
    // Brake from cruise into the stadium, covering exactly 52 metres.
    const coast=Math.min(1,sec/4);
    const runout=52*(1-(1-coast)**2)+36*coast*(1-coast)**2;
    pos=progress*legLength+runout;
    if(finished)speed=(1-coast)*(140-108*coast)/140;
    camera.fov=46+speed*4.2;
    camera.updateProjectionMatrix();
    const origin=track(pos);
    for(let row=0;row<=100;row++){
        centers[row]=track(pos-24+row*1.6)-origin;
        for(let k=0;k<railProfile.length;k++){
            const i=row*2*railProfile.length+k;
            railPoints.setX(i,centers[row]-railProfile[k][0]);
            railPoints.setX(i+railProfile.length,centers[row]+railProfile[k][0]);
        }
    }
    railPoints.needsUpdate=true;
    for(const {geo,width,offset} of bands){
        const a=geo.attributes.position;
        for(let j=0;j<a.count;j+=2){
            // PlaneGeometry starts at the far end, opposite the rail extrusion.
            const center=centers[100-j/2]+offset;
            a.setX(j,center-width/2);a.setX(j+1,center+width/2);
        }
        a.needsUpdate=true;
    }
    for(let j=0;j<54;j++){
        const z=(pos%6)+16-Math.floor(j/2)*6,side=j%2?1:-1;
        const x=bend(z),a=angle(z);
        place(dashes,j,x+side*2,.018,z,.11,.012,2.7,a);
        place(roadStuds,j,x+side*5.82,.027,z,.12,.035,.2,a);
        place(bollards,j,x+side*6.61,.5,z,.13,1,.13,a);
        place(reflectors,j,x+side*6.61,1.01,z,.14,.095,.13,a);
    }
    roadStuds.instanceMatrix.needsUpdate=dashes.instanceMatrix.needsUpdate=bollards.instanceMatrix.needsUpdate=true;
    const z=distanceAt(t)-104;
    gate.position.set(bend(z),0,z);gate.rotation.y=angle(z);
    gate.visible=!finished && z<15;
    arrow.position.y=4.55*smooth((t-3.75)/1.08);
    beam.position.y=5.65*(1-smooth((t-2.23)/.67));beam.visible=t>=2.23 && t<2.9;
    edge.color.set(paintColors[Math.max(0,biome-1)]).lerp(transitionColor.set(paintColors[biome]),mix);
    const cover=movePassages(origin);
    surroundings(t,sec,wet,cover);
    const braking=finished ? sec<4 : t>2.2 && t<5.2;
    lamp.color.set(braking?0xff462c:0xbc1021);
    brakeGlow.intensity=braking?3:.55;
    const narrow=Math.min(1,Math.max(0,(1.18-camera.aspect)*1.6));
    const park=smooth((sec-3.9)/1.9);
    car.position.x=(steering-.5)*(2.2-narrow*1.4)*(1-park)-park*(narrow?1.82:2.36);
    car.position.z=-park*1.5;
    car.rotation.y=angle(0)*(1-park)+park*.82;
    car.rotation.x=(1-park)*speed*.001*Math.sin(pos);
    shadow.position.x=car.position.x;shadow.position.z=car.position.z;
    shadow.rotation.z=car.rotation.y;
    for(const o of tires){
        o.rotation.order='YXZ';
        o.rotation.x=-pos/.392;
        if(o.position.z<0)o.rotation.y=.45*(angle(-4)-angle(0))+(steering-desired)*.16;
    }
    // One continuous pursuit rig. Ease out of the curve before the next leg.
    const arc=smooth((t-.88)/2.55)*(1-smooth((t-4.07)/1.93));
    const heading=angle(0)*.55;
    const azimuth=heading+(events[biome]-.09*Math.cos(t*1.31))*arc*(1-.83*narrow);
    const radius=7.28+narrow*5.75+.44*speed-.34*arc;
    const height=2.18+arc*(elevation[biome]-2.18)+.17*speed;
    camera.position.set(Math.sin(azimuth)*radius+car.position.x*.38,height,Math.cos(azimuth)*radius);
    camera.position.x=6.38*Math.tanh(camera.position.x/6.38);
    const lookAhead=(bend(-14)+14*angle(0))*.27*speed*(1-arc);
    focus.set(car.position.x*.79+lookAhead,1.26+.25*narrow,-.96+arc*.96);
    cup.visible=platform.visible=finished && sec>=5.8;
    flash.intensity=0;
    if(finished){
        const rise=smooth((sec-5.8)/2.35);
        const rotation=(sec-6)*.57;
        platform.position.set(1.08*park,-.4+.59*rise,0);
        cup.position.set(platform.position.x,-2.42+2.78*rise,0);
        cup.rotation.y=Math.sin(rotation)*.44;
        const orbit=smooth((sec-4.1)/2.2);
        cameraTarget.set(Math.sin(rotation)*(2.85-narrow*1.85),2.65+.54*Math.cos(rotation),7.4+narrow*7.9);
        camera.position.lerp(cameraTarget,orbit);
        cameraTarget.set(0,1.48+.36*orbit,-1.35+1.35*orbit);
        focus.lerp(cameraTarget,smooth(sec/1.6));
        flash.intensity=sec>4 && sec<9?Math.pow(Math.max(0,Math.sin(sec*7)),12)*38:0;
    }
    camera.lookAt(focus);
    camera.updateMatrixWorld();
    alignSky(w,h,azimuth,mix,cover,wet);
    renderer.render(scene,camera);
    if(canvas.hidden){
        canvas.hidden=false;
        drive.classList.add('spatial');
    }
}
// Prepare the shaders before the first checkpoint. The flat route remains
// usable while compilation runs or when acceleration is unavailable.
let preparing=false;
async function prepare(){
    if(preparing || motion.matches || gl.isContextLost() || window.renderHighway)return;
    preparing=true;
    try{
        await renderer.compileAsync(scene,camera);
        if(gl.isContextLost())return;
        window.renderHighway=render;
        if(onScreen)paint();
    }catch(error){
        fallback();
        window.renderHighway=null;
        console.warn('Using the illustrated route',error);
    }finally{
        preparing=false;
    }
}
function fallback(){
    canvas.hidden=true;
    skyLeg=-1;
    drive.classList.remove('spatial');
    weather.style.opacity='';
    skyline.style.height='';
    skyline.style.transform='';
    skyline.style.width=panoramaWidth+'px';
    coupeWidth=coupe.clientWidth;
    wheelRadius=coupeWidth*.087;
    views.forEach(view=>view.style.opacity='');
    lastW=lastH=0;
}
window.resetHighway=fallback;
canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    fallback();
    window.renderHighway=null;
});
canvas.addEventListener('webglcontextrestored',prepare);
motion.addEventListener('change',prepare);
if(window.requestIdleCallback)window.requestIdleCallback(prepare,{timeout:1000});
else setTimeout(prepare,120);
})();
