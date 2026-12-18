const storageKey='stall-street:black-mode';
const attribute='data-black-mode';

// Apply the preference before the game renders.
export const blackModeInit=`try{document.documentElement.toggleAttribute(${JSON.stringify(attribute)},localStorage.getItem(${JSON.stringify(storageKey)})==='1')}catch{}`;

export function isBlackMode(){
  return globalThis.document?.documentElement.hasAttribute(attribute)??false;
}

export function setBlackMode(enabled){
  document.documentElement.toggleAttribute(attribute,enabled);
  try{
    if(enabled)localStorage.setItem(storageKey,'1');
    else localStorage.removeItem(storageKey);
  }catch{}
}
