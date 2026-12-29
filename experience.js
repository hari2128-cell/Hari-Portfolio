// Poster coordinates are in the original artwork's pixel space.
const poster = $('.poster');
const art = $('.art');
const wind = $('#wind').getContext('2d');
function fitPoster() {
    const w = poster.clientWidth, h = poster.clientHeight;
    const scale = Math.max(w/1672,h/941)*1.035;
    const crop = innerWidth<=760 ? .81 : innerWidth<=980 ? .53 : .59;
    art.style.width = scale*1672+'px';
    art.style.left = (w-scale*1672)*crop+'px';
    art.style.top = (h-scale*941)*.15+'px';
}
new ResizeObserver(fitPoster).observe(poster);
fitPoster();

function drawCord(x,y,length,drop,phase,time) {
    const path = new Path2D();
    path.moveTo(x,y);
    let px=x,py=y,angle=0;
    for(let i=1;i<=48;i++){
        const t=i/48;
        const wave = Math.sin(9*t-time*2+phase)*14 + Math.sin(5*t-time+phase)*11;
        const nx = x-length*(t*.8+t*t*.2);
        const ny = y+drop*(1-(1-t)**2)+wave*t+12*t*t*Math.sin(phase-time);
        path.lineTo(nx,ny);
        angle = Math.atan2(ny-py,nx-px);
        px=nx;py=ny;
    }
    wind.save();
    wind.lineCap='round';
    wind.lineWidth=10;
    wind.strokeStyle='#110f20';
    wind.stroke(path);
    wind.translate(0,-2);
    wind.lineWidth=4;
    wind.strokeStyle='#544559';
    wind.stroke(path);
    wind.setLineDash([5,6]);
    wind.lineWidth=1.5;
    wind.strokeStyle='#ffcd88';
    wind.stroke(path);
    wind.translate(px,py+2);
    wind.rotate(angle);
    wind.fillStyle='#18192a';
    wind.fillRect(-1,-5,23,10);
    wind.fillStyle='#d88b48';
    wind.fillRect(1,-4,19,8);
    wind.fillStyle='#fff2b5';
    wind.fillRect(1,1,19,2);
    wind.restore();
}
function drawPoster(t) {
    wind.clearRect(0,0,1672,941);
    drawCord(1067,541,287,69,0,t);
    drawCord(1314,470,400,222,1.4,t);
    wind.save();
    for (const [x,y] of [[1618,31],[1647,91],[1546,245]]) {
        wind.globalAlpha=.5+.5*Math.cos(4*t+y);
        wind.fillStyle='#fff0bb';
        wind.shadowBlur=12;
        wind.shadowColor='red';
        wind.beginPath();wind.arc(x,y,4,0,Math.PI*2);wind.fill();
    }
    for (let i=0;i<50;i++){
        wind.globalAlpha=.26+.24*Math.sin(3*t+i);
        wind.fillStyle='#ffcd87';
        wind.fillRect(500+((i*179)%157)+9*Math.cos(i+2*t),895+i%15*3,4+i%14,1.4);
    }
    wind.restore();
}
drawPoster(0);
const mouse = matchMedia('(hover:hover) and (pointer:fine)');
let pointerFrame = 0, x=0, y=0;
document.addEventListener('pointermove',event=>{
    if (!mouse.matches || event.pointerType !== 'mouse' || !enabled()) return;
    x=event.clientX; y=event.clientY;
    if(pointerFrame) return;
    pointerFrame=requestAnimationFrame(()=>{
        pointerFrame=0;
        if(!enabled())return;
        const target = document.elementFromPoint(x,y);
        document.body.classList.add('tracking');
        const layer=target?.closest('section,footer');
        if(layer){
            layer.style.setProperty('--px',(2*x/innerWidth-1).toFixed(3));
            layer.style.setProperty('--py',(2*y/innerHeight-1).toFixed(3));
        }
    });
},{passive:true});
function releasePointer(){
    document.body.classList.remove('tracking');
}
document.documentElement.addEventListener('pointerleave',releasePointer);
window.addEventListener('blur',releasePointer);
document.addEventListener('keydown',releasePointer);

// One visible-art clock, throttled to 30 Hz. The drive uses display refresh.
let artFrame=0, time=0, previousTime=0;
function animatePoster(now) {
    if (now-previousTime>=31) {
        time += Math.min(70,now-previousTime);
        previousTime=now;
        drawPoster(time*Math.PI/5000);
    }
    artFrame=requestAnimationFrame(animatePoster);
}
function syncPoster(){
    cancelAnimationFrame(artFrame);
    if(enabled() && !document.hidden && poster.classList.contains('visible')){
        previousTime=performance.now();
        artFrame=requestAnimationFrame(animatePoster);
    }
}

