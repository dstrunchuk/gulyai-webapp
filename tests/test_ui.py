"""Offline mobile browser smoke test. No production HTTP requests."""
import time,json,os
from urllib.parse import urlparse
from pathlib import Path
from playwright.sync_api import sync_playwright
P=Path(__file__).resolve().parent/"previews";P.mkdir(exist_ok=True)
mock={"profile":None,"sent":False,"plan":None,"reported":False,"planned_invite":False}
def profile():
 return {"chat_id":"1","name":"Дима","age":"28","address":"Брест, Центр","activity":"Прогулка","vibe":"Поговорить","interests":"Кофе и вечерние прогулки","photo_url":None,"status":"offline","online_until":None,"nearby_radius_m":5000,"expires_at":"2027-01-23T20:00:00+00:00"}
def route(r):
 url=r.request.url
 if url.startswith("http://127.0.0.1:4173"):
  base=Path(__file__).resolve().parents[1]/"dist"
  target=base/urlparse(url).path.lstrip("/")
  if not target.is_file():target=base/"index.html"
  return r.fulfill(path=str(target))
 if url.startswith("https://telegram.org/"):return r.fulfill(status=200,body="",content_type="application/javascript")
 if not url.startswith("https://gulyai-backend-production.up.railway.app/"):return r.abort()
 headers={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"GET, POST, OPTIONS"}
 if r.request.method=="OPTIONS":return r.fulfill(status=204,headers=headers)
 path=url.split(".app",1)[1].split("?")[0]
 if path=="/api/me":data={"ok":True,"profile":mock["profile"],"telegram":{"first_name":"Дима","username":"demo"}}
 elif path=="/api/stats":data={"count":281,"total_created_min":281}
 elif path=="/api/form":mock["profile"]=profile();data={"ok":True,"profile":mock["profile"]}
 elif path=="/api/update-profile":
  post=r.request.post_data_json
  if post.get("status")=="online":
   assert post["latitude"]==52.09 and post["status_duration"]==1 and post["activity"]=="Кофе" and post["nearby_radius_m"]==2000,post
   mock["profile"].update(status="online",activity=post["activity"],online_until=int(time.time()*1000)+3600000,nearby_radius_m=post["nearby_radius_m"])
  else:
   assert post=={"nearby_radius_m":1000},post
   mock["profile"]["nearby_radius_m"]=post["nearby_radius_m"]
  data={"ok":True,"profile":mock["profile"]}
 elif path=="/api/people":data=[{"chat_id":"2","name":"Анна","age":26,"distance_m":500,"address":"Брест","activity":"Кофе","vibe":"Поговорить","interests":"Люблю уютные кофейни и длинные прогулки","status":"online","photo_url":None},{"chat_id":"3","name":"Максим","age":28,"distance_m":1500,"address":"Брест","activity":"С собакой","vibe":"Просто пройтись","interests":"Парки, набережная, собаки","status":"online","photo_url":None}]
 elif path=="/api/send-meet-request":
  assert r.request.post_data_json["to"]=="2";mock["sent"]=True;data={"ok":True}
 elif path=="/api/report":
  body=r.request.post_data_json
  assert body["target"]=="3" and body["reason"]=="Спам" and body["hide"] is True
  mock["reported"]=True;data={"ok":True,"hidden":True}
 elif path=="/api/plans/me":data={"ok":True,"plan":mock["plan"]}
 elif path=="/api/plans":
  body=r.request.post_data_json; assert body["latitude"]==52.09 and body["activity"]=="Прогулка"
  mock["plan"]={"chat_id":"1","starts_at":body["starts_at"],"ends_at":body["starts_at"],"activity":body["activity"],"note":body["note"],"timezone":body["timezone"]}
  data={"ok":True,"plan":mock["plan"]}
 elif path=="/api/plans/people":data=[{"chat_id":"2","name":"Анна","age":26,"distance_m":500,"address":"Брест","activity":"Прогулка","status":"offline","plan":{**mock["plan"],"chat_id":"2"},"interests":"Встречаемся заранее"}]
 elif path=="/api/plans/invite":
  assert r.request.post_data_json["to"]=="2";mock["planned_invite"]=True;data={"ok":True}
 elif path=="/api/plans/cancel":mock["plan"]=None;data={"ok":True}
 elif path=="/api/support":
  assert r.request.post_data_json["message"]=="Тест поддержки";data={"ok":True}
 elif path=="/api/set-offline":mock["profile"].update(status="offline",online_until=None);data={"ok":True}
 elif path=="/api/delete-profile":mock["profile"]=None;data={"ok":True}
 elif path.startswith("/api/profile/"):data={"ok":True,"profile":{"chat_id":"2","name":"Анна","age":26,"activity":"Кофе","interests":"Люблю парки","status":"online","address":"Брест"}}
 else:raise AssertionError(path)
 r.fulfill(status=200,json=data,headers=headers)
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get("CHROME_BIN","/usr/bin/chromium"),headless=True,args=["--no-sandbox"])
 context=browser.new_context(viewport={"width":390,"height":844},device_scale_factor=2,is_mobile=True,has_touch=True,locale="ru-RU",geolocation={"latitude":52.09,"longitude":23.69},permissions=["geolocation"])
 page=context.new_page();page.route("**/*",route);page.add_init_script("window.Telegram={WebApp:{initData:'MOCk-SIGNED-TEST',ready(){},expand(){},close(){},openTelegramLink(){}, isVersionAtLeast(){return true},checkHomeScreenStatus(cb){cb(window._shortcutAdded?'added':'missed')},onEvent(n,cb){window._shortcutCallback=cb},offEvent(){},addToHomeScreen(){window._shortcutAdded=true;window._shortcutCallback?.()}}};")
 errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
 page.goto("http://127.0.0.1:4173/")
 page.get_by_text("Выйди из экрана.").wait_for()
 page.get_by_text("281+").wait_for()
 page.evaluate("window.scrollTo(0,0)");page.screenshot(path=str(P/"01-onboarding.png"),full_page=False)
 page.get_by_label("Возраст, 18+").fill("28")
 page.get_by_role("button",name="Определить местоположение").click()
 page.get_by_text("Местоположение получено").wait_for()
 assert page.get_by_label("Город и район").input_value()=="Брест"
 page.get_by_label("Город и район").fill("Брест, Центр")
 page.get_by_role("checkbox").check()
 page.get_by_role("button",name="Продолжить").click()
 page.get_by_text("Привет, Дима!").wait_for()
 page.get_by_role("button",name="Добавить на главный экран").click()
 page.get_by_role("button",name="Добавить на главный экран").wait_for(state="hidden")
 assert page.evaluate("window._shortcutAdded")
 page.evaluate("window.scrollTo(0,0)");page.screenshot(path=str(P/"02-home.png"),full_page=False)
 page.get_by_role("button",name="Поддержка",exact=True).click()
 page.get_by_role("button",name="Вопросы и ответы").wait_for()
 page.get_by_role("button",name="Обсуждения Gulyai").wait_for()
 page.get_by_label("Твой вопрос").fill("Тест поддержки")
 page.get_by_role("button",name="Отправить вопрос").click()
 page.get_by_text("Вопрос отправлен!").wait_for()
 page.screenshot(path=str(P/"05-support.png"),full_page=False)
 page.get_by_role("button",name="Рядом",exact=True).click()
 page.get_by_role("button",name="Кофе").click()
 page.get_by_label("Радиус поиска и уведомлений").select_option("2000")
 page.get_by_role("button",name="Хочу гулять").click()
 page.get_by_text("Анна, 26").wait_for()
 page.get_by_label("Радиус поиска",exact=True).select_option("1000")
 page.get_by_label("Радиус поиска",exact=True).wait_for()
 page.wait_for_function("document.querySelector('[aria-label=\"Радиус поиска\"]').disabled === false")
 assert mock["profile"]["nearby_radius_m"]==1000
 page.locator(".results").scroll_into_view_if_needed();page.evaluate("window.scrollTo(0,document.querySelector('.results').offsetTop-80)");page.screenshot(path=str(P/"03-people.png"),full_page=False)
 page.get_by_role("button",name="Предложить встречу").first.click()
 page.get_by_role("button",name="Отправить приглашение").click()
 page.get_by_text("Приглашение отправлено!").wait_for()
 assert mock["sent"]
 page.screenshot(path=str(P/"04-invite.png"),full_page=False)
 page.get_by_role("button",name="Отлично").click()
 page.get_by_role("button",name="Пожаловаться / скрыть").last.click()
 page.get_by_label("Причина").select_option("Спам")
 page.get_by_role("button",name="Отправить жалобу").click()
 page.get_by_text("Жалоба передана администратору.").wait_for()
 assert mock["reported"]
 page.screenshot(path=str(P/"06-report.png"),full_page=False)
 page.get_by_role("button",name="Понятно").click()
 page.get_by_role("button",name="Завершить прогулку").click()
 page.get_by_role("button",name="Хочу гулять").wait_for()
 page.get_by_role("button",name="Запланировать",exact=True).click()
 page.get_by_role("button",name="Прогулка").click()
 page.get_by_label("Общественное место (необязательно)").fill("У фонтана")
 page.get_by_role("button",name="Сохранить план").click()
 page.get_by_text("Похожие планы рядом").wait_for()
 page.get_by_text("Анна, 26").wait_for()
 page.screenshot(path=str(P/"07-plan.png"),full_page=False)
 page.get_by_role("button",name="Предложить встречу").click()
 page.get_by_role("button",name="Отправить приглашение").click()
 page.get_by_text("Приглашение отправлено!").wait_for()
 assert mock["planned_invite"]
 page.get_by_role("button",name="Отлично").click()
 page.get_by_role("button",name="Отменить план").click()
 page.get_by_text("Запланировать прогулку").wait_for()
 page.get_by_role("button",name="Гулять сейчас").click()
 page.get_by_role("button",name="Профиль",exact=True).click()
 page.get_by_role("button",name="Удалить мою анкету").click()
 page.get_by_role("button",name="Да, удалить").click()
 page.get_by_text("Выйди из экрана.").wait_for()
 page.goto("http://127.0.0.1:4173/view-profile/2?invite=test")
 page.get_by_text("Анна, 26").wait_for()
 assert not errors,errors
 browser.close()
print("PASS: mobile onboarding, profile save, location, activity, people, invitation, stop, deletion, shared profile; production network fully intercepted.")
