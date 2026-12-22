import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.js";
test("auth, CORS, upload, saved reward CRUD and workflow dispatch",async()=>{
 const store=new Map();
 const kv={async put(k,v){store.set(k,v)},async get(k,opt){const v=store.get(k);if(v==null)return null;return opt?.type==="json"?JSON.parse(v):opt?.type==="arrayBuffer"?v.buffer.slice(v.byteOffset,v.byteOffset+v.byteLength):v},async list({prefix}){return{keys:[...store.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name})),list_complete:true}},async delete(k){store.delete(k)}};
 const env={REWARDS:kv,CAREGIVER_KEY:"test-access",FRONTEND_ORIGIN:"https://example.github.io",GITHUB_TOKEN:"test-only",GITHUB_OWNER:"owner",GITHUB_REPO:"timer",GITHUB_WORKFLOW:"reward-timer.yml",GITHUB_REF:"main"};
 async function req(path,method="GET",body,headers={}){return worker.fetch(new Request("https://backend.example"+path,{method,headers:{Origin:env.FRONTEND_ORIGIN,Authorization:"Bearer test-access","Content-Type":"application/json",...headers},body:body===undefined?undefined:JSON.stringify(body)}),env)}
 assert.equal((await req("/rewards","GET",undefined,{Authorization:"Bearer wrong"})).status,401);
 assert.equal((await req("/rewards","GET",undefined,{Origin:"https://evil.example"})).status,403);
 assert.equal((await req("/rewards","OPTIONS")).status,204);
 const original={id:"reward-123",reward:"Ice cream",cue:"Gentle hands",minutes:30,photo:"data:image/jpeg;base64,/9j/2Q=="};
 const savedResponse=await req("/rewards/reward-123","PUT",original);assert.equal(savedResponse.status,200);const {reward}=await savedResponse.json();assert.match(reward.photo,/^https:\/\/backend.example\/photo\//);
 const imageResponse=await worker.fetch(new Request(reward.photo),env);assert.equal(imageResponse.status,200);assert.equal(imageResponse.headers.get("Content-Type"),"image/jpeg");
 const list=await(await req("/rewards")).json();assert.equal(list.rewards[0].reward,"Ice cream");
 const edited=await(await req("/rewards/reward-123","PUT",{...reward,reward:"Pizza",minutes:45})).json();assert.equal(edited.reward.reward,"Pizza");
 const originalFetch=globalThis.fetch;let called=false;globalThis.fetch=async(url,opts)=>{called=true;assert.match(url,/owner\/timer\/actions\/workflows\/reward-timer.yml\/dispatches/);assert.deepEqual(JSON.parse(opts.body),{ref:"main",inputs:{reward:"Pizza",cue:"Gentle hands",duration:"45",image_url:reward.photo}});return new Response(null,{status:204})};
 try{assert.equal((await req("/start","POST",{reward:edited.reward,minutes:45})).status,202);assert.equal(called,true);assert.equal((await req("/start","POST",{reward:edited.reward,minutes:999})).status,400)}finally{globalThis.fetch=originalFetch}
 assert.equal((await req("/rewards/reward-123","DELETE")).status,200);assert.deepEqual((await(await req("/rewards")).json()).rewards,[]);
});
