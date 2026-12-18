// All expressions register in the same desk sprite, in its native SVG coordinates.
const deskPose={width:144,height:144,crown:[72,41],support:[58,132],petBounds:[24,10,110,123]};
export const characterPoses = [
  {...deskPose,id:'1',minMental:80,label:'으쓱',crown:[64,37],
    alt:'책상에서 턱을 치켜들고 선글라스를 낀 채 모니터를 보는 고양이'},
  {...deskPose,id:'2',minMental:60,label:'평온',
    alt:'낮은 상에 앞발을 모으고 노트북 화면을 바라보는 고양이'},
  {...deskPose,id:'3',minMental:40,label:'덤덤',homeEnabled:true,crown:[76,38],
    alt:'꼬리를 동그랗게 말고 커다란 눈으로 노트북을 바라보는 고양이'},
  {...deskPose,id:'4',minMental:20,label:'울컥',
    alt:'모니터 앞에서 울다가 휴지로 눈물을 닦는 고양이'},
  {...deskPose,id:'6',minMental:10,brainStage:'5',label:'분노',
    alt:'모니터를 노려보며 키보드 위에 앞발을 버티는 고양이'},
  {...deskPose,id:'5',minMental:0,label:'방전',homeEnabled:true,crown:[80,66],
    alt:'앞발에 턱을 기대고 가늘게 뜬 눈으로 노트북을 바라보는 고양이'},
];

export function characterPose(mental, preview){
  return characterPoses.find(({id})=>id===preview)
    ?? characterPoses.find(({minMental})=>mental>=minMental)
    ?? characterPoses.at(-1);
}

export function homeCharacterPose(mental,preview){
  const pose=characterPoses.find(({id,homeEnabled})=>id===preview&&homeEnabled)??characterPose(mental);
  return pose.homeEnabled?pose:characterPoses.find(({homeEnabled})=>homeEnabled);
}

const coatDirectories=['','smoke/','calico/','tuxedo/'];
export const homeCharacterSrc='/art/player/home-desk-cat.svg';
export function playerPoseSrc(id,avatar=0){
  const directory=coatDirectories[avatar]??'';
  return '/art/player/'+directory+'pose-'+id+'.svg';
}

export const homeHandSize={width:72,height:47};
// Keep the palm over the crown at the larger scale.
export function homeHandOrigin({crown:[x,y]}){return [x-42,y-32];}
export const petDuration=240;
const petCooldown=18;
const strokes=new WeakMap();
// A slow connection or a tap in progress must not leave the cat or its hand half-drawn.
export function whenHomePoseReady(pose,isPetting,display){
  const image=new Image(),url=homeCharacterSrc;
  let timer,active=true;
  const apply=()=>{
    if(!active)return;
    if(isPetting())timer=setTimeout(apply,petDuration);
    else display(pose);
  };
  image.onload=apply;
  image.onerror=()=>{if(active)timer=setTimeout(()=>{image.src=url;},1500);};
  image.src=url;
  return ()=>{
    active=false;
    image.onload=image.onerror=null;
    clearTimeout(timer);
  };
}

export function petCharacter(button,now=performance.now()){
  const sprite=button.closest('[data-pet-stage]');
  if(!sprite)return false;
  const previous=strokes.get(sprite);
  if(previous){
    if(now-previous.at<petCooldown)return false;
    clearTimeout(previous.timer);
    if(!previous.animations?.length||previous.animations.some(animation=>animation.playState==='idle')){
      previous.animations=sprite.getAnimations?.({subtree:true})
        .filter(({animationName})=>animationName?.startsWith('pet-'));
    }
    if(previous.animations?.length){
      // Reuse the running tracks and return straight to the contact pose.
      for(const animation of previous.animations){
        animation.currentTime=petDuration*.29;
        if(animation.playState==='finished')animation.play();
      }
    }else{
      sprite.classList.remove('petting');
      void sprite.offsetWidth;
      sprite.classList.add('petting');
    }
  }else sprite.classList.add('petting');
  const stroke=previous??{};
  stroke.at=now;
  stroke.timer=setTimeout(()=>{
    sprite.classList.remove('petting');
    strokes.delete(sprite);
  },petDuration+16);
  strokes.set(sprite,stroke);
  return true;
}
