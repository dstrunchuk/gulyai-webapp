import { useEffect, useState } from "react";
import { request, position, tg } from "./api";
import "./App.css";

const ACTIVITIES=[["Прогулка","foot"],["Кофе","coffee"],["С собакой","dog"],["Пробежка","run"]];
const VIBES=["Просто пройтись","Поговорить","Хочу активности"];
const RADII=[500,1000,2000,5000,10000,30000];
const BOT="https://t.me/Gulyai_vokrug_bot";
const FAQ="https://t.me/gulyai_help";
const CHAT="https://t.me/gulyai_chat";
// Approximate city hints without passing GPS coordinates to any third party.
const CITY_HINTS=[["Брест",52.09,23.69],["Минск",53.90,27.56],["Гродно",53.68,23.83],["Гомель",52.43,31.00],["Витебск",55.19,30.20],["Могилёв",53.90,30.33],["Пинск",52.12,26.10],["Барановичи",53.13,26.02],["Кобрин",52.21,24.36],["Ивацевичи",52.71,25.34]];
function cityHint({latitude,longitude}){
 const candidates=CITY_HINTS.map(([city,lat,lon])=>[city,Math.hypot((latitude-lat)*111,(longitude-lon)*111*Math.cos(latitude*Math.PI/180))]).sort((a,b)=>a[1]-b[1]);
 return candidates[0][1]<15?candidates[0][0]:"";
}
function openTelegram(url){if(tg()?.openTelegramLink)tg().openTelegramLink(url);else window.open(url,"_blank","noopener,noreferrer")}
const km=n=>n<1000?`${n} м`:`${(n/1000).toLocaleString("ru-RU")} км`;
const activityName=v=>ACTIVITIES.some(a=>a[0]===v)?v:"Прогулка";
const isActive=(p,now)=>p?.status==="online"&&Number(p.online_until)>now;
const errText=e=>e?.message||"Не удалось выполнить действие";

function Icon({name,size=24}) {
  const paths={
    foot:<><path d="M10 4a2 2 0 1 0 0 .01M9 7l-2 5-4 3m7-7 3 4 4 1M8 12l4 3 1 6m-6-6-2 6"/></>,
    coffee:<><path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h2a3 3 0 0 1 0 6h-2M3 21h17M8 3v3m5-3v3"/></>,
    dog:<><path d="M5 10a2 3 0 1 0 0 .01M10 6a2 3 0 1 0 0 .01M15 6a2 3 0 1 0 0 .01M20 10a2 3 0 1 0 0 .01M12 12c3 0 6 4 6 6s-3 3-6 1c-3 2-6 1-6-1s3-6 6-6Z"/></>,
    run:<><circle cx="15" cy="4" r="2"/><path d="m13 8-4 4-4 1m8-5 3 4 5-1m-9 1 4 3-2 6m-3-9-3 5-5 2"/></>,
    pin:<><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
    user:<><circle cx="12" cy="8" r="3.5"/><path d="M4.5 21v-2a7.5 7.5 0 0 1 15 0v2"/></>,
    near:<><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/></>,
    chat:<path d="M20 11a8 8 0 0 1-8 8H8l-4 3v-6a8 8 0 1 1 16-5Z"/>,
    clock:<><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></>,
    check:<path d="m5 12 4 4L19 6"/>,
    arrow:<path d="M6 12h12m-5-5 5 5-5 5"/>
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]||paths.pin}</svg>;
}

function Logo(){return <div className="brand"><span className="brandmark"><Icon name="pin" size={24}/></span><span>gulyai<span className="branddot">.</span></span></div>}
function Avatar({person,size=""}){return <div className={"avatar "+size}>{person?.photo_url?<img src={person.photo_url} alt=""/>:<span>{person?.name?.trim()?.slice(0,1)?.toUpperCase()||"Г"}</span>}</div>}
function ActivityChips({value,onChange,all=false}){
  return <div className="activities">{all&&<button className={"chip "+(!value?"selected":"")} onClick={()=>onChange("")} type="button">Все</button>}
    {ACTIVITIES.map(([name,icon])=><button key={name} type="button" className={"chip "+(value===name?"selected":"")} aria-pressed={value===name} onClick={()=>onChange(name)}><Icon name={icon} size={20}/>{name}</button>)}</div>
}
function Primary({children,busy=false,...props}){return <button {...props} className={"primary "+(props.className||"")} disabled={busy||props.disabled}>{busy?"Подожди…":children}</button>}
function ErrorLine({error}){return error?<p className="error" role="alert">{error}</p>:null}

