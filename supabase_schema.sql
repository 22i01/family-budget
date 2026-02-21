-- ============================================================
--  СЕМЕЙНЫЙ БЮДЖЕТ — SQL схема для Supabase
--  Выполните этот SQL в Supabase → SQL Editor → New query
-- ============================================================

-- 1. Категории
CREATE TABLE categories (
  id         BIGSERIAL PRIMARY KEY,
  name       TEXT        NOT NULL,
  icon       TEXT        NOT NULL DEFAULT '📦',
  color      TEXT        NOT NULL DEFAULT '#5B7FFF',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Расходы
CREATE TABLE expenses (
  id         BIGSERIAL PRIMARY KEY,
  cat_id     BIGINT      NOT NULL REFERENCES categories(id) ON DELETE SET NULL,
  amount     NUMERIC     NOT NULL CHECK (amount > 0),
  description TEXT       NOT NULL,
  comment    TEXT        NOT NULL DEFAULT '',
  date       DATE        NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Индексы для быстрой фильтрации по дате
CREATE INDEX idx_expenses_date    ON expenses(date);
CREATE INDEX idx_expenses_cat_id  ON expenses(cat_id);

-- ── Включить Realtime для обеих таблиц ─────────────────────
-- Supabase Dashboard → Database → Replication → выбрать таблицы:
-- categories, expenses → Enable

-- ── Row Level Security (открыто для семьи — защита паролём на фронте) ──
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses   ENABLE ROW LEVEL SECURITY;

CREATE POLICY "allow_all_categories" ON categories FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow_all_expenses"   ON expenses   FOR ALL USING (true) WITH CHECK (true);

-- ── Дефолтные категории ────────────────────────────────────
INSERT INTO categories (name, icon, color) VALUES
  ('Продукты',     '🛒', '#4E9AF1'),
  ('Бензин',       '⛽', '#F06292'),
  ('Коммунальные', '🏠', '#4DB6AC'),
  ('Газ',          '🔥', '#FFB74D'),
  ('Аптека',       '💊', '#BA68C8'),
  ('Кафе',         '☕', '#A1887F'),
  ('Одежда',       '👗', '#F48FB1'),
  ('Развлечения',  '🎮', '#64B5F6');

-- ── Тестовые расходы (опционально, можно удалить) ──────────
INSERT INTO expenses (cat_id, amount, description, comment, date) VALUES
  (1, 15800, 'Magnum',          '',            CURRENT_DATE - 3),
  (1, 4200,  'Овощи',           '',            CURRENT_DATE - 7),
  (2, 8500,  'АИ-95',           'Заправка',    CURRENT_DATE - 5),
  (3, 6400,  'Свет',            '',            CURRENT_DATE - 10),
  (4, 3800,  'Газ',             '',            CURRENT_DATE - 10),
  (5, 5600,  'Аптека',          '',            CURRENT_DATE - 8),
  (6, 12000, 'Ужин',            'Семья',       CURRENT_DATE - 2),
  (7, 18500, 'Детская одежда',  '',            CURRENT_DATE - 1);
