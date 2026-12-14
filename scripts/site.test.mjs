import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read = path => readFileSync(".next/server/app/"+path,"utf8");
const sitemap=read("sitemap.xml.body");
const slugs=["wear","print","digital","media","tech","loyalty"];
for(const prefix of ["","/en"]){
  for(const slug of ["","catalogue","quote",...slugs]){
    const route=(prefix+(slug?"/"+slug:""))||"/";
    test(route,()=>{
      const html=read((route==="/"?"index":route.slice(1))+".html");
      assert.ok(html.includes('lang="'+(prefix?"en":"fr")+'-CA"'));
      assert.ok(sitemap.includes("https://offclassicstudio.com"+route+"<"));
      assert.equal(html.match(/<h1[ >]/g)?.length,1);
      if(!slug || slug==="catalogue"){
        for(const name of slugs) assert.ok(html.includes('href="'+prefix+'/'+name+'"'));
      }
      if(slugs.includes(slug))assert.ok(html.includes(prefix+"/quote?item="+slug+"0"));
      for(const [,path] of html.matchAll(/href="(\/[^"#?]*)[?#]?[^"]*"/g)){
        if(!path.startsWith("/_next") && !path.includes("."))assert.ok(sitemap.includes("https://offclassicstudio.com"+path+"<"),path);
      }
    });
  }
}
