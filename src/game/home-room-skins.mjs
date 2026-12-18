const storageKey='stall-street:home-room-skin';
export const roomSkins=[
  {id:'plain',name:'기본 방',room:'home-room-plain'},
  {id:'menhera',name:'멘헤라방',room:'home-desk-room',front:'home-desk-front'},
];
let selected;

export function homeRoomSkin(){
  if(selected)return selected;
  try{
    const saved=localStorage.getItem(storageKey);
    selected=roomSkins.find(skin=>skin.id===saved)??roomSkins[0];
  }catch{}
  return selected??roomSkins[0];
}

export function selectHomeRoomSkin(id){
  const skin=roomSkins.find(option=>option.id===id);
  if(!skin)return false;
  selected=skin;
  try{localStorage.setItem(storageKey,id);}catch{}
  return true;
}
