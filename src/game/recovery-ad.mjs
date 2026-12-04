const adArt={tissue:'ad-tissue',coffee:'ad-tea',laundry:'ad-wash'};
const spots=[
  ['tissue','폭신한 3겹','급락장에도 찢어지지 않는 3겹.'],
  ['coffee','물타기 커피','커피의 물 비율만큼은 우리가 맞춥니다.'],
  ['laundry','보송세탁','빨간 옷과 파란 옷은 꼭 따로 넣으세요.'],
];
export function recoverySpot(state){
  const index=(state.day%spots.length+spots.length)%spots.length;
  const [theme,brand,copy]=spots[index];
  return {theme,brand,copy,art:adArt[theme]};
}
export function watchGameAd(root,onComplete,duration){
  const bar=root.querySelector('progress'),label=root.querySelector('[data-ad-remaining]');
  let elapsed=0,last=performance.now(),visible=!document.hidden,active=true;
  const stop=()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',update);};
  function update(){
    if(!active)return;
    const time=performance.now();
    if(visible)elapsed=Math.min(duration,elapsed+(time-last)/1000);
    last=time;visible=!document.hidden;
    bar.value=elapsed;label.textContent=Math.ceil(duration-elapsed)+'초';
    if(elapsed===duration){stop();onComplete();}
  }
  const timer=setInterval(update,120);
  document.addEventListener('visibilitychange',update);
  return stop;
}
