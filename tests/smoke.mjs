import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const root = path.resolve(import.meta.dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const html = read("index.html");
const sproutsDetails = read("sprouts.html");
const css = read("comp.css");
const app = read("comp.js");
const cartClient = read("cart-preview.js");
const carouselClient = read("carousel-interaction.js");
const paymentClient = read("checkout.js");
const checkoutWorker = read("worker.js");
let total = 0;
function check(label, result) {
  total++;
  if (!result) throw new Error("FAIL: " + label);
  console.log("✓ " + label);
}
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
const idSet = new Set(ids);
check("No duplicate IDs", ids.length === idSet.size);
check("All in-page links resolve", [...html.matchAll(/href="#([^"]+)"/g)].every(m => idSet.has(m[1])));
const flowCss=read("basket-flow.css");
const required=["checkout-button","open-cart","nav-cart-count","cart-overlay","close-cart","basket","basket-title",
 "basket-flow-form","basket-pack-label","basket-order-label","basket-delivery-label",
 "basket-current-price","basket-total","basket-pay","basket-date","basket-calendar-grid",
 "basket-calendar-month","basket-calendar-prev","basket-calendar-next","basket-date-label",
 "basket-other-items","basket-empty","basket-start","basket-sprout-picker","basket-sprout-track","basket-picker-home","basket-picker-dock","basket-current-shipping","basket-add-another","basket-shared-details",
 "basket-remove-entry","sprout-scroll","order-options","explore-sprouts"];
check("Cart starts genuinely empty until a shopper adds broccoli",
 cartClient.includes('const state={entries:[],activeId:null,stage:"pack",nextId:1}')&&
 cartClient.includes('const storeKey="microsprouts-basket-entries-v3"')&&
 html.includes('id="basket-empty"')&&html.includes('Your basket is empty.')&&
 html.includes('id="basket-start"')&&
 cartClient.includes('if(options.add&&!bulkAttempt){addEntry(options);}')&&
 cartClient.includes('el("basket-start").addEventListener("click"')&&
 cartClient.includes('state.entries=state.entries.filter(entry=>entry.id!==id)'));
check("Add Sprouts offers all eight approved priced varieties",
 html.includes('>Add Sprouts <span')&&
 html.includes('id="basket-sprout-picker"')&&
 (html.match(/data-sprout-card="/g)||[]).length===8&&
 html.includes('data-sprout-add="broccoli"')&&
 (html.match(/data-sprout-add="/g)||[]).length===8&&
 cartClient.includes('const sproutCards=[...sproutTrack.querySelectorAll("[data-sprout-card]")]')&&
 cartClient.includes('sproutTrack.addEventListener("scroll"')&&
 cartClient.includes('sproutTrack.addEventListener("click"')&&
 cartClient.includes('validVariety(button.dataset.sproutAdd)')&&
 flowCss.includes('.basket-flow [hidden]{display:none!important}')&&
 flowCss.includes('scroll-snap-type:x proximity'));
check("Pack banners show product price and fee without double-counting shipping",
 html.includes('id="basket-current-shipping"')&&
 cartClient.includes('const shippingLine=entry=>')&&
 cartClient.includes('"+ £2.30 shipping"')&&
 cartClient.includes('"Collection · Free"')&&
 cartClient.includes('"Shipping · Free"')&&
 cartClient.includes('const charged=state.entries.find(')&&
 cartClient.includes('delivery=valid.some(')&&
 !html.includes('Continue to secure payment')&&
 html.includes('>Continue to payment <span'));
check("Multi-entry basket keeps the four minimal decision stages",
 required.every(id=>idSet.has(id))&&
 ["pack","order","delivery","details"].every(stage=>
   html.includes('data-basket-stage="'+stage+'"'))&&
 html.includes('id="basket" role="dialog" aria-modal="true"')&&
 (html.match(/class="basket-flow__choice"/g)||[]).length===6&&
 !html.includes('id="quantity"')&&
 !html.includes('id="basket-item-count"')&&
 !html.includes('id="stripe-checkout-form"')&&
 !html.includes('class="checkout-alert"')&&
 !html.includes('class="checkout-summary"')&&
 html.includes('src="cart-preview.js?v=20"')&&
 html.includes('href="basket-flow.css?v=14"'));
check("Chips appear before active broccoli heading and never say Edit",
 html.indexOf('id="basket-selections"')<html.indexOf('class="basket-flow__product"')&&
 cartClient.includes('button.textContent=label')&&
 !cartClient.includes('label+" · edit"')&&
 !html.includes('1 pack</span>')&&
 cartClient.includes('button.setAttribute("aria-label","Change "+label)'));
check("Adding broccoli creates independent entries with size, frequency, method and removal",
 cartClient.includes('const makeEntry=(id,variety="broccoli")=>({id,variety,pack:null,frequency:null,method:null})')&&
 cartClient.includes('state.entries.push(entry)')&&
 cartClient.includes('state.activeId=entry.id')&&
 cartClient.includes('const entry=active()')&&
 cartClient.includes('renderOther()')&&
 cartClient.includes('data-entry-id')&&
 cartClient.includes('data-remove-entry')&&
 cartClient.includes('state.entries=state.entries.filter(entry=>entry.id!==id)'));
check("Basket allows mixed weekly and one-time checkout with one payment",
 cartClient.includes('items:state.entries.map(item=>({variety:item.variety||"broccoli",pack:item.pack,frequency:item.frequency,method:item.method}))')&&
 cartClient.includes('fetch("/api/checkout/session"')&&
 checkoutWorker.includes('const createBasketSession=async(input,request,env)=>')&&
 checkoutWorker.includes('if(Object.hasOwn(input,"items"))return createBasketSession')&&
 checkoutWorker.includes('hasWeekly?"subscription":"payment"')&&
 checkoutWorker.includes('basket_entries:encoded')&&
 checkoutWorker.includes('input.return_to_basket===true')&&
 cartClient.includes('return_to_basket:true'));
check("Multi-entry basket shows due-today and weekly renewal totals with correct prices",
 cartClient.includes('once:{"200":999,"500":1699}')&&
 cartClient.includes('weekly:{"200":899,"500":1549}')&&
 cartClient.includes('money(amounts.weekly)+" / week after today"')&&
 cartClient.includes('state.method==="delivery"')===false&&
 checkoutWorker.includes('entries.some(item=>item.method==="delivery"&&item.frequency==="once")?DELIVERY_PENCE:0')&&
 cartClient.includes('calc()'));
check("Only the preferred date is collected in the basket, with identity at Stripe",
 !html.includes('id="basket-name"')&&!html.includes('id="basket-email"')&&
 !html.includes('id="basket-shipping-notice"')&&
 html.includes('id="basket-date" type="hidden"')&&
 html.includes('id="basket-shared-details"')&&
 html.indexOf('id="basket-shared-details"')>html.indexOf('id="basket-items-control"')&&
 !html.includes('id="basket-postcode"')&&
 !html.includes('id="basket-address"')&&
 !html.includes('id="basket-city"')&&
 !html.includes('id="basket-code"')&&
 !html.includes('id="basket-whatsapp"')&&
 html.includes('id="checkout-button" data-variety="broccoli" aria-label="Open shopping basket')&&
 html.includes('data-cart-open data-frequency="once"')&&
 html.includes('data-cart-open data-frequency="weekly"')&&
 !app.includes("checkout.href = 'checkout.html?pack='")&&
 flowCss.includes('width:min(480px,100vw)')&&
 cartClient.includes('event.key==="Escape"'));
check("One-row calendar offers only Tuesday–Friday across browsable weeks",
 html.includes('class="basket-flow__calendar"')&&
 html.includes('id="basket-calendar-grid"')&&
 html.includes('id="basket-calendar-month" class="basket-flow__month-name"')&&
 html.includes('id="basket-calendar-prev"')&&
 html.includes('id="basket-calendar-next"')&&
 cartClient.includes('const allowedDay=day=>[2,3,4,5].includes(day.getUTCDay())')&&
 cartClient.includes('for(let i=0;i<=90;i++)')&&
 cartClient.includes('const shown=dates.slice(dateOffset,dateOffset+4)')&&
 cartClient.includes('renderCalendar()')&&
 checkoutWorker.includes('[2,3,4,5].includes(d.getUTCDay())'));
check("Stripe collects a single UK shipping address for all delivery entries",
 !html.includes('id="basket-shipping-notice"')&&
 checkoutWorker.includes('put(form,"name_collection[individual][enabled]","true")')&&
 checkoutWorker.includes('put(form,"name_collection[individual][optional]","false")')&&
 !cartClient.includes('el("basket-name")')&&!cartClient.includes('el("basket-email")')&&
 checkoutWorker.includes('put(form,"shipping_address_collection[allowed_countries][0]","GB")')&&
 checkoutWorker.includes('session.collected_information?.shipping_details')&&
 read("checkout.js").includes('Enter a full UK shipping address and city.')&&
 read("checkout.html").includes('id="shipping-address-fields"')&&
 read("checkout.js").includes('el("shipping-address-fields").hidden=method()!=="delivery"'));
check("Stripe shows preferred first date and shipping/collection beside payment",
 checkoutWorker.includes('put(form,"custom_text[submit][message]"')&&
 checkoutWorker.includes('put(form,"custom_text[shipping_address][message]"')&&
 checkoutWorker.includes('const orderSummary=entries.map(itemSummary).join("; ")')&&
 checkoutWorker.includes('preferred_date_readable:readableDate')&&
 checkoutWorker.includes('fulfilment:fulfilment,order_summary:orderSummary')&&
 checkoutWorker.includes('put(form,"payment_intent_data[description]"')&&
 checkoutWorker.includes('put(form,"subscription_data[description]"'));
check("A tap anywhere on a minimized pack expands it without reordering",
 html.includes('id="basket-current-item"')&&
 !html.includes('id="basket-back"')&&
 cartClient.includes('article.dataset.openEntry=String(entry.id)')&&
 cartClient.includes('const row=event.target.closest("[data-open-entry]")')&&
 cartClient.includes('expandEntry(Number(row.dataset.openEntry))')&&
 cartClient.includes('el("basket-other-items").addEventListener("keydown"')&&
 cartClient.includes('if(event.key!=="Enter"&&event.key!==" ")return;'));
check("Expanded broccoli pack also has a top-right remove button",
 html.includes('class="basket-flow__mini-remove basket-flow__current-remove" id="basket-remove-entry"')&&
 html.indexOf('id="basket-remove-entry"')<html.indexOf('id="basket-selections"')&&
 flowCss.includes('.basket-flow__current{position:relative}')&&
 flowCss.includes('.basket-flow__current-remove{')&&
 cartClient.includes('el("basket-remove-entry").addEventListener("click",()=>removeEntry(state.activeId))'));
check("Collapsed pack price sits beside its name, with remove button at upper right",
 cartClient.includes('appendNode(cost,"strong","basket-flow__previous-price"')&&
 cartClient.includes('appendNode(article,"button","basket-flow__mini-remove"')&&
 flowCss.includes('.basket-flow__previous-price{')&&
 flowCss.includes('position:static;font-size:clamp(20px,4.2vw,25px)')&&
 flowCss.includes('.basket-flow__mini-remove{')&&
 flowCss.includes('position:absolute;top:6px;right:7px'));
check("Expanded pack also shows its live recalculated price beside product title",
 html.includes('id="basket-current-price"')&&
 html.includes('class="basket-flow__product-name"')&&
 cartClient.includes('currentPrice.hidden=!entry.pack')&&
 cartClient.includes('currentPrice.textContent=money(prices[entry.frequency||"once"][entry.pack])')&&
 flowCss.includes('.basket-flow__current-price{')&&
 flowCss.includes('font-weight:800!important'));
check("Small month header replaces Your details, with four consecutive available days",
 !html.includes('id="basket-details-label"')&&
 !html.includes('>Your details</h3>')&&
 !html.includes('basket-flow__calendar-caption')&&
 html.includes('id="basket-calendar-month" class="basket-flow__month-name"')&&
 cartClient.includes('function availableDates()')&&
 cartClient.includes('if(allowedDay(day))dates.push(isoDate(day))')&&
 cartClient.includes('const shown=dates.slice(dateOffset,dateOffset+4)')&&
 flowCss.includes('.basket-flow__month-heading{'));
check("Date and shared details are below all items; total remains below them",
 html.indexOf('id="basket-shared-details"')>html.indexOf('id="basket-items-control"')&&
 html.indexOf('id="basket-shared-details"')<html.indexOf('class="basket-flow__footer"')&&
 flowCss.includes('grid-template-columns:25px minmax(0,1fr) 25px')&&
 flowCss.includes('grid-template-columns:repeat(4,minmax(0,1fr))')&&
 flowCss.includes('.basket-flow__shared{')&&
 flowCss.includes('max-height:min(50vh,305px)')&&
 !html.includes('id="basket-back"'));
check("Editing an earlier pack does not reorder its entry",
 html.includes('id="basket-current-item"')&&
 html.includes('id="basket-other-items"')&&
 cartClient.includes('for(const entry of state.entries)')&&
 cartClient.includes('box.append(current)')&&
 cartClient.includes('state.entries.push(entry)')&&
 !cartClient.includes('if(entry.id===state.activeId)continue;'));
check("Sprout packs are visually separated by broccoli-green backgrounds",
 html.includes('id="basket-current-item"')&&
 flowCss.includes('.basket-flow__previous-item{')&&
 flowCss.includes('border-bottom:4px solid')&&
 flowCss.includes('.basket-flow__current{')&&
 flowCss.includes('.basket-flow__field--name'));
check("Three order choices remain above the complete eight-variety gallery",
 html.indexOf('id="order-options"')<html.indexOf('id="explore-sprouts"')&&
 html.indexOf('id="explore-sprouts"')<html.indexOf('id="faq"')&&
 (html.match(/<article class="order-choice-card/g)||[]).length===3&&
 ["One-time order","Weekly subscription","Custom subscription"].every(x=>html.includes(x))&&
 html.includes("https://wa.me/447386853514?text=Hello%20MicroSprouts%21")&&
 ["broccoli","radish","mung-bean","leek","mustard","fenugreek","alfalfa","green-pea"].every(name=>
  html.includes('class="sprout-tile" href="sprouts.html#'+name+'"'))&&
 html.includes('class="sprout-gallery__grid"')&&
 (html.match(/class="sprout-tile" href="sprouts.html#/g)||[]).length===8&&
 !html.includes('data-sprout-scroll')&&
 !html.includes('src="carousel-interaction.js?v=2"')&&
 css.includes('.sprout-gallery__grid{')&&
 css.includes('grid-template-columns:repeat(8,minmax(0,1fr))')&&
 css.includes('grid-template-columns:repeat(4,minmax(0,1fr))')&&
 css.includes('grid-template-columns:repeat(2,minmax(0,1fr))'));
check("Legacy standalone checkout remains unchanged",
 read("checkout.html").includes('id="stripe-checkout-form"')&&
 read("checkout.html").includes('src="checkout.js?v=stripe-only-live-3"'));
check("Two pack selector options", (html.match(/class="package-option"/g)||[]).length === 2);
check("Homepage copy and eight-variety hero carousel stay linked to the basket",
 html.includes('<p class="banner__lead">Pure, simple and natural.</p>')&&
 !html.includes('class="separator" aria-hidden="true"')&&
 html.includes('<p class="banner__description">Tiny seeds become vibrant sprouts with their own natural mix of vitamins and minerals.</p>')&&
 html.includes('id="hero-variety-prev"')&&html.includes('id="hero-variety-next"')&&
 html.includes('id="hero-variety-slide"')&&
 html.includes('data-variety="broccoli" aria-label="Open shopping basket')&&
 html.includes('href="hero-varieties.css?v=9"')&&
 html.includes('src="hero-varieties.js?v=16" defer')&&
 (read("hero-varieties.js").match(/\['(?:broccoli|radish|mung-bean|leek|mustard|fenugreek|alfalfa|green-pea)'/g)||[]).length===8&&
 read("hero-varieties.js").includes('checkout.dataset.variety=item[0]')&&
 html.includes('data-hero-variety="broccoli"')&&
 html.indexOf('id="hero-variety-prev"')<html.indexOf('id="products"')&&
 html.indexOf('id="hero-variety-next"')<html.indexOf('id="products"')&&
 html.indexOf('id="hero-variety-prev"')<html.indexOf('id="hero-variety-next"')&&
 !html.includes('id="hero-variety-index"')&&
 !read("hero-varieties.js").includes("hero-variety-index")&&
 read("hero-varieties.css").includes('#hero-package-options{position:relative}')&&
 !read("hero-varieties.css").includes('padding-top:42px')&&
 html.indexOf('class="delivery-highlights"')>html.indexOf('id="checkout-button"')&&
 (html.match(/<\/svg>£2\.30 UK shipping<\/span>/g)||[]).length===1&&
 (html.match(/<\/svg>Free collection<\/span>/g)||[]).length===1&&
 read("hero-varieties.css").includes('position:absolute;inset:0;z-index:5')&&
 read("hero-varieties.css").includes('width:56px;height:56px;padding:0')&&
 read("hero-varieties.css").includes('.hero-variety-arrow--prev{left:10px}')&&
 read("hero-varieties.css").includes('.hero-variety-arrow--next{right:10px}')&&
 read("hero-varieties.css").includes('#hero-variety-slide #product-heading{')&&
 read("hero-varieties.css").includes('white-space:nowrap')&&
 read("hero-varieties.js").includes('heading.style.fontSize=')&&
 read("hero-varieties.js").includes('fitTitle();')&&
 read('hero-varieties.js').includes('fitTitle();\n // Variety changes are click-only')&&
 !read("hero-varieties.js").includes('heroRoot.dataset.heroVariety=item[0]')&&
 !read("hero-varieties.css").includes('[data-hero-variety="radish"]')&&
 !read("hero-varieties.css").includes('--hero-glow:')&&
 read("hero-varieties.css").includes('.site-hero .hero-variety-carousel-track{')&&
 read("hero-varieties.css").includes('will-change:transform;transform:translate3d(0,0,0)')&&
 read("hero-varieties.css").includes('.site-hero .hero-variety-ghost{')&&
 read("hero-varieties.js").includes('content.cloneNode(true)')&&
 read("hero-varieties.js").includes('copy.inert=true')&&
 read("hero-varieties.js").includes("track.append(incoming,outgoing)")&&
 read("hero-varieties.js").includes("track.append(outgoing,incoming)")&&
 read("hero-varieties.js").includes("duration:900")&&
 read("hero-varieties.js").includes("animation.finished.then(finish,finish)")&&
 read("hero-varieties.js").includes("content.style.visibility='hidden'")&&
 read("hero-varieties.js").includes("content.style.visibility=oldVisibility")&&
 read("hero-varieties.js").includes("Promise.allSettled([...new Set(urls)]")&&
 read("hero-varieties.js").includes("render(preloaded)")&&
 read("hero-varieties.js").includes("current=target;render();")&&
 !read("hero-varieties.js").includes("pointerdown")&&
 !read("hero-varieties.js").includes("pointerup")&&
 read("hero-varieties.css").includes('.hero-variety-ghost .product-panel h1{white-space:nowrap;height:72px;overflow:visible}')&&
 read("hero-varieties.css").includes('.hero-variety-ghost .product-panel .description{min-height:4.5em}')&&
 read("hero-varieties.css").includes('.site-hero #products{position:relative;z-index:1}')&&
 read("hero-varieties.js").includes("select(current+1,1)")&&
 app.includes("window.MicroHeroVarieties?.onPack?.(pack)")&&
 !read("hero-varieties.css").includes('.hero-variety-slide.is-leaving-next')&&
 read("hero-varieties.css").includes('.hero-variety-slide{min-width:0}')&&
 read("hero-varieties.css").includes('.banner{grid-template-columns:')&&
 (()=>{try{new vm.Script(read("hero-varieties.js"));return true}catch{return false}})());

check("Seven distinct sprout galleries contain four correct local stage photos",
 ['radish','mung-bean','leek','mustard','fenugreek','alfalfa','green-pea'].every(slug=>
  ['seeds','sprouting','closeup','serving'].every(stage=>
   fs.existsSync(path.join(root,'assets/variety-gallery/'+slug+'-'+stage+'.webp'))))&&
 read('hero-varieties.js').includes("galleryPath=(slug,stage)")&&
 read('hero-varieties.js').includes("for(const [stage,description] of galleryStages)")&&
 read('hero-varieties.js').includes('showVarietyDetail(src,description,button)')&&
 read('hero-varieties.js').includes("urls.push(galleryPath(items[target][0],stage))")&&
 !read('hero-varieties.js').includes('for(const delta of [-1,0,1,2])')&&
 read('hero-varieties.css').includes('.hero-variety-preview img{width:100%;height:100%;object-fit:cover')&&
 !read('hero-varieties.css').includes('.gallery-main.is-variety-detail-view::before')&&
 read('hero-varieties.css').includes('object-fit:cover;object-position:center center;')&&
 read('hero-varieties.css').includes('padding:0;filter:none')&&
 read('hero-varieties.js').includes("slug==='mung-bean'?'?v='+(stage==='serving'?4:2)")&&
 read('hero-varieties.js').includes("slug==='radish'||slug==='leek'?'?v=3'")&&
 !read('hero-varieties.js').includes("frame?.style.setProperty('--variety-detail-image'")&&
 read('hero-varieties.js').includes("return true;")
);

check("Approved high-resolution Radish and Leek gallery assets are present",
 ['radish','leek'].every(slug=>['seeds','sprouting','closeup','serving'].every(stage=>
  fs.statSync(path.join(root,'assets/variety-gallery/'+slug+'-'+stage+'.webp')).size>100000))&&
 read('hero-varieties.js').includes("slug==='radish'||slug==='leek'?'?v=3'")&&
 !read('hero-varieties.css').includes('.gallery-main.is-variety-detail-view::before')
);

check("Approved high-resolution mustard gallery images are present",
 ['seeds','sprouting','closeup','serving'].every(stage=>
  fs.statSync(path.join(root,'assets/variety-gallery/mustard-'+stage+'.webp')).size>100000)&&
 read('hero-varieties.js').includes("(slug==='fenugreek'||slug==='mustard')?'?v='+(stage==='serving'?7:6)")&&
 read('hero-varieties.js').includes("galleryPath(items[target][0],stage)")
);

check("Approved full-resolution Fenugreek gallery images and cache version",
 ['seeds','sprouting','closeup','serving'].every(stage=>{
  const file=fs.readFileSync(path.join(root,'assets/variety-gallery/fenugreek-'+stage+'.webp'));
  return file.length>100000&&file.toString('ascii',0,4)==='RIFF'&&file.toString('ascii',8,12)==='WEBP';
 })&&
 read('hero-varieties.js').includes("(slug==='fenugreek'||slug==='mustard')?'?v='+(stage==='serving'?7:6)")&&
 read('hero-varieties.js').includes("galleryPath(item[0],stage)")&&
 read('hero-varieties.js').includes("galleryPath(items[target][0],stage)")
);

check("Mustard soup and Fenugreek salad serving images remain full-width WebP assets",
 ['mustard','fenugreek'].every(slug=>{
  const file=fs.readFileSync(path.join(root,'assets/variety-gallery/'+slug+'-serving.webp'));
  return file.length>140000&&file.toString('ascii',0,4)==='RIFF'&&file.toString('ascii',8,12)==='WEBP';
 })&&
 read('hero-varieties.js').includes("(slug==='fenugreek'||slug==='mustard')?'?v='+(stage==='serving'?7:6)")&&
 html.includes('hero-varieties.js?v=16')
);

check("Approved Alfalfa and Green Pea galleries and meat-free Mung Bean serving photo",
 ['alfalfa','green-pea'].every(slug=>['seeds','sprouting','closeup','serving'].every(stage=>{
  const file=fs.readFileSync(path.join(root,'assets/variety-gallery/'+slug+'-'+stage+'.webp'));
  return file.length>75000&&file.toString('ascii',0,4)==='RIFF'&&file.toString('ascii',8,12)==='WEBP';
 }))&&
 (()=>{
  const file=fs.readFileSync(path.join(root,'assets/variety-gallery/mung-bean-serving.webp'));
  return file.length>250000&&file.toString('ascii',0,4)==='RIFF'&&file.toString('ascii',8,12)==='WEBP';
 })()&&
 read('hero-varieties.js').includes("slug==='alfalfa'?'?v=2'")&&
 read('hero-varieties.js').includes("slug==='green-pea'?'?v=2'")&&
 read('hero-varieties.js').includes("slug==='mung-bean'?'?v='+(stage==='serving'?4:2)")&&
 html.includes('hero-varieties.js?v=16')
);

check("All eight varieties open with their third close-up photo and preserve the gallery on pack change",
 read("hero-varieties.js").includes("const imageSource=index=>index===0?'assets/approved/macro.webp':galleryPath(items[index][0],'closeup')")&&
 read("hero-varieties.js").includes("button.setAttribute('aria-pressed',String(stage==='closeup'))")&&
 read("hero-varieties.js").includes("button.setAttribute('aria-pressed',String(current===0&&button.dataset.gallery==='macro'))")&&
 read("hero-varieties.js").includes("photo.classList.toggle('is-variety-detail-photo',!broccoli)")&&
 read("hero-varieties.js").includes("frame?.classList.toggle('is-variety-detail-view',!broccoli)")&&
 app.includes('window.MicroHeroVarieties?.onPack?.(pack)')&&
 !app.includes("setPhoto(packLabels[pack].image")&&
 !app.includes("thumbs.forEach(btn => btn.setAttribute('aria-pressed','false'))")&&
 html.includes('src="comp.js?v=basket-preview-2"')&&
 html.includes('src="hero-varieties.js?v=16"')
);

check("Eight short flavour sublines replace the repeated London tagline",
 html.includes('<p class="tagline">Fresh, mild and tender</p>')&&
 !html.includes('<p class="tagline">Freshly grown in London</p>')&&
 read('hero-varieties.js').includes("const tagline=document.querySelector('#hero-variety-panel .tagline')")&&
 read('hero-varieties.js').includes('if(tagline)tagline.textContent=item[3]')&&
 [
  ['broccoli','Fresh, mild and tender'],
  ['radish','Crisp with a peppery kick'],
  ['mung-bean','Crunchy, juicy and refreshing'],
  ['leek','A gentle onion-like flavour'],
  ['mustard','Fresh with a spicy bite'],
  ['fenugreek','Earthy with a hint of bitterness'],
  ['alfalfa','Light, mild and delicate'],
  ['green-pea','Sweet, fresh and crunchy']
 ].every(([slug,line])=>read('hero-varieties.js').includes("['"+slug+"',")&&read('hero-varieties.js').includes(",'"+line+"']"))
);

check("Four gallery thumbnails", (html.match(/class="gallery-thumb"/g)||[]).length === 4);
check("Seed to Harvest matches approved image-card layout without corner illustrations",
 read('growth-refresh.css').includes('aspect-ratio:1.16')&&
 read('growth-refresh.css').includes('align-items:stretch')&&
 read('growth-refresh.css').includes('align-self:flex-start')&&
 read('growth-refresh.css').includes('text-align:left')&&
 read('growth-refresh.css').includes('.banner h2::before')&&
 read('growth-refresh.css').includes('.banner::after')&&
 read('growth-refresh.css').includes('.growth-item:not(:last-child)::after')&&
 !read('growth-refresh.css').includes('.growth-item::before')&&
 html.includes('href="growth-refresh.css?v=4"')&&
 html.includes('<span class="growth-caption">Sprouts ready for delivery</span>')&&
 html.indexOf('class="growth-section"')<html.indexOf('class="benefits-section"')
);
check("Growth cards remain unchanged, with their former explanatory line in the banner",
 html.includes('<section class="growth-section" id="journey" aria-label="From seed to harvest: our growing stages">')&&
 !html.includes('id="journey-title"')&&
 !html.includes('class="growth-ornament"')&&
 !html.includes('class="growth-intro"')&&
 html.indexOf('class="growth-grid"')<html.indexOf('class="benefits-section"')&&
 html.includes('<span class="growth-caption">Sprouts ready for delivery</span>')&&
 read('growth-refresh.css').includes('padding:15px clamp(18px,3.25vw,55px) 59px')&&
 read('growth-refresh.css').includes('max-width:1100px;margin:27px auto 0')&&
 !read('growth-refresh.css').includes('.growth-ornament')
);
check("Story banner uses approved crisp photographic crop and two-level copy",
 fs.statSync(path.join(root,'assets/story-banner-sprouts.webp')).size>40000&&
 html.includes('id="story-title">From Seed to<br>Fresh Sprouts</h2>')&&
 html.includes('class="banner__copy"')&&
 html.includes('<p class="banner__lead">Pure, simple and natural.</p>')&&
 html.includes('<p class="banner__description">Tiny seeds become vibrant sprouts with their own natural mix of vitamins and minerals.</p>')&&
 !html.includes('Fresh seeds, water and gentle care.')&&
 !html.includes('In as little as six days, tiny seeds become vibrant sprouts')&&
 read('growth-refresh.css').includes('assets/story-banner-sprouts.webp')&&
 read('growth-refresh.css').includes('background:linear-gradient(90deg,')&&
 read('growth-refresh.css').includes('.banner::after')&&
 read('growth-refresh.css').includes('@media(max-width:600px)')
);
check("Four growth stages", (html.match(/class="growth-item"/g)||[]).length === 4);
const localAssetPaths = [...new Set([...html.matchAll(/(?:src|href)="(assets\/[^"]+)"/g)].map(m=>m[1]))];
check("Local images exist", localAssetPaths.every(src => fs.existsSync(path.join(root, src))));
check("Homepage photographs retain containers while refreshing broccoli sprouts",
  html.includes('src="assets/approved/seeds.webp"')&&
  html.includes('src="assets/approved/germination.webp"')&&
  html.includes('src="assets/growth-journey/growth-day-3-5.webp"')&&
  html.includes('src="assets/growth-journey/growth-day-6-plus.webp"')&&
  html.includes('src="assets/sprout-orbs/broccoli.webp"')&&
  html.includes('src="assets/approved/woman.webp"')&&
  html.includes('src="assets/approved/macro.webp"')&&
  html.includes('src="assets/approved/toast.webp"')&&
  html.includes('id="hero-photo" src="assets/approved/macro.webp"')&&
  !html.includes('src="assets/day0.svg"')&&
  !html.includes('src="assets/day1.svg"')&&
  !app.includes("approved/manifest.json")&&
  !app.includes("dataset.fallbackUsed"));
check("Main photo and gallery load without any opacity fade or banner rewrite",
  !css.includes("is-switching")&&
  !css.includes("transition:opacity")&&
  css.includes('url("assets/approved/macro.webp") right 45%/cover')&&
  !css.includes("--approved-banner-photo")&&
  !app.includes("style.setProperty")&&
  app.includes("image.onload")&&
  app.includes("requestId")&&
  !app.includes("requestAnimationFrame"));
check("Checkout and basket JavaScript parse", (() => { try { new vm.Script(app); new vm.Script(cartClient); new vm.Script(carouselClient); new vm.Script(paymentClient); return true; } catch { return false; } })());
check("Both product prices and delivery cost retained", [999,1699,230].every(n => paymentClient.includes(String(n))));
check("Seven day lead and Tue–Fri UK dates retained",
  checkoutWorker.includes("d.setUTCDate(d.getUTCDate()+7)")&&
  checkoutWorker.includes("[2,3,4,5]"));
check("Retains customer support WhatsApp but no WhatsApp ordering form",
  html.includes('href="https://wa.me/447386853514"')&&
  !html.includes('whatsapp-fallback')&&
  !html.includes('Recurring billing is available through the separate sandbox'));
check("CSS includes mobile and reduced-motion rules", css.includes("@media(max-width:520px)") && css.includes("prefers-reduced-motion"));
check("Approved composition sections present", ["site-hero","banner","growth-section","benefits-section"].every(section => html.includes('class="'+section)));

// New collection and research pages
const sprouts = read("sprouts.html");
const science = read("science.html");
const pagesCss = read("pages.css");
const pagesJs = read("pages.js");
const docs = {"index.html":html, "sprouts.html":sprouts, "science.html":science};
const idsFor = markup => new Set([...markup.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
check("New More Sprouts and Science pages render basic page structure", [sprouts,science].every(s => s.includes("<main>") && s.includes("</main>") && s.includes('href="pages.css"') && s.includes('src="pages.js"')));
for (const [name,markup] of Object.entries(docs)) {
  const list=[...markup.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  check(name + ": no duplicate IDs", list.length === new Set(list).size);
  check(name + ": local hash links resolve", [...markup.matchAll(/href="#([^"]+)"/g)].every(m => list.includes(m[1])));
}
const navMatches = markup => /href="sprouts\.html"[^>]*>More Sprouts<\/a><\/li>\s*<li><a href="science\.html"[^>]*>Science of Sprouts<\/a>/.test(markup);
check("New navigation tabs in requested order on all pages", Object.values(docs).every(navMatches));
check("All eight varieties appear on More Sprouts", (sprouts.match(/<article class="sprout-card"/g) || []).length === 8 && ["broccoli","radish","mung-bean","leek","mustard","fenugreek","alfalfa","green-pea"].every(id => sprouts.includes('id="'+id+'"')));
check("Redundant notes removed and the approved glowing hero replaces the jar",
 !sprouts.includes('Broccoli packs are available through our secure checkout.')&&
 !sprouts.includes('All varieties are subject to growing schedules')&&
 sprouts.includes('class="ms-orb-scene"')&&
 !sprouts.includes('Small seeds. Fresh beginnings.'));
check("All eight catalogue cards have accessible Learn more expansions and Add to Basket actions",
 (sprouts.match(/Ready to order online/g)||[]).length===8&&
 (sprouts.match(/class="sprout-card__add-button"/g)||[]).length===8&&
 (sprouts.match(/>Add to Basket<\/button>/g)||[]).length===8&&
 ["broccoli","radish","mung-bean","leek","mustard","fenugreek","alfalfa","green-pea"].every(slug=>
   sprouts.includes('data-cart-add-variety data-variety="'+slug+'"'))&&
 !sprouts.includes('sprout-card__visual-label')&&
 !sprouts.includes('data-cart-add-pack')&&
 !sprouts.includes('sprout-card__pack-button')&&
 !sprouts.includes("sprout-card__details")&&
 !sprouts.includes("sprout-card__link")&&
 cartClient.includes('document.querySelectorAll("[data-cart-add-variety]")')&&
 cartClient.includes('openCart({add:true,variety});')&&
 cartClient.includes('setStage("pack")'));
check("Each sprout card has an unchanged image, a quiet Learn more control and a small detail-view back arrow",
 (sprouts.match(/class="sprout-card__status"/g)||[]).length===8&&
 (sprouts.match(/class="sprout-card__swap"/g)||[]).length===8&&
 (sprouts.match(/class="sprout-card__panel sprout-card__panel--intro"/g)||[]).length===8&&
 (sprouts.match(/class="sprout-card__panel sprout-card__panel--details"/g)||[]).length===8&&
 (sprouts.match(/class="sprout-card__learn" data-sprout-learn/g)||[]).length===8&&
 (sprouts.match(/class="sprout-card__back" data-sprout-back/g)||[]).length===8&&
 (sprouts.match(/class="sprout-card__learn-wrap"/g)||[]).length===8&&
 (sprouts.split('<strong>Vitamins present</strong>').length===9)&&
 (sprouts.split('<strong>Minerals present</strong>').length===9)&&
 ['broccoli','radish','mung-bean','leek','mustard','fenugreek','alfalfa','green-pea'].every(slug=>{
   const part=sprouts.split('id="'+slug+'">')[1]?.split('</article>')[0]||'';
   return part.indexOf('class="sprout-card__status"')<part.indexOf('class="sprout-card__art"')&&
    part.indexOf('class="sprout-card__art"')<part.indexOf('class="sprout-card__body"')&&
    part.indexOf('class="sprout-card__body"')<part.indexOf('<h3>')&&
    part.indexOf('id="sprout-detail-'+slug+'"')<part.indexOf('data-cart-add-variety')&&
    part.indexOf('data-cart-add-variety')<part.indexOf('data-sprout-learn')&&
    part.includes('aria-expanded="false"')&&part.includes('aria-hidden="true" inert')&&
    part.indexOf('data-sprout-back')>part.indexOf('class="sprout-card__add-action"')&&
    part.indexOf('data-sprout-back')<part.indexOf('data-cart-add-variety')&&
    part.indexOf('data-sprout-back')>part.indexOf('data-sprout-panel="details"');
 })&&
 sprouts.includes('href="sprouts-details.css?v=8"')&&
 sprouts.includes('src="sprouts-details.js?v=3" defer')&&
 sprouts.includes('data-sprout-back')&&
 !sprouts.includes('sprout-card__learn-icon')&&
 !sprouts.includes('<details class="sprout-card__expand">')&&
 read("sprouts-details.css").includes('height:356px;min-height:356px')&&
 read("sprouts-details.css").includes('height:200px;min-height:200px')&&
 read("sprouts-details.css").includes('height:215px;min-height:215px')&&
 read("sprouts-details.css").includes('.sprout-card[data-detail-open="true"] .sprout-card__panel--details')&&
 read("sprouts-details.css").includes('.sprout-card__learn-wrap{')&&
 read("sprouts-details.css").includes('border-top:1px solid #e1eade')&&
 read("sprouts-details.css").includes('.sprout-card[data-detail-open="true"] .sprout-card__learn-wrap')&&
 read("sprouts-details.css").includes('.sprout-card[data-detail-open="true"] .sprout-card__back')&&
 read("sprouts-details.css").includes('.sprout-card__add-action{position:relative}')&&
 read("sprouts-details.css").includes('width:min(164px,calc(100% - 76px))')&&
 read("sprouts-details.css").includes('font-size:12px;padding-inline:6px')&&
 read("sprouts-details.css").includes('padding-bottom:15px')&&
 !sprouts.includes('<h3>Mung Bean Sprouts</h3>')&&
 !sprouts.includes('<h3>Green Pea Sprouts</h3>')&&
 ['Broccoli','Radish','Mung Bean','Leek','Mustard','Fenugreek','Alfalfa','Green Pea'].every(name=>sprouts.includes('<h3>'+name+'</h3>'))&&
 read("sprouts-details.css").includes('position:absolute;top:50%;left:0;z-index:2')&&
 !read("sprouts-details.css").includes("padding-right:34px")&&
 read("sprouts-details.css").includes('margin-bottom:8px')&&
 (sprouts.match(/class="sprout-card__sources"/g)||[]).length===8&&
 read("sprouts-details.css").includes('prefers-reduced-motion:reduce')&&
 read("sprouts-details.js").includes('back.addEventListener("click",()=>setOpen(false,true))')&&
 read("sprouts-details.js").includes('toggle.inert=open;')&&
 read("sprouts-details.js").includes('back.inert=!open;')&&
 read("sprouts-details.js").includes('intro.inert=open;')&&
 read("sprouts-details.js").includes('detail.inert=!open;')&&
 (()=>{try{new vm.Script(read("sprouts-details.js"));return true}catch{return false}})()&&
 !sprouts.includes('data-cart-add-pack'));

// Verify switching the fixed-height panel does not hide the purchase action.
{
 const script=read("sprouts-details.js");
 const handlers=new Map();
 function button(id){
   return {
     id,attrs:{},textContent:"Learn more",focused:false,
     setAttribute(k,v){this.attrs[k]=v},
     addEventListener(k,cb){handlers.set(this.id+":"+k,cb)},
     focus(){this.focused=true}
   };
 }
 const toggle=button("toggle"),back=button("back"),intro=button("intro"),detail=button("detail");
 back.inert=true;
 detail.inert=true;detail.scrollTop=7;
 const card={
   dataset:{},
   querySelector(selector){
     if(selector==="[data-sprout-learn]")return toggle;
     if(selector==="[data-sprout-back]")return back;
     if(selector==='[data-sprout-panel="intro"]')return intro;
     if(selector==='[data-sprout-panel="details"]')return detail;
     return null;
   }
 };
 const document={querySelectorAll:()=>[card]};
 vm.runInNewContext(script,{document});
 handlers.get("toggle:click")();
 check("Learn more slides in detail, hides itself and reveals the tiny back arrow",
  card.dataset.detailOpen==="true"&&
  toggle.textContent==="Learn more"&&
  toggle.inert===true&&back.inert===false&&back.focused===true&&
  toggle.attrs["aria-hidden"]==="true"&&back.attrs["aria-hidden"]==="false"&&
  toggle.attrs["aria-expanded"]==="true"&&
  intro.inert===true&&detail.inert===false&&
  intro.attrs["aria-hidden"]==="true"&&
  detail.attrs["aria-hidden"]==="false");
 handlers.get("back:click")();
 check("Back arrow restores summary, Learn more and detail scroll state",
  card.dataset.detailOpen==="false"&&
  toggle.textContent==="Learn more"&&
  toggle.inert===false&&back.inert===true&&toggle.focused===true&&
  toggle.attrs["aria-hidden"]==="false"&&back.attrs["aria-hidden"]==="true"&&
  toggle.attrs["aria-expanded"]==="false"&&
  intro.inert===false&&detail.inert===true&&
  intro.attrs["aria-hidden"]==="false"&&
  detail.attrs["aria-hidden"]==="true"&&
  detail.scrollTop===0);
}
check("Marketing-friendly nutrition cards and a variety-wide growing journey",
 (sprouts.match(/<strong>Vitamins present<\/strong>/g)||[]).length===8&&
 (sprouts.match(/<strong>Minerals present<\/strong>/g)||[]).length===8&&
 !sprouts.includes("have been measured")&&
 !sprouts.includes("composition records list")&&
 !sprouts.includes("huge amounts")&&
 html.includes('<span class="growth-caption">Seeds soaked in fresh water</span>')&&
 html.includes('<span class="growth-caption">Sprouts ready for delivery</span>')&&
 html.includes('aria-label="Our fresh sprout growing stages"')&&
 !html.includes('<span class="growth-caption">Broccoli seeds</span>')&&
 !html.includes('<span class="growth-caption">Fresh broccoli sprouts</span>'));
check("Eight distinct research-backed nutritional panels with source links and appropriate caveats",
 (sprouts.split('<strong>Plant compounds &amp; research</strong>').length===9)&&
 (sprouts.match(/class="sprout-card__extra sprout-card__extra--research"/g)||[]).length===8&&
 (sprouts.match(/class="sprout-card__sources"/g)||[]).length===8&&
 (sprouts.match(/target="_blank" rel="noopener noreferrer"/g)||[]).length>=16&&
 ["broccoli","radish","mung-bean","leek","mustard","fenugreek","alfalfa","green-pea"].every(slug=>{
  const part=sprouts.split('id="'+slug+'">')[1]?.split('</article>')[0]||'';
  return part.includes('<strong>Vitamins present</strong>')&&
   part.includes('<strong>Minerals present</strong>')&&
   part.includes('<strong>Plant compounds &amp; research</strong>')&&
   part.includes('class="sprout-card__sources"')&&
   part.includes('data-cart-add-variety data-variety="'+slug+'"');
 })&&
 sprouts.includes("not measured in MicroSprouts batches")&&
 sprouts.includes("not proof of disease prevention or treatment")&&
 !sprouts.includes("protect against cancers")&&
 read("sprouts-details.css").includes('.sprout-card__extra--research')&&
 read("sprouts-details.css").includes('.sprouts-research-note')&&
 read("sprouts-details.css").includes('overflow:clip')&&
 !read("sprouts-details.css").includes('overflow-y:auto'));
check("Three research articles link to verified originals", (science.match(/<article class="research-card"/g)||[]).length === 3 && ["https://pubmed.ncbi.nlm.nih.gov/9294217/","https://pmc.ncbi.nlm.nih.gov/articles/PMC5773831/","https://pubmed.ncbi.nlm.nih.gov/37650498/"].every(u => science.includes('href="'+u+'"')));
check("Two research links removed from homepage", !html.includes('>Read the original study</a>') && !html.includes('>Explore the nutritional research</a>'));
check("Benefit cards link to useful internal destinations", html.includes('href="science.html#top">Learn more</a>') && html.includes('href="sprouts.html#how-to-eat">How to add sprouts to your diet</a>') && idsFor(sprouts).has("how-to-eat"));
check("Research link opens the top of the science page", html.includes('href="science.html#top">Read about the research</a>') && idsFor(science).has("top"));
check("Cross-page internal links resolve", Object.values(docs).every(markup => [...markup.matchAll(/href="((?:index|sprouts|science)\.html)(?:#([^"]+))?"/g)].every(m => !!docs[m[1]] && (!m[2] || idsFor(docs[m[1]]).has(m[2])))));
check("All new locally hosted images exist", [sprouts,science].every(markup => [...markup.matchAll(/(?:src|href)="(assets\/[^"]+)"/g)].every(m => fs.existsSync(path.join(root,m[1])))));
check("New menu script parses", (()=>{try{new vm.Script(pagesJs);return true}catch{return false}})());
check("Interior pages include responsive navigation and compact mobile layouts", pagesCss.includes(".interior-head.menu-open .comp-nav-links") && pagesCss.includes("@media(max-width:520px)") && css.includes("Five-item navigation"));

// Checkout, recurring subscription offer and photo accessibility.
const paymentCheckout=read("checkout.html");
const catalog=read("stripe-catalog.js");
check("Homepage uses the new Single Pack name with Family Pack preserved",
  html.includes('>Single Pack</span>')&&html.includes('>Family Pack</span>')&&!html.includes('>Week Supply</span>'));
check("Hero opens on the third approved Broccoli close-up photograph",
  html.includes('id="hero-photo" src="assets/approved/macro.webp"')&&
  html.includes('data-gallery="macro" aria-label="View a close-up of broccoli sprouts" aria-pressed="true"'));
check("Wide pack photos fill unchanged gallery without side panels",
  css.includes(".gallery-main img.is-pack-photo{object-fit:cover;object-position:center}")&&
  css.includes(".gallery-main{height:302px")&&
  !css.includes(".gallery-main:has(img.is-pack-photo)")&&
  app.includes("hero.classList.toggle('is-pack-photo', isPackPhoto)"));
const singlePhoto=path.join(root,"assets/single-ornate-v3.webp");
const familyPhoto=path.join(root,"assets/family-ornate-v3.webp");
check("Original approved product photos remain available",
  fs.existsSync(singlePhoto)&&fs.existsSync(familyPhoto)&&
  fs.readFileSync(singlePhoto).toString("base64")!==fs.readFileSync(familyPhoto).toString("base64"));
const singleWide=read("assets/single-ornate-wide-v1.svg");
const familyWide=read("assets/family-ornate-wide-v1.svg");
check("New wide photos embed original product and tabletop backgrounds",
  singleWide.includes('viewBox="0 0 2400 768"')&&
  familyWide.includes('viewBox="0 0 2400 768"')&&
  (singleWide.match(/data:image\/webp;base64,/g)||[]).length===2&&
  (familyWide.match(/data:image\/webp;base64,/g)||[]).length===2&&
  singleWide!==familyWide);
check("Checkout pack photos fill the cards without side bars",
  read("checkout.css").includes(".checkout-pack-choice img{width:100%;height:158px;object-fit:cover")&&
  read("checkout.css").includes(".checkout-product img{width:96px;height:91px;object-fit:contain"));
check("Checkout displays expanded Single and Family photos",
  paymentCheckout.includes('src="assets/single-ornate-wide-v1.svg"')&&
  paymentCheckout.includes('src="assets/family-ornate-wide-v1.svg"')&&
  app.includes('assets/single-ornate-wide-v1.svg')&&app.includes('assets/family-ornate-wide-v1.svg')&&
  paymentClient.includes('assets/single-ornate-v3.webp')&&
  paymentClient.includes('assets/family-ornate-v3.webp'));
check("Checkout shows both interactive pack photos and visible subscription savings",
  ["data-pack-choice=\"200\"","data-pack-choice=\"500\"","subscription-savings-row","subscription-perk"].every(x=>paymentCheckout.includes(x)));
check("Recurring UI prices and complimentary delivery are reflected in the customer-facing calculator",
  [899,1549,230].every(x=>paymentClient.includes(String(x)))&&
  paymentClient.includes('method()==="delivery"&&!recurring?230:0'));
check("Stripe catalogue uses new v2 recurring prices, preserving v1 one-time prices",
  catalog.includes('?"v2":"v1"')&&catalog.includes('subscriptionAmount:899')&&catalog.includes('subscriptionAmount:1549'));

console.log("\nMicroSprouts static smoke tests passed: " + total);

check("More Sprouts hero uses the eight approved botanical glow spheres", 
 (sproutsDetails.match(/class="ms-orb-link"/g)||[]).length===8 &&
 sproutsDetails.includes('sprouts-orbs.css?v=9')&&sproutsDetails.includes('sprouts-orbs.js?v=4')&&
 read('sprouts-orbs.css').includes('prefers-reduced-motion:reduce')&&
 read('sprouts-orbs.js').includes('pointerenter')&&
 ['broccoli','radish','mung-bean','leek','mustard','fenugreek','alfalfa','green-pea']
 .every(name=>fs.existsSync(path.join(root,'assets','sprout-orbs',name+'.webp'))));

check("Orb artwork has no opaque secondary glass disk, and unnecessary counter is removed",
 !sproutsDetails.includes('ms-orb-eyebrow')&&
 !sproutsDetails.includes('Explore the collection')&&
 !read('sprouts-orbs.css').includes('backdrop-filter')&&
 read('sprouts-orbs.css').includes('background:transparent')&&
 read('sprouts-orbs.css').includes('.ms-orb-link::after{')&&
 (sproutsDetails.match(/class="ms-orb-surface"/g)||[]).length===8);
check("Animated orbs use bounded collision physics instead of CSS drift",
 read('sprouts-orbs.js').includes('requestAnimationFrame')&&
 read('sprouts-orbs.js').includes('const separate=elastic=>')&&
 read('sprouts-orbs.js').includes('const within=s=>')&&
 read('sprouts-orbs.js').includes('prefers-reduced-motion: reduce')&&
 !read('sprouts-orbs.css').includes('@keyframes ms-orb-drift'));

check("Water bubbles use one stable reflection layer without a target reticle",
 (sproutsDetails.match(/class="ms-orb-surface"/g)||[]).length===8&&
 read("sprouts-orbs.css").includes('url("assets/sprout-orbs/water-bubble.svg?v=2")')&&
 read("assets/sprout-orbs/water-bubble.svg").includes('<circle cx="256" cy="256" r="242"')&&
 !read("assets/sprout-orbs/water-bubble.svg").includes("<radialGradient")&&
 !read("sprouts-orbs.css").includes("backdrop-filter")&&
 !read("sprouts-orbs.css").includes("var(--orb-pointer-x)"));
check("Hover glows never meet the rectangular sphere viewport boundary",
 read("sprouts-orbs.css").includes("overflow:visible;background:transparent")&&
 read("sprouts-orbs.js").includes("s.r*1.12+32")&&
 read("sprouts-orbs.js").includes("s.r*1.12+36")&&
 read("sprouts-orbs.js").includes("const separate=elastic=>"));

check("All eight approved artworks appear on catalogue and in basket",
 ["broccoli","radish","mung-bean","leek","mustard","fenugreek","alfalfa","green-pea"].every(slug=>
  sprouts.includes("class=\"sprout-card__art\" role=\"img\"")&&sprouts.includes("background-image:url('assets/sprout-orbs/"+slug+".webp')")&&
  html.includes('src="assets/sprout-orbs/'+slug+'.webp"'))&&
 (html.match(/data-sprout-card="/g)||[]).length===8&&
 (html.match(/class="sprout-tile" href="sprouts.html#/g)||[]).length===8);
check("Animated hero uses non-image background art without hover target arrows",
 !sprouts.includes('<img class="ms-orb-art"')&&
 (sprouts.match(/<span class="ms-orb-art"/g)||[]).length===8&&
 read("sprouts-orbs.css").includes("cursor:default;-webkit-user-drag:none")&&
 !html.includes('class="sprout-orb__add"'));
check("All basket varieties have full-card selection, botanical images and safe deep links",
 (html.match(/class="basket-sprout-card__hit"/g)||[]).length===8&&
 (html.match(/data-sprout-add="/g)||[]).length===8&&
 html.includes('id="basket-add-variety"')&&
 cartClient.includes('params.get("add-sprout")')&&
 cartClient.includes("variety:item.variety")&&
 !html.includes("Ready to order</span>")&&
 !html.includes("Available by enquiry"));

check("All eight catalogue cards have matching colour spotlight effects", 
 (sprouts.match(/class="sprout-card" data-spotlight/g)||[]).length===8&&
 sprouts.includes('href="sprouts-spotlight.css?v=1"')&&
 sprouts.includes('src="sprouts-spotlight.js?v=1"')&&
 ["broccoli","radish","mung-bean","leek","mustard","fenugreek","alfalfa","green-pea"].every(slug=>
  read("sprouts-spotlight.css").includes("#"+slug+"{--spot-hue:"))&&
 read("sprouts-spotlight.css").includes("mask-composite:exclude")&&
 read("sprouts-spotlight.js").includes('card.addEventListener("pointermove"')&&
 read("sprouts-spotlight.css").includes("prefers-reduced-motion:reduce"));
check("Homepage and catalogue images never trigger native hover search arrows",
 (html.match(/class="sprout-orb__photo" aria-hidden/g)||[]).length===8&&
 (sprouts.match(/class="sprout-card__art" role="img"/g)||[]).length===8&&
 !sprouts.includes('<img class="sprout-card__art"')&&
 !html.includes('<img class="sprout-orb__photo"')&&
 read("sprouts-orbs.css").includes(".ms-orb-link::before,"));

check("Liquid glass bubbles have no hover target overlay",
 read("sprouts-orbs.css").includes(".ms-orb-link::before,")&&
 read("sprouts-orbs.css").includes("content:none!important;display:none!important")&&
 (sproutsDetails.match(/class="ms-orb-surface"/g)||[]).length===8&&
 (sproutsDetails.match(/class="ms-orb-link"/g)||[]).length===8);
check("Server validates all eight varieties and creates distinct Stripe names",
 read("worker.js").includes('const validVariety=slug=>')&&
 read("worker.js").includes('[product_data][name]')&&
 read("worker.js").includes('variety:item.variety===undefined?"broccoli":item.variety')&&
 read("worker.js").includes('variety==="broccoli"')&&
 !read("worker.js").includes('unit_amount]","0"'));

check("All bubble captions remain outside the sphere and collision physics is unchanged",
 read("sprouts-orbs.css").includes("overflow:visible;background:transparent")&&
 read("sprouts-orbs.css").includes("border:0;outline:none;background:none;box-shadow:none")&&
 read("sprouts-orbs.css").includes("bottom:-21px")&&
 read("sprouts-orbs.js").includes("const separate=elastic=>")&&
 !read("sprouts-orbs.css").includes("overflow:hidden")&&
 (sproutsDetails.match(/class="ms-orb-caption"/g)||[]).length===8);

check("All eight spheres share one Firefox-safe static SVG with no circular CSS seams",
  read("sprouts-orbs.css").includes('url("assets/sprout-orbs/water-bubble.svg?v=2")')&&
  (sproutsDetails.match(/class="ms-orb-surface"/g)||[]).length===8&&
  read("sprouts-orbs.css").includes("border:0;outline:none;background:none;box-shadow:none")&&
  !read("sprouts-orbs.js").includes("--orb-pointer-x")&&
  !read("sprouts-orbs.css").includes("inset 0 -")&&
  !read("assets/sprout-orbs/water-bubble.svg").includes("<radialGradient")&&
  read("sprouts-orbs.js").includes("const separate=elastic=>"));

check("Bubble SVG has no upper-left streaks and uses a fresh cached URL",
 !read("assets/sprout-orbs/water-bubble.svg").includes('d="M79 153')&&
 !read("assets/sprout-orbs/water-bubble.svg").includes('d="M78 165')&&
 read("assets/sprout-orbs/water-bubble.svg").includes('cx="256" cy="256" r="242"')&&
 read("sprouts-orbs.css").includes('water-bubble.svg?v=2')&&
 sproutsDetails.includes('sprouts-orbs.css?v=9'));

const basketShell=read("basket-shell.js");
const basketSharedCSS=read("basket-crosspage.css");
const embeddedStart=basketShell.indexOf("const markup = `");
const embeddedEnd=basketShell.lastIndexOf("`;");
const savedShell=embeddedStart>=0&&embeddedEnd>embeddedStart?
 basketShell.slice(embeddedStart+"const markup = `".length,embeddedEnd).trim():"";
const homepageStart=html.indexOf('  <div id="cart-overlay" class="cart-overlay" hidden>');
const homepageEnd=html.indexOf('<footer class="footer">',homepageStart);
const homepageShell=homepageStart>=0&&homepageEnd>homepageStart?
 html.slice(homepageStart,homepageEnd).trim():"";
check("All three main pages have a nav basket with the same full shopping drawer",
 [html,sprouts,science].every(doc=>doc.includes('id="open-cart"')&&doc.includes('id="nav-cart-count"'))&&
 [sprouts,science].every(doc=>doc.includes('src="basket-shell.js?v=5"')&&
 doc.includes('src="cart-preview.js?v=20"')&&doc.includes('href="basket-flow.css?v=14"')&&
 doc.includes('href="basket-crosspage.css?v=4"'))&&
 savedShell&&homepageShell&&savedShell===homepageShell&&
 !sprouts.includes('id="cart-overlay"')&&!science.includes('id="cart-overlay"')&&
 basketShell.indexOf('insertAdjacentHTML("beforeend",markup)')!==-1);
check("Pages share pack and basket persistence safely",
 cartClient.includes('microsprouts-basket-entries-v3')&&
 cartClient.includes('sessionStorage.setItem(storeKey')&&
 cartClient.includes('sessionStorage.getItem(storeKey')&&
 cartClient.includes('openCart({add:true,variety});')&&
 basketSharedCSS.includes('.comp-nav .nav-cart')&&
 basketSharedCSS.includes('right:20px')&&
 !basketSharedCSS.includes('.comp-nav nav{margin-right')&&
 !basketSharedCSS.includes('.comp-nav-links')&&
 read("basket-shell.js").includes('id="basket-current-photo"'));

check("Collection has a centered single action and preserves responsive navigation",
 basketSharedCSS.includes('.sprout-card__add-action{display:flex;justify-content:center;align-items:center}')&&
 basketSharedCSS.includes('width:min(100%,222px)')&&
 !basketSharedCSS.includes('margin-right:69px')&&
 !basketSharedCSS.includes('.menu-btn')&&
 [html,sprouts,science].every(doc=>doc.includes('basket-crosspage.css?v=4')));

check("Homepage Benefits aligns with Broccoli heading on wide desktops while cart moves independently",
 basketSharedCSS.includes("left:calc(61.867704% + 6.9px)")&&
 basketSharedCSS.includes("@media(min-width:1536px)")&&
 basketSharedCSS.includes(".site-hero .comp-nav nav")&&
 basketSharedCSS.includes("right:calc(751px - 50vw)")&&
 basketSharedCSS.includes("@media(min-width:1460px)")&&
 !basketSharedCSS.includes(".comp-nav-links{")&&
 !basketSharedCSS.includes(".comp-nav{padding")&&
 !basketSharedCSS.includes("letter-spacing:")&&
 [html,sprouts,science].every(markup=>markup.includes('href="basket-crosspage.css?v=4"')));

check("Basket drawer header matches dark navigation and carousel docks above Due today",
 flowCss.includes('.basket-flow .cart-overlay__top{')&&
 flowCss.includes('background:#042b12;color:#f7f8ef')&&
 flowCss.includes('min-height:63px')&&
 html.includes('id="basket-picker-home"')&&html.includes('id="basket-picker-dock"')&&
 html.indexOf('id="basket-picker-dock"')<html.indexOf('class="basket-flow__footer"')&&
 html.includes('aria-roledescription="carousel"')&&
 !html.includes('basket-sprout-prev')&&!html.includes('basket-sprout-next')&&
 !html.includes('basket-sprout-progress')&&
 !html.includes('Discover all eight varieties')&&
 (html.match(/class="basket-sprout-card__hit"/g)||[]).length===8&&
 (html.match(/class="basket-sprout-card__description"/g)||[]).length===8&&
 !html.includes('basket-sprout-card__availability')&&
 !html.includes('basket-sprout-card__number')&&
 !html.includes('basket-sprout-card__action')&&
 cartClient.includes('pickerDock.append(sproutPicker)')&&
 cartClient.includes('sproutTrack.addEventListener("pointerdown"')&&
 cartClient.includes('sproutTrack.addEventListener("pointermove"')&&
 cartClient.includes('suppressClick=true'));

check("Basket header uses brand wordmark typography without duplicate MicroSprouts text",
 html.includes('id="basket-title" class="serif basket-drawer-title">Your basket</h2>')&&
 !html.includes('class="cart-overlay__brand"')&&
 !read("basket-shell.js").includes('class="cart-overlay__brand"')&&
 flowCss.includes('font-family:Georgia,"Times New Roman",serif;')&&
 flowCss.includes('font-size:34px;font-weight:bold;letter-spacing:-.032em;'));
check("Carousel says Select Your Favorite and fades both horizontal edges",
 html.includes('>Add Your Favorite</span>')&&
 !html.includes('EXPLORE THE COLLECTION')&&
 !html.includes('Drag or swipe')&&
 !read("basket-shell.js").includes('Drag or swipe')&&
 !read("basket-shell.js").includes('EXPLORE THE COLLECTION')&&
 flowCss.includes('-webkit-mask-image:linear-gradient(to right,')&&
 flowCss.includes('mask-image:linear-gradient(to right,')&&
 flowCss.includes('#000 calc(100% - 24px),transparent 100%')&&
 (html.match(/class="basket-sprout-card__hit"/g)||[]).length===8&&
 [html,sprouts,science].every(s=>s.includes('basket-flow.css?v=14')));

check("An eleventh pack offers an elegant WhatsApp bulk-enquiry popup on every page",
 ["index.html","sprouts.html","science.html"].every(file=>
   read(file).includes('basket-flow.css?v=14')&&read(file).includes('cart-preview.js?v=20'))&&
 [sprouts,science].every(file=>file.includes('basket-shell.js?v=5'))&&
 html.includes('id="basket-bulk-overlay" hidden')&&
 html.includes('id="basket-bulk-title">Planning a larger order?')&&
 html.includes('personal bulk discount</strong>')&&
 html.includes('best collection or delivery option for you')&&
 html.includes('id="basket-bulk-whatsapp" href="https://wa.me/447386853514"')&&
 html.includes('target="_blank" rel="noopener noreferrer"')&&
 html.includes('id="basket-bulk-close"')&&
 html.includes('data-bulk-close')&&
 flowCss.includes('.basket-bulk-overlay{')&&
 flowCss.includes('.basket-bulk-card__whatsapp{')&&
 cartClient.includes('function showBulkOrder(extraVariety)')&&
 cartClient.includes('encodeURIComponent(message)')&&
 cartClient.includes('if(state.entries.length>=maxOnlinePacks){')&&
 cartClient.includes('showBulkOrder(button.dataset.sproutAdd)')&&
 !cartClient.includes('Your basket can contain up to 10 sprout packs.')&&
 read("basket-shell.js").includes('id="basket-bulk-overlay"'));

check("Carousel hides at ten packs, restores after removal, and bulk pop-up has no star",
 html.includes('>Add Your Favorite</span>')&&
 !html.includes('SELECT YOUR FAVORITE')&&
 !html.includes('class="basket-bulk-card__icon"')&&
 !read("basket-shell.js").includes('class="basket-bulk-card__icon"')&&
 !flowCss.includes('.basket-bulk-card__icon{')&&
 cartClient.includes('const docked=()=>sproutPicker.parentElement===pickerDock;')&&
 cartClient.includes('const atCapacity=state.entries.length>=maxOnlinePacks;')&&
 cartClient.includes('pickerDock.hidden=atCapacity;')&&
 cartClient.includes('sproutPicker.hidden=atCapacity;')&&
 flowCss.includes('.basket-flow__carousel-dock.is-at-capacity{display:none!important}'));

check("Four approved separate growth photographs and new card layout are present",
 ['day-0','day-1-2','day-3-5','day-6-plus'].every(stage=>{
   const file=fs.readFileSync(path.join(root,'assets/growth-journey/growth-'+stage+'.webp'));
   return file.length>100000&&file.toString('ascii',0,4)==='RIFF'&&file.toString('ascii',8,12)==='WEBP'&&
     html.includes('src="assets/growth-journey/growth-'+stage+'.webp"');
 })&&
 html.includes('alt="Delicate green broccoli sprouts and fine white stems growing inside a clear glass jar"')&&
 html.includes('alt="Two people exchanging a clear container filled with freshly harvested broccoli sprouts"')&&
 html.includes('href="growth-refresh.css?v=4"')&&
 !html.includes('class="growth-ornament"')&&
 read('growth-refresh.css').includes('.growth-item:not(:last-child)::after')&&
 read('growth-refresh.css').includes('.banner::after')&&
 read('growth-refresh.css').includes('@media(max-width:600px)')&&
 html.indexOf('class="growth-section"')<html.indexOf('class="benefits-section"')&&
 !html.includes('src="assets/approved/day6-broccoli-2026.webp"')&&
 !html.includes('src="assets/approved/day3-5-broccoli-2026.webp"'));

check("Checkout, catalogue and restored baskets keep the picker docked unless full",
 cartClient.includes('if(entry&&!docked())dockSproutPicker();')&&
 cartClient.includes('if(isEmpty&&docked())resetSproutPicker();')&&
 cartClient.includes('const atCapacity=state.entries.length>=maxOnlinePacks;')&&
 [html,sprouts,science].every(page=>page.includes('cart-preview.js?v=20'))&&
 html.includes('href="comp.css?v=sprout-gallery-4"')&&
 html.includes('href="science.html#top">Learn more</a>')&&
 html.includes('href="science.html#top">Read about the research</a>'));

check("All customer-facing pages load the isolated mobile-only stylesheet",
 ["index.html","sprouts.html","science.html","checkout.html","checkout-success.html","manage-subscription.html"].every(file=>
  read(file).includes('href="mobile-finish.css?v=2" media="(max-width: 900px)"')));
const mobileCss=read("mobile-finish.css");
check("Mobile layout preserves the approved desktop and removes clipped detail panels",
 mobileCss.includes("@media(max-width:900px)")&&
 mobileCss.includes(".sprout-card__panel--details{display:none}")&&
 mobileCss.includes(".sprout-card[data-detail-open=\"true\"] .sprout-card__panel--details{display:flex")&&
 mobileCss.includes("font-size:16px;min-height:44px")&&
 mobileCss.includes("height:100dvh")&&mobileCss.includes("position:sticky;bottom:0")&&
 mobileCss.includes("overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain"));
check("Mobile menu supports dismissal and resize without changing checkout",
 ["index.html","sprouts.html","science.html"].every(file=>read(file).includes('src="mobile-menu.js?v=1"'))&&
 read("mobile-menu.js").includes('matchMedia("(max-width: 900px)")')&&
 (()=>{try{new vm.Script(read("mobile-menu.js"));return true}catch{return false}})());

check("Mobile date tiles show weekday and day number without repeating the month",
 mobileCss.includes(".basket-flow__calendar-day .basket-flow__date-month{display:none}")&&
 mobileCss.includes(".basket-flow__calendar-day .basket-flow__date-weekday{text-transform:uppercase}"));
