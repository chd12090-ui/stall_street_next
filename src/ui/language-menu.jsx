import {useSyncExternalStore} from 'react';
import {Icon} from './controls.jsx';
import {Select} from './dropdown.jsx';

const languages=new Map([['ko','한국어'],['zh','中文'],['en','English'],['ja','日本語']]);
const preferenceKey='stall-street:language-choice';
const defaultLanguage=()=>'ko';
const listeners=new Set();
let unsavedChoice;

// Keep the menu choice on this device until game translations are available.
function readChoice(){
  if(unsavedChoice)return unsavedChoice;
  try{
    const value=window.localStorage.getItem(preferenceKey);
    if(languages.has(value))return value;
  }catch{}
  return defaultLanguage();
}

function subscribe(listener){
  const onStorage=event=>{
    if(event.key===preferenceKey||event.key===null)listener();
  };
  listeners.add(listener);
  window.addEventListener('storage',onStorage);
  return ()=>{
    listeners.delete(listener);
    window.removeEventListener('storage',onStorage);
  };
}

function chooseLanguage(value){
  try{
    window.localStorage.setItem(preferenceKey,value);
    unsavedChoice=undefined;
  }catch{unsavedChoice=value;}
  for(const notify of listeners)notify();
}

export function LanguageMenu({className='',disabled=false}){
  const value=useSyncExternalStore(subscribe,readChoice,defaultLanguage);
  return <Select aria-label="Language" className={'language-select '+className} value={value}
    disabled={disabled} onValueChange={chooseLanguage}
    triggerLabel={<><Icon name="market-globe"/><span lang="en">Language</span></>}>
    {Array.from(languages,([code,name])=><option key={code} value={code} lang={code}>{name}</option>)}
  </Select>;
}
