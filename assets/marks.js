/* Draws the text highlights (marks.css) as they come up the screen, and moves the strong marker to the line being read. */
(()=>{
document.querySelectorAll('.text>h3').forEach(h=>{const s=document.createElement('span');s.className='u';s.append(...h.childNodes);h.append(s)}); // blog headings
if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
const marks=[...document.querySelectorAll('.u,.hl,.pop')], rows=[...document.querySelectorAll('.stage-row')], live=new Set(), last=new Map();let on=0;
function paint(){on=0;const H=innerHeight,set=[];
  for(const e of live){const t=e.getBoundingClientRect().top,p=Math.round(Math.min(1,Math.max(0,(H*.93-t)/(H*.26)))*50)/50;if(last.get(e)!==p)set.push([e,p])}
  let best=null;for(const r of rows){const b=r.getBoundingClientRect();if(b.top<H*.5&&b.bottom>H*.3)best=r}
  for(const [e,p] of set){last.set(e,p);e.style.setProperty('--p',p)}
  for(const r of rows)r.classList.toggle('now',r==best)}
const wake=()=>{if(!on)on=requestAnimationFrame(paint)};
marks.forEach(e=>e.style.setProperty('--p',0));
const io=new IntersectionObserver(es=>{for(const e of es){if(e.isIntersecting)live.add(e.target);else{live.delete(e.target);if(e.boundingClientRect.height||e.boundingClientRect.width){const p=e.boundingClientRect.top<innerHeight/2?1:0;last.set(e.target,p);e.target.style.setProperty('--p',p)}}}wake()});
marks.forEach(e=>io.observe(e));
addEventListener('scroll',wake,{passive:true});addEventListener('resize',wake);
})();
