import {useId,useLayoutEffect,useRef,useState} from 'react';

export function Icon({name,extra=''}) {
  return <i aria-hidden="true" className={'ico i-'+name+(extra?' '+extra:'')} />;
}
const helpEdge='M5 0h6v1h2v1h1v1h1v2h1v6h-1v2h-1v1h-1v1h-2v1H5v-1H3v-1H2v-1H1v-2H0V5h1V3h1V2h1V1h2z';
const helpCenter='M5 2h6v1h2v2h1v6h-1v2h-2v1H5v-1H3v-2H2V5h1V3h2z';
const helpMark='M7 4h2v5H7zM7 10h2v2H7z';
export function HelpButton({onClick,...props}){
  return <button type="button" {...props} onMouseDown={event=>{
    // Safari can shift focus into the page before the help button receives its click.
    if(event.button===0)event.preventDefault();
  }} onClick={event=>{
    event.currentTarget.focus({preventScroll:true});onClick(event);
  }}><svg className="help-glyph" viewBox="0 0 16 16" width="13" height="13" fill="currentColor"
    shapeRendering="crispEdges" aria-hidden="true" focusable="false">
    <path className="help-glyph-outline" fillRule="evenodd" d={helpEdge+helpCenter+helpMark}/>
    <path className="help-glyph-solid" fillRule="evenodd" d={helpEdge+helpMark}/>
  </svg></button>;
}
export function TermHelp({label,children,iconOnly=false}){
  const id=useId(),root=useRef(null),button=useRef(null),hint=useRef(null);
  const [open,setOpen]=useState(false);
  useLayoutEffect(()=>{
    if(!open)return;
    const screen=root.current.closest('#screen,.sheet')??document.documentElement;
    const place=()=>{
      const bounds=screen.getBoundingClientRect(),anchor=button.current.getBoundingClientRect();
      const tip=hint.current,origin=root.current.getBoundingClientRect();
      const left=Math.max(bounds.left+6,Math.min(anchor.left+(anchor.width-tip.offsetWidth)/2,bounds.right-6-tip.offsetWidth));
      tip.style.left=left-origin.left+'px';
      const below=bounds.bottom-origin.bottom-6,above=origin.top-bounds.top-6;
      const placeAbove=above>=tip.scrollHeight+2||above>below;
      tip.dataset.side=placeAbove?'above':'below';
      tip.style.maxHeight=Math.max(0,placeAbove?above:below)+'px';
    };
    const closeOutside=event=>{if(!root.current.contains(event.target))setOpen(false);};
    place();
    screen.addEventListener('scroll',place,{passive:true});
    window.addEventListener('resize',place);
    document.addEventListener('pointerdown',closeOutside);
    document.addEventListener('focusin',closeOutside);
    return ()=>{
      screen.removeEventListener('scroll',place);
      window.removeEventListener('resize',place);
      document.removeEventListener('pointerdown',closeOutside);
      document.removeEventListener('focusin',closeOutside);
    };
  },[open]);
  return <span className="term-label" data-icon-only={iconOnly||undefined} ref={root}>{!iconOnly&&label}
    <HelpButton className="term-help" ref={button} aria-label={label+' 설명'} aria-expanded={open}
      aria-controls={id} aria-describedby={open?id:undefined} onClick={()=>setOpen(value=>!value)}
      onKeyDown={event=>{if(open&&event.key==='Escape'){event.preventDefault();event.stopPropagation();setOpen(false);}}}/>
    <span id={id} ref={hint} className="term-hint" role="tooltip" hidden={!open}>{children}</span>
  </span>;
}
export function LabDialog({title,theme='',children}) {
  return <section className={theme?'sheet mental-lab '+theme:'sheet mental-lab'} role="dialog" aria-modal="true" aria-labelledby="dialog-title">
    <header className="lab-lid">
      <i className="lab-pilot" aria-hidden="true"/>
      <h2 id="dialog-title">{title}</h2>
      <i className="lab-vents" aria-hidden="true"/>
      <button type="button" className="ui-control ui-icon ui-compact lab-close" data-act="dismiss" aria-label="닫기"><Icon name="close"/></button>
    </header>
    <div className="lab-frame">{children}</div>
  </section>;
}
export function DataRow({label,children}) {
  return <div className="data-row"><span>{label}</span><b>{children}</b></div>;
}
// Keep in-progress IME/decimal input and selection when background quotes or the clock change.
export function AmountField({text,...props}) {
  const ref=useRef(null);
  useLayoutEffect(()=>{
    if(ref.current.value!==text)ref.current.value=text;
  });
  return <input {...props} type="text" autoComplete="off" ref={ref} defaultValue={text}/>;
}
export function Sheet({title,tag,theme='',actions,children,titleId='dialog-title'}) {
  const focusHeading=theme.includes('loan-contract-sheet')||theme.includes('spy-sheet');
  return <section className={'sheet '+theme} role="dialog" aria-modal="true" aria-labelledby={titleId}>
    <div className="sheet-head"><div>{tag&&<span className="sheet-tag">{tag}</span>}
      <h2 id={titleId} tabIndex={focusHeading?-1:undefined}>{title}</h2></div>{actions}
      <button className="square-btn ui-control ui-icon ui-compact" data-act="dismiss" aria-label="닫기"><Icon name="close"/></button></div>
    {children}
  </section>;
}
