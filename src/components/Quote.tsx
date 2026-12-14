"use client";
import { useSearchParams } from "next/navigation";

import { useState } from "react";
import { departments, email } from "@/catalog";

export default function Quote({en}: {en:boolean}) {
  const [draft,setDraft] = useState("");
  const lang = en ? "en" : "fr";
  const selected = useSearchParams().get("item");
  const initial = departments.flatMap(d=>d[lang].slice(1).map((p,i)=>({id:d.slug+i,value:d.name+" — "+p}))).find(item=>item.id===selected)?.value ?? "";
  return <form className="grid gap-5 max-w-2xl" onChange={()=>setDraft("")} onSubmit={event=>{
    event.preventDefault();
    const {product, company, details} = Object.fromEntries(new FormData(event.currentTarget));
    const body = [company,product,details].join("\n\n");
    setDraft("mailto:"+email+"?subject="+encodeURIComponent((en?"Quote":"Soumission")+" – "+product)+"&body="+encodeURIComponent(body));
  }}>
    <label>{en?"Product or service":"Produit ou service"}
      <select required name="product" defaultValue={initial}>
        <option value="">{en?"Select an option":"Choisir une option"}</option>
        {departments.map(d=><optgroup key={d.slug} label={d.name}>
          {d[lang].slice(1).map(p=><option key={p}>{d.name} — {p}</option>)}
        </optgroup>)}
      </select>
    </label>
    <label>{en?"Company":"Entreprise"}<input name="company" required pattern=".*\S.*" maxLength={80} autoComplete="organization"/></label>
    <label>{en?"Project, quantities and timing":"Projet, quantités et échéancier"}<textarea name="details" required maxLength={500} rows={4}/></label>
    <p>{en?"You send the message from your email app. This site does not save your request.":"Vous envoyez le message depuis votre messagerie. Ce site ne conserve pas votre demande."}</p>
    {draft ? <a className="pill" href={draft}>{en?"Open email app":"Ouvrir la messagerie"} ↗</a> :
      <button className="pill">{en?"Prepare email":"Préparer le courriel"} →</button>}
  </form>
}
