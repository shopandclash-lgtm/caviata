(function(){
var reviewEmbeds=[
	{src:"https://www.tiktok.com/player/v1/7349273286422940934?embed_from=webapp_share&music_info=1&description=1&autoplay=1&muted=1",title:"Iftar packages at Caviata"},
	{src:"https://www.tiktok.com/player/v1/7280951654759927046?embed_from=webapp_share&music_info=1&description=1&autoplay=1&muted=1",title:"Outside at Caviata"},
	{src:"https://www.tiktok.com/player/v1/7558443965737962760?embed_from=webapp_share&music_info=1&description=1&autoplay=1&muted=1",title:"Siblings at Caviata"},
	{src:"https://www.tiktok.com/player/v1/7568959413227179282?embed_from=webapp_share&music_info=1&description=1&autoplay=1&muted=1",title:"Caviata Kano"},
	{src:"https://www.tiktok.com/player/v1/7372256507338951942?embed_from=webapp_share&music_info=1&description=1&autoplay=1&muted=1",title:"Vlog: trying Caviata"}
];
var review=document.getElementById("rv");
if(!review)return;
review.className="review-carousel";
review.innerHTML='<div class="review-track" aria-label="Customer video reviews"></div><div class="review-controls"><button class="review-arrow" type="button" aria-label="Previous review">‹</button><div class="review-picker" role="group" aria-label="Choose a review"></div><button class="review-arrow" type="button" aria-label="Next review">›</button></div>';
var track=review.querySelector(".review-track"),picker=review.querySelector(".review-picker"),slides=[],buttons=[];
reviewEmbeds.forEach(function(embed,index){
	var slide=document.createElement("div"),screen=document.createElement("div");
	slide.className="review-slide"+(index===0?" is-active":"")+(index===1?" is-near":"");screen.className="review-screen";
	if(embed.src){
		var frame=document.createElement("iframe");
		var playerUrl=new URL(embed.src);if(index!==0)playerUrl.searchParams.set("autoplay","0");
		frame.loading="lazy";frame.referrerPolicy="strict-origin-when-cross-origin";frame.src=playerUrl.toString();frame.width="325";frame.height="578";frame.title=embed.title;
		frame.allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share";
		frame.allowFullscreen=true;
		screen.appendChild(frame);
	}else{
		screen.classList.add("review-placeholder");screen.textContent="Review "+(index+1);
	}
	slide.appendChild(screen);track.appendChild(slide);slides.push(slide);
	var button=document.createElement("button");
	button.className="review-pick";button.type="button";button.textContent=String(index+1);
	button.setAttribute("aria-label","Show review "+(index+1));button.setAttribute("aria-pressed",index===0?"true":"false");
	button.addEventListener("click",function(){goTo(index)});
	picker.appendChild(button);buttons.push(button);
});
var selected=0,scrollTimer;
var behavior=function(){return window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"};
var center=function(slide){return slide.getBoundingClientRect().left-track.getBoundingClientRect().left+track.scrollLeft+slide.clientWidth/2};
var nearest=function(){var middle=track.scrollLeft+track.clientWidth/2,best=0,distance=Infinity;slides.forEach(function(slide,index){var delta=Math.abs(center(slide)-middle);if(delta<distance){distance=delta;best=index}});return best};
var mark=function(index){selected=index;slides.forEach(function(slide,i){slide.classList.toggle("is-active",i===index);slide.classList.toggle("is-near",Math.abs(i-index)===1)});buttons.forEach(function(button,i){button.setAttribute("aria-pressed",i===index?"true":"false")});slides.forEach(function(slide,i){var frame=slide.querySelector("iframe");if(!frame)return;var url=new URL(reviewEmbeds[i].src);url.searchParams.set("autoplay",i===index?"1":"0");if(frame.src!==url.toString())frame.src=url.toString()})};
var goTo=function(index){var target=center(slides[index])-track.clientWidth/2;mark(index);track.scrollTo({left:target,behavior:behavior()})};
track.addEventListener("scroll",function(){clearTimeout(scrollTimer);scrollTimer=setTimeout(function(){mark(nearest())},120)});
review.querySelector(".review-arrow[aria-label='Previous review']").addEventListener("click",function(){goTo(Math.max(0,selected-1))});
review.querySelector(".review-arrow[aria-label='Next review']").addEventListener("click",function(){goTo(Math.min(slides.length-1,selected+1))});
window.addEventListener("resize",function(){track.scrollTo({left:center(slides[selected])-track.clientWidth/2,behavior:"auto"})});
requestAnimationFrame(function(){track.scrollTo({left:center(slides[0])-track.clientWidth/2,behavior:"auto"})});
})();
