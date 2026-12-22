const examples=[
{title:"Seeking a sustainable packaging manufacturer",country:"United Arab Emirates",industry:"Manufacturing",summary:"Looking for a business supplier of recyclable packaging. Example listing only."},
{title:"Searching for food distribution partners",country:"United States",industry:"Food & Agriculture",summary:"Exploring wholesale distribution partnerships. Example listing only."},
{title:"Need a cross-border logistics partner",country:"Germany",industry:"Logistics",summary:"Interested in connecting with experienced freight businesses. Example listing only."}
];
const cards=document.getElementById("cards"),q=document.getElementById("q"),industry=document.getElementById("industry");
function esc(v){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function render(){const term=q.value.toLowerCase();const rows=examples.filter(x=>(!term||[x.title,x.country,x.industry,x.summary].join(" ").toLowerCase().includes(term))&&(!industry.value||industry.value===x.industry));cards.innerHTML=rows.length?rows.map(x=>`<article class="request"><span class="tag">DEMO EXAMPLE</span><h3>${esc(x.title)}</h3><div class="meta">${esc(x.country)} · ${esc(x.industry)}</div><p>${esc(x.summary)}</p></article>`).join(""):"<article class='request'><h3>No examples found</h3><p>Try another search.</p></article>";}
q.addEventListener("input",render);industry.addEventListener("change",render);render();
document.getElementById("postForm").addEventListener("submit",async e=>{e.preventDefault();const status=document.getElementById("status");try{const r=await fetch("/api/requirements",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(Object.fromEntries(new FormData(e.currentTarget)))});const d=await r.json();status.textContent=d.error||d.message||"Please try again.";}catch{status.textContent="Could not reach the server. Please try again later.";}});
