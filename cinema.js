// A single simulation clock owns the drive, checkpoint holds and finish.
const drive = $('.drive');
const road = $('.lane');
const barrier = $('.rail');
const skyline = $('.coast');
const coupe = $('.coupe');
const wheels = all('.coupe i');
const stops = all('#events article');
const start = $('#start');
const previous = $('#prev');
const next = $('#next');
const checkpoint = $('#checkpoint');
const finish = $('#finish');
const fireworks = $('#fireworks');
const ctx = fireworks.getContext('2d');
const cycle=6000;
const legLength=118.65;
const weather=drive.querySelector('.weather');
const last=stops.length-1;
const total=cycle*stops.length;
const approach=$('#approach'), boardName=$('#approach h3'), metres=$('#approach strong');
const quick=$('#quick');
let rate=1,driveSpeed=0,finale=0,activeLeg=-1,revealed=false;
quick.onclick=()=>{
    rate=rate===1?2:1;
    quick.setAttribute('aria-pressed',rate===2);
};
let autoStart = 0, visited = false;

let elapsed = 0, lastFrame = 0, frame = 0;
let running = false, onScreen = false;
let shown = -2, finished = false;
let coupeWidth,wheelRadius, sceneWidth, panoramaWidth, panoramaHeight;
const paintColors=['#ffd18d','#87e6ff','#a0edaa','#ffb24a','#ffe396','#ffa465','#febc93','#fe76d8','#8bf8da','#97def8','#c7aaff','#ffd670'];
const locations=[0,3,2,5,0,4,4,5,2,1,5,3];
const views=paintColors.map((color,i)=>{
    const vista=document.createElement('div');
    const panorama=locations[i];
    vista.style.backgroundImage='url(assets/images/route-'+(panorama<3?'day':'night')+'.webp)';
    vista.style.backgroundPosition='center '+(panorama%3)*50+'%';
    skyline.append(vista);
    return vista;
});
let biome=-1, steering=.5, desired=.5;
drive.addEventListener('pointermove',event=>{
    if(!enabled() || event.target.closest('.console'))return;
    desired=Math.max(0,Math.min(1,event.clientX/sceneWidth));
},{passive:true});
drive.addEventListener('pointerleave',()=>desired=.5);
const markers = stops.map((stop,i) => {
    const key = document.createElement('button');
    const name = stop.querySelector('h3').textContent;
    key.title = name;
    key.setAttribute('aria-label','Visit ' + name);
    key.onclick = () => jump(i);
    $('#route').append(key);
    return key;
});

function controls() {
    const label = running && paused ? 'Resume' : running ? 'Pause' : finished ? 'Replay' : elapsed ? 'Resume' : 'Start Journey';
    start.querySelector('span').textContent = label;
    start.querySelector('use').setAttribute('href','#ic-'+(running && !paused?'pause':finished?'rotate-ccw':'play'));
    previous.disabled = shown <= 0 && !elapsed;
    next.disabled = finished;
}

function jump(index) {
    visited = true;
    running = false;
    drive.classList.remove('rain');
    elapsed = index < 0 ? 0 : index > last ? total : index * cycle + 3400;
    paint();
    controls();
    scheduleDrive();
}
previous.onclick = () => jump(finished ? last : activeLeg - 1);
next.onclick = () => jump(revealed ? activeLeg+1 : activeLeg);
start.onclick = () => {
    visited = true;
    if (paused) {setPaused(false);if(running)return;}
    if (finished) {
        elapsed = 0;
        paint();
    }
    running = !running;
    if(!running)drive.classList.remove('rain');
    if (running && (drive.getBoundingClientRect().top < 50 || drive.getBoundingClientRect().bottom > innerHeight)) {
        drive.scrollIntoView({block:'start',behavior:motion.matches?'instant':'smooth'});
    }
    controls();
    scheduleDrive();
};

