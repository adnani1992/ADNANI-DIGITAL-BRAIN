function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}})}
async function readBody(request,max=60000){const raw=await request.text();if(raw.length>max)throw new Error("محتوا بیش از حد مجاز است.");return JSON.parse(raw||"{}")}
function safeText(value,max){return typeof value==="string"?value.trim().slice(0,max):""}
async function readLimitedText(response,maxBytes){
 const reader=response.body?.getReader();if(!reader)return "";
 const chunks=[];let total=0;
 try{
  while(total<maxBytes){
   const {done,value}=await reader.read();if(done)break;
   const take=value.subarray(0,Math.max(0,maxBytes-total));
   if(take.byteLength){chunks.push(take);total+=take.byteLength}
   if(total>=maxBytes){await reader.cancel();break}
  }
 }finally{reader.releaseLock()}
 const bytes=new Uint8Array(total);let offset=0;
 for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength}
 return new TextDecoder().decode(bytes);
}
function decodeHtml(value){return value.replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#x27;|&#39;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n)))}
export async function handleExtensions(request,env,user,userId,db){
 const url=new URL(request.url),path=url.pathname,method=request.method;
 if(path==="/api/search"&&method==="GET"){
  const q=safeText(url.searchParams.get("q"),160);
  if(q.length<2)return json({error:"عبارت جستجو باید دست‌کم ۲ نویسه باشد."},400);
  try{
   const response=await fetch("https://html.duckduckgo.com/html/?q="+encodeURIComponent(q),{headers:{"user-agent":"Mozilla/5.0 (compatible; AdnaniDigitalBrain/1.0)","accept":"text/html"},signal:AbortSignal.timeout(10000)});
   if(!response.ok)return json({error:"موتور جستجو پاسخ نداد. کمی بعد دوباره تلاش کنید."},502);
   const html=await readLimitedText(response,900000),results=[],pattern=/<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?(?:<a[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/a>|<td[^>]*class="result-snippet"[^>]*>([\s\S]*?)<\/td>)/g;
   let match;while((match=pattern.exec(html))&&results.length<8){let href=decodeHtml(match[1]),title=decodeHtml(match[2].replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim()),snippet=decodeHtml((match[3]||match[4]||"").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim());try{const u=new URL(href,"https://html.duckduckgo.com");if((u.hostname==="duckduckgo.com"||u.hostname.endsWith(".duckduckgo.com"))&&u.searchParams.has("uddg"))href=decodeURIComponent(u.searchParams.get("uddg"));const parsed=new URL(href);if(!["http:","https:"].includes(parsed.protocol)||!title)continue;results.push({title,url:parsed.href,snippet})}catch{}}
   return json({query:q,provider:"DuckDuckGo HTML",results,notice:"نتایج زنده وب هستند؛ اعتبار و تاریخ هر منبع را پیش از استناد بررسی کنید."});
  }catch{return json({error:"جستجوی وب در دسترس نیست یا زمان پاسخ تمام شد."},502)}
 }
 if(path==="/api/documents"&&method==="GET"){
  const rows=await db.prepare("SELECT id,name,mime_type,content_length,created_at FROM documents WHERE user_id=? ORDER BY created_at DESC LIMIT 50").bind(userId).all();
  return json({documents:rows.results||[]});
 }
 if(path==="/api/documents"&&method==="POST"){
  let body;try{body=await readBody(request,120000)}catch(e){return json({error:e.message||"درخواست نامعتبر است."},400)}
  const name=safeText(body.name,120),content=typeof body.content==="string"?body.content:"",mime=safeText(body.mimeType,80)||"text/plain";
  if(!name||!content.trim())return json({error:"نام و متن سند الزامی است."},400);
  if(content.length>50000)return json({error:"حجم متن سند از ۵۰ هزار نویسه بیشتر است."},413);
  if(!/^(text\/(plain|markdown|csv|xml)|application\/(json|xml))$/i.test(mime))return json({error:"فعلاً فقط متن، Markdown، CSV، JSON و XML پشتیبانی می‌شوند. PDF و Word هنوز پردازش نمی‌شوند."},415);
  const count=await db.prepare("SELECT COUNT(*) AS n FROM documents WHERE user_id=?").bind(userId).first();
  if(Number(count?.n||0)>=50)return json({error:"حداکثر ۵۰ سند برای هر حساب مجاز است. ابتدا یک سند قدیمی را حذف کنید."},429);
  const docId=crypto.randomUUID();
  await db.prepare("INSERT INTO documents(id,user_id,name,mime_type,content,content_length) VALUES(?,?,?,?,?,?)").bind(docId,userId,name,mime,content,content.length).run();
  return json({id:docId,saved:true},201);
 }
 const docMatch=path.match(/^\/api\/documents\/([0-9a-f-]{36})$/i);
 if(docMatch&&method==="GET"){
  const row=await db.prepare("SELECT id,name,mime_type,content,content_length,created_at FROM documents WHERE id=? AND user_id=?").bind(docMatch[1],userId).first();
  return row?json({document:row}):json({error:"سند پیدا نشد."},404);
 }
 if(docMatch&&method==="DELETE"){
  await db.prepare("DELETE FROM documents WHERE id=? AND user_id=?").bind(docMatch[1],userId).run();
  return json({deleted:true});
 }
 if(path==="/api/tasks"&&method==="GET"){
  const rows=await db.prepare("SELECT id,type,status,input_json,result_json,error,created_at,updated_at FROM tasks WHERE user_id=? ORDER BY updated_at DESC LIMIT 100").bind(userId).all();
  return json({tasks:(rows.results||[]).map(row=>({...row,details:(()=>{try{return JSON.parse(row.input_json||"{}")}catch{return {}}})()}))});
 }
 if(path==="/api/tasks"&&method==="POST"){
  let body;try{body=await readBody(request,12000)}catch(e){return json({error:e.message||"درخواست نامعتبر است."},400)}
  const title=safeText(body.title,160),description=safeText(body.description,3000),dueAt=safeText(body.dueAt,40);
  if(!title)return json({error:"عنوان کار الزامی است."},400);
  const taskId=crypto.randomUUID();
  await db.prepare("INSERT INTO tasks(id,type,status,input_json,user_id) VALUES(?,?,?,?,?)").bind(taskId,"project_task","queued",JSON.stringify({title,description,dueAt}),userId).run();
  return json({id:taskId,created:true},201);
 }
 const taskMatch=path.match(/^\/api\/tasks\/([0-9a-f-]{36})$/i);
 if(taskMatch&&method==="POST"){
  let body;try{body=await readBody(request,12000)}catch(e){return json({error:e.message||"درخواست نامعتبر است."},400)}
  const status=safeText(body.status,20),allowed=["queued","running","completed","failed"];
  if(!allowed.includes(status))return json({error:"وضعیت کار نامعتبر است."},400);
  const current=await db.prepare("SELECT input_json FROM tasks WHERE id=? AND user_id=?").bind(taskMatch[1],userId).first();
  if(!current)return json({error:"کار پیدا نشد."},404);
  await db.prepare("UPDATE tasks SET status=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND user_id=?").bind(status,taskMatch[1],userId).run();
  return json({updated:true});
 }
 if(taskMatch&&method==="DELETE"){
  await db.prepare("DELETE FROM tasks WHERE id=? AND user_id=?").bind(taskMatch[1],userId).run();
  return json({deleted:true});
 }
 return null;
}
