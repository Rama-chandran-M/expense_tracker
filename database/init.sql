CREATE DATABASE IF NOT EXISTS expense_tracker
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE expense_tracker;

CREATE TABLE IF NOT EXISTS users (
  id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  username VARCHAR(40) NOT NULL,
  pinHash VARCHAR(255) NOT NULL,
  createdAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updatedAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS categories (
  id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(80) NOT NULL,
  color VARCHAR(20) NOT NULL DEFAULT '#6366f1',
  icon VARCHAR(40) NOT NULL DEFAULT 'tag',
  userId INT NULL,
  createdAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_category_user_name (userId, name),
  KEY idx_categories_user (userId),
  CONSTRAINT fk_categories_user FOREIGN KEY (userId) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS subcategories (
  id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(80) NOT NULL,
  categoryId INT NOT NULL,
  userId INT NULL,
  createdAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_subcategory_category_user_name (categoryId, userId, name),
  KEY idx_subcategories_category (categoryId),
  KEY idx_subcategories_user (userId),
  CONSTRAINT fk_subcategories_category FOREIGN KEY (categoryId) REFERENCES categories (id) ON DELETE CASCADE,
  CONSTRAINT fk_subcategories_user FOREIGN KEY (userId) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS expenses (
  id INT NOT NULL AUTO_INCREMENT,
  title VARCHAR(160) NOT NULL,
  amount DECIMAL(12, 2) NOT NULL,
  expenseDate DATE NOT NULL,
  notes TEXT NULL,
  categoryId INT NOT NULL,
  subcategoryId INT NULL,
  userId INT NULL,
  createdAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updatedAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  KEY idx_expenses_date (expenseDate),
  KEY idx_expenses_category (categoryId),
  KEY idx_expenses_subcategory (subcategoryId),
  KEY idx_expenses_user (userId),
  CONSTRAINT fk_expenses_category FOREIGN KEY (categoryId) REFERENCES categories (id) ON DELETE RESTRICT,
  CONSTRAINT fk_expenses_subcategory FOREIGN KEY (subcategoryId) REFERENCES subcategories (id) ON DELETE RESTRICT,
  CONSTRAINT fk_expenses_user FOREIGN KEY (userId) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO categories (name, color, icon, userId)
SELECT seed.name, seed.color, seed.icon, NULL
FROM (
  SELECT 'Bike' AS name, '#3b82f6' AS color, 'bike' AS icon UNION ALL
  SELECT 'Food & Dining', '#f97316', 'utensils' UNION ALL
  SELECT 'Entertainment', '#a855f7', 'film' UNION ALL
  SELECT 'Groceries', '#22c55e', 'shopping-cart' UNION ALL
  SELECT 'Utilities', '#eab308', 'zap' UNION ALL
  SELECT 'Healthcare', '#ef4444', 'heart-pulse'
) seed
WHERE NOT EXISTS (
  SELECT 1 FROM categories c
  WHERE c.userId IS NULL AND LOWER(c.name) = LOWER(seed.name)
);

INSERT INTO subcategories (categoryId, userId, name)
SELECT c.id, NULL, s.name
FROM categories c
JOIN (
  SELECT 'Bike' AS cat_name, 'Petrol' AS name UNION ALL
  SELECT 'Bike', 'Insurance' UNION ALL
  SELECT 'Bike', 'Other Expenses' UNION ALL
  SELECT 'Food & Dining', 'Restaurant' UNION ALL
  SELECT 'Food & Dining', 'Snacks' UNION ALL
  SELECT 'Food & Dining', 'Others' UNION ALL
  SELECT 'Entertainment', 'Movies' UNION ALL
  SELECT 'Entertainment', 'Shuttle' UNION ALL
  SELECT 'Entertainment', 'Others' UNION ALL
  SELECT 'Groceries', 'Vegetables & Fruits' UNION ALL
  SELECT 'Groceries', 'Dairy & Pantry' UNION ALL
  SELECT 'Groceries', 'Others' UNION ALL
  SELECT 'Utilities', 'Electricity' UNION ALL
  SELECT 'Utilities', 'Internet & Mobile' UNION ALL
  SELECT 'Utilities', 'Water' UNION ALL
  SELECT 'Utilities', 'Others' UNION ALL
  SELECT 'Healthcare', 'Doctor & Clinic' UNION ALL
  SELECT 'Healthcare', 'Pharmacy' UNION ALL
  SELECT 'Healthcare', 'Others'
) s ON c.userId IS NULL AND LOWER(c.name) = LOWER(s.cat_name)
WHERE NOT EXISTS (
  SELECT 1 FROM subcategories sub
  WHERE sub.categoryId = c.id AND sub.userId IS NULL AND LOWER(sub.name) = LOWER(s.name)
);
