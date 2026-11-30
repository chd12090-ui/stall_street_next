export const friendAvatars=['치즈 고양이','회색 고양이','삼색 고양이'];
export const validFriendAvatar=id=>Number.isInteger(id)&&id>=0&&id<friendAvatars.length;
export const friendAvatarSrc=id=>'/art/pixel/avatar-'+(validFriendAvatar(id)?id:0)+'-still.webp';
