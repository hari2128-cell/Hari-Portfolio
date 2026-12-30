const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let paused = false;
const enabled = () => !motion.matches && !paused;
const menu = $('#menu');
function setMenu(open) {
    menu.setAttribute('aria-expanded', open);
    $('#links').classList.toggle('open', open);
}
menu.onclick = () => {
    const opening=menu.getAttribute('aria-expanded')!=='true';
    setMenu(opening);
    if(opening)$('#links a').focus({preventScroll:true});
};
document.addEventListener('click', e => {
    if (!menu.contains(e.target)) setMenu(false);
});
document.addEventListener('keydown', e => {
    if(e.key==='Escape' && menu.getAttribute('aria-expanded')==='true'){
        setMenu(false);
        menu.focus({preventScroll:true});
    }
});

document.addEventListener('focusin',e=>{
    if(!menu.contains(e.target) && !e.target.closest('#links'))setMenu(false);
});
matchMedia('(max-width:980px)').addEventListener('change',()=>setMenu(false));

const links = all('nav a');
const chapters = links.map(link => $(link.hash));
const meter = $('#meter');
let activeChapter = -1;
let pending = false;
function updatePage() {
    pending = false;
    const current = chapters.findLastIndex(section => section.getBoundingClientRect().top < innerHeight * .35);
    const progress = scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight);
    if (activeChapter !== current) {
        links.forEach((link,i) => link.setAttribute('aria-current', i === current ? 'location' : 'false'));
        activeChapter = current;
    }
    meter.style.transform = 'scaleX(' + Math.min(1, Math.max(0, progress)) + ')';
}
function schedule() {
    if (!pending) requestAnimationFrame(updatePage);
    pending = true;
}
window.addEventListener('scroll', schedule, {passive:true});
window.addEventListener('resize', schedule);
new ResizeObserver(schedule).observe(document.body);

const entrances = new IntersectionObserver(entries => {
    for (const {target,isIntersecting} of entries) {
        if (!isIntersecting) continue;
        target.classList.add('entered');
        entrances.unobserve(target);
    }
}, {rootMargin:'0px 0px -5%'});
all('section>h2,.project,.bench,.grid,.edu-entry,footer').forEach(el => {
    el.classList.add('reveal');
    entrances.observe(el);
});

all('.project').forEach(project => {
    const copy = document.createElement('div');
    copy.append(...[...project.children].slice(1));
    project.append(copy);
});

all('.edu-entry').forEach((el,i)=>el.style.setProperty('--score',[91.4,98,94.7][i]+'%'));
