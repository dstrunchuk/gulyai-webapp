export const API = (import.meta.env.VITE_API_URL || "https://gulyai-backend-production.up.railway.app").replace(/\/$/, "");
export const tg = () => window.Telegram?.WebApp;
export async function request(path, body, signal) {
  const init = tg()?.initData;
  if (!init) throw new Error("Открой Gulyai через Telegram");
  const headers = {"X-Telegram-Init-Data": init};
  const form = body instanceof FormData;
  if (body !== undefined && !form) headers["Content-Type"] = "application/json";
  let response;
  try {
    response = await fetch(API + path, {method:body===undefined?"GET":"POST",headers,body:body===undefined?undefined:form?body:JSON.stringify(body),signal});
  } catch (error) {
    if (error.name==="AbortError") throw error;
    throw new Error("Нет связи с сервером. Проверь интернет и попробуй снова.");
  }
  let data;
  try { data=await response.json(); } catch { throw new Error("Сервер временно недоступен"); }
  if (!response.ok || data?.ok===false) {
    throw new Error(typeof data?.detail==="string"?data.detail:typeof data?.error==="string"?data.error:"Не удалось выполнить действие");
  }
  return data;
}
export function position() {
  return new Promise((resolve,reject)=>{
    if (!navigator.geolocation) return reject(new Error("Геолокация недоступна на этом устройстве"));
    navigator.geolocation.getCurrentPosition(p=>resolve({latitude:p.coords.latitude,longitude:p.coords.longitude}),()=>reject(new Error("Разреши геолокацию в Telegram и попробуй ещё раз")),{enableHighAccuracy:true,timeout:15000,maximumAge:0});
  });
}
