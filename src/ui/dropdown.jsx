import React,{Children,useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';

function readOptions(children){
  let index=0;
  const option=(node,groupDisabled=false)=>({
    index:index++,label:node.props.children,value:String(node.props.value),
    disabled:groupDisabled||Boolean(node.props.disabled),lang:node.props.lang,
  });
  return Children.toArray(children).map(node=>node.type==='optgroup'
    ?{label:node.props.label,items:Children.toArray(node.props.children).map(child=>option(child,node.props.disabled))}
    :{items:[option(node)]});
}

// Keep one real field for form submission and the game's delegated change handlers.
export function Select({value,defaultValue,children,className='',id,name,disabled,onValueChange,caretOnly=false,triggerLabel,
  'aria-label':label,'aria-labelledby':labelledBy}){
  const uid=useId(),listId=uid+'-options';
  const trigger=useRef(null),field=useRef(null),menu=useRef(null),search=useRef({text:'',at:0});
  const groups=readOptions(children),options=groups.flatMap(group=>group.items),enabled=options.filter(option=>!option.disabled);
  const [stored,setStored]=useState(()=>String(defaultValue??options[0]?.value??''));
  const selected=options.find(option=>option.value===String(value??stored))??enabled[0];
  const [expanded,setExpanded]=useState(false),[active,setActive]=useState(null),[placement,setPlacement]=useState(null);
  const open=expanded&&!disabled;
  useLayoutEffect(()=>{
    if(selected&&field.current.value!==selected.value)field.current.value=selected.value;
  });
  useEffect(()=>{
    if(!open)return;
    const reposition=event=>{
      if(event?.target===menu.current)return;
      const button=trigger.current,frame=button?.closest('#frame');
      const area=button?.closest('.sheet,#screen,#room-lobby')??frame;
      if(!area||!frame)return;
      const anchor=button.getBoundingClientRect(),bounds=frame.getBoundingClientRect(),clip=area.getBoundingClientRect();
      const viewport=window.visualViewport;
      const visibleTop=Math.max(bounds.top,clip.top,viewport?.offsetTop??0);
      const visibleBottom=Math.min(bounds.bottom,clip.bottom,(viewport?.offsetTop??0)+(viewport?.height??window.innerHeight));
      if(button.closest('[inert]')||!anchor.width||anchor.bottom<=visibleTop||anchor.top>=visibleBottom){
        setExpanded(false);return;
      }
      const above=anchor.top-visibleTop-8,below=visibleBottom-anchor.bottom-8,up=below<200&&above>below;
      const left=Math.max(bounds.left,viewport?.offsetLeft??0)+6;
      const right=Math.min(bounds.right,(viewport?.offsetLeft??0)+(viewport?.width??window.innerWidth))-6;
      const width=Math.max(0,Math.min(Math.max(anchor.width,180),right-left));
      const x=Math.max(left,Math.min(anchor.left,right-width));
      const style=getComputedStyle(button);
      setPlacement({
        root:frame,side:up?'above':'below',style:{
          left:x-bounds.left,width,maxHeight:Math.max(0,Math.min(300,up?above:below)),
          ...(up?{bottom:bounds.bottom-anchor.top+4}:{top:anchor.bottom-bounds.top+4}),
          '--dropdown-surface':style.backgroundColor,'--dropdown-text':style.color,'--dropdown-border':style.borderTopColor,
          ...Object.fromEntries(['--dropdown-selected','--dropdown-on-selected','--dropdown-hover','--dropdown-scrollbar'].map(key=>[key,style.getPropertyValue(key).trim()])),
        },
      });
    };
    const outside=event=>{
      if(!menu.current?.contains(event.target)&&!trigger.current?.contains(event.target))setExpanded(false);
    };
    reposition();
    const screen=trigger.current.closest('#screen');
    const observer=screen&&new MutationObserver(reposition);
    observer?.observe(screen,{attributes:true,attributeFilter:['inert']});
    document.addEventListener('pointerdown',outside,true);
    document.addEventListener('focusin',outside);
    window.addEventListener('scroll',reposition,true);
    window.addEventListener('resize',reposition);
    window.visualViewport?.addEventListener('resize',reposition);
    window.visualViewport?.addEventListener('scroll',reposition);
    return ()=>{
      observer?.disconnect();
      document.removeEventListener('pointerdown',outside,true);
      document.removeEventListener('focusin',outside);
      window.removeEventListener('scroll',reposition,true);
      window.removeEventListener('resize',reposition);
      window.visualViewport?.removeEventListener('resize',reposition);
      window.visualViewport?.removeEventListener('scroll',reposition);
    };
  },[open]);
  useLayoutEffect(()=>{
    const list=menu.current,option=list?.querySelector('[data-active]');
    if(!open||!option)return;
    const listRect=list.getBoundingClientRect(),rect=option.getBoundingClientRect();
    if(rect.top<listRect.top)list.scrollTop+=rect.top-listRect.top;
    else if(rect.bottom>listRect.bottom)list.scrollTop+=rect.bottom-listRect.bottom;
  },[open,active,placement?.root,placement?.style.maxHeight]);

  function start(option=selected){
    search.current={text:'',at:0};
    setActive(option?.disabled?enabled[0]?.index:option?.index??enabled[0]?.index);
    setExpanded(true);
  }
  function choose(option){
    if(!option||option.disabled)return;
    setExpanded(false);
    trigger.current.focus({preventScroll:true});
    if(field.current.value===option.value)return;
    field.current.value=option.value;
    setStored(option.value);
    onValueChange?.(option.value);
    field.current?.dispatchEvent(new Event('change',{bubbles:true}));
  }
  function keyboard(event){
    if(event.isComposing)return;
    if(event.key==='Tab'){setExpanded(false);return;}
    if(event.key==='Escape'&&open){
      event.preventDefault();event.stopPropagation();setExpanded(false);return;
    }
    const current=enabled.findIndex(option=>option.index===active);
    if(event.key==='Enter'||event.key===' '){
      event.preventDefault();
      if(open)choose(enabled[current]);
      else start();
    }else if(['ArrowDown','ArrowUp','Home','End','PageDown','PageUp'].includes(event.key)){
      event.preventDefault();
      const step={ArrowDown:1,ArrowUp:-1,PageDown:6,PageUp:-6}[event.key];
      const next=event.key==='Home'?0:event.key==='End'?enabled.length-1:
        Math.max(0,Math.min(enabled.length-1,current+step));
      if(open)setActive(enabled[next]?.index);
      else start(event.key==='Home'||event.key==='End'?enabled[next]:selected);
    }else if(event.key.length===1&&!event.ctrlKey&&!event.metaKey&&!event.altKey){
      const now=Date.now(),letter=event.key.toLocaleLowerCase(),last=search.current;
      const prefix=now-last.at<650&&last.text!==letter?last.text+letter:letter;
      const ordered=prefix.length>1?enabled:[...enabled.slice(current+1),...enabled.slice(0,current+1)];
      const match=ordered.find(option=>String(option.label).toLocaleLowerCase().startsWith(prefix));
      if(match){
        event.preventDefault();
        if(open)setActive(match.index);
        else start(match);
      }
      search.current={text:prefix,at:now};
    }
  }
  const visible=open&&placement;
  return <span className="dropdown">
    <button ref={trigger} type="button" id={id?id+'-trigger':undefined} role="combobox"
      className={['ui-control','ui-select','dropdown-trigger',caretOnly?'dropdown-caret':'',className].filter(Boolean).join(' ')}
      aria-label={label} aria-labelledby={labelledBy} aria-controls={placement?listId:undefined} aria-expanded={Boolean(visible)}
      aria-activedescendant={visible&&active!=null?listId+'-'+active:undefined} aria-description={triggerLabel?selected?.label:undefined}
      disabled={disabled||!enabled.length} onClick={()=>open?setExpanded(false):start()} onKeyDown={keyboard}>
      {!caretOnly&&<span className="dropdown-value">{triggerLabel??selected?.label}</span>}
    </button>
    <select ref={field} hidden aria-hidden="true" tabIndex={-1} id={id} name={name} disabled={disabled}
      defaultValue={selected?.value} onChange={event=>setStored(event.currentTarget.value)}>{children}</select>
    {placement&&createPortal(<div ref={menu} id={listId} role="listbox" aria-label={label} aria-labelledby={labelledBy}
      aria-hidden={!visible} inert={!visible} className="dropdown-panel" data-open={visible?'':undefined}
      data-side={placement.side} style={placement.style}>
      {groups.map(({label:group,items},i)=>{
        const rows=items.map(option=><div key={option.index} id={listId+'-'+option.index} role="option"
          aria-selected={option===selected} aria-disabled={option.disabled||undefined} data-active={active===option.index?'':undefined}
          onPointerDown={event=>{if(event.pointerType==='mouse')event.preventDefault();}} onClick={()=>choose(option)}>
          <span lang={option.lang}>{option.label}</span>{option===selected&&<i className="dropdown-check" aria-hidden="true"/>}
        </div>);
        return group?<div key={i} role="group" aria-label={group}><div className="dropdown-group" aria-hidden="true">{group}</div>{rows}</div>:rows;
      })}
    </div>,placement.root)}
  </span>;
}