function HomeScreenShortcut(){
  const [show,setShow]=useState(false),[hint,setHint]=useState("");
  useEffect(()=>{
    const bridge=tg();
    if(!bridge?.addToHomeScreen||!bridge?.checkHomeScreenStatus||bridge.isVersionAtLeast?.("8.0")===false)return;
    let live=true;
    const status=value=>{if(live)setShow(value==="missed"||value==="unknown")};
    const added=()=>{if(live)setShow(false)};
    bridge.onEvent?.("homeScreenAdded",added);
    try{bridge.checkHomeScreenStatus(status)}catch{/* Older clients: leave hidden. */}
    return()=>{live=false;bridge.offEvent?.("homeScreenAdded",added)};
  },[]);
  if(!show)return null;
  return <div className="shortcut"><button className="secondary" onClick={()=>{try{tg().addToHomeScreen()}catch{setHint("Открой меню приложения и выбери «Добавить на главный экран».")}}}>📲 Добавить на главный экран</button><p className="small muted">{hint||"Открывай Gulyai одним касанием, даже не заходя в чат."}</p></div>
}

function Community({count}){
  if(!count)return null;
  return <div className="community"><span className="onlineDot"/><strong>{(count.total_created_min??count.count).toLocaleString("ru-RU")}{count.total_created_min!=null?"+":""}</strong>{count.total_created_min!=null?" анкет создано в Gulyai":" действующих анкет в Gulyai"}</div>
}
function ProfileForm({initial,telegram,onSaved,onBack,count}){
  const [name,setName]=useState(initial?.name||telegram?.first_name||"");
  const [age,setAge]=useState(initial?.age||"");
  const [address,setAddress]=useState(initial?.address?.split(",").slice(0,2).join(",").trim()||"");
  const [interests,setInterests]=useState(initial?.interests||"");
  const [activity,setActivity]=useState(activityName(initial?.activity));
  const [vibe,setVibe]=useState(VIBES.includes(initial?.vibe)?initial.vibe:VIBES[0]);
  const [photo,setPhoto]=useState(null);
  const [coords,setCoords]=useState(null),[locating,setLocating]=useState(false),[locationError,setLocationError]=useState("");
  const [consent,setConsent]=useState(Boolean(initial));
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function locate(){
    setLocating(true);setLocationError("");
    try{const point=await position();setCoords(point);const city=cityHint(point);if(!address.trim()&&city)setAddress(city)}
    catch(e){setLocationError(errText(e))}
    finally{setLocating(false)}
  }
  async function submit(e){
    e.preventDefault();setBusy(true);setError("");
    try{
      if(!consent)throw new Error("Подтверди согласие с правилами");
      let file=photo;
      if(file&&(/\.heic$/i.test(file.name)||file.type==="image/heic")){
        const {default:convert}=await import("heic2any");
        let blob=await convert({blob:file,toType:"image/jpeg",quality:.8}); if(Array.isArray(blob))blob=blob[0];
        file=new File([blob],"profile.jpg",{type:"image/jpeg"});
      }
      const form=new FormData();
      Object.entries({name:name.trim(),age,address:address.trim(),interests,activity,vibe,consent:String(consent)}).forEach(([key,value])=>form.append(key,value));
      if(coords){form.append("latitude",coords.latitude);form.append("longitude",coords.longitude)}
      if(file)form.append("photo",file);
      const data=await request("/api/form",form);onSaved(data.profile);
    }catch(e){setError(errText(e))}finally{setBusy(false)}
  }
  return <section className="page">
    {initial&&<button onClick={onBack} className="textbutton">← Назад</button>}
    <div className="eyebrow">{initial?"Мой профиль":"Давай знакомиться"}</div>
    <h1>{initial?"Твоя анкета":"Выйди из экрана."}</h1>
    <p className="muted">Немного о себе, чтобы найти людей на одной волне.</p>{!initial&&<Community count={count}/>}
    <form className="card formcard" onSubmit={submit}>
      <label className="photopicker"><Avatar person={initial||{name}} size="large"/><span><strong>{photo?photo.name:"Фото профиля"}</strong><small>Необязательно · JPG, PNG, HEIC</small></span><input aria-label="Фото профиля" type="file" accept="image/*,.heic" onChange={e=>setPhoto(e.target.files?.[0]||null)}/></label>
      <label>Имя<input required maxLength="60" value={name} onChange={e=>setName(e.target.value)} placeholder="Дима"/></label>
      <label>Возраст, 18+<input required type="number" min="18" max="100" value={age} onChange={e=>setAge(e.target.value)} placeholder="28"/></label>
      <label>Город и район<input required maxLength="100" value={address} onChange={e=>setAddress(e.target.value)} placeholder="Брест, Центр"/><small>Без улицы и номера дома. Точное местоположение не показываем.</small></label>
      <button type="button" className="secondary locationButton" disabled={locating} onClick={locate}><Icon name={coords?"check":"pin"} size={20}/>{locating?"Определяем…":coords?"Местоположение получено":"Определить местоположение"}</button>
      <ErrorLine error={locationError}/><small className="muted">GPS обновится при включении статуса прогулки. Если город не определился автоматически, укажи его вручную.</small>
      <div><label>Что хочется сегодня?</label><ActivityChips value={activity} onChange={setActivity}/></div>
      <label>Настроение<select value={vibe} onChange={e=>setVibe(e.target.value)}>{VIBES.map(v=><option key={v}>{v}</option>)}</select></label>
      <label>О себе <small>необязательно</small><textarea maxLength="350" value={interests} onChange={e=>setInterests(e.target.value)} placeholder="Кофе, прогулки, любимые места…" rows="3"/></label>
      <label className="consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} required/><span>Мне 18 лет. Согласен, что анкета видна участникам Gulyai, а администратор получает уведомление о взаимном согласии на встречу. При жалобе администратор получает её содержание для рассмотрения. Если не выходить в онлайн 30 дней, анкету нужно будет заполнить заново. Анкету можно удалить раньше. Геолокация нужна только для поиска рядом.</span></label>
      <ErrorLine error={error}/><Primary busy={busy} type="submit">{initial?"Сохранить":"Продолжить"} <Icon name="arrow" size={20}/></Primary>
    </form>
  </section>
}

