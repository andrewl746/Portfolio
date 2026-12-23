// The first lines the page runs, before any of it is drawn (components/
// Intro.tsx). They decide whether this visit opens with the film, and which
// one: there is one for windows taller than they are wide, one for wide ones,
// and one for those in between.
//
// No film for: a link to a section, a return with the back button, or a reload
// partway down (they know where they are going); anyone who has asked for less
// motion or less data; a slow connection; a browser that can't draw the Earth
// it ends on, or that only plays films over the whole screen (some apps' own
// browsers on an iPhone). They get the page's own opening, and nothing of the
// film is fetched. So does a device that says it can't play this film
// smoothly, which it knows from how it did the last time.
//
// In a tab opened behind another it all waits until that is looked at.
//
// If the rest of the page's code hasn't taken over in four seconds, or by the
// end of the film, that is called off, and until then its button is worked
// from here.

import { DAYS, NAMES, on, SHOWN } from "./calendar";
import { FILMS, FROM } from "./gate";

/** What time of year it is. */
const today = SHOWN === "calendar" ? `(${on})(new Date(),${JSON.stringify(DAYS)})` : `"${SHOWN}"`;

/** The upright film, the square one and the wide one: what their names end in, and how a browser is asked about them. */
const films = [FILMS.tall, FILMS.square, FILMS.wide].map(({ tag, W, H, dense, codec, rate }) => ({
  tag,
  ask: {
    type: "file",
    video: { contentType: `video/mp4; codecs="${codec}"`, width: W * dense, height: H * dense, bitrate: rate, framerate: 60 },
  },
}));

export const EARLY = `(function(){
var h=document.documentElement.classList,c=navigator.connection||{},can=navigator.mediaCapabilities,w=window,
is=function(q){return matchMedia(q).matches},shape=${JSON.stringify(films)}[is("(orientation: portrait)")?0:is("(min-aspect-ratio: 7/5)")?2:1],
nav=(performance.getEntriesByType("navigation")[0]||{}).type,deep;
try{deep=sessionStorage.getItem("intro-past");addEventListener("pagehide",function(){sessionStorage.setItem("intro-past",scrollY>innerHeight/2?"1":"")})}catch(e){}
if(location.hash.length>1||nav==="back_forward"||nav==="reload"&&deep||c.saveData||/2g/.test(c.effectiveType)||c.effectiveType==="3g"&&!(c.downlink>4)||
is("not all and (-webkit-video-playable-inline)")||is("(prefers-reduced-motion: reduce)")||!w.WebGL2RenderingContext)return;
var l=document.createElement("link"),asked=new URLSearchParams(location.search).get("season"),
me=w.intro={up:false,asked:0,film:"/intro/film-"+(${JSON.stringify(NAMES)}.indexOf(asked)<0?${today}:asked)+shape.tag+".mp4",drop:function(){},
fail:function(){if(!me.up){h.remove("m-flight","m-rolling");me.drop()}}};
l.rel="preload";l.as="image";l.type="image/avif";l.fetchPriority="high";l.href="/intro/film-first"+shape.tag+".avif";document.head.appendChild(l);
h.add("m-flight");
if(document.hidden){h.add("m-behind");document.addEventListener("visibilitychange",function(){h.remove("m-behind")},{once:true})}
if(can&&can.decodingInfo)can.decodingInfo(shape.ask).then(function(a){if(!a.supported||!a.smooth)me.fail()},function(){});
setTimeout(function(){if(!me.up&&!h.contains("m-rolling"))me.fail()},4000);setTimeout(function(){if(!me.up)me.fail()},12000);
document.addEventListener("click",function(e){if(e.target.closest(".intro-skip"))me.fail()});
})()`;

/** The next ones, right after what they are about: they start the film. It starts once enough of it is there to run to the end without a stop. Chrome and those like it say when that is. Firefox is slow to, so there it goes by how fast the film is coming in. An iPhone fetches hardly any of it before it is told to play, so Safari is told to at once. */
export const ROLL = `(function(){
var me=window.intro;if(!me)return;
var h=document.documentElement.classList,host=document.querySelector(".intro"),v=host.querySelector("video"),
go=function(){var p=h.contains("m-flight")&&v.play();if(p)p.catch(function(e){if(e.name==="NotAllowedError")me.fail()})},
at=function(){var t=v.currentTime+${FROM},p=t<1.9?"desk":t<5.8?"street":t<7.6?"sky":"earth";if(v.currentTime>0&&host.dataset.part!==p)host.dataset.part=p},
see=function(){v.requestVideoFrameCallback(function(n,m){if(m.mediaTime>0)h.add("m-rolling");else see()})},
start=function(){
if(!h.contains("m-flight"))return;
v.src=me.film;
if(/^Apple/.test(navigator.vendor))return go();
me.asked=performance.now();
if(navigator.connection)return v.addEventListener("canplaythrough",go,{once:true});
var ask=setInterval(function(){
var b=v.buffered,got=b.length?b.end(0):0,ok=v.readyState>3||got>=1&&got>=1.35*(performance.now()-me.asked)/1000;
if(ok)go();if(ok||!v.getAttribute("src"))clearInterval(ask)},50)};
me.drop=function(){v.autoplay=false;v.pause();setTimeout(function(){v.removeAttribute("src");v.load()},600)};
if(/winter|christmas|lunar|spring/.test(me.film))host.dataset.pale="";
v.addEventListener("timeupdate",at);
v.addEventListener("error",function(){if(v.getAttribute("src"))me.fail()});
if(v.requestVideoFrameCallback)see();else v.addEventListener("timeupdate",function(){if(v.currentTime>0)h.add("m-rolling")});
v.muted=v.defaultMuted=v.autoplay=true;v.preload="auto";
if(document.hidden)document.addEventListener("visibilitychange",start,{once:true});else start();
})()`;
