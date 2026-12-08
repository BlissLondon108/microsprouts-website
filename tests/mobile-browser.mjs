/* Real Chromium responsive regression checks. API responses are mocked;
   this test cannot create a Stripe session or make any real payment. */
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import http from "node:http";
import { chromium } from "playwright";

const root=path.resolve(import.meta.dirname,"..");
const types={".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".webp":"image/webp",".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",".svg":"image/svg+xml"};
const server=http.createServer(async(req,res)=>{
 try{
  const pathname=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
  if(pathname.startsWith("/api/")){res.writeHead(503,{"Content-Type":"application/json"});res.end(JSON.stringify({error:"Mock only"}));return}
  const file=path.resolve(root,"."+ (pathname==="/"?"/index.html":pathname));
  if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return}
  const data=await fs.readFile(file);
  res.writeHead(200,{"Content-Type":types[path.extname(file)]||"application/octet-stream"});res.end(data);
 }catch{res.writeHead(404);res.end()}
});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const base="http://127.0.0.1:"+server.address().port;
let browser;
const pages=["index.html","sprouts.html","science.html","checkout.html","checkout-success.html","manage-subscription.html"];
const rect=locator=>locator.boundingBox();
async function widthCheck(page,label){
 const d=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:document.documentElement.clientWidth}));
 assert.ok(d.scroll<=d.width+2,label+" horizontal overflow: "+JSON.stringify(d));
}
async function touchTarget(locator,label){
 const b=await rect(locator);
 assert.ok(b&&b.width>=43.5&&b.height>=43.5,label+" too small: "+JSON.stringify(b));
 return b;
}
try{
 browser=await chromium.launch({headless:true,channel:"chrome",args:["--no-sandbox"]});
 for(const width of [320,375,390,430,768,820,900]){
  const context=await browser.newContext({viewport:{width,height:width<400?667:844},isMobile:true,hasTouch:true,reducedMotion:"reduce",deviceScaleFactor:1});
  // Every request to the test server is local. External requests are blocked.
  await context.route("**/*",route=>{
   const url=route.request().url();
   if(!url.startsWith(base))return route.abort();
   if(url.includes("/api/checkout/status"))return route.fulfill({json:{enabled:true,mode:"test",minimum_date:"2027-01-05"}});
   if(url.includes("/api/"))return route.fulfill({status:503,json:{error:"Mock only"}});
   return route.continue();
  });
  const page=await context.newPage();
  for(const file of pages){
   await page.goto(base+"/"+file,{waitUntil:"domcontentloaded"});
   await page.evaluate(()=>document.fonts.ready);
   await widthCheck(page,width+"px "+file);
   assert.equal(await page.evaluate(()=>matchMedia(document.querySelector('link[href^="mobile-finish.css"]').media).matches),true);
   if(["index.html","sprouts.html","science.html"].includes(file)){
    const menu=page.locator("#menu-toggle"),cart=page.locator("#open-cart");
    const m=await touchTarget(menu,width+"px "+file+" menu");
    const c=await touchTarget(cart,width+"px "+file+" cart");
    const logo=await rect(page.locator(".wordmark"));
    assert.ok(logo&&logo.x+logo.width<=m.x+1&&m.x+m.width<=c.x+1,"header controls overlap");
    await menu.click();
    assert.equal(await menu.getAttribute("aria-expanded"),"true");
    await page.locator("#nav-links a").first().waitFor({state:"visible"});
    await page.keyboard.press("Escape");
    assert.equal(await menu.getAttribute("aria-expanded"),"false");
   }
  }
  if([320,390,768].includes(width)){
   await page.goto(base+"/sprouts.html",{waitUntil:"domcontentloaded"});
   for(const card of await page.locator(".sprouts-grid .sprout-card").all()){
    const photo=card.locator(".sprout-card__visual");
    const before=await rect(photo);
    await card.locator("[data-sprout-learn]").click();
    assert.equal(await card.getAttribute("data-detail-open"),"true");
    const detail=card.locator('[data-sprout-panel="details"]');
    await detail.waitFor({state:"visible"});
    const box=await detail.evaluate(el=>({client:el.clientHeight,scroll:el.scrollHeight}));
    assert.ok(box.scroll<=box.client+2,"expanded sprout information clipped: "+JSON.stringify(box));
    const after=await rect(photo);
    assert.ok(Math.abs(before.height-after.height)<=1,"expanding details resized the photo");
    await touchTarget(card.locator("[data-sprout-back]"),"detail back");
    await card.locator("[data-sprout-back]").click();
    await widthCheck(page,"expanded catalogue at "+width);
   }
  }
  if([320,390,430].includes(width)){
   await page.goto(base+"/index.html",{waitUntil:"domcontentloaded"});
   await page.locator("#hero-variety-next").click();
   await page.waitForFunction(()=>document.querySelector("#product-heading").textContent==="Radish Sprouts");
   await page.locator('.package-option[data-pack="500"]').click();
   await page.locator("#checkout-button").click();
   await page.locator("#basket").waitFor({state:"visible"});
   assert.match(await page.locator("#basket-current-name").textContent(),/radish/i);
   const drawer=await rect(page.locator("#basket"));
   assert.ok(drawer&&drawer.width<=width+1&&drawer.x>=-1);
   await page.locator('[data-flow-order="once"]').click();
   await page.locator('[data-flow-method="delivery"]').click();
   await page.locator("[data-calendar-date]").first().click();
   assert.ok(await page.locator("#basket-date").inputValue());
   await touchTarget(page.locator("[data-calendar-date]").first(),"date button");
   const dateTile=page.locator("[data-calendar-date]").first();
   assert.equal(await dateTile.locator(".basket-flow__date-month").isVisible(),false,"mobile dates must not repeat the month");
   assert.ok(await dateTile.locator(".basket-flow__date-weekday").isVisible(),"weekday remains visible");
   assert.ok(await dateTile.locator(".basket-flow__date-number").isVisible(),"day number remains visible");
   assert.ok((await page.locator("#basket-calendar-month").textContent()).trim(),"month heading remains visible");
   assert.match(await dateTile.getAttribute("aria-label"),/\d{4}/,"full date remains accessible");
   assert.equal(await page.locator("#basket-flow-form").evaluate(el=>getComputedStyle(el).overflowY),"auto");
   assert.equal(await page.locator(".basket-flow__body").evaluate(el=>getComputedStyle(el).overflowY),"visible");
   const pay=await rect(page.locator("#basket-pay"));
   assert.ok(pay&&pay.y>=0&&pay.y+pay.height<=(width<400?667:844)+1,"payment CTA outside drawer viewport");
   assert.equal(await page.locator("#basket-total").textContent(),"£19.29");
   await page.locator("#close-cart").click();
   assert.equal(await page.locator("#cart-overlay").isVisible(),false);
  }
  console.log("✓ responsive layout and interactions at "+width+"px");
  await context.close();
 }
 const desktop=await browser.newPage({viewport:{width:1440,height:1000}});
 await desktop.goto(base+"/index.html",{waitUntil:"domcontentloaded"});
 assert.equal(await desktop.evaluate(()=>matchMedia(document.querySelector('link[href^="mobile-finish.css"]').media).matches),false);
 assert.equal(await desktop.locator("#menu-toggle").isVisible(),false);
 console.log("✓ desktop keeps original stylesheet and navigation");
 await desktop.close();
}finally{
 await browser?.close();
 await new Promise(resolve=>server.close(resolve));
}