// Branches share the visual language of circuit traces and orbital maps.
function network(figure, count, circuit){
    let svg='<svg viewBox="0 0 420 360" fill="none" stroke="currentColor">';
    for(let i=0;i<count;i++){
        const angle=2*Math.PI*i/count-Math.PI/2;
        const x=circuit?(i<4?45:375):210+150*Math.cos(angle);
        const y=circuit?(i<4?48+i*88:75+(i-4)*105):180+140*Math.sin(angle);
        const path=circuit?'M210 180 H'+(i<4?145:275)+' L'+(i<4?100:320)+' '+y+' H'+x:'M210 180 L'+x+' '+y;
        svg+='<g class="branch"><path d="'+path+'"/><path class="flow" d="'+path+'"/><circle cx="'+x+'" cy="'+y+'" r="22" fill="#101d24"/><text x="'+x+'" y="'+(y+5)+'">0'+(i+1)+'</text></g>';
    }
    svg+= circuit ? '<rect x="158" y="128" width="104" height="104" rx="8" fill="#09161c"/><rect x="166" y="136" width="88" height="88"/>' : '<circle cx="210" cy="180" r="48" fill="#09161c"/>';
    figure.innerHTML=svg+'<text class="core" x="210" y="189">'+(circuit?'ECE':'MIT')+'</text></svg>';
}

function simulate(index){
    const effects=[
        '<circle cx="310" cy="43" r="12"/><circle cx="310" cy="43" r="12" style="animation-delay:-.7s"/>',
        '<ellipse cx="254" cy="90" rx="90" ry="40"/><ellipse cx="254" cy="90" rx="106" ry="60"/>',
        '<path d="M195 170 L36 54 V261 Z" fill="#74fff61c"/><path d="M195 170 L36 54"/>',
        '<path d="M70 294 l-18 -16 m16 38 h-28 m37 22 l-20 20"/><path d="M113 275 Q74 320 117 355"/>',
        '<path d="M147 168 L10 223" stroke="#ff6844"/><circle cx="146" cy="168" r="21" stroke="#ff6844"/>',
        '<path d="M10 224 h70 l20 -25 l25 45 l45 -155 l28 132 h49 l54 -45"/><path d="M301 221 H398"/>',
        '<path d="M130 129 q20 -62 40 0 t40 0 t40 0 t40 0"/>',
        '<path d="M154 245 v-55" stroke="#8df83d" stroke-width="10" stroke-dasharray="8 4"/>'
    ];
    $('.simulation').innerHTML='<svg viewBox="0 0 400 400" fill="none" stroke="#8ffcef" stroke-width="3">'+effects[index]+'</svg>';
}

const spectrum=['#55edff','#cda2ff','#89ffac','#ff9e62','#ff6879','#ffe675','#7abaff','#54ffc6'];

// Both faces and glass edges share one transform. Swap only behind the circuit board.
function labNavigation(panel){
    const slide=$('.lab-slide');
    const viewport=$('.lab-view');
    let turn=null,frame=0,last=0,origin;
    function spin(now){
        if(!turn || !panel.section.classList.contains('visible') || document.hidden || paused)return;
        turn.ms+=last?Math.min(80,now-last):0;
        last=now;
        const u=motion.matches?1:Math.min(1,turn.ms/1200);
        if(u>=.5 && !turn.swapped){
            panel.show(turn.to);
            turn.swapped=true;
        }
        const angle=360*turn.dir*u*u*(3-2*u);
        slide.style.transform='rotateY('+angle+'deg) scale('+(1-.16*Math.sin(Math.PI*u))+')';
        if(u<1)frame=requestAnimationFrame(spin);
        else reset();
    }
    function reset(){
        cancelAnimationFrame(frame);
        frame=last=0;
        turn=null;
        panel.turning=false;
        slide.style.transform='';
    }
    panel.reset=reset;
    panel.rotate=(to,dir)=>{
        if(turn){
            if(enabled())return;
            reset();
        }
        if(to===panel.index)return;
        if(!enabled()){panel.show(to);return;}
        panel.turning=true;
        turn={to,dir,ms:0};
        frame=requestAnimationFrame(spin);
    };
    panel.sync=()=>{
        if(!turn)return;
        if(!enabled()){
            const destination=turn.to;
            reset();
            panel.show(destination);
            return;
        }
        last=0;
        cancelAnimationFrame(frame);
        frame=requestAnimationFrame(spin);
    };
    document.addEventListener('visibilitychange',panel.sync);
    motion.addEventListener('change',panel.sync);
    viewport.addEventListener('pointerdown',e=>{origin=e.clientX;viewport.setPointerCapture(e.pointerId);});
    viewport.addEventListener('pointercancel',()=>origin=null);
    viewport.addEventListener('pointerup',e=>{
        if(origin==null || Math.abs(e.clientX-origin)<42)return;
        const dir=e.clientX<origin?1:-1;
        const n=panel.buttons.length;
        panel.rotate((panel.index+dir+n)%n,dir);
        origin=null;
    });
}

