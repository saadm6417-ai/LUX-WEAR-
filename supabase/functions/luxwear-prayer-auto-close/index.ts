import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CRON_SECRET = Deno.env.get("PRAYER_CRON_SECRET")!;
const TIME_ZONE = "Africa/Cairo";
const PRAYER_KEYS = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
const PRAYER_NAMES_AR = ["الفجر", "الظهر", "العصر", "المغرب", "العشاء"];
const PRAYER_NAMES_EN = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

function cairoParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return { year: Number(values.year), month: Number(values.month), day: Number(values.day), hour: Number(values.hour), minute: Number(values.minute) };
}
function dateKey(p: {year:number;month:number;day:number}) { return `${p.year}-${String(p.month).padStart(2,"0")}-${String(p.day).padStart(2,"0")}`; }
function apiDate(date: Date) { const p=cairoParts(date); return `${String(p.day).padStart(2,"0")}-${String(p.month).padStart(2,"0")}-${p.year}`; }
function shiftDate(date: Date, days: number) { return new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate()+days,12)); }
function parseClock(value: unknown) { const m=String(value??"").match(/(\d{1,2}):(\d{2})/); if(!m)return null; const h=Number(m[1]),min=Number(m[2]); return h>23||min>59?null:h*60+min; }
function localIso(date: Date, minuteOfDay: number) {
  const p=cairoParts(date), localUtc=new Date(Date.UTC(p.year,p.month-1,p.day,0,minuteOfDay));
  const target={year:localUtc.getUTCFullYear(),month:localUtc.getUTCMonth()+1,day:localUtc.getUTCDate(),hour:localUtc.getUTCHours(),minute:localUtc.getUTCMinutes()};
  const guess=Date.UTC(target.year,target.month-1,target.day,target.hour,target.minute), seen=cairoParts(new Date(guess));
  const offset=Date.UTC(seen.year,seen.month-1,seen.day,seen.hour,seen.minute)-guess;
  return new Date(guess-offset).toISOString();
}
async function prayerTimes(date: Date, latitude:number, longitude:number) {
  const key=dateKey(cairoParts(date));
  const source=`AlAdhan method 5 · ${latitude.toFixed(6)},${longitude.toFixed(6)}`;
  const cached=await supabase.from("store_prayer_times").select("timings,source").eq("prayer_date",key).maybeSingle();
  if(cached.error)throw cached.error;
  if(cached.data?.timings&&cached.data?.source===source)return cached.data.timings;
  const url=new URL(`https://api.aladhan.com/v1/timings/${apiDate(date)}`);
  url.searchParams.set("latitude",String(latitude));url.searchParams.set("longitude",String(longitude));url.searchParams.set("method","5");url.searchParams.set("timezonestring",TIME_ZONE);
  const response=await fetch(url,{headers:{accept:"application/json"}});
  if(!response.ok)throw new Error(`Prayer provider HTTP ${response.status}`);
  const payload=await response.json();
  if(payload?.code!==200||!payload?.data?.timings)throw new Error("Invalid prayer-times response");
  const timings:Record<string,string>={};
  for(const key of PRAYER_KEYS){const raw=String(payload.data.timings[key]??"");if(parseClock(raw)===null)throw new Error(`Invalid time for ${key}`);timings[key]=raw.match(/\d{1,2}:\d{2}/)![0];}
  const saved=await supabase.from("store_prayer_times").upsert({prayer_date:key,timings,source,fetched_at:new Date().toISOString()},{onConflict:"prayer_date"});
  if(saved.error)throw saved.error;
  return timings;
}
function parseSetting(value: unknown) { if(typeof value==="string"){try{return JSON.parse(value)}catch{return {}}} return value&&typeof value==="object"?value:{}; }
async function saveRuntime(runtime:Record<string,unknown>) {
  const found=await supabase.from("site_settings").select("setting_key").eq("setting_key","store_hours_prayer_runtime").maybeSingle();
  if(found.error)throw found.error;
  const value=JSON.stringify(runtime);
  const result=found.data?await supabase.from("site_settings").update({setting_value:value}).eq("setting_key","store_hours_prayer_runtime"):await supabase.from("site_settings").insert({setting_key:"store_hours_prayer_runtime",setting_value:value});
  if(result.error)throw result.error;
}
Deno.serve(async(request)=>{
  if(request.method!=="POST")return new Response("Method not allowed",{status:405});
  if(!CRON_SECRET||request.headers.get("authorization")!==`Bearer ${CRON_SECRET}`)return new Response("Unauthorized",{status:401});
  try{
    const now=new Date(),p=cairoParts(now),today=new Date(Date.UTC(p.year,p.month-1,p.day,12)),minute=p.hour*60+p.minute;
    const setting=await supabase.from("site_settings").select("setting_value").eq("setting_key","store_hours_prayer").maybeSingle();
    if(setting.error)throw setting.error;
    const config=parseSetting(setting.data?.setting_value),items=Array.isArray(config.items)?config.items:[];
    const location=config.location&&typeof config.location==="object"?config.location:{};
    const latitude=Number(location.latitude??30.1914),longitude=Number(location.longitude??31.4505),locationName=String(location.name??"مدينة العبور، مصر");
    if(!Number.isFinite(latitude)||Math.abs(latitude)>90||!Number.isFinite(longitude)||Math.abs(longitude)>180)throw new Error("Invalid prayer location coordinates");
    const delay=Math.max(0,Math.min(120,Number(config.adhanDelayMinutes??5)));
    const todayTimes=await prayerTimes(today,latitude,longitude);
    let active:Record<string,unknown>|null=null;
    for(let i=0;i<PRAYER_KEYS.length;i++){
      const item=items[i];if(!item||item.enabled===false)continue;
      const duration=Math.max(1,Math.min(180,Number(item.duration)||15)),adhan=parseClock(todayTimes[PRAYER_KEYS[i]]);
      if(adhan===null)continue;
      const start=adhan+delay,end=start+duration;
      if(minute>=start&&minute<end){active={active:true,prayerIndex:i,prayerNameAr:PRAYER_NAMES_AR[i],prayerNameEn:PRAYER_NAMES_EN[i],adhanAt:localIso(today,adhan),startAt:localIso(today,start),endAt:localIso(today,end),duration,timezone:TIME_ZONE,location:locationName,updatedAt:now.toISOString()};break;}
    }
    if(!active&&minute<180&&items[4]&&items[4].enabled!==false){
      const yesterday=shiftDate(today,-1),yesterdayTimes=await prayerTimes(yesterday,latitude,longitude),duration=Math.max(1,Math.min(180,Number(items[4].duration)||15)),isha=parseClock(yesterdayTimes.Isha);
      if(isha!==null){const start=isha+delay,end=start+duration;if(end>1440&&minute<end-1440)active={active:true,prayerIndex:4,prayerNameAr:PRAYER_NAMES_AR[4],prayerNameEn:PRAYER_NAMES_EN[4],adhanAt:localIso(yesterday,isha),startAt:localIso(yesterday,start),endAt:localIso(yesterday,end),duration,timezone:TIME_ZONE,location:"مدينة العبور، مصر",updatedAt:now.toISOString()};}
    }
    const runtime=active??{active:false,prayerIndex:null,prayerNameAr:null,prayerNameEn:null,adhanAt:null,startAt:null,endAt:null,duration:0,timezone:TIME_ZONE,location:"مدينة العبور، مصر",updatedAt:now.toISOString()};
    await saveRuntime(runtime);
    return Response.json({ok:true,...runtime});
  }catch(error){console.error("Prayer automation failed:",error);return Response.json({ok:false,error:error instanceof Error?error.message:String(error)},{status:500});}
});
