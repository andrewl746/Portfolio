// The first lines the page runs, before any of it is drawn (components/
// Intro.tsx). They decide whether this visit opens with the film, and which
// one: there is one for windows taller than they are wide, one for wide ones,
// and one for those in between.
//
// A visit to the plain address has it, and so does every reload, wherever on
// the page that was. It ends on the first screen, so that is where the page
// opens then, and a section in the address is taken out of it.
//
// No film for: a link to a section or a return with the back button (they know
// where they are going); a page the browser let go of while another tab or app
// was in front, and loads again by itself inside half an hour (they were in the
// middle of it); anyone who has asked for less motion or less data; a slow
// connection; a browser that can't draw the Earth it ends on, or that only
// plays films over the whole screen (some apps' own browsers on an iPhone).
// They get the page's own opening, and nothing of the film is fetched. So does
// a device that says it can't play this film smoothly, which it knows from how
// it did the last time.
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

/** When the page goes out of sight it writes down the time (intro-away), and it crosses that out when it is looked at again, left, or reloaded by hand. A page the browser lets go of isn't told, so there the time is still written down when it loads again. And it writes down where on it that was (intro-place), so that a return with the back button, or to a page that was let go of, opens there (lib/loading-lock.ts). */
export const EARLY = `(function(){
var h=document.documentElement.classList,c=navigator.connection||{},can=navigator.mediaCapabilities,w=window,
is=function(q){return matchMedia(q).matches},shape=${JSON.stringify(films)}[is("(orientation: portrait)")?0:is("(min-aspect-ratio: 7/5)")?2:1],
nav=(performance.getEntriesByType("navigation")[0]||{}).type,away,
put=function(k,t){try{sessionStorage.setItem("intro-"+k,t)}catch(e){}},keep=function(){put("place",[Math.round(scrollY),innerWidth,location.hash])},
look=function(){if(document.hidden)keep();put("away",document.hidden?Date.now():"")},place;
try{away=Date.now()-sessionStorage.getItem("intro-away")<18e5;place=sessionStorage.getItem("intro-place").split(",")}catch(e){}
if(place&&(nav==="back_forward"||nav==="reload"&&away)&&place[1]==innerWidth&&place[2]===location.hash)w.introPlace=+place[0];
put("away","");document.addEventListener("visibilitychange",look);
addEventListener("pagehide",function(){document.removeEventListener("visibilitychange",look);keep();put("away","")});
addEventListener("pageshow",function(){document.addEventListener("visibilitychange",look)});
if(nav==="back_forward"||(nav==="reload"?away:location.hash.length>1)||c.saveData||/2g/.test(c.effectiveType)||c.effectiveType==="3g"&&!(c.downlink>4)||
is("not all and (-webkit-video-playable-inline)")||is("(prefers-reduced-motion: reduce)")||!w.WebGL2RenderingContext)return;
var l=document.createElement("link"),asked=new URLSearchParams(location.search).get("season"),
me=w.intro={up:false,asked:0,film:"/intro/film-"+(${JSON.stringify(NAMES)}.indexOf(asked)<0?${today}:asked)+shape.tag+".mp4",drop:function(){},
fail:function(){if(!me.up){h.remove("m-flight","m-rolling");me.drop()}}};
l.rel="preload";l.as="image";l.type="image/avif";l.fetchPriority="high";l.href="/intro/film-first"+shape.tag+".avif";document.head.appendChild(l);
h.add("m-flight");
try{history.scrollRestoration="manual";if(location.hash)history.replaceState(null,"",location.pathname+location.search)}catch(e){}
if(document.hidden){h.add("m-behind");document.addEventListener("visibilitychange",function(){h.remove("m-behind")},{once:true})}
if(can&&can.decodingInfo)can.decodingInfo(shape.ask).then(function(a){if(!a.supported||!a.smooth)me.fail()},function(){});
setTimeout(function(){if(!me.up&&!h.contains("m-rolling"))me.fail()},4000);setTimeout(function(){if(!me.up)me.fail()},12000);
document.addEventListener("click",function(e){if(e.target.closest(".intro-skip"))me.fail()});
})()`;

/** The next ones, right after what they are about: they start the film, and let go of it. While it fades its last picture has to stay, so where it was still coming in that is kept as a picture and the rest is not fetched. It starts once enough of it is there to run to the end without a stop. Chrome and those like it say when that is. Firefox is slow to, so there it goes by how fast the film is coming in. An iPhone fetches hardly any of it before it is told to play, so Safari is told to at once. Chrome also waits until the first of the page is really on the screen. In a browser that hasn't drawn this page before that takes a quarter of a second in which nothing on the screen can move, and over a fast line the film was there sooner, began in the middle of it and jumped. (On a mobile connection it fetches a film ahead of time only if that starts by itself, so there it does. No such line is quick enough for the jump.) */
export const ROLL = `(function(){
var me=window.intro;if(!me)return;
var h=document.documentElement.classList,host=document.querySelector(".intro"),v=host.querySelector("video"),c=navigator.connection,
go=function(){var p=h.contains("m-flight")&&v.play();if(p)p.catch(function(e){if(e.name==="NotAllowedError")me.fail()})},
drawn=function(n){if(n>60||performance.getEntriesByName("first-contentful-paint").length)go();else setTimeout(drawn,16,n+1)},
at=function(){var t=v.currentTime+${FROM},p=t<1.9?"desk":t<5.8?"street":t<7.5?"sky":"earth";if(v.currentTime>0&&host.dataset.part!==p)host.dataset.part=p},
see=function(){v.requestVideoFrameCallback(function(n,m){if(m.mediaTime>0)h.add("m-rolling");else see()})},
start=function(){
if(!h.contains("m-flight"))return;
v.src=me.film;
if(/^Apple/.test(navigator.vendor))return go();
me.asked=performance.now();
if(c)return v.addEventListener("canplaythrough",function(){drawn(0)},{once:true});
var ask=setInterval(function(){
var b=v.buffered,got=b.length?b.end(0):0,ok=v.readyState>3||got>=1&&got>=1.35*(performance.now()-me.asked)/1000;
if(ok)go();if(ok||!v.getAttribute("src"))clearInterval(ask)},50)};
me.drop=function(){
var b=v.buffered,go=function(){v.removeAttribute("src");v.load()},c;
v.autoplay=false;v.pause();
if(!h.contains("m-rolling"))return go();
if(b.length&&b.end(b.length-1)>v.duration-.3)return setTimeout(go,600);
setTimeout(function(){try{c=document.createElement("canvas");c.width=v.videoWidth;c.height=v.videoHeight;c.getContext("2d").drawImage(v,0,0);v.after(c);setTimeout(function(){c.remove()},600);go()}catch(e){setTimeout(go,600)}},50)};
if(/winter|christmas|lunar|spring/.test(me.film))host.dataset.pale="";
v.addEventListener("timeupdate",at);
v.addEventListener("error",function(){if(v.getAttribute("src"))me.fail()});
if(v.requestVideoFrameCallback)see();else v.addEventListener("timeupdate",function(){if(v.currentTime>0)h.add("m-rolling")});
v.muted=v.defaultMuted=true;v.preload="auto";
v.autoplay=!c||c.type==="cellular";
if(document.hidden)document.addEventListener("visibilitychange",start,{once:true});else start();
})()`;
