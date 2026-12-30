// Local illustrations are also the fallback on devices without WebGL.
(()=>{
const sequences=[
    ['Scan specification','Extract constraints','Rebuild document'],
    ['Satellite pass','Map water spread','Estimate storage'],
    ['Storm forecast','Check dam releases','Assess flood risk'],
    ['Collect symptoms','Connect clinician','Remote consultation']
];
all('.scene').forEach((scene,i)=>sequences[i].forEach(label=>{
    const caption=document.createElement('span');
    caption.textContent=label;
    scene.append(caption);
}));

// Keep the printed score available to screen readers throughout the count.
const stats=new IntersectionObserver(entries=>entries.forEach(({target,isIntersecting})=>{
    if(!isIntersecting)return;
    stats.unobserve(target);
    if(!enabled())return;
    const original=target.textContent;
    const value=original.match(/[\d.]+/)[0];
    const precision=value.split('.')[1]?.length ?? 0;
    const start=performance.now();
    target.setAttribute('aria-label',original);
    function count(now){
        const f=Math.min(1,Math.max(0,(now-start)/1100));
        if(f>=1 || !enabled()){target.textContent=original;return;}
        target.textContent=original.replace(value,(Number(value)*(1-(1-f)**3)).toFixed(precision));
        requestAnimationFrame(count);
    }
    requestAnimationFrame(count);
}),{threshold:.6});
all('.stats b,.edu-score').forEach(el=>stats.observe(el));

const night=$('.midnight canvas').getContext('2d');
let nightFrame=0, lastNight=0;
function lights(now){
    nightFrame=requestAnimationFrame(lights);
    if(now-lastNight<45)return;
    lastNight=now;
    const t=now*.001;
    night.clearRect(0,0,1000,560);
    night.fillStyle='#ffc478';
    for(let i=0;i<95;i++){
        night.globalAlpha=.32+.3*Math.sin(i+t*3);
        night.fillRect(76+(i*71%451)+6*Math.cos(i+t),415+i*13%135,4+i%14,1.3);
    }
    night.save();
    night.globalAlpha=.65+.33*Math.cos(t*3);
    night.shadowBlur=9;
    night.shadowColor='#ff3012';
    night.fillStyle='#ff7458';
    night.fillRect(961,19,4,4);
    night.fillRect(986,57,3,3);
    night.fillStyle='#f5fbff';
    night.fillRect((t*20)%1000,92+8*Math.sin(t*.3),3,1.5);
    night.restore();
}
const footer=$('footer');
function syncNight(){
    cancelAnimationFrame(nightFrame);
    if(footer.classList.contains('visible') && enabled() && !document.hidden)nightFrame=requestAnimationFrame(lights);
}
const watch=new MutationObserver(syncNight);
watch.observe(footer,{attributes:true,attributeFilter:['class']});
watch.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
motion.addEventListener('change',syncNight);
document.addEventListener('visibilitychange',syncNight);
syncNight();

// Try audible playback immediately; browsers may require a user gesture.
const sound=$('#audio');
const music=new Audio();
music.preload='none';
music.loop=true;
music.volume=.42;
music.src='assets/signal-run.mp3?v=sunset-circuit';
let audio, motor, volume, soundOn=false, audioFrame, waiting=false;
function setSound(on,remember=false){
    soundOn=on;
    waiting=false;
    if(remember){
        try{localStorage.setItem('portfolio-muted',String(!on));}catch{}
    }
    sound.title=on?'Mute music and effects':'Enable music and effects';
    sound.setAttribute('aria-label',sound.title);
    sound.setAttribute('aria-pressed',on);
    mix();
}
function cue(hz){
    if(!soundOn || !audio || paused || document.hidden)return;
    const tone=audio.createOscillator(),env=audio.createGain(),at=audio.currentTime;
    tone.frequency.setValueAtTime(hz,at);
    tone.frequency.exponentialRampToValueAtTime(hz*1.75,at+.14);
    env.gain.setValueAtTime(.001,at);
    env.gain.linearRampToValueAtTime(.014,at+.015);
    env.gain.exponentialRampToValueAtTime(.001,at+.26);
    tone.connect(env).connect(audio.destination);
    tone.start();tone.stop(at+.28);
}
function mix(){
    clearInterval(audioFrame);
    const live=soundOn && !paused && !document.hidden;
    if(!live){music.pause();audio?.suspend();return;}
    if(music.paused)music.play().catch(error=>{
        if(error.name==='AbortError' || !soundOn || !music.paused)return;
        setSound(false);
        waiting=error.name==='NotAllowedError';
    });
    if(!audio)return;
    audio.resume();
    function engine(){
        const power=running && onScreen?driveSpeed:0;
        volume.gain.setTargetAtTime(power*.012,audio.currentTime,.09);
        motor.frequency.setTargetAtTime(47+power*66,audio.currentTime,.07);
    }
    engine();
    audioFrame=setInterval(engine,95);
}
function enableEffects(){
    if(!audio && window.AudioContext){
        audio=new AudioContext();
        motor=audio.createOscillator();
        motor.type='triangle';
        volume=audio.createGain();
        volume.gain.value=0;
        motor.connect(volume).connect(audio.destination);
        motor.start();
    }
}
sound.onclick=()=>{
    if(!soundOn){
        enableEffects();
        if(paused)setPaused(false);
    }
    setSound(!soundOn,true);
    cue(440);
};
function unlockSound(event){
    if(!event.isTrusted || sound.contains(event.target) || paused || document.hidden)return;
    if(event.type==='keydown' && (event.repeat || event.ctrlKey || event.altKey || event.metaKey))return;
    if(!waiting && (!soundOn || audio?.state==='running'))return;
    enableEffects();
    setSound(true);
}
document.addEventListener('click',unlockSound,true);
document.addEventListener('keydown',unlockSound,true);
// Wheel and scroll can describe the same gesture. Try once, then give
// touchend its own chance on browsers that require a completed swipe.
let triedScroll=false;
function playOnScroll(event){
    if(!event.isTrusted || !waiting || paused || document.hidden)return;
    if(event.type==='wheel' && (event.ctrlKey || !event.deltaY))return;
    if(triedScroll)return;
    triedScroll=true;
    setSound(true);
}
for(const type of ['wheel','scroll','touchmove']){
    document.addEventListener(type,playOnScroll,{passive:true});
}
document.addEventListener('touchend',event=>{
    if(waiting && !event.touches.length)unlockSound(event);
},{passive:true,capture:true});
let muted=false;
try{muted=localStorage.getItem('portfolio-muted')==='true';}catch{}
setSound(!muted);
new MutationObserver(mix).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
document.addEventListener('visibilitychange',mix);
new MutationObserver(()=>{if(onScreen)cue(finished?740:310);}).observe(drive,{attributes:true,attributeFilter:['data-stop']});
panels.forEach(({section})=>new MutationObserver(()=>{
    if(section.classList.contains('visible'))cue(510);
}).observe(section,{attributes:true,attributeFilter:['data-index']}));

const T=window.THREE;
if(!T)return;
const cyan=0x79fff0, gold=0xff914e;
function add(group,object,x=0,y=0,z=0){
    object.position.set(x,y,z);
    group.add(object);
    return object;
}
function part(group,geo,x,y,z,color=0x155061,outline=cyan){
    const mesh=add(group,new T.Mesh(geo,new T.MeshStandardMaterial({
        color,roughness:.36,metalness:.48,emissive:color,emissiveIntensity:.16
    })),x,y,z);
    if(outline)mesh.add(new T.LineSegments(new T.EdgesGeometry(geo,24),new T.LineBasicMaterial({color:outline,transparent:true,opacity:.72})));
    return mesh;
}
const box=(g,x,y,z,w,h,d,c,e)=>part(g,new T.BoxGeometry(w,h,d),x,y,z,c,e);
const drum=(g,x,y,z,r,h,c,e)=>part(g,new T.CylinderGeometry(r,r,h,32),x,y,z,c,e);
function ring(g,r,y,color=cyan,arc=6.283){
    const mesh=add(g,new T.Mesh(new T.TorusGeometry(r,.015,6,72,arc),new T.MeshBasicMaterial({color})),0,y);
    mesh.rotation.x=Math.PI/2;
    return mesh;
}
function prototype(i){
    const g=new T.Group();
    if(i===3){
        // Extruded side profile and five individual laces.
        const shape=new T.Shape();
        shape.moveTo(-1.65,-.44);shape.lineTo(1.48,-.44);
        shape.lineTo(1.42,.74);shape.lineTo(.85,.41);shape.lineTo(.32,.76);
        shape.bezierCurveTo(-.6,-.18,-1.56,.2,-1.65,-.44);
        part(g,new T.ExtrudeGeometry(shape,{depth:.83,bevelSize:.05,bevelThickness:.06,bevelSegments:2}),0,0,-.43);
        box(g,-.08,-.6,0,3.23,.18,1,0x143746);
        for(let j=0;j<5;j++)box(g,.32-j*.17,.76-j*.121,0,.055,.07,.9,gold,0);
        box(g,-1.56,-.26,0,.21,.23,.43,gold);
        return g;
    }
    if(i===7){
        for(let j=-1;j<=1;j++){
            drum(g,j*.83,0,0,.39,2.15,0x175163);
            drum(g,j*.83,1.15,0,.19,.16,gold);
            for(let k=0;k<5;k++)box(g,j*.83,k*.32-.72,.39,.37,.19,.04,k<4?0x65ffac:0x163242,0);
        }
        return g;
    }
    const radio=i===0, pcb=i===1||i===5||i===6;
    const width=radio?1.36:2.75;
    box(g,0,radio?-.53:0,0,width,radio?2.1:1.7,pcb?.16:.75,0x10344a);
    if(pcb){
        for(let k=0;k<9;k++){
            box(g,-1.15+k*.28,.65,.13,.12,.25,.12,gold,0);
            box(g,-1.15+k*.28,-.65,.13,.12,.25,.12,gold,0);
        }
        box(g,-.62,0,.21,.75,.7,.28,0x091421);
        if(i===1){
            const coil=add(g,new T.Group(),.62,0,.32);
            coil.rotation.x=Math.PI/2;
            for(let j=0;j<6;j++)ring(coil,.19+.058*j,0,gold);
        }
        if(i===5){
            box(g,.56,0,.34,.86,.85,.6,0x2676ab);
            box(g,.56,.08,.73,.34,.6,.22,gold).rotation.x=-.4;
        }
        if(i===6){
            for(let j=0;j<3;j++)drum(g,.22+.38*j,0,.4,.16,.53,0x2c7880).rotation.x=Math.PI/2;
            for(const x of [-1,1])drum(g,x,1.09,0,.06,.9,gold);
        }
    }else if(radio){
        drum(g,.4,1.03,0,.081,1.4);
        drum(g,-.41,.62,0,.15,.23,gold);
        box(g,0,-.14,.39,1,.58,.08,0x38aab4);
        for(let k=0;k<12;k++)box(g,(k%3-1)*.32,-.67-Math.floor(k/3)*.19,.4,.21,.12,.09,k===2?gold:0x10344a);
    }else{
        const sensors=i===2?2:1;
        for(let j=0;j<sensors;j++){
            const x=sensors===1?0:(j?-.64:.64);
            drum(g,x,0,.5,.52,.31).rotation.x=Math.PI/2;
            drum(g,x,0,.7,.34,.14,0x091423,gold).rotation.x=Math.PI/2;
            drum(g,x,0,.79,.14,.05,i===2?cyan:gold).rotation.x=Math.PI/2;
        }
        box(g,0,-1,0,.56,.35,.5);
        box(g,0,-1.22,0,1.57,.12,1);
    }
    return g;
}
function projection(scene,models){
    const glow=add(scene,new T.PointLight(0x48dfff,14),0,-1.95,1);
    const scan=ring(scene,1.72,-2);
    const dust=new T.BufferGeometry();
    const cloud=add(scene,new T.Points(dust,new T.PointsMaterial({color:0xb5faff,size:.032,transparent:true,blending:T.AdditiveBlending})));
    const points=new Float32Array(1800*3);
    dust.setAttribute('position',new T.BufferAttribute(points,3));
    cloud.frustumCulled=false;
    const samples=models.map(g=>{
        const vertices=[];
        g.updateMatrixWorld();
        g.traverse(mesh=>{
            if(!mesh.isMesh)return;
            mesh.material.transparent=true;
            const a=mesh.geometry.attributes.position;
            for(let j=0;j<a.count;j++)vertices.push(new T.Vector3().fromBufferAttribute(a,j).applyMatrix4(mesh.matrixWorld));
        });
        return vertices;
    });
    let assembled=-1;
    return (index,t,yaw,pitch)=>{
        const g=models[index];
        models.forEach((model,i)=>model.visible=i===index);
        const formation=Math.min(1,.25+t*1.6);
        glow.color.set(spectrum[index]);
        g.rotation.y=.35+.32*Math.sin(t*1.5)+yaw*.36;
        g.rotation.x=pitch*.2;
        g.position.y=.06*Math.sin(t*3);
        g.traverse(m=>{
            if(m.isMesh){
                m.material.opacity=.95*formation;
                m.material.wireframe=t<.42;
                m.material.emissiveIntensity=.45+Math.max(0,1-Math.abs(t-5.5)*2)*2;
            }
        });
        scan.position.y=-2+4*(t%3)/3;
        cloud.rotation.copy(g.rotation);
        cloud.material.opacity=Math.min(1,1.1-formation);
        if(formation<1 || assembled!==index){
            const list=samples[index];
            for(let j=0;j<points.length;j+=3){
                const p=list[(j*17)%list.length],k=1-formation;
                points[j]=formation*p.x+k*1.68*Math.cos(j+t);
                points[j+1]=formation*p.y+k*(j%137/35-2);
                points[j+2]=formation*p.z+k*1.68*Math.sin(j+t);
            }
            assembled=formation===1?index:-1;
            dust.attributes.position.needsUpdate=true;
        }
        if(index===3)g.rotation.z=.15*Math.sin(t*5);
        if(index===5)g.children.at(-1).rotation.x=t%2>1.3?.5:-.5;
        if(index===7)g.children.forEach((cell,i)=>{if(i%7>=2)cell.visible=i%7-2<=Math.floor(t*3)%5;});
    };
}

// Point targets share a buffer, so the network can morph without reallocating on each frame.
function universe(scene){
    const count=3600,colors=[0x64ffcd,0xe8a6ff,0x6ce4ff,0xff9756,0xff6d89,0xffd882,0x9cffdc,0xffae63];
    function glyph(word){
        const c=document.createElement('canvas');c.width=300;c.height=160;
        const ctx=c.getContext('2d');
        ctx.font='bold 138px monospace';ctx.textAlign='center';
        ctx.fillText(word,150,123);
        const pixels=ctx.getImageData(0,0,300,160).data,out=[];
        for(let i=3;i<pixels.length;i+=4)if(pixels[i])out.push([(Math.floor(i/4)%300-150)/46,(80-Math.floor(i/1200))/46]);
        return out;
    }
    const marks=[glyph('</>'),glyph('HS')];
    const tau=Math.PI*2;
    const layers=Array.from({length:5},(_,j)=>Array.from({length:6},(_,k)=>[(j-2)*1.04,(k-2.5)*.6,Math.sin(j+k)*.48]));
    const targets=colors.map((_,s)=>{
        const a=new Float32Array(count*3);
        for(let i=0;i<count;i++){
            const r=i/count,u=i*2.39996,v=(i%100)/100,h=r*2-1,w=Math.sqrt(1-h*h);
            let p;
            if(s===0||s===7){
                const mark=marks[s===7?1:0];
                p=[...mark[(i*73)%mark.length],Math.sin(u)*.19];
            }else if(s===1){
                const j=Math.floor(i/900),k=Math.floor(i/150)%6;
                const src=layers[j][k],dst=layers[j+1][(k+Math.floor(i/50))%6];
                const f=i%50/50;
                p=src.map((n,b)=>n+(dst[b]-n)*f);
            }else if(s===2||s===4){
                const longitude=s===4?Math.round(u*3)/3:u;
                p=[1.84*w*Math.sin(longitude),1.84*h,1.84*w*Math.cos(longitude)];
                if(s===4 && i%4===0)p=p.map(n=>n*(1+v*.4));
            }else if(s===3){
                const side=Math.floor(i/900),pin=Math.floor(i/50)%18;
                const d=i%50/50;
                p=[(pin-8.5)*.18,(side%2?1:-1)*(1.1+d),.12*Math.cos(u)];
                if(side>=2)p=[p[1],p[0],p[2]];
            }else if(s===5){
                const angle=i%120*tau/120,R=1.52+.28*Math.round(Math.sin(angle*12))+.13*Math.sin(u);
                p=[R*Math.cos(angle),R*Math.sin(angle),.48*h];
            }else p=[h*2.5,1.18*Math.sin(h*7+v*.9),v*2-1];
            a.set(p,i*3);
        }
        return a;
    });
    const geometry=new T.BufferGeometry();
    const coords=new T.BufferAttribute(targets[0].slice(),3);
    geometry.setAttribute('position',coords);
    const stars=add(scene,new T.Points(geometry,new T.PointsMaterial({size:.042,color:cyan,transparent:true,opacity:.86,blending:T.AdditiveBlending})));
    stars.frustumCulled=false;
    const orbits=[ring(scene,2.42,0,cyan,5.7),ring(scene,2.55,0,gold,3.1)];
    const spark=add(scene,new T.Mesh(new T.SphereGeometry(.09),new T.MeshBasicMaterial({color:0xffffff})));
    let current=0,changed=0,morphing=false;
    const from=coords.array.slice();
    return (index,t,yaw)=>{
        const dest=index===6 && t>2.9 && !motion.matches?7:index;
        if(current!==dest){
            from.set(coords.array);
            current=dest;
            changed=t;
            morphing=true;
        }
        if(morphing){
            const f=enabled()?Math.min(1,Math.max(0,t-changed)/1.05):1;
            const blend=f*f*(3-2*f);
            for(let i=0;i<coords.array.length;i++)coords.array[i]=from[i]*(1-blend)+targets[current][i]*blend;
            coords.needsUpdate=true;
            morphing=f<1;
        }
        stars.material.color.setHex(colors[current]);
        stars.rotation.y=current===2||current===4?t*.63:yaw*.42+.25*Math.sin(t);
        stars.rotation.z=current===5?t*.32:0;
        orbits.forEach((o,j)=>o.rotation.set(.5+j*.9,.42*Math.cos(t*.7+j),t*(j?-.5:.52)));
        spark.position.set(2.42*Math.cos(t*2),1.1*Math.sin(t*2),2.12*Math.sin(t*2));
    };
}

function build(panel){
    const section=panel.section, lab=section.id==='lab';
    const host=section.querySelector('figure');
    const canvas=document.createElement('canvas');
    const context=canvas.getContext('webgl2',{alpha:true,antialias:true});
    if(!context)return;
    const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
    const camera=new T.PerspectiveCamera(40,1,.1,50);
    const scene=new T.Scene();
    scene.add(new T.HemisphereLight(0xe7ffff,0x667aad,2));
    add(scene,new T.DirectionalLight(0xffffff,3),3,5,4);
    add(scene,new T.PointLight(gold,24),-3,1,-2);
    const models=lab?panel.buttons.map((_,i)=>add(scene,prototype(i))):[];
    const display=lab?projection(scene,models):universe(scene);
    const base=-1.94;
    const arcs=[];
    if(lab)for(let j=0;j<5;j++){
        const hub=add(scene,new T.Group(),0,base+j*.046);
        ring(hub,1.6+j*.22,0,j%2?gold:cyan,j?4.5:Math.PI*2);
        arcs.push(hub);
    }
    const waves=[];
    if(lab)for(let j=0;j<3;j++)waves.push(ring(scene,1,0));
    const dust=new T.BufferGeometry();
    const coords=[];
    for(let i=0;i<170;i++)coords.push(Math.sin(i*3.6)*2.7,(i*43%101)/24-2,Math.cos(i*3.6)*2.7);
    dust.setAttribute('position',new T.Float32BufferAttribute(coords,3));
    const flecks=add(scene,new T.Points(dust,new T.PointsMaterial({color:cyan,size:.025,transparent:true,opacity:.65})));
    host.append(canvas);
    host.classList.add('ready');
    let frame=0,yaw=0,pitch=0,viewable=false;
    function draw(now){
        frame=0;
        if(!viewable || document.hidden || !host.classList.contains('ready'))return;
        const index=panel.index;
        const fraction=enabled() && section.classList.contains('visible')?Math.max(0,Math.min(50,now-lastUpdate)):0;
        const t=motion.matches?3:(panel.age+fraction)/1000;
        const px=enabled()?Number(section.style.getPropertyValue('--px')):0;
        const py=enabled()?Number(section.style.getPropertyValue('--py')):0;
        yaw+=(px-yaw)*.09;
        pitch+=(py-pitch)*.09;
        const radius=(lab?7.65:8.85)/Math.min(1,camera.aspect*1.08);
        camera.position.set(yaw*1.6,(lab?1.2:0)+pitch*.9,radius);
        camera.lookAt(0,lab?-.25:0,0);
        arcs.forEach((arc,i)=>arc.rotation.y=t*(i%2?-.42:.65)+i*2.4);
        flecks.rotation.y=t*.15;
        display(index,t,yaw,pitch);
        waves.forEach((wave,j)=>{
            const phase=(t*.55+j/3)%1;
            wave.scale.setScalar(.25+phase*1.43);
            wave.position.y=index===0?1.54:phase*3-1.5;
            wave.material.transparent=true;
            wave.material.opacity=.7*(1-phase);
            wave.material.color.set(spectrum[index]);
            wave.rotation.x=[2,3,4,6].includes(index)?0:Math.PI/2;
        });
        renderer.render(scene,camera);
        if(enabled() && section.classList.contains('visible'))frame=requestAnimationFrame(draw);
    }
    function sync(){
        cancelAnimationFrame(frame);
        if(!document.hidden && viewable)frame=requestAnimationFrame(draw);
    }
    new ResizeObserver(()=>{
        const w=host.clientWidth,h=host.clientHeight;
        if(!w||!h)return;
        camera.aspect=w/h;
        camera.updateProjectionMatrix();
        renderer.setSize(w,h,false);
        sync();
    }).observe(host);
    new IntersectionObserver(([entry])=>{viewable=entry.isIntersecting;sync();}).observe(host);
    new MutationObserver(sync).observe(section,{attributes:true,attributeFilter:['data-index','class']});
    new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
    document.addEventListener('visibilitychange',sync);
    motion.addEventListener('change',sync);
    canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();host.classList.remove('ready');cancelAnimationFrame(frame);});
    canvas.addEventListener('webglcontextrestored',()=>{host.classList.add('ready');sync();});
}
const near=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){
        near.unobserve(entry.target);
        build(panels.find(p=>p.section===entry.target));
    }
},{rootMargin:'300px'});
near.observe($('#lab'));
near.observe($('#arsenal'));
})();
