"use client";

import { useEffect } from "react";

export default function Reveal(){
  useEffect(()=>{
    if (!("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(entry.isIntersecting){
          entry.target.classList.add("visible-words");
          observer.unobserve(entry.target);
        }
      }
    });
    document.querySelectorAll(".motto, h2, h3").forEach(element=>observer.observe(element));
    return ()=>observer.disconnect();
  },[]);
  return null;
}