const panels=all('.stage').map(section=>{
    const buttons=[...section.querySelectorAll('.choices button')];
    const panels=[...section.querySelectorAll('.readout>div')];
    const figure=section.querySelector('figure');
    if(figure.matches('.schematic')) network(figure,buttons.length,section.id==='arsenal');
    const nodes=[...figure.querySelectorAll('.branch')];
    const state={section,buttons,index:0,age:0,period:section.id==='lab'?6800:section.id==='arsenal'?5000:10000};
    function show(index){
        state.index=index;
        if (section.id==='lab') simulate(index);
        state.age=0;
        section.style.setProperty('--progress',0);
        buttons.forEach((key,i)=>{
            key.setAttribute('aria-pressed',index===i);
            panels[i].hidden=i!==index;
            nodes[i]?.classList.toggle('selected',index===i);
        });
        section.dataset.index=index;
        let visual;
        if(section.id==='lab'){
            visual=$('#device');
            visual.style.backgroundPosition=(index%4)*100/3+'% '+Math.floor(index/4)*100+'%';
            section.style.setProperty('--signal',spectrum[index]);
            $('#serial').textContent='0'+(index+1)+' / 08';
        }
        if(section.id==='beyond'){
            visual=figure;
            figure.style.backgroundPosition=(index%2)*100+'% '+Math.floor(index/2)*50+'%';
            figure.replaceChildren(document.createElement('i'));
        }
        if(visual && !figure.classList.contains('ready') && section.id!=='beyond' && enabled() && section.classList.contains('visible')) {
            visual.animate([{opacity:.1,transform:'translateY(10px) scale(.92)'},{opacity:1,transform:'none'}],
                {duration:480,easing:'cubic-bezier(.2,.7,.25,1)'});
        }
    }
    state.show=show;
    if(section.id==='lab')labNavigation(state);
    buttons.forEach((key,i)=>key.onclick=()=>{
        if(state.rotate)state.rotate(i,i<state.index?-1:1);
        else show(i);
    });
    show(0);
    return state;
});
const sceneObserver=new IntersectionObserver(entries=>{
    entries.forEach(({target,isIntersecting,intersectionRatio})=>{
        const active=isIntersecting && (!target.matches('.stage') || intersectionRatio>=.45);
        target.classList.toggle('visible',active);
        if(target===poster)syncPoster();
        panels.find(p=>p.section===target)?.sync?.();
        if(target.matches('.project') && isIntersecting)target.classList.add('screened');
    });
},{threshold:[0,.45]});
[poster,...all('.stage,.project,.portrait,footer,.stats,.edu-entry')].forEach(el=>sceneObserver.observe(el));

