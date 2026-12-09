-- ========================================================
-- Database Schema: joyfull_gaming (JOYFULL GAMING)
-- ========================================================

CREATE DATABASE IF NOT EXISTS `joyfull_gaming`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `joyfull_gaming`;

-- 1. Tabel Units (Inventaris Unit PlayStation)
CREATE TABLE IF NOT EXISTS `units` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL,
  `type` VARCHAR(50) NOT NULL DEFAULT 'PS4',
  `hourly_rate` INT NOT NULL DEFAULT 8000,
  `status` ENUM('available', 'in_use', 'maintenance') NOT NULL DEFAULT 'available',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Tabel Rentals (Transaksi Sewa Unit)
CREATE TABLE IF NOT EXISTS `rentals` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `unit_id` INT NULL,
  `customer_name` VARCHAR(100) NOT NULL,
  `customer_phone` VARCHAR(30) NULL,
  `start_time` DATETIME NOT NULL,
  `end_time` DATETIME NOT NULL,
  `total_price` INT NOT NULL DEFAULT 0,
  `status` ENUM('active', 'completed', 'cancelled') NOT NULL DEFAULT 'active',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_rentals_status` (`status`),
  INDEX `idx_rentals_unit_id` (`unit_id`),
  INDEX `idx_rentals_end_time` (`end_time`),
  CONSTRAINT `fk_rentals_unit` FOREIGN KEY (`unit_id`) REFERENCES `units` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Tabel Expenses (Pencatatan Biaya Operasional / Pengeluaran)
CREATE TABLE IF NOT EXISTS `expenses` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `description` VARCHAR(255) NOT NULL,
  `amount` INT NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_expenses_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Tabel Products (Kantin POS: Snack & Minuman)
CREATE TABLE IF NOT EXISTS `products` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL,
  `category` ENUM('snack', 'drink') NOT NULL DEFAULT 'snack',
  `price` INT NOT NULL DEFAULT 0,
  `stock` INT NOT NULL DEFAULT 0,
  `image_url` VARCHAR(255) NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_category` (`category`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Tabel Product Sales (Nota / Transaksi Penjualan Produk)
CREATE TABLE IF NOT EXISTS `product_sales` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `invoice_no` VARCHAR(50) NOT NULL,
  `customer_name` VARCHAR(100) NOT NULL DEFAULT 'Pelanggan PS',
  `total_price` INT NOT NULL DEFAULT 0,
  `payment_method` VARCHAR(50) NOT NULL DEFAULT 'cash',
  `amount_paid` INT NOT NULL DEFAULT 0,
  `change_due` INT NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Tabel Product Sale Items (Rincian Item yang Terjual)
CREATE TABLE IF NOT EXISTS `product_sale_items` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `sale_id` INT NOT NULL,
  `product_id` INT NOT NULL,
  `product_name` VARCHAR(100) NOT NULL,
  `quantity` INT NOT NULL DEFAULT 1,
  `price` INT NOT NULL DEFAULT 0,
  `subtotal` INT NOT NULL DEFAULT 0,
  INDEX `idx_sale_id` (`sale_id`),
  CONSTRAINT `fk_sale` FOREIGN KEY (`sale_id`) REFERENCES `product_sales` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- Data Awal / Seed (Opsional jika tabel masih kosong)
-- ========================================================
INSERT INTO `units` (`name`, `type`, `hourly_rate`, `status`)
SELECT * FROM (
  SELECT 'PS4 - 01' AS name, 'PS4' AS type, 8000 AS hourly_rate, 'available' AS status UNION ALL
  SELECT 'PS4 - 02', 'PS4', 8000, 'available' UNION ALL
  SELECT 'PS5 - 01 (VIP)', 'PS5', 15000, 'available' UNION ALL
  SELECT 'PS3 - 01', 'PS3', 5000, 'available'
) AS tmp
WHERE NOT EXISTS (SELECT 1 FROM `units` LIMIT 1);

-- Seed Produk Kantin & Foto Dummy
INSERT INTO `products` (`name`, `category`, `price`, `stock`, `image_url`)
SELECT * FROM (
  SELECT 'Teh Pucuk Harum 350ml' AS name, 'drink' AS category, 4000 AS price, 24 AS stock, '/uploads/products/teh-pucuk.jpg' AS image_url UNION ALL
  SELECT 'Floridina Orange 350ml', 'drink', 4000, 20, '/uploads/products/floridina-orange.jpg' UNION ALL
  SELECT 'Kopi Good Day Freeze', 'drink', 5000, 15, '/uploads/products/kopi-good-day.jpg' UNION ALL
  SELECT 'Aqua Botol Dingin 600ml', 'drink', 3500, 30, '/uploads/products/aqua-botol.jpg' UNION ALL
  SELECT 'Coca-Cola Dingin 390ml', 'drink', 6000, 18, '/uploads/products/coca-cola.jpg' UNION ALL
  SELECT 'Pocari Sweat 500ml', 'drink', 8000, 12, '/uploads/products/pocari-sweat.jpg' UNION ALL
  SELECT 'Kratingdaeng Botol', 'drink', 7500, 10, '/uploads/products/kratingdaeng.jpg' UNION ALL
  SELECT 'Ultra Milk Cokelat 250ml', 'drink', 6500, 16, '/uploads/products/ultra-milk.jpg' UNION ALL
  SELECT 'Teh Botol Sosro Dingin', 'drink', 5000, 20, '/uploads/products/teh-botol-sosro.jpg' UNION ALL
  SELECT 'Nutrisari Jeruk Peras Dingin', 'drink', 4000, 25, '/uploads/products/nutrisari-jeruk.jpg' UNION ALL
  SELECT 'Indomie Goreng + Telur', 'snack', 10000, 50, '/uploads/products/indomie-goreng-telur.jpg' UNION ALL
  SELECT 'Indomie Kuah Kari Ayam', 'snack', 8000, 40, '/uploads/products/indomie-kuah-kari.jpg' UNION ALL
  SELECT 'Chitato Sapi Panggang 68g', 'snack', 11000, 15, '/uploads/products/chitato.jpg' UNION ALL
  SELECT 'Taro Net Seaweed 36g', 'snack', 5000, 20, '/uploads/products/taro-net.jpg' UNION ALL
  SELECT 'Kacang Garuda Rosta 100g', 'snack', 8000, 25, '/uploads/products/kacang-garuda.jpg' UNION ALL
  SELECT 'Beng-Beng Maxx', 'snack', 4000, 30, '/uploads/products/beng-beng.jpg' UNION ALL
  SELECT 'Pop Mie Pedas Dower', 'snack', 7500, 20, '/uploads/products/pop-mie.jpg' UNION ALL
  SELECT 'Qtela Singkong Balado', 'snack', 6000, 15, '/uploads/products/qtela-singkong.jpg' UNION ALL
  SELECT 'Piattos Sapi Panggang 75g', 'snack', 6500, 18, '/uploads/products/piattos.jpg' UNION ALL
  SELECT 'Oishi Pillows Cokelat', 'snack', 4500, 22, '/uploads/products/oishi-pillows.jpg'
) AS tmp
WHERE NOT EXISTS (SELECT 1 FROM `products` LIMIT 1);