function updateCheckpoint(index,done,unlock){
    if(activeLeg===index && done===finished && revealed===unlock && elapsed!==0)return;
    activeLeg=index;
    revealed=unlock;
    shown=unlock?index:index-1;
    finished=done;
    finale=0;
    if(done)running=false;
    clearBurst();
    drive.classList.remove('victory');
    $('#opening').hidden=elapsed!==0;
    approach.hidden=unlock || done || !elapsed;
    finish.hidden=!done;
    const name=stops[index].querySelector('h3').textContent;
    boardName.textContent=name;
    checkpoint.textContent=done?'12 / 12   •   Route complete':
        'Checkpoint '+String(index+1).padStart(2,'0')+' / 12   •   '+stops[index].querySelector('small').textContent.split(' / ')[1];
    stops.forEach((stop,i)=>{
        stop.hidden=done || i!==index || !unlock;
        markers[i].classList.toggle('lit',i<=shown);
        markers[i].setAttribute('aria-current',i===index?'step':'false');
    });
    drive.classList.toggle('champion',done);
    drive.dataset.stop=shown;
    $('.report').classList.toggle('scanning',unlock && !done && enabled());
    if(biome!==index){
        biome=index;
        skyLeg=-1;
        views.forEach((view,i)=>{
            view.classList.toggle('current',i===index);
            view.style.opacity='';
        });
        drive.style.setProperty('--roadlight',paintColors[index]);
        drive.dataset.region=index;
    }
    controls();
}

