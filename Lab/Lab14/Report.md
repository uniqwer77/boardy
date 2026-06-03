![вывод passport:install с Client ID](screenshots/01-passport-install.png)
![passport:client --public с redirect_uri](screenshots/02-spa-client.png)
Публичный клиент не хранит client_secret, потому что код JavaScript выполняется в браузере пользователя и любой секрет можно посмотреть через DevTools. PKCE заменяет client_secret связкой code_verifier и code_challenge. При запросе авторизации отправляется code_challenge, а при обмене code на токен - code_verifier. Это защищает от перехвата authorization code. Даже если злоумышленник получит code, он не сможет обменять его на access token без правильного code_verifier.
![код AuthServiceProvider](screenshots/03-token-ttl.png)
Access token делается коротким, чтобы уменьшить последствия его компрометации. Refresh token живёт долго, чтобы пользователь не входил заново слишком часто. Если access token будет жить 24 часа, то при его краже злоумышленник сможет пользоваться API целые сутки без необходимости обновлять токен.
![успешный обмен code → access_token + refresh_token](screenshots/04-pkce-curl.png)
Этот OAuth Flow прошёл следующие этапы:
Генерация code_verifier.
Генерация code_challenge.
Запрос на /oauth/authorize.
Получение authorization code.
Отправка authorization code и code_verifier на /oauth/token.
Получение access_token и refresh_token.
![SHOW DATABASES; показывает обе БД](screenshots/05-databases.png)
![DESCRIBE boardy_api.comments; показывает author_name](screenshots/06-comments-schema.png)
Таблица comments находится в отдельной БД FastAPI и физически не связана с таблицами posts и users из Laravel. Поэтому внешние ключи использовать нельзя. Целостность данных обеспечивается на уровне приложения: Laravel публикует события, а FastAPI синхронизирует свои данные через Redis.
![GET /api/posts/1/comments возвращает данные из boardy_api](screenshots/07-fastapi-db.png)
![curl с Passport JWT → 200](screenshots/08-rs256-success.png)
![curl с подменённым токеном → 401](screenshots/09-rs256-fail.png)
RS256 использует пару ключей: приватный ключ подписывает токены; публичный ключ только проверяет подпись. FastAPI не знает приватный ключ и не может выпускать поддельные токены. При HS256 все сервисы должны знать один общий секрет, что менее безопасно для распределённой системы.
![четыре успешных запроса по очереди](screenshots/10-crud-all.png)
author_name передаётся в запросе потому что имя пользователя может измениться. Если записать имя в JWT как custom claim, то после смены имени пришлось бы перевыпускать все токены.
![403 Forbidden при попытке](screenshots/11-owner-check.png)
Проверка владельца находится в обработчиках PUT и DELETE:
if int(existing['author_id']) != int(user['sub']):
    raise HTTPException(403)
Если убрать проверку, любой авторизованный пользователь сможет изменять и удалять любые комментарии.
![код CORSMiddleware с конкретным origin](screenshots/12-cors-config.png)
Браузер запрещает использовать:
allow_origins=["*"]
allow_credentials=True
потому что тогда куки отправлялись бы на любой сайт. Это создало бы серьёзную угрозу безопасности.
![в DevTools console вывод сгенерированных значений](screenshots/13-pkce-utils.png)
code_challenge отправляется в /authorize. code_verifier отправляется позже в /token. Сервер сравнивает их между собой. Если перепутать местами, проверка PKCE завершится ошибкой.
![DevTools → Network → редирект на /oauth/authorize с code_challenge и state](screenshots/14-login-redirect.png)
![обратный редирект с code и state](screenshots/15-login-callback.png)
![DevTools → POST /oauth/token → response с access_token](screenshots/16-token-exchange.png)
Проверка state защищает от CSRF-атак на OAuth Flow. Без проверки злоумышленник может подставить пользователю свой authorization code и привязать его сессию к своему аккаунту.
![DevTools → Application → Cookies → refresh_token с HttpOnly и Secure](screenshots/17-refresh-cookie.png)
Если хранить refresh token в localStorage и сайт получит XSS, вредоносный JavaScript сможет украсть токен. HttpOnly Cookie не доступна через JavaScript и защищает от такого сценария.
![DevTools → Network → 401 → автоматический POST /oauth/token → новый запрос с новым токеном](screenshots/18-silent-refresh.png)
![redis-cli ping → PONG, ufw status показывает 6379 deny](screenshots/19-redis-ping.png)
![redis-cli monitor при создании поста](screenshots/20-laravel-publish.png)
Redis Pub/Sub лучше чем Http::post(): нет жёсткой зависимости Laravel от FastAPI; один publish может обслуживать несколько подписчиков; меньше связности между сервисами; проще масштабировать систему.
![логи Uvicorn при старте: subscriber запущен](screenshots/21-subscriber-running.png)
![публикация в Redis → broadcast в WS → два браузера получили](screenshots/22-broadcast-flow.png)
![redis-cli monitor при изменении имени через tinker или профиль](screenshots/23-user-renamed.png)
UserObserver вызывается автоматически механизмом Eloquent Events. В AppServiceProvider зарегистрировано:
User::observe(UserObserver::class);
После этого Laravel автоматически вызывает методы observer при событиях created, updated, deleted и других.
![SELECT author_name из comments ДО смены имени](screenshots/24-denorm-before.png)
![после смены имени, author_name обновился](screenshots/25-denorm-after.png)
Eventual consistency означает, что данные в разных сервисах могут быть временно не синхронизированы, но через некоторое время придут к согласованному состоянию.
Небольшая задержка возможна:
при доставке сообщения Redis;
при высокой нагрузке;
при временной недоступности FastAPI.
Поэтому сразу после изменения имени комментарии могут ещё несколько миллисекунд или секунд содержать старое значение.
![пост создан в одном, виден во втором без F5](screenshots/26-two-browsers-post.png)
![все три операции (создать/изменить/удалить) видны во втором браузере](screenshots/27-two-browsers-comment.png)
![в коде нет Http::post() к FastAP](screenshots/28-no-http-callback.png)
![нет location /internal в Nginx конфиге](screenshots/29-nginx-no-internal.png)