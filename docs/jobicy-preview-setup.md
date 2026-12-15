# Jobicy: перше ввімкнення на тестовому сайті

**Ключ Jobicy не потрібен.** Доступ потрібен лише до PostgreSQL: окремо на читання та ручне оновлення. Не копіюйте паролі, URL підключення або ключі в чат, GitHub, SQL Editor чи код.

## 1. Підготуйте ізольований Supabase Preview

1. Відкрийте саме тестовий проєкт Supabase. Перевірте його project ref у Dashboard і що тестовий сайт використовує цей проєкт для Auth та БД. Не використовуйте production-БД. SQL не може надійно відрізнити ваші два проєкти, якщо в них скопійовано одного користувача.
2. У **Authentication → Users** скопіюйте UUID свого тестового користувача. У файлі Jobicy-Preview-Setup.sql замініть єдине <SUPABASE_OWNER_UUID> цим UUID.
3. У **SQL Editor → New query** вставте весь файл та натисніть **Run** один раз. Результат першого запуску: 2 рядки, в обох login_enabled=false. У разі помилки транзакція відкочується. Повтор для того самого власника не ротує паролі, не вмикає ролі й не змінює дані; наявну чужу або часткову схему скрипт не перезапише. Не розширюйте привілеї у відповідь на помилку.

**Перевірте наявні права Preview.** SQL не відкликає глобальні або вже надані права. Перед активацією перевірте, що PUBLIC не дозволяє цим ролям CREATE у робочих схемах або EXECUTE небажаних SECURITY DEFINER функцій. Якщо такі права є, не вмикайте логіни: перевірте призначення прав із адміністратором, не відкликайте їх автоматично.

Файл формується з того самого коду міграцій: node scripts/build-jobicy-preview-bootstrap.mjs > Jobicy-Preview-Setup.sql. Застосуйте його лише після того, як гілка тестового сайту містить приватну інтеграцію Jobicy. Окремо запускати 0025–0028 або db:migrate для Jobicy не потрібно.

## 2. Задайте два паролі без SQL-історії

У Supabase **Connect → Session pooler** скопіюйте хост і project ref того самого тестового проєкту. В **Database Settings → SSL Configuration** завантажте CA. У локальному терміналі з psql:

~~~sh
PGSSLMODE=verify-full PGSSLROOTCERT="/шлях/до/завантаженого-сертифіката.crt" \
  psql -X -W -h "<SESSION_POOLER_HOST>" -p 5432 -d postgres -U "postgres.<PREVIEW_PROJECT_REF>"
~~~

psql окремо запитає пароль адміністратора БД. Не вставляйте його в команду. У цьому сеансі, з двома різними випадковими паролями зі свого менеджера:

~~~psql
\set ON_ERROR_STOP on
BEGIN;
\password jobsearch_jobicy_reader
\password jobsearch_jobicy_writer
ALTER ROLE jobsearch_jobicy_reader LOGIN;
ALTER ROLE jobsearch_jobicy_writer LOGIN;
COMMIT;
\q
~~~

Перед ALTER ROLE переконайтеся, що обидва запити паролів завершилися успішно. Якщо один не вдався, виконайте ROLLBACK; ролі залишаться NOLOGIN. [Команда psql \password](https://www.postgresql.org/docs/17/app-psql.html) не пише відкритого пароля в історію або журнал SQL. Використовуйте фактичні [параметри Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres#direct-connections), а не вигадуйте хост за назвою регіону.

## 3. Додайте змінні до однієї Preview-гілки

У Vercel: **Project → Settings → Environment Variables**. Виберіть середовище **Preview** і тільки гілку, на якій є інтеграція та ізольована БД:

| Назва | Значення |
|---|---|
| JOBICY_MODE | preview-smoke |
| JOBICY_ORIGIN | HTTPS-адреса Preview-гілки vercel.app без кінцевого слеша. Сервер приймає VERCEL_BRANCH_URL або VERCEL_URL цього деплою. |
| JOBICY_OWNER_ID | Той самий UUID користувача, що у SQL. |
| JOBICY_READER_URL | postgresql://jobsearch_jobicy_reader.<PREVIEW_PROJECT_REF>:<READER_PASSWORD>@<SESSION_POOLER_HOST>:5432/postgres |
| JOBICY_WRITER_URL | postgresql://jobsearch_jobicy_writer.<PREVIEW_PROJECT_REF>:<WRITER_PASSWORD>@<SESSION_POOLER_HOST>:5432/postgres |

У URL закодуйте спеціальні символи пароля (наприклад, @ → %40) або згенеруйте довгі випадкові паролі з літер і цифр. Без NEXT_PUBLIC, параметрів після ?, # і зовнішніх лапок. URL мають вказувати на один хост, порт і БД. Не замінюйте загальну DATABASE_URL. Сервер перевіряє TLS та DNS-імʼя. Якщо Supabase Session pooler повертає `SELF_SIGNED_CERT_IN_CHAIN`, завантажте CA в **Database → Settings → SSL Configuration** саме з тестового проєкту. Додайте PEM без зовнішніх лапок як `JOBICY_DB_CA_PEM` лише для тієї самої Preview-гілки. Змінна приймає один дійсний CA, а перевірка сертифіката та імені хоста залишається ввімкненою для обох ролей. Без цієї змінної діє стандартне сховище довіри Node.js. Не використовуйте IP чи `NODE_TLS_REJECT_UNAUTHORIZED=0`. Переконайтеся, що Vercel надає [системні змінні](https://vercel.com/docs/environment-variables/system-environment-variables).

[Перевипустіть потрібний Preview](https://vercel.com/docs/environment-variables/managing-environment-variables). Увійдіть цим користувачем, відкрийте **Вакансії → Джерело → Jobicy** на першій сторінці. Для цього пілота одне натискання **Оновити Jobicy** робить не більш як один анонімний запит. Якщо API поверне наступну сторінку, цей пробний запуск буде неповним і нічого не опублікує. Переконайтеся, що без входу, від імені іншого користувача та в production нічого не змінилося. Не копіюйте змінні в Production до перевірки TLS/логінів і окремого рішення про запуск.

**Швидко вимкнути:** приберіть JOBICY_MODE та перевипустіть Preview. Щоб також заблокувати на рівні БД, адміністратор спочатку відкликає EXECUTE на write_owned_jobicy для writer і вимикає прив'язку; потім за потреби ставить NOLOGIN. Сам NOLOGIN не завершує сесії, уже відкриті до зміни.