// Integral of the velocity profile: cruise, brake, roll, accelerate.
// At 118.65 m per leg, the gate is passed just as the exit opens.
function distanceAt(s){
    if(s<=2.2)return 35*s;
    if(s<2.7)return 77+35*(s-2.2)-29*(s-2.2)**2;
    if(s<=5.2)return 87.25+6*(s-2.7);
    return 102.25+6*(s-5.2)+18.125*(s-5.2)**2;
}
function unlockBurst(t){
    if(t<2.7 || t>3.65){if(particles){clearBurst();particles=false;}return;}
    particles=true;
    clearBurst();
    const f=(t-2.7)/.95;
    ctx.globalAlpha=1-f;
    ctx.fillStyle=paintColors[biome];
    for(let i=0;i<56;i++){
        const sign=i%2?1:-1;
        const x=sceneWidth*(.5+sign*(.19+f*(i%13)*.024));
        const y=panoramaHeight*(.26+f*Math.sin(i*2.32)*.23+f*f*.12);
        ctx.fillRect(x,y,3,4);
    }
    ctx.globalAlpha=1;
}
let particles=false,skyLeg=-1,skyMix=-1;
function paint(){
    const leg=Math.min(last,Math.floor(elapsed/cycle));
    const t=(elapsed-leg*cycle)/1000;
    const done=elapsed>=total;
    const distance=distanceAt(t);
    const progress=leg+distance/legLength;
    driveSpeed=t<2.2?1:t<2.7?1-(t-2.2)*58/35:t<=5.2?6/35:(6+36.25*(t-5.2))/35;
    updateCheckpoint(leg,done,t>=2.7);
    if(elapsed>0 && !revealed){
        if(approach.hidden){approach.hidden=false;$('#opening').hidden=true;}
        const label=Math.max(0,Math.ceil(104-distance))+' m';
        if(metres.textContent!==label)metres.textContent=label;
    }
    if(done){
        if(motion.matches)finale=12000;
        drive.classList.toggle('victory',finale>=9000);
        if(enabled())celebrate(finale/1000);
    }
    if(motion.matches || !onScreen)return;
    if(enabled()){
        if(!done)unlockBurst(t);
        drive.classList.toggle('rain',running && (leg===10 || leg===11 && distance<42));
    }
    if(window.renderHighway){
        // Keep one opaque panorama under the incoming sky during the crossfade.
        const fade=leg ? Math.min(1,distance/42) : 1;
        const mix=fade*fade*(3-2*fade);
        const wet=leg===10 ? mix : leg===11 ? 1-mix : 0;
        if(leg!==skyLeg || mix!==skyMix){
            views[leg].style.opacity=mix;
            if(leg)views[leg-1].style.opacity=mix<1?1:0;
            weather.style.opacity=wet*.42;
            skyLeg=leg;
            skyMix=mix;
        }
        window.renderHighway(progress,driveSpeed,t,finale/1000,mix,wet);
        if(drive.classList.contains('spatial'))return;
    }
    const offset=(sceneWidth-coupeWidth)*(.04+.78*steering+.14*driveSpeed*driveSpeed);
    const pixels=progress*3600;
    road.style.transform='translate3d('+(-(pixels%240))+'px,0,0)';
    barrier.style.transform='translate3d('+(-((pixels*.82)%180))+'px,0,0)';
    skyline.style.transform='translate3d('+(-progress/stops.length*(panoramaWidth-sceneWidth))+'px,0,0)';
    coupe.style.transform='translate3d('+offset+'px,0,0)';
    for(const wheel of wheels)wheel.style.transform='rotate('+((pixels+offset)/wheelRadius)+'rad)';
    coupe.classList.toggle('braking',t>2.2 && t<5.2);
}
function playing(){return (running || finished && finale<12000) && !paused && onScreen && !document.hidden;}
let reducedDrive=motion.matches;
function syncDriveMotion(){
    if(reducedDrive===motion.matches)return;
    reducedDrive=motion.matches;
    if(reducedDrive){
        clearBurst();
        running=false;
        window.resetHighway?.();
        drive.classList.remove('rain');
        skyLeg=-1;
        controls();
    }
    armDrive();
    paint();
}
function tick(now) {
    frame = 0;
    if(reducedDrive!==motion.matches)return syncDriveMotion();
    if(!playing())return;
    steering+=(desired-steering)*(1-Math.exp(-Math.min(80,now-lastFrame)/190));
    if(lastFrame){
        const dt=Math.min(now-lastFrame,150);
        if(finished)finale=Math.min(12000,finale+dt);
        else elapsed=Math.min(total,elapsed+dt*rate);
    }
    lastFrame = now;
    paint();
    if(playing())frame = requestAnimationFrame(tick);
}
function scheduleDrive() {
    cancelAnimationFrame(frame);
    lastFrame = 0;
    if(playing())frame = requestAnimationFrame(tick);
}
$('#launch').onclick = event => {
    event.preventDefault();
    jump(-1);
    start.click();
};
function armDrive() {
    clearTimeout(autoStart);
    if (!visited && onScreen && enabled() && !document.hidden) {
        autoStart = setTimeout(() => {
            if(visited)return;
            visited = true;
            running = true;
            controls();
            scheduleDrive();
        }, 650);
    }
    scheduleDrive();
}
new IntersectionObserver(([entry])=>{
    onScreen = entry.intersectionRatio >= .48;
    armDrive();
    if(onScreen)paint();
    else drive.classList.remove('rain');
}, {threshold:[0,.48]}).observe(drive);
document.addEventListener('visibilitychange',armDrive);
motion.addEventListener('change',syncDriveMotion);
function resizeScene() {
    sceneWidth = drive.clientWidth;
    panoramaHeight = drive.clientHeight;
    panoramaWidth = Math.max(sceneWidth*1.3,panoramaHeight*1.45);
    if(!drive.classList.contains('spatial')){
        coupeWidth=coupe.clientWidth;
        wheelRadius=coupeWidth*.087;
        skyline.style.width=panoramaWidth+'px';
    }
    fireworks.width = sceneWidth;
    fireworks.height = panoramaHeight;
    paint();
}
new ResizeObserver(resizeScene).observe(drive);
resizeScene();


function clearBurst(){ctx.clearRect(0,0,fireworks.width,fireworks.height);}
function celebrate(time){
    clearBurst();
    if(time<3.9)return;
    const w=sceneWidth,h=panoramaHeight;
    for(let i=0;i<220;i++){
        const age=time-4-(i%6)*.94;
        if(age<0 || age>2.1)continue;
        const a=i*2.4,r=(40+i*23%135)*age;
        ctx.globalAlpha=1-age/2.1;
        ctx.fillStyle=i%3?'#ffcf67':'#baf7ff';
        ctx.fillRect((.12+(i%6)*.15)*w+Math.cos(a)*r,h*(.18+i%3*.085)+Math.sin(a)*r+55*age*age,3,4);
    }
    ctx.globalAlpha=Math.min(1,12-time);
    for(let i=0;i<140;i++){
        const f=(time-3.9)*( .21+(i%17)*.006)-i/140;
        if(f<0)continue;
        ctx.fillStyle=i%2?'#ffd170':'#fff0cd';
        ctx.fillRect(i*331%w+Math.sin(time*3+i)*50,(f%1)*h,Math.sin(i+time*7)*6,6);
    }
    ctx.globalAlpha=1;
}
