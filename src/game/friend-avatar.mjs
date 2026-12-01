export const friendAvatars=['치즈냥','회색냥','삼색냥','턱시도냥'];
export const avatarOffers=[
  {avatar:2,price:10_000_000,mentalBonus:.2},
  {avatar:1,price:20_000_000,mentalBonus:.3},
];
export const validFriendAvatar=id=>Number.isInteger(id)&&id>=0&&id<friendAvatars.length;
export const friendAvatarSrc=id=>'/art/pixel/avatar-'+(validFriendAvatar(id)?id:0)+'-still.webp';
export const avatarOffer=id=>avatarOffers.find(offer=>offer.avatar===id);
export const avatarUnlocked=(state,id)=>validFriendAvatar(id)&&
  (!avatarOffer(id)||Boolean(state?.avatarPurchases?.some(row=>row.avatar===id)));
export const equippedAvatar=state=>avatarUnlocked(state,state?.playerAvatar)?state.playerAvatar:0;
export const avatarMentalBonus=state=>avatarOffer(equippedAvatar(state))?.mentalBonus??0;

export function validAvatarSave(state){
  const {avatarPurchases:rows,playerAvatar=0}=state;
  if(rows===undefined)return avatarUnlocked(state,playerAvatar);
  if(!Array.isArray(rows)||rows.length>avatarOffers.length)return false;
  const owned=new Set();
  for(const row of rows){
    if(!avatarOffer(row?.avatar)||owned.has(row.avatar)||!Number.isSafeInteger(row.cost)||row.cost<=0||
      !Number.isSafeInteger(row.day)||row.day>state.day||!Number.isInteger(row.step)||row.step<0||row.step>288||
      !Number.isSafeInteger(row.seq)||row.seq<=0||row.seq>state.cashSequence)return false;
    owned.add(row.avatar);
  }
  return avatarUnlocked(state,playerAvatar);
}
