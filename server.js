import express from "express";
import cors from "cors";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const root = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 10000;
app.use(cors());
app.use(express.json({limit:"50kb"}));
app.use(express.static(path.join(root,"public")));

const examples = [
 {id:"demo-1",title:"Seeking a sustainable packaging manufacturer",country:"United Arab Emirates",industry:"Manufacturing",summary:"Looking for a business supplier of recyclable packaging. Example listing only.",type:"DEMO"},
 {id:"demo-2",title:"Searching for food distribution partners",country:"United States",industry:"Food & Agriculture",summary:"Exploring wholesale distribution partnerships. Example listing only.",type:"DEMO"},
 {id:"demo-3",title:"Need a cross-border logistics partner",country:"Germany",industry:"Logistics",summary:"Interested in connecting with experienced freight businesses. Example listing only.",type:"DEMO"}
];

app.get("/api/health",(_req,res)=>res.json({ok:true,mode:"starter-demo"}));
app.get("/api/requirements",(_req,res)=>res.json({requirements:examples,demo:true}));
app.post("/api/requirements",(req,res)=>{
 const {title,country,industry,summary,email}=req.body||{};
 if(![title,country,industry,summary,email].every(v=>typeof v==="string"&&v.trim()))
   return res.status(400).json({error:"Please complete every required field."});
 if(title.length>140||summary.length>1200||email.length>254)
   return res.status(400).json({error:"One or more fields are too long."});
 // This fresh starter intentionally does not pretend to store real submissions.
 // Add a protected database-backed review workflow before public launch.
 return res.status(503).json({error:"The website is in demo mode. Secure submission storage and admin review must be configured before accepting real business requests."});
});
app.listen(PORT,()=>console.log(`GLOBAL LINK NEW running on ${PORT}`));
