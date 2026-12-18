import {memo,useLayoutEffect,useRef} from 'react';
import {homeRoomSkin,roomSkins} from '../game/home-room-skins.mjs';
import {mountRoomCat} from '../game/home-room-motion.mjs';
import {standingCat} from '../game/home-room-gait.mjs';
import {homeCharacterSrc,petDuration} from '../game/player-character.mjs';
import {Icon,Sheet} from './controls.jsx';
import {HomeDeskLighting,PixelArt} from './home-art.jsx';

function RoomArt({skin,eager=false}){
  return <>
    <PixelArt id={skin.room} className="pov-art" width={160} height={416} eager={eager} animated={false}/>
    {skin.front&&<PixelArt id={skin.front} className="pov-art pov-desk-foreground"
      width={160} height={320} eager={eager} animated={false}/>}
  </>;
}

const RoomCat=memo(function RoomCat({avatar,skin}){
  const actor=useRef(null),target=useRef(null);
  useLayoutEffect(()=>mountRoomCat(actor.current,target.current,skin),[skin]);
  const cat=name=>homeCharacterSrc+'#room-cat-'+name;
  const hand='/art/player/petting-hand.svg#contact';
  return <div ref={actor} className="room-cat" data-home-pet-coat={avatar} data-pet-stage=""
    style={{'--pet-duration':petDuration+'ms'}}>
    <svg className="home-room-cat-shadow" viewBox="0 0 31 5" shapeRendering="crispEdges" aria-hidden="true">
      <path d="M4 1h6V0h14v1h4v1h3v1h-5v1H9V3H2V2h2z"/>
    </svg>
    <button ref={target} type="button" className="room-cat-target" data-act="pet-cat"
      aria-label="고양이 들어올리기" aria-pressed="false" title="길게 눌러 고양이 들기">
      <span className="room-cat-body">
        <svg className="room-cat-sprite pov-cat-art" viewBox="0 0 40 40" shapeRendering="crispEdges" aria-hidden="true">
          <g className="room-cat-ground">
            <g className="room-cat-tail"><use href={cat('curl')}/></g>
            {standingCat.paws.map(([x,y],index)=>
              <use key={index} className="room-cat-paw" data-near={index>=2?true:undefined}
                href={cat('toe')} transform={`translate(${x} ${y})`}/>)}
            <g className="room-cat-torso"><use href={cat('back')}/></g>
            <g className="room-cat-head"><use href={cat('face')} x="5" y="5"/></g>
            <g transform="translate(10 1)">
              <g className="pov-pet-hand">
                <use className="pet-open" href="/art/player/petting-hand.svg#open" width="21" height="14"/>
                <use className="pet-contact" href={hand} width="21" height="14"/>
              </g>
            </g>
          </g>
          <use className="room-cat-turn" href={cat('turn')}/>
          <g className="room-cat-air">
            <use href={cat('held')}/>
            <use href={hand} x="3" y="-3" width="21" height="14"/>
          </g>
        </svg>
      </span>
    </button>
  </div>;
});

export function HomeRoom({run,avatar}){
  const skin=homeRoomSkin();
  return <section className="pov-stage home-room" data-room-skin={skin.id} aria-label={skin.name}>
    <div className="pov-art-plane home-room-art">
      <HomeDeskLighting/>
      <RoomArt skin={skin} eager/>
      <RoomCat key={run+':'+avatar+':'+skin.id} avatar={avatar} skin={skin.id}/>
    </div>
    <button className="home-skins-trigger ui-control" type="button" data-act="home-skins" aria-haspopup="dialog">
      <Icon name="home"/>내 스킨
    </button>
  </section>;
}

export function HomeSkinsSheet(){
  const active=homeRoomSkin();
  return <Sheet title="내 스킨" theme="home-skins-sheet">
    <div className="home-skin-choices">
      {roomSkins.map(skin=><button key={skin.id} className="home-skin-choice ui-control" type="button"
        data-act="home-skin-select" data-value={skin.id} aria-pressed={skin===active}>
        <span className="home-skin-preview" aria-hidden="true"><RoomArt skin={skin}/></span>
        <span className="home-skin-caption">{skin.name}{skin===active&&<Icon name="check"/>}</span>
      </button>)}
    </div>
  </Sheet>;
}