function PersonCard({person,onInvite,onReport}){
  return <article className="person card"><div className="personTop"><Avatar person={person}/><div className="personTitle"><strong>{person.name}, {person.age}</strong><small>{person.distance_m!=null?`До ${km(person.distance_m)}`:person.address}</small></div>{person.status==="online"&&<span className="onlineDot" title="Хочет гулять"/>}</div>
  <span className="tag"><Icon name={ACTIVITIES.find(a=>a[0]===person.activity)?.[1]||"foot"} size={17}/>{person.activity}</span>
  {person.vibe&&<span className="tag subtle">{person.vibe}</span>}
  {person.plan&&<p className="planBadge"><Icon name="clock" size={19}/>{new Date(person.plan.starts_at).toLocaleString("ru-RU",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}{person.plan.note&&" · "+person.plan.note}</p>}
  {person.interests&&<p>{person.interests}</p>}
  {onInvite&&<button className="personInvite" onClick={()=>onInvite(person)}>Предложить встречу <Icon name="arrow" size={18}/></button>}{onReport&&<button className="reportLink" onClick={()=>onReport(person)}>Пожаловаться / скрыть</button>}
  </article>
}
function InviteSheet({person,onClose}){
  const [message,setMessage]=useState("Привет! Давай погуляем?");
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[done,setDone]=useState(false);
  async function send(){setBusy(true);setError("");try{await request(person.plan?"/api/plans/invite":"/api/send-meet-request",{to:person.chat_id,message});setDone(true)}catch(e){setError(errText(e))}finally{setBusy(false)}}
  return <div className="overlay" role="presentation" onClick={onClose}><section className="sheet" role="dialog" aria-modal="true" aria-label="Приглашение" onClick={e=>e.stopPropagation()}>
    <div className="sheetGrip"/><button className="close" onClick={onClose} aria-label="Закрыть">×</button>
    {done?<><div className="successmark"><Icon name="check" size={35}/></div><h2>Приглашение отправлено!</h2><p className="muted">Если человек согласится, Gulyai пришлёт ссылку на чат в Telegram.</p><Primary onClick={onClose}>Отлично</Primary></>:<>
    <div className="eyebrow">Следующий шаг</div><h2>Позови на встречу</h2><PersonCard person={person}/><label>Сообщение<textarea maxLength="300" value={message} onChange={e=>setMessage(e.target.value)} rows="3"/></label>
    <ErrorLine error={error}/><Primary onClick={send} busy={busy} disabled={!message.trim()}>Отправить приглашение <Icon name="arrow" size={20}/></Primary><p className="small muted">Контакты откроются только после согласия.</p></>}
  </section></div>
}
function Share(){const url=BOT+"?start=friend";const link="https://t.me/share/url?url="+encodeURIComponent(url)+"&text="+encodeURIComponent("Брест, пошли гулять?");if(tg()?.openTelegramLink)tg().openTelegramLink(link);else window.open(link,"_blank","noopener,noreferrer")}
function openBot(){if(tg()?.close)tg().close();else window.location.href=BOT}

const REPORT_REASONS=["Оскорбления или нежелательное поведение","Спам","Подозрительная анкета","Другое"];
function ReportSheet({person,onClose,onHidden}){
  const [reason,setReason]=useState(REPORT_REASONS[0]),[detail,setDetail]=useState(""),[hide,setHide]=useState(true),[error,setError]=useState(""),[busy,setBusy]=useState(false),[done,setDone]=useState("");
  async function submit(onlyHide=false){
    setBusy(true);setError("");
    try{
      const result=await request(onlyHide?"/api/hide":"/api/report",onlyHide?{target:String(person.chat_id)}:{target:String(person.chat_id),reason,detail,hide});
      if(onlyHide||result.hidden)onHidden?.(person.chat_id);
      setDone(onlyHide?"Пользователь скрыт.":hide&&!result.hidden?"Жалоба принята. Скрыть человека пока не удалось.":"Жалоба передана администратору.");
    }catch(e){setError(errText(e))}finally{setBusy(false)}
  }
  return <div className="overlay" onClick={onClose}><section className="sheet" role="dialog" aria-modal="true" aria-label="Безопасность" onClick={e=>e.stopPropagation()}>
    <div className="sheetGrip"/><button className="close" aria-label="Закрыть" onClick={onClose}>×</button>
    <div className="eyebrow">Безопасность</div><h2>{done?done:"Пожаловаться на анкету"}</h2>
    {done?<><p className="muted">Жалобы рассматривает администратор. Скрытая анкета не появится в твоей выдаче.</p><Primary onClick={onClose}>Понятно</Primary></>:<>
      <p className="muted">Жалоба на {person.name}. Решение принимает администратор, не автоматически.</p>
      <label>Причина<select value={reason} onChange={e=>setReason(e.target.value)}>{REPORT_REASONS.map(r=><option key={r}>{r}</option>)}</select></label>
      <label>Что случилось? (необязательно)<textarea value={detail} onChange={e=>setDetail(e.target.value)} maxLength="500" rows="3" placeholder="Опиши ситуацию без личных адресов."/></label>
      <label className="consent"><input type="checkbox" checked={hide} onChange={e=>setHide(e.target.checked)}/>Не показывать друг другу наши анкеты</label>
      <ErrorLine error={error}/><Primary busy={busy} onClick={()=>submit(false)}>Отправить жалобу</Primary>
      <button className="secondary" onClick={()=>submit(true)} disabled={busy}>Только скрыть, без жалобы</button>
    </>}
  </section></div>
}
function HiddenPeople({onUnhide}){
  const [rows,setRows]=useState(null),[error,setError]=useState("");
  async function load(){try{setRows(await request("/api/hidden"))}catch(e){setError(errText(e))}}
  async function remove(target){try{await request("/api/unhide",{target});setRows(r=>r.filter(x=>x.chat_id!==target));onUnhide?.(target)}catch(e){setError(errText(e))}}
  return <div className="hiddenPeople"><button className="secondary" onClick={()=>rows?setRows(null):load()}>Скрытые пользователи{rows?" · закрыть":""}</button><ErrorLine error={error}/>{rows&&(!rows.length?<p className="small muted">Никто не скрыт.</p>:rows.map(r=><div key={r.chat_id} className="hiddenRow"><strong>{r.name}</strong><button className="textbutton" onClick={()=>remove(r.chat_id)}>Показать снова</button></div>))}</div>
}
function localInput(date){const d=new Date(date);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}
function PlanPanel({profile,onInvite,onReport,hidden}){
  const [plan,setPlan]=useState(null),[loaded,setLoaded]=useState(false),[start,setStart]=useState(()=>localInput(Date.now()+3600000)),[duration,setDuration]=useState(1),[activity,setActivity]=useState(activityName(profile.activity)),[note,setNote]=useState("");
  const [radius,setRadius]=useState(5000),[filter,setFilter]=useState(""),[people,setPeople]=useState([]),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  useEffect(()=>{let stop=false;request("/api/plans/me").then(r=>{if(!stop){setPlan(r.plan);setLoaded(true)}}).catch(e=>{if(!stop){setError(errText(e));setLoaded(true)}});return()=>{stop=true}},[]);
  useEffect(()=>{if(!plan)return;let stop=false;let controller;
    async function load(){controller=new AbortController();try{const data=await request(`/api/plans/people?radius=${radius}${filter?"&activity="+encodeURIComponent(filter):""}`,undefined,controller.signal);if(!stop)setPeople(data)}catch(e){if(!stop&&e.name!=="AbortError")setError(errText(e))}}
    load();const id=setInterval(load,30000);return()=>{stop=true;clearInterval(id);controller?.abort()}
  },[plan,radius,filter]);
  async function create(e){e.preventDefault();setBusy(true);setError("");try{
    const coords=await position();const z=Intl.DateTimeFormat().resolvedOptions().timeZone||"Europe/Minsk";
    const d=await request("/api/plans",{starts_at:new Date(start).toISOString(),duration,activity,note,timezone:z,...coords});setPeople([]);setPlan(d.plan)
  }catch(e){setError(errText(e))}finally{setBusy(false)}}
  async function cancel(){setBusy(true);setError("");try{await request("/api/plans/cancel",{});setPlan(null);setPeople([])}catch(e){setError(errText(e))}finally{setBusy(false)}}
  if(!loaded)return <div className="card empty">Загружаем планы…</div>;
  return <><section className="hero planHero"><div className="heroContent"><div className="heroLabel"><Icon name="clock" size={19}/>Заранее</div><h2>Встречаемся позже.</h2><p>Выбери время, найди компанию на тот же период и договорись.</p></div></section>
  {plan?<><div className="card session"><div className="eyebrow">Твоя запланированная прогулка</div><h2>{new Date(plan.starts_at).toLocaleString("ru-RU",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}</h2><p>{plan.activity}{plan.note?" · "+plan.note:""}</p><p className="small muted">Мы напомним ближе к началу. Если уже договорились, предупреди человека при отмене.</p><button className="secondary" onClick={cancel} disabled={busy}>Отменить план</button></div>
    <div className="results"><div className="sectionHeading"><h2>Похожие планы рядом</h2><select className="radius" aria-label="Радиус планов" value={radius} onChange={e=>{setPeople([]);setRadius(Number(e.target.value))}}>{RADII.map(n=><option key={n} value={n}>{km(n)}</option>)}</select></div>
    <ActivityChips value={filter} all onChange={setFilter}/>{people.filter(p=>!hidden.includes(String(p.chat_id))).length===0?<div className="card empty"><h2>Пока никого на это время</h2><p>План сохранён — список обновится, когда появится компания.</p></div>:people.filter(p=>!hidden.includes(String(p.chat_id))).map(p=><PersonCard key={p.chat_id} person={p} onInvite={onInvite} onReport={onReport}/>)}</div>
    </>:<form className="card formcard" onSubmit={create}><h2>Запланировать прогулку</h2><label>Дата и время<input type="datetime-local" required value={start} min={localInput(Date.now()+600000)} max={localInput(Date.now()+7*86400000)} onChange={e=>setStart(e.target.value)}/></label><label>Продолжительность<select value={duration} onChange={e=>setDuration(Number(e.target.value))}>{[1,2,3].map(n=><option key={n} value={n}>{n} {n===1?"час":"часа"}</option>)}</select></label><ActivityChips value={activity} onChange={setActivity}/><label>Общественное место (необязательно)<input value={note} maxLength="120" onChange={e=>setNote(e.target.value)} placeholder="Например, у фонтана"/></label><p className="small muted">Подбор рядом с твоей текущей геолокацией. План не включает онлайн-статус автоматически.</p><Primary busy={busy} type="submit">Сохранить план</Primary></form>}
  <ErrorLine error={error}/></>
}

function SupportPage(){
  const [message,setMessage]=useState(""),[busy,setBusy]=useState(false),[sent,setSent]=useState(false),[error,setError]=useState("");
  async function send(e){
    e.preventDefault();setBusy(true);setError("");
    try{await request("/api/support",{message:message.trim()});setSent(true);setMessage("")}
    catch(e){setError(errText(e))}
    finally{setBusy(false)}
  }
  return <section className="supportPage">
    <div className="eyebrow">Мы рядом</div><h1>Поддержка</h1><p className="muted">Вопросы, идеи или просто общение — выбирай удобный способ.</p>
    <div className="card supportLinks">
      <button className="supportLink" onClick={()=>openTelegram(FAQ)}><span className="supportIcon"><Icon name="chat"/></span><span><strong>Вопросы и ответы</strong><small>Помощь по приложению</small></span><Icon name="arrow" size={20}/></button>
      <button className="supportLink" onClick={()=>openTelegram(CHAT)}><span className="supportIcon"><Icon name="near"/></span><span><strong>Обсуждения Gulyai</strong><small>Сообщество и идеи</small></span><Icon name="arrow" size={20}/></button>
    </div>
    <form className="card formcard" onSubmit={send}><h2>Написать администратору</h2><p className="muted">Вопрос придёт только администратору. Ответ получишь в чате с ботом.</p>
    {sent?<><p className="successText">✓ Вопрос отправлен!</p><button className="secondary" type="button" onClick={()=>{setSent(false)}}>Написать ещё</button></>:<><label>Твой вопрос<textarea required maxLength="1200" rows="4" placeholder="Расскажи, что случилось…" value={message} onChange={e=>setMessage(e.target.value)}/></label>
    <ErrorLine error={error}/><Primary busy={busy} disabled={!message.trim()} type="submit">Отправить вопрос <Icon name="arrow" size={20}/></Primary></>}
    </form>
    <button className="textbutton" onClick={openBot}>Перейти в чат с ботом →</button>
  </section>
}
function Home({profile,onUpdate,onEdit,telegram,count}){
  const [tab,setTab]=useState("near"),[mode,setMode]=useState("now"),[report,setReport]=useState(null),[hidden,setHidden]=useState([]);
  const [activity,setActivity]=useState(activityName(profile.activity)),[duration,setDuration]=useState(1);
  const [now,setNow]=useState(Date.now()),[radius,setRadius]=useState(RADII.includes(profile.nearby_radius_m)?profile.nearby_radius_m:5000),[filter,setFilter]=useState("");
  const [radiusBusy,setRadiusBusy]=useState(false);
  const [people,setPeople]=useState([]),[loaded,setLoaded]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),[listError,setListError]=useState(""),[invite,setInvite]=useState(null),[deleting,setDeleting]=useState(false);
  const active=isActive(profile,Math.max(now,Date.now()));
  const remaining=Math.max(0,Math.ceil((Number(profile.online_until)-Math.max(now,Date.now()))/60000));
  useEffect(()=>{const id=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(id)},[]);
  useEffect(()=>{window.scrollTo(0,0)},[tab]);
  useEffect(()=>{
    if(!active||tab!=="near"||mode!=="now")return;
    let stopped=false;let controller;
    async function load(){
      controller=new AbortController();
      try{const data=await request(`/api/people?radius=${radius}${filter?"&activity="+encodeURIComponent(filter):""}`,undefined,controller.signal);if(!stopped){setPeople(data);setLoaded(true);setListError("");}}
      catch(e){if(!stopped&&e.name!=="AbortError"){setListError(errText(e));setLoaded(true)}}
    }
    load();const id=setInterval(load,20000);return()=>{stopped=true;clearInterval(id);controller?.abort()};
  },[active,radius,filter,tab,mode]);
  async function go(){
    setBusy(true);setError("");
    try{
      if(!telegram?.username)throw new Error("Добавь имя пользователя в настройках Telegram, чтобы можно было связаться после согласия.");
      const coords=await position();const data=await request("/api/update-profile",{activity,status:"online",status_duration:duration,nearby_radius_m:radius,...coords});setLoaded(false);onUpdate(data.profile);
    }catch(e){setError(errText(e))}finally{setBusy(false)}
  }
  async function changeRadius(value){
    const old=radius;setRadius(value);setLoaded(false);setPeople([]);setRadiusBusy(true);setError("");
    try{const data=await request("/api/update-profile",{nearby_radius_m:value});onUpdate(data.profile)}
    catch(e){setRadius(old);setError(errText(e))}finally{setRadiusBusy(false)}
  }
  async function stop(){setBusy(true);setError("");try{await request("/api/set-offline",{});onUpdate({...profile,status:"offline",online_until:null});setPeople([]);setLoaded(false)}catch(e){setError(errText(e))}finally{setBusy(false)}}
  async function remove(){setBusy(true);setError("");try{await request("/api/delete-profile",{});onUpdate(null)}catch(e){setError(errText(e));setBusy(false)}}
  return <>
    <main className="page dashboard">
      {tab==="near"?<>
        <div className="greeting"><div><div className="eyebrow">Твой город · {(profile.address||"").split(",")[0]||"Рядом"}</div><h1>Привет, {profile.name.split(" ")[0]}!</h1></div><button className="avatarbutton" aria-label="Мой профиль" onClick={()=>setTab("profile")}><Avatar person={profile}/></button></div>
        <div className="modeSelector"><button className={mode==="now"?"chosen":""} onClick={()=>setMode("now")}>Гулять сейчас</button><button className={mode==="later"?"chosen":""} onClick={()=>setMode("later")}>Запланировать</button></div>
        {mode==="later"?<PlanPanel profile={profile} onInvite={setInvite} onReport={setReport} hidden={hidden}/>:<>
        {!active&&<Community count={count}/>}
        <section className={"hero "+(active?"live":"")}>
          <div className="lineart" aria-hidden="true"><svg viewBox="0 0 190 190"><path d="M-12 148Q39 105 90 148T210 85M-12 69Q40 35 91 72T210 6M33-10Q87 45 64 112T115 200M145-10Q115 54 157 101T155 200" fill="none" stroke="#a8e5c9" strokeWidth="1.3"/><circle cx="117" cy="67" r="35" fill="#9be1bc" opacity=".18"/><circle cx="117" cy="67" r="23" fill="#9be1bc" opacity=".30"/><path d="M131 65c0 10-14 21-14 21s-14-11-14-21a14 14 0 1 1 28 0Z" fill="#caf5dc"/><circle cx="117" cy="65" r="5" fill="#205345"/><circle cx="55" cy="133" r="5" fill="#f6d85b"/><path d="M55 133 C76 91 89 127 117 69" fill="none" stroke="#f6d85b" strokeWidth="2" strokeDasharray="5 5"/></svg></div>
          <div className="heroContent"><div className="heroLabel"><span className={active?"dot active":"dot"}/>{active?"Ты уже в поиске":"Время выйти"}</div><h2>{active?"Ты гуляешь!":"Найди компанию рядом."}</h2><p>{active?`Осталось ${remaining} мин · ${profile.activity}`:"Кофе, прогулка, пробежка или просто разговор."}</p></div>
          {active&&<button className="stop" disabled={busy} onClick={stop}>Завершить прогулку</button>}
        </section>
        {!active?<section className="card session"><div className="sectionHeading"><h2>Чем займёмся?</h2><span className="step">01</span></div><ActivityChips value={activity} onChange={setActivity}/><div className="sectionHeading durationTitle"><h3>На сколько?</h3><Icon name="clock" size={18}/></div><div className="duration">{[1,2,3].map(n=><button key={n} className={n===duration?"chosen":""} aria-pressed={n===duration} onClick={()=>setDuration(n)}>{n} {n===1?"час":"часа"}</button>)}</div><label className="alertRadius">Радиус поиска и уведомлений<select aria-label="Радиус поиска и уведомлений" className="radius" value={radius} onChange={e=>setRadius(Number(e.target.value))}>{RADII.map(n=><option key={n} value={n}>{km(n)}</option>)}</select></label><ErrorLine error={error}/><Primary onClick={go} busy={busy}>Хочу гулять <Icon name="arrow" size={23}/></Primary><p className="small muted">В списке появишься только на выбранное время. Сообщим в Telegram, если рядом появится компания, даже когда приложение закрыто.</p></section>:<>
          <ErrorLine error={error}/><section className="results"><div className="sectionHeading"><div><div className="eyebrow">Люди рядом</div><h2>{loaded&&!listError?`${people.length} ${people.length===1?"человек":people.length%10>=2&&people.length%10<=4&&(people.length<12||people.length>14)?"человека":"человек"}`:"Кто хочет гулять"}</h2></div><select className="radius" aria-label="Радиус поиска" value={radius} disabled={radiusBusy} onChange={e=>changeRadius(Number(e.target.value))}>{RADII.map(n=><option key={n} value={n}>{km(n)}</option>)}</select></div><ActivityChips value={filter} all onChange={v=>{setLoaded(false);setPeople([]);setFilter(v)}}/>
          {listError?<ErrorLine error={listError}/>:!loaded?<div className="card empty">Ищем компанию…</div>:people.length===0?<div className="card empty"><div className="emptyicon"><Icon name="near" size={35}/></div><h2>Пока тихо.</h2><p>Можешь закрыть приложение: мы сообщим в Telegram, когда появятся люди поблизости. Или расширь радиус.</p><button className="secondary" onClick={Share}>Поделиться Gulyai</button></div>:people.filter(p=>!hidden.includes(String(p.chat_id))).map(p=><PersonCard key={p.chat_id} person={p} onInvite={setInvite} onReport={setReport}/>)}
          <p className="small muted">Обновляется каждые 20 секунд. Расстояние приблизительное.</p></section></>}
        {!active&&<><HomeScreenShortcut/><div className="tip"><Icon name="pin" size={22}/><span>Настоящие встречи начинаются с одного «привет».</span></div></>}{active&&<Community count={count}/>}</>}
      </>:tab==="support"?<SupportPage/>:<section><div className="eyebrow">Настройки</div><h1>Мой профиль</h1><PersonCard person={profile}/><div className="card profileactions"><button className="secondary" onClick={onEdit}>Редактировать анкету</button><button className="secondary" onClick={Share}>Поделиться Gulyai</button><HomeScreenShortcut/><button className="secondary" onClick={()=>setTab("support")}>Написать в поддержку</button><HiddenPeople onUnhide={id=>setHidden(v=>v.filter(x=>x!==String(id)))}/><p className="small muted">Точная геолокация хранится для подбора людей рядом, но не передаётся в их анкеты. Контакты обмениваются после согласия. Администратор видит участников принятых приглашений. Анкета удаляется после 30 дней без выхода в онлайн. Жалобы и решения модератора сохраняются для безопасности.</p>{profile.expires_at&&<span className="small muted">Если не гулять, истечёт {new Date(profile.expires_at).toLocaleDateString("ru-RU")}</span>}<ErrorLine error={error}/>{deleting?<><p>Удалить анкету и фото? Для новой прогулки понадобится регистрация.</p><button className="danger" disabled={busy} onClick={remove}>Да, удалить</button><button className="textbutton" onClick={()=>setDeleting(false)}>Отмена</button></>:<button className="textbutton red" onClick={()=>setDeleting(true)}>Удалить мою анкету</button>}</div></section>}
    </main>
    <nav className="nav"><button className={tab==="near"?"active":""} onClick={()=>setTab("near")}><Icon name="near"/>Рядом</button><button className={tab==="support"?"active":""} onClick={()=>setTab("support")}><Icon name="chat"/>Поддержка</button><button className={tab==="profile"?"active":""} onClick={()=>setTab("profile")}><Icon name="user"/>Профиль</button></nav>
    {invite&&<InviteSheet person={invite} onClose={()=>setInvite(null)}/>}
    {report&&<ReportSheet person={report} onClose={()=>setReport(null)} onHidden={id=>{setHidden(v=>[...v,String(id)]);setPeople(v=>v.filter(p=>String(p.chat_id)!==String(id)))}}/>}
  </>
}

export default function App(){
  const [state,setState]=useState({loading:true,profile:null,telegram:null,error:""}),[editing,setEditing]=useState(false);
  const route=window.location.pathname.match(/^\/view-profile\/(\d+)\/?$/);
  const [viewed,setViewed]=useState(null),[viewReport,setViewReport]=useState(null);
  const [count,setCount]=useState(null);
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    let cancelled=false;const bridge=tg();bridge?.ready();bridge?.expand();
    if(!bridge?.initData){setState({loading:false,error:"Открой Gulyai через Telegram",profile:null,telegram:null});return}
    async function load(){
      try{
        if(route){const invite=new URLSearchParams(window.location.search).get("invite");const result=await request(`/api/profile/${route[1]}${invite?"?invite="+encodeURIComponent(invite):""}`);if(!cancelled){setViewed(result.profile);setState({loading:false,error:"",profile:null,telegram:null})}}
        else {const result=await request("/api/me");if(!cancelled)setState({loading:false,error:"",profile:result.profile,telegram:result.telegram,restricted:result.restricted});}
      }catch(e){if(!cancelled)setState({loading:false,error:errText(e),profile:null,telegram:null})}
    }
    load();if(!route)request("/api/stats").then(r=>{if(!cancelled&&Number.isFinite(r.count))setCount(r)}).catch(()=>{});return()=>{cancelled=true};
    // URL is fixed for this Telegram webview; retry reloads authenticated data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[retry]);
  const hasProfile=Boolean(state.profile);
  useEffect(()=>{window.scrollTo(0,0)},[editing,hasProfile]);
  const saved=p=>{setEditing(false);setState(s=>({...s,profile:p}));request("/api/stats").then(r=>{if(Number.isFinite(r.count))setCount(r)}).catch(()=>{});};
  return <div className="app"><header className="header"><Logo/><span className="headerBadge">в Telegram</span></header>
  {state.loading?<main className="page centered"><div className="loader"/><h2>Открываем Gulyai…</h2></main>:state.error?<main className="page centered"><h1>Откроем снова?</h1><p className="muted">{state.error}</p><Primary onClick={()=>{setState(s=>({...s,loading:true,error:""}));setRetry(n=>n+1)}}>Повторить</Primary><button className="secondary" onClick={()=>{window.location.href=BOT}}>Открыть бота</button></main>:state.restricted?<main className="page"><h1>Доступ ограничен</h1><p className="muted">Если не согласен с решением модерации, напиши администратору.</p><SupportPage/><button className="textbutton red" onClick={async()=>{if(window.confirm("Удалить свою анкету?")){try{await request("/api/delete-profile",{});setState(s=>({...s,profile:null}))}catch(e){window.alert(errText(e))}}}}>Удалить мою анкету</button></main>:viewed?<main className="page"><h1>Анкета</h1><PersonCard person={viewed} onReport={setViewReport}/><button className="secondary" onClick={openBot}>Вернуться к приглашению</button>{viewReport&&<ReportSheet person={viewReport} onClose={()=>setViewReport(null)} onHidden={()=>{}}/>}</main>:editing||!state.profile?<ProfileForm initial={state.profile} telegram={state.telegram} onSaved={saved} count={count} onBack={()=>setEditing(false)}/>:<Home profile={state.profile} telegram={state.telegram} onUpdate={saved} count={count} onEdit={()=>setEditing(true)}/>}
  </div>
}
