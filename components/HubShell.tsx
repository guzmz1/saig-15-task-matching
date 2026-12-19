"use client";

import Appearance from "./外观设置";
import React, {useEffect, useRef, useState} from "react";
import {ShieldCheck, Wallet, Award, Compass, BookHeart, Lock, Soup, CircleHelp, X, ArrowRight, ArrowUp, Maximize2, Minimize2, ArrowDownRight} from "lucide-react";

const current = {code:15,icon:Compass,label:"需求匹配",title:"校园需求匹配",hint:"用一句话描述求助，查看推荐人选、匹配理由与每轮回应。",links:[["request","发起求助"],["results","派单结果"]]};
const activeTab:string="match";
export function HubShell({children}:{children:React.ReactNode}){
  const [compact,setCompact]=useState(false);
  const [scrolled,setScrolled]=useState(false);
  const nav=useRef<HTMLElement>(null);
  useEffect(()=>{
    const update=()=>setScrolled(window.scrollY>480);
    update();
    window.addEventListener("scroll",update);
    return ()=>window.removeEventListener("scroll",update);
  },[]);
  useEffect(()=>{
    const hash="#"+activeTab;
    if(location.hash!==hash) history.replaceState(null,"",hash);
    document.title=current.title+" · 豚豚校园互助";
    window.scrollTo(0,0);
    nav.current?.querySelector("button[aria-current]")?.scrollIntoView({block:"nearest",inline:"nearest"});
  },[current]);
  return <div className="hub" data-module={activeTab} data-compact={compact}>
    <header className="mast">
      <div className="frame">
        <div className="brand"><i aria-hidden="true"><svg width="46" height="46" viewBox="0 0 48 48">
  <rect width="48" height="48" rx="16" fill="#087e74"/>
  <g fill="#fffaf1" stroke="#173d43" strokeWidth="1.6"><circle cx="11" cy="18" r="5"/><circle cx="37" cy="18" r="5"/>
  <path d="M7 28C7 5 41 5 41 28Q41 40 24 40T7 28Z"/></g>
  <g fill="#16393b"><ellipse cx="17" cy="23" rx="2" ry="2.7"/><ellipse cx="31" cy="23" rx="2" ry="2.7"/><ellipse cx="24" cy="26" rx="3" ry="2"/></g>
  <path d="M20 29Q22 32 24 28Q26 32 28 29M5 26L13 27M5 31L13 29M35 27L43 26M35 29L43 31" fill="none" stroke="#16393b" strokeLinecap="round" strokeWidth="1.4"/>
  </svg></i><div>豚豚校园互助<small>武汉市青年卡 · SAIG</small></div></div>
<div style={{flex:1}}></div><div className="actions"><Appearance/>
        <button className="density" title={compact?"展开页头":"精简页头"} aria-label={compact?"展开页头":"精简页头"} aria-pressed={compact} onClick={()=>setCompact(!compact)}>
          {compact?<Maximize2 size={15}/>:<Minimize2 size={15}/>}
        </button></div>
      </div>
    </header>
    <main className="frame">
      <section className="river">
        <div className="kicker"><b>赛题 {current.code}</b> 校园互助　/　T02</div>
        <h1>{current.title}</h1>
        <p>{current.hint}</p>
        {activeTab==="meal"?<div className="safe"><ShieldCheck size={15}/>仅用虚拟积分，不接真实支付</div>:<div className="jumps">{current.links.map(([id,label])=>
          <button key={id} onClick={()=>{
            const target=document.getElementById(id);
            if(target){target.focus({preventScroll:true});target.scrollIntoView({block:"start"});}
          }}>{label}<ArrowDownRight size={14}/></button>
        )}</div>}
      </section>

      <div className="work">{children}</div>
      <footer>武汉市青年卡 · 豚豚校园互助　 /　 SAIG T02　 ·　 全部使用模拟数据</footer>
    </main>
    {scrolled&&<button className="back" aria-label="回到顶部" onClick={()=>window.scrollTo(0,0)}><ArrowUp size={18}/></button>}
  </div>;
}
