const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const classInfo = [
  {name:"Early blight", kind:"FUNGAL DISEASE", icon:"◉", summary:"A common fungal disease often associated with target-like brown lesions, sometimes surrounded by yellowing tissue. It can affect older foliage first.", note:"Model-supported class. Similar leaf symptoms can have other causes; confirm with a plant-health professional."},
  {name:"Late blight", kind:"WATER-MOULD DISEASE", icon:"✳", summary:"A serious disease that can develop rapidly in favorable cool, wet conditions. Leaf symptoms may include irregular dark, water-soaked-looking areas.", note:"Model-supported class. A model result is a screening estimate, not laboratory confirmation."},
  {name:"Healthy leaf", kind:"HEALTH STATUS CLASS", icon:"✦", summary:"The model considers the uploaded leaf most similar to its healthy tomato training examples.", note:"A healthy prediction does not rule out pests, nutrient issues, fruit disease or early symptoms outside the model's training scope."}
];
const varieties = [
  {name:"Cherry",type:"fresh",tag:"SMALL-FRUIT",emoji:"🍅",desc:"Small, sweet fruits commonly used in salads, snacks and roasting. Often grown in clusters."},
  {name:"Roma / Plum",type:"cooking",tag:"PASTE & SAUCE",emoji:"🍅",desc:"Fleshy, elongated fruits with relatively low seed gel, popular for sauces, paste and cooking."},
  {name:"Beefsteak",type:"fresh",tag:"LARGE-FRUIT",emoji:"🍅",desc:"Large, juicy fruits suited to slicing, sandwiches and fresh serving."},
  {name:"Grape",type:"fresh",tag:"SNACKING",emoji:"🍅",desc:"Small oblong fruits with a firm bite, often used in salads and lunch boxes."},
  {name:"Heirloom",type:"fresh",tag:"OPEN-POLLINATED",emoji:"🍅",desc:"A broad group of traditional varieties with diverse shapes, colors, flavors and growing traits."},
  {name:"Campari",type:"fresh",tag:"COCKTAIL",emoji:"🍅",desc:"Medium-small, round tomatoes known for a sweet flavor and juicy texture."},
  {name:"Greenhouse hybrid",type:"cooking",tag:"PROTECTED CULTURE",emoji:"🍅",desc:"A broad category of hybrids selected for protected cultivation, uniformity or production traits."},
  {name:"Determinate / Bush",type:"cooking",tag:"GROWTH HABIT",emoji:"🌱",desc:"A compact growth habit rather than a fruit type; plants tend to set much of their crop over a shorter period."}
];
let activeFilter = "all";
let selectedFile = null;

