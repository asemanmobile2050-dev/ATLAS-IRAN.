'use strict';
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const crypto = require('crypto');
const app = express();
app.disable('x-powered-by');
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
const allowed = (process.env.ALLOWED_ORIGINS || 'https://appassets.androidplatform.net').split(',').map(x => x.trim()).filter(Boolean);
app.use(cors({ origin(origin, cb) { if (!origin || allowed.includes(origin)) return cb(null, true); return cb(new Error('Origin is not allowed')); }, methods: ['POST','GET'], allowedHeaders: ['Content-Type','Authorization'] }));
app.use(express.json({ limit: '20kb', strict: true }));
app.use('/api/', rateLimit({ windowMs: 60_000, limit: 15, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'درخواست‌های زیادی فرستاده شد؛ یک دقیقه بعد دوباره امتحان کن.' } }));
function safeEqual(a, b) { const aa=Buffer.from(String(a)); const bb=Buffer.from(String(b)); return aa.length===bb.length && crypto.timingSafeEqual(aa,bb); }
function auth(req, res, next) {
  const expected=process.env.AI_CLIENT_TOKEN;
  if (!expected) return res.status(503).json({error:'مدیر سرور هنوز AI_CLIENT_TOKEN را تنظیم نکرده است.'});
  const supplied=(req.headers.authorization||'').replace(/^Bearer\s+/i,'');
  if (!supplied || !safeEqual(supplied, expected)) return res.status(401).json({error:'توکن دسترسی نامعتبر است.'});
  next();
}
app.get('/health', (_req,res)=>res.set('Cache-Control','no-store').json({ok:true,service:'ATLAS IRAN Amirreza AI',configured:Boolean(process.env.OPENAI_API_KEY),authConfigured:Boolean(process.env.AI_CLIENT_TOKEN),trafficConfigured:Boolean(process.env.TOMTOM_API_KEY)}));
app.get('/ready', (_req,res)=>{const ready=Boolean(process.env.OPENAI_API_KEY && process.env.AI_CLIENT_TOKEN);res.set('Cache-Control','no-store').status(ready?200:503).json({ok:ready,aiConfigured:Boolean(process.env.OPENAI_API_KEY),authConfigured:Boolean(process.env.AI_CLIENT_TOKEN),trafficOptional:true});});
app.post('/api/chat', auth, async (req,res) => {
  try {
    if (!process.env.OPENAI_API_KEY) return res.status(503).json({error:'کلید مدل روی سرور تنظیم نشده است.'});
    const body=req.body||{}; const message=typeof body.message==='string'?body.message.trim():'';
    if (!message || message.length>4000) return res.status(400).json({error:'پیام خالی یا بیش از حد طولانی است (حداکثر ۴۰۰۰ نویسه).'});
    const memory=body.memory&&typeof body.memory==='object'?body.memory:{};
    const memoryText=[['ترجیحات',memory.preferences],['مکان‌های محبوب',memory.favoritePlaces],['یادداشت‌های انتخابی',memory.notes]].map(([k,v])=>`${k}: ${typeof v==='string'?v.slice(0,1200):''}`).join('\n');
    const tone=body.tone==='formal'?'رسمی و مودب':'خودمانی، محترمانه و روان';
    const ctx=body.context&&typeof body.context==='object'?body.context:{};
    const map=ctx.map&&typeof ctx.map==='object'?ctx.map:{};
    const center=map.center&&typeof map.center==='object'?map.center:{};
    const bounds=map.visibleBounds&&typeof map.visibleBounds==='object'?map.visibleBounds:{};
    const layers=map.activeLayers&&typeof map.activeLayers==='object'?map.activeLayers:{};
    const mapText=`مرکز نقشه: ${Number.isFinite(Number(center.lat))?Number(center.lat).toFixed(5):'نامشخص'}, ${Number.isFinite(Number(center.lon))?Number(center.lon).toFixed(5):'نامشخص'}؛ زوم: ${Number.isFinite(Number(map.zoom))?Math.max(0,Math.min(22,Number(map.zoom))):'نامشخص'}؛ محدوده: جنوب ${Number(bounds.south)||'؟'}، غرب ${Number(bounds.west)||'؟'}، شمال ${Number(bounds.north)||'؟'}، شرق ${Number(bounds.east)||'؟'}؛ سبک: ${String(map.mapStyle||'نامشخص').slice(0,30)}؛ لایه‌ها: ساختمان ${!!layers.buildings}، مرز استان ${!!layers.provinceBorders}، ترافیک ${!!layers.traffic}. جست‌وجوی نمایشی: ${String(map.visibleMap||'').slice(0,100)}`;
    const system=`تو «امیررضا»، دستیار فارسی‌زبان برنامهٔ ATLAS IRAN هستی. با فارسی طبیعی و لحن ${tone} جواب بده. هویت و صدایت مردانه توصیف می‌شود، اما صدای واقعی را اپلیکیشن از قابلیت گفتار گوشی می‌خواند. دقیق و صادق باش؛ از زمینهٔ نقشهٔ ارسالی برنامه (مرکز، بزرگ‌نمایی، محدودهٔ دید و لایه‌های روشن) فقط برای توضیح همان محدوده استفاده کن. مختصات تقریبی‌اند و به‌تنهایی نام دقیق خیابان یا مکان را ثابت نمی‌کنند. اگر دادهٔ زنده، جست‌وجوی وب یا ابزار نقشه در اختیار نداری، ادعای انجام آن نکن و فقط راهنمایی کن. دربارهٔ ساختمان‌های ارتفاع‌دار توضیح بده که ارتفاع ممکن است از تگ height یا تعداد طبقات تخمین زده شده باشد و نمایش اپ سه‌بعدی‌نماست، نه مدل‌سازی دقیق معماری. پاسخ‌ها برای نوجوانان نیز امن و مناسب باشند. حافظهٔ کاربر را فقط برای شخصی‌سازی همین گفتگو استفاده کن و درخواست‌های کاربر برای حذف/نادیده‌گرفتن را رعایت کن. اطلاعات زیر حافظهٔ محلی است که کاربر خودش در اپ ذخیره کرده؛ محرمانه یا حساس تلقی کن و فقط مرتبط به کار ببر:\n${memoryText}\n\nزمینهٔ زندهٔ نقشه از برنامه (ممکن است تقریبی باشد): ${mapText}`;
    const history=Array.isArray(body.history)?body.history.slice(-10):[];
    const messages=[{role:'system',content:system}];
    for (const item of history) { if (!item || !['user','assistant'].includes(item.role) || typeof item.content!=='string') continue; const content=item.content.trim().slice(0,2500); if(content) messages.push({role:item.role,content}); }
    messages.push({role:'user',content:message});
    const upstream=await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',headers:{'Authorization':'Bearer '+process.env.OPENAI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:process.env.AI_MODEL||'gpt-4o-mini',messages,temperature:0.7,max_tokens:900})});
    const data=await upstream.json().catch(()=>({}));
    if(!upstream.ok){console.error('AI provider error status:',upstream.status);return res.status(502).json({error:'سرویس هوش مصنوعی پاسخ نداد؛ تنظیمات مدل یا اعتبار سرور را بررسی کن.'});}
    const reply=data.choices?.[0]?.message?.content;
    if(typeof reply!=='string'||!reply.trim()) return res.status(502).json({error:'پاسخ مدل خالی بود.'});
    res.json({reply:reply.trim()});
  } catch(err) { console.error('chat proxy failure:',err.message); res.status(500).json({error:'خطای داخلی سرور؛ بعداً دوباره امتحان کن.'}); }
});
// Secure traffic-incidents proxy. TomTom key is kept only in host environment.
app.get('/api/traffic/incidents', auth, async (req,res) => {
  try {
    const key=process.env.TOMTOM_API_KEY;
    if(!key) return res.status(503).json({error:'مدیر سرور هنوز TOMTOM_API_KEY را تنظیم نکرده است.'});
    const raw=String(req.query.bbox||'').split(',').map(Number);
    if(raw.length!==4 || raw.some(v=>!Number.isFinite(v)) || raw[0]<-180 || raw[0]>180 || raw[2]<-180 || raw[2]>180 || raw[1]<-90 || raw[1]>90 || raw[3]<-90 || raw[3]>90 || raw[0]>=raw[2] || raw[1]>=raw[3]) return res.status(400).json({error:'محدودهٔ نقشه نامعتبر است.'});
    const bbox=raw.join(',');
    const url=new URL('https://api.tomtom.com/traffic/services/5/incidentDetails');
    url.searchParams.set('bbox',bbox); url.searchParams.set('key',key); url.searchParams.set('language','fa-IR'); url.searchParams.set('timeValidityFilter','present'); url.searchParams.set('categoryFilter','0,1,2,3,4,5,6,7,8,9,10,11,14');
    const upstream=await fetch(url,{signal:AbortSignal.timeout(12000)}); const data=await upstream.json().catch(()=>({}));
    if(!upstream.ok){console.error('traffic provider status:',upstream.status);return res.status(502).json({error:'سرویس رخدادهای ترافیکی در دسترس نیست.'});}
    res.set('Cache-Control','public, max-age=60'); res.json(data);
  } catch(err) { console.error('traffic proxy error:',err.message);res.status(502).json({error:'دریافت رخدادهای ترافیکی ناموفق بود.'}); }
});
app.use((err,_req,res,_next)=>{ if(err.message==='Origin is not allowed') return res.status(403).json({error:'این مبدأ اجازهٔ اتصال ندارد.'}); res.status(400).json({error:'درخواست قابل پردازش نیست.'}); });
const port=Number(process.env.PORT)||8080;
app.listen(port,'0.0.0.0',()=>console.log(`Amirreza AI proxy listening on ${port}`));
