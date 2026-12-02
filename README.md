# Library API

REST API для управления библиотекой на **Node.js**, **Express** и **PostgreSQL** с аутентификацией по **JWT**, хешированием паролей через **Argon2id** и разграничением ролей (`reader` / `admin`).

## Стек технологий

- **Backend:** Node.js, Express
- **База данных:** PostgreSQL (`pg`)
- **Безопасность:** `argon2` (Argon2id), `jsonwebtoken` (JWT)
- **Окружение и разработка:** `dotenv`, `nodemon`

## Структура проекта

```text
Library-api/
├── Config/
│   └── db.js                        # Подключение к PostgreSQL и пул соединений
├── Controllers/
│   ├── authController.js            # Регистрация, вход, профиль
│   ├── booksController.js           # CRUD и фильтрация книг
│   ├── loansController.js           # Выдача и возврат книг, история
│   └── usersController.js           # Список пользователей (admin)
├── Middleware/
│   └── authMiddleware.js            # Проверка JWT и ролей (reader / admin)
├── Routes/
│   ├── registerRoutes.js
│   ├── loginRoutes.js
│   ├── booksRoutes.js
│   ├── loansRoutes.js
│   └── usersRoutes.js
├── postman/
│   └── Library.postman_collection.json
├── schema.sql                       # SQL-схема таблиц users, books, loans
├── .env.example                     # Шаблон переменных окружения
├── index.js                         # Точка входа Express-сервера
└── package.json
```

## Установка и запуск

1. Установите зависимости:

   ```bash
   npm install
   ```

2. Настройте переменные окружения:

   Скопируйте `.env.example` в `.env` и укажите свои данные подключения к PostgreSQL и секретный ключ `JWT_SECRET` (минимум 64 символа):

   ```bash
   cp .env.example .env
   ```

3. Создайте таблицы в PostgreSQL:

   Выполните SQL-скрипт из файла `schema.sql` в вашей базе данных (через `pgAdmin` или `psql`).

4. Запустите сервер:

   ```bash
   npm run dev
   ```

   Сервер запустится на `http://localhost:3000` (или на порту из `PORT`).

## Основные эндпоинты

### Аутентификация (`/api/auth`)

- `POST /api/auth/register` — регистрация нового читателя (`name`, `email`, `password`)
- `POST /api/auth/login` — вход и получение JWT-токена (`email`, `password`)
- `GET /api/auth/profile` — получение профиля текущего пользователя (требуется `Bearer <token>`)

### Книги (`/api/books`)

- `GET /api/books` — список книг (поддерживает query-параметры `search`, `author`, `genre`, `available`, `limit`)
- `GET /api/books/:id` — получить книгу по ID
- `POST /api/books` — добавить книгу (только `admin`)
- `PUT /api/books/:id` — полностью обновить книгу (только `admin`)
- `PATCH /api/books/:id` — частично обновить книгу (только `admin`)
- `DELETE /api/books/:id` — удалить книгу (только `admin`)

### Выдачи и возврат (`/api/loans`)

- `POST /api/loans` — взять книгу (`{ "book_id": 1 }`) (требуется токен)
- `PATCH /api/loans/:id/return` — вернуть книгу по ID выдачи (требуется токен)
- `GET /api/loans/my` — история выдач текущего пользователя (требуется токен)
- `GET /api/loans` — все выдачи в системе (только `admin`)

### Пользователи (`/api/users`)

- `GET /api/users` — список всех пользователей без паролей и хешей (только `admin`)

## Тестирование в Postman

1. Импортируйте файл `postman/Library.postman_collection.json` в Postman.
2. Зарегистрируйте пользователя через `POST /api/auth/register` и выполните `POST /api/auth/login` для получения токена.
3. Передавайте токен во вкладке **Authorization → Bearer Token** для защищённых маршрутов.
4. Для проверки прав администратора обновите роль пользователя в БД:

   ```sql
   UPDATE users SET role = 'admin' WHERE email = 'reader1@test.com';
   ```

5. После смены роли выполните повторный вход (`POST /api/auth/login`), чтобы получить актуальный токен.