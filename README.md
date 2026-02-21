# 🏡 Семейный бюджет

Приложение учёта семейных расходов с реальным временем синхронизации через **Supabase** (PostgreSQL).

## 🚀 Быстрый старт — 4 шага

---

### Шаг 1 — Создать базу данных Supabase (бесплатно)

1. Зайдите на [supabase.com](https://supabase.com) → **Start your project**
2. Войдите через GitHub
3. Нажмите **New project**, введите название `family-budget`, придумайте пароль БД
4. Подождите ~2 минуты пока проект создаётся
5. Перейдите в **SQL Editor** → **New query**
6. Скопируйте содержимое файла `supabase_schema.sql` и нажмите **Run**
7. Перейдите в **Database** → **Replication** → включите таблицы `categories` и `expenses`

---

### Шаг 2 — Получить ключи Supabase

1. В вашем проекте Supabase: **Settings** → **API**
2. Скопируйте:
   - **Project URL** (выглядит как `https://xxxx.supabase.co`)
   - **anon / public** key (длинная строка)

---

### Шаг 3 — Настроить проект

```bash
# Клонируйте или скачайте этот проект
git clone https://github.com/ВАШ_НИК/family-budget.git
cd family-budget

# Создайте файл .env
cp .env.example .env
```

Откройте `.env` и вставьте ваши ключи:

```
REACT_APP_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
REACT_APP_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6...
```

```bash
# Установите зависимости и запустите
npm install
npm start
```

Откроется браузер на `http://localhost:3000` — пароль `family2025`

---

### Шаг 4 — Выложить на GitHub Pages / Vercel (доступ с любого устройства)

#### Вариант A — Vercel (рекомендуется, 2 минуты):

1. Залейте код на GitHub:
   ```bash
   git init
   git add .
   git commit -m "first commit"
   git remote add origin https://github.com/ВАШ_НИК/family-budget.git
   git push -u origin main
   ```
2. Зайдите на [vercel.com](https://vercel.com) → **New Project** → выберите репозиторий
3. В разделе **Environment Variables** добавьте:
   - `REACT_APP_SUPABASE_URL` = ваш URL
   - `REACT_APP_SUPABASE_ANON_KEY` = ваш ключ
4. Нажмите **Deploy**
5. Получите ссылку вида `https://family-budget-xxxx.vercel.app`

#### Вариант B — GitHub Pages:

```bash
npm install --save-dev gh-pages
```

Добавьте в `package.json`:
```json
"homepage": "https://ВАШ_НИК.github.io/family-budget",
"scripts": {
  "predeploy": "npm run build",
  "deploy": "gh-pages -d build"
}
```

```bash
npm run deploy
```

---

## 📱 Использование с телефона

После деплоя просто откройте ссылку в браузере телефона. Можно добавить на главный экран:
- **iPhone**: Safari → кнопка «Поделиться» → «На экран Домой»
- **Android**: Chrome → меню ⋮ → «Добавить на главный экран»

---

## 🔑 Смена пароля

Откройте `src/App.js`, найдите строку:
```js
const PASSWORD = 'family2025';
```
Измените на свой пароль и задеплойте снова.

---

## 🏗️ Структура проекта

```
family-budget/
├── public/
│   └── index.html
├── src/
│   ├── lib/
│   │   └── supabase.js      # Supabase клиент
│   ├── App.js               # Главный компонент
│   ├── styles.css           # Все стили
│   └── index.js             # Точка входа
├── supabase_schema.sql      # SQL схема БД
├── .env.example             # Шаблон переменных окружения
├── .gitignore
└── package.json
```

---

## ⚡ Реальное время

Приложение использует **Supabase Realtime** (WebSocket). Когда вы с телефона добавляете расход — жена на ноутбуке видит его **мгновенно**, без обновления страницы.

---

## 🛡️ Безопасность

- Данные хранятся в вашей личной БД Supabase
- Пароль проверяется на фронте (защита от случайных людей)
- RLS политики открыты — для семейного использования этого достаточно
- Если нужна полная безопасность — включите Supabase Auth (email/password)
