export const roomCodeLength=8;
export const roomAlphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function validRoomCode(code){
  return typeof code==='string'&&code.length===roomCodeLength&&!/[^A-HJ-NP-Z2-9]/.test(code);
}

export function normalizeRoomCode(value){
  const code=typeof value==='string'?value.toUpperCase().replace(/[\s-]/g,''):'';
  return validRoomCode(code)?code:'';
}
