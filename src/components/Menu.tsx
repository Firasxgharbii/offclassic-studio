"use client";

export default function Menu({children}: {children: React.ReactNode}) {
  return <details className="lg:hidden" onKeyDown={event=>{
    if(event.key==="Escape"){
      event.currentTarget.open=false;
      event.currentTarget.querySelector("summary")?.focus();
    }
  }}>
    <summary>Menu</summary>
    <nav onClick={event=>{
      if(event.target instanceof Element && event.target.closest("a")){
        const menu=event.currentTarget.closest("details");
        if(menu) menu.open=false;
      }
    }}>{children}</nav>
  </details>;
}