function go(page){
  $$(".page").forEach(p=>p.classList.toggle("active",p.id===`page-${page}`));
  $$(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
  const labels={overview:"Overview",scanner:"AI leaf scanner",varieties:"Tomato varieties",diseases:"Disease library",history:"Scan history"};
  $("#crumb-current").textContent=labels[page]||"Overview";
  if(page==="history") loadHistory();
  window.scrollTo({top:0,behavior:"smooth"});
}
$$("[data-page]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.page)));
$$("[data-go]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.go)));

function renderVarieties(){
  const q=$("#variety-search").value.toLowerCase();
  const shown=varieties.filter(v=>(activeFilter==="all"||v.type===activeFilter)&&(v.name+" "+v.desc+" "+v.tag).toLowerCase().includes(q));
  $("#variety-grid").innerHTML=shown.map(v=>`<article class="variety-card"><div class="variety-visual"><small>${v.tag}</small><span class="tomato-emoji">${v.emoji}</span></div><div class="variety-body"><h3>${v.name}</h3><p>${v.desc}</p><span class="variety-tag">${v.type==="fresh"?"FRESH EATING":"COOKING / CULTIVATION"}</span></div></article>`).join("")||'<div class="empty-state">No matching varieties.</div>';
}
$("#variety-search").addEventListener("input",renderVarieties);
$$(".filter").forEach(b=>b.addEventListener("click",()=>{activeFilter=b.dataset.filter;$$(".filter").forEach(x=>x.classList.toggle("active",x===b));renderVarieties()}));
$("#disease-grid").innerHTML=classInfo.map(d=>`<article class="disease-card"><div class="disease-icon">${d.icon}</div><div class="disease-kind">${d.kind}</div><h3>${d.name}</h3><p>${d.summary}</p><div class="scope">${d.note}</div></article>`).join("");
renderVarieties();

const input=$("#leaf-image"), zone=$("#upload-zone"), preview=$("#image-preview"), placeholder=$("#upload-placeholder");
function showFile(file){
  if(!file)return;
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)){showError("Please choose a JPG, PNG or WEBP image.");return}
  if(file.size>8*1024*1024){showError("Image exceeds the 8 MB limit.");return}
  selectedFile=file;$("#form-error").textContent="";
  preview.src=URL.createObjectURL(file);preview.hidden=false;placeholder.hidden=true;$("#preview-change").hidden=false;
}
input.addEventListener("change",e=>showFile(e.target.files[0]));
zone.addEventListener("dragover",e=>{e.preventDefault();zone.classList.add("dragover")});
zone.addEventListener("dragleave",()=>zone.classList.remove("dragover"));
zone.addEventListener("drop",e=>{e.preventDefault();zone.classList.remove("dragover");showFile(e.dataTransfer.files[0])});
function showError(msg){$("#form-error").textContent=msg}
function toast(msg){const t=$("#toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2600)}
$("#scan-form").addEventListener("submit",async e=>{
  e.preventDefault();if(!selectedFile){showError("Add a leaf image before starting the scan.");return}
  const btn=$("#scan-button");btn.disabled=true;btn.innerHTML="Analyzing image <span>◌</span>";showError("");
  const data=new FormData();data.append("leaf_image",selectedFile);data.append("variety",$("#variety-select").value);
  try{
    const res=await fetch("/api/predict",{method:"POST",body:data});const result=await res.json();
    if(!res.ok)throw new Error(result.error||"Prediction could not be completed.");
    $("#result-empty").hidden=true;$("#result-content").hidden=false;
    $("#result-label").textContent=result.prediction;$("#result-confidence").textContent=result.confidence.toFixed(1)+"%";
    $("#result-image").src=result.image_url;$("#result-disclaimer").textContent=result.disclaimer;
    $("#low-confidence").hidden=!result.low_confidence;
    $("#probability-list").innerHTML=result.alternatives.map(p=>`<div class="prob-row"><div class="prob-label"><span>${p.label}</span><span>${p.confidence.toFixed(1)}%</span></div><div class="prob-track"><div class="prob-fill" style="width:${p.confidence}%"></div></div></div>`).join("");
    $("#metric-scans").textContent=Number($("#metric-scans").textContent||0)+1;
    toast("Leaf analysis completed");loadHistory();
  }catch(err){showError(err.message)}
  finally{btn.disabled=false;btn.innerHTML='Analyze leaf <span>↗</span>'}
});
$("#new-scan").addEventListener("click",()=>{
  selectedFile=null;input.value="";preview.hidden=true;preview.src="";placeholder.hidden=false;$("#preview-change").hidden=true;
  $("#result-content").hidden=true;$("#result-empty").hidden=false;$("#form-error").textContent="";
});
async function loadHistory(){
  const target=$("#history-list");target.innerHTML='<div class="empty-state"><span>◌</span><b>Loading history...</b></div>';
  try{
    const res=await fetch("/api/history");const rows=await res.json();
    if(!rows.length){target.innerHTML='<div class="empty-state"><span>↗</span><b>No scans recorded</b><small>Completed scans will be listed here.</small></div>';return}
    target.innerHTML=rows.map(r=>`<div class="history-row"><img class="history-thumb" src="${r.image_url}" alt=""><div class="history-meta"><b>${r.prediction}</b><small>${r.created_at} · ${r.variety||"Variety not specified"}</small></div><div class="history-result">${r.filename.slice(0,16)}…</div><div class="history-confidence">${r.confidence.toFixed(1)}%</div><button class="delete-scan" title="Delete scan" data-delete="${r.id}">×</button></div>`).join("");
    $$("[data-delete]",target).forEach(b=>b.addEventListener("click",()=>deleteScan(b.dataset.delete)));
  }catch(e){target.innerHTML='<div class="empty-state">Could not load scan history.</div>'}
}
async function deleteScan(id){if(!confirm("Delete this scan from local history?"))return;const r=await fetch(`/api/history/${id}`,{method:"DELETE"});if(r.ok){toast("Scan deleted");loadHistory();$("#metric-scans").textContent=Math.max(0,Number($("#metric-scans").textContent)-1)}}
$("#refresh-history").addEventListener("click",loadHistory);