const chapterBar=$('.tour-bar');
const itinerary=[
    ['Chennai', $('#hero'), 3600],
    ['Journey',drive,0],
    ...all('.project').map(project=>[project.querySelector('h3').textContent,project,7200]),
    ['Engineering lab',$('#lab'),64000],
    ['Profile',$('#engineer'),5000],
    ['Skills',$('#arsenal'),35000],
    ['Education',$('#education'),7000],
    ['Community',$('#beyond'),50000],
    ['Contact',$('#epilogue'),6500]
];
let tourIndex=-1, remaining=0, lastUpdate=0, tourStep=0, tourPages=1;
const tourHeader=$('header');
function frameChapter(target,delay){
    const room=Math.max(120,innerHeight-tourHeader.offsetHeight);
    const height=target.offsetHeight;
    tourPages=target.matches('.stage,.drive') ? 1 : Math.max(1,Math.ceil((height-24)/room));
    tourStep=0;
    target.scrollIntoView({block:height>room?'start':'center',behavior:motion.matches?'instant':'smooth'});
    remaining=Math.max(delay,tourPages*2800)+750;
}
function endTour() {
    if(tourIndex===-1)return;
    tourIndex=-1;
    chapterBar.hidden=true;
    window.scrollTo({top:scrollY,behavior:'instant'});
}
function nextChapter(){
    tourIndex++;
    if(tourIndex>=itinerary.length)return endTour();
    const [label,target,delay]=itinerary[tourIndex];
    if(tourIndex && enabled()){
        const sweep=document.createElement('div');
        sweep.className='transition-light';
        document.body.append(sweep);
        const fx=sweep.animate([
            {transform:'translateY(-110%)',opacity:0},
            {opacity:.75,offset:.46},
            {transform:'translateY(100vh)',opacity:0}
        ],{duration:840,easing:'ease-in-out'});
        fx.onfinish=()=>sweep.remove();
    }
    chapterBar.querySelector('span').textContent=label;
    const panel=panels.find(p=>p.section===target);
    if(panel){
        panel.reset?.();
        panel.show(0);
    }
    if(target===drive){
        jump(-1);
        running=true;
        controls();
        scheduleDrive();
    }
    if(target.matches('.project'))target.getAnimations({subtree:true}).filter(a=>a instanceof CSSAnimation).forEach(a=>a.currentTime=0);
    frameChapter(target,delay);
}
$('#tour').onclick=()=>{
    if(paused)setPaused(false);
    endTour();
    chapterBar.hidden=false;
    nextChapter();
};
$('#endTour').onclick=endTour;
function interrupt(e){
    if(e.type==='keydown' && !['Escape','ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' ','Enter','Tab'].includes(e.key))return;
    if(e.target.closest?.('#quiet,#audio,#endTour') && e.type!=='wheel' && (e.type!=='keydown' || ['Enter',' '].includes(e.key)))return;
    endTour();
}
for(const type of ['wheel','pointerdown','touchstart','keydown']) {
    window.addEventListener(type,interrupt,{passive:true,capture:true});
}
function setPaused(value){
    paused=value;
    document.documentElement.classList.toggle('paused',paused);
    const label=paused?'Resume animations':'Pause animations';
    $('#quiet').title=label;
    $('#quiet').setAttribute('aria-label',label);
    $('#quiet use').setAttribute('href',paused?'#ic-play':'#ic-pause');
    if(paused){
        releasePointer();
        clearBurst();
    }
    syncPoster();
    controls();
    armDrive();
    panels.forEach(p=>p.sync?.());

}
$('#quiet').onclick=()=>setPaused(!paused);
motion.addEventListener('change',()=>{
    releasePointer();
    syncPoster();
    if(motion.matches)endTour();
});
document.addEventListener('visibilitychange',()=>{
    syncPoster();
    lastUpdate=performance.now();
});
// Use wall time for reading holds, and wait for the actual drive finish.
setInterval(()=>{
    const now=performance.now();
    const dt=Math.min(300,now-lastUpdate);
    lastUpdate=now;
    if(document.hidden || paused)return;
    const target=itinerary[tourIndex]?.[1];
    for(const panel of panels){
        if(!panel.section.classList.contains('visible'))continue;
        if(target && target!==panel.section)continue;
        if(!enabled() && !target)continue;
        if(panel.turning)continue;
        panel.age+=dt;
        panel.section.style.setProperty('--progress',Math.min(1,panel.age/panel.period));
        if(panel.age>=panel.period){
            if(target && panel.index===panel.buttons.length-1)return nextChapter();
            const to=(panel.index+1)%panel.buttons.length;
            if(panel.rotate)panel.rotate(to,1);
            else panel.show(to);
        }
    }
    if(!target || panels.some(p=>p.section===target))return;
    if(target===drive && (!finished || finale<12000)){
        remaining=150;
        return;
    }
    remaining-=dt;
    if(remaining<=0)return nextChapter();
    if(tourStep+1<tourPages){
        const duration=Math.max(itinerary[tourIndex][2],tourPages*2800);
        if(remaining>duration*(1-(tourStep+1)/tourPages))return;
        const overflow=target.offsetHeight-innerHeight+tourHeader.offsetHeight;
        const top=scrollY+target.getBoundingClientRect().top-tourHeader.offsetHeight;
        tourStep++;
        window.scrollTo({top:top+Math.max(0,overflow)*tourStep/(tourPages-1),behavior:motion.matches?'instant':'smooth'});
    }
},50);
