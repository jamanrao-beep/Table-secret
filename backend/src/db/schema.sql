-- ==============================================================
-- Table Secret (AS 426 Studios) - Complete MySQL Database Schema
-- Compatible with Hostinger MySQL 8.0+ and MariaDB 10.5+
-- ==============================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- 1. Core Menu Store
CREATE TABLE IF NOT EXISTS `menu` (
  `id` VARCHAR(80) NOT NULL PRIMARY KEY,
  `data` LONGTEXT NOT NULL,
  `revision` INT NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Restaurants
CREATE TABLE IF NOT EXISTS `restaurants` (
  `id` VARCHAR(80) NOT NULL PRIMARY KEY,
  `name` VARCHAR(150) NOT NULL,
  `slug` VARCHAR(150) NOT NULL,
  `address` VARCHAR(300) NOT NULL DEFAULT '',
  `contact_phone` VARCHAR(40) NOT NULL DEFAULT '',
  `contact_email` VARCHAR(190) NOT NULL DEFAULT '',
  `welcome_message` VARCHAR(300) NOT NULL DEFAULT '',
  `note` TEXT NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'active',
  `manager_qr_visible` TINYINT(1) NOT NULL DEFAULT 1,
  `archived_at` VARCHAR(40) NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  UNIQUE KEY `idx_restaurants_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Accounts & Staff
CREATE TABLE IF NOT EXISTS `accounts` (
  `id` VARCHAR(80) NOT NULL PRIMARY KEY,
  `email` VARCHAR(190) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `name` VARCHAR(150) NOT NULL DEFAULT '',
  `role` VARCHAR(30) NOT NULL DEFAULT 'admin',
  `restaurant_id` VARCHAR(80) NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'active',
  `must_change_password` TINYINT(1) NOT NULL DEFAULT 0,
  `session_version` INT NOT NULL DEFAULT 1,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  UNIQUE KEY `idx_accounts_email` (`email`),
  KEY `idx_accounts_restaurant_role` (`restaurant_id`, `role`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Members (Super Admins)
CREATE TABLE IF NOT EXISTS `members` (
  `email` VARCHAR(190) NOT NULL PRIMARY KEY
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Restaurant Members (Managers & Admins mapping)
CREATE TABLE IF NOT EXISTS `restaurant_members` (
  `restaurant_id` VARCHAR(80) NOT NULL,
  `email` VARCHAR(190) NOT NULL,
  PRIMARY KEY (`restaurant_id`, `email`),
  KEY `idx_rm_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Waiters
CREATE TABLE IF NOT EXISTS `waiters` (
  `restaurant_id` VARCHAR(80) NOT NULL,
  `email` VARCHAR(190) NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  PRIMARY KEY (`restaurant_id`, `email`),
  KEY `idx_waiters_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Orders
CREATE TABLE IF NOT EXISTS `orders` (
  `id` VARCHAR(80) NOT NULL PRIMARY KEY,
  `restaurant_id` VARCHAR(80) NOT NULL,
  `restaurant_name` VARCHAR(150) NOT NULL,
  `table_label` VARCHAR(40) NOT NULL,
  `customer_name` VARCHAR(150) NOT NULL DEFAULT '',
  `notes` TEXT NULL,
  `items` LONGTEXT NOT NULL,
  `total` INT NOT NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'new',
  `request_hash` VARCHAR(80) NOT NULL,
  `tracking_hash` VARCHAR(80) NULL,
  `customer_token` VARCHAR(120) NULL,
  `is_test` TINYINT(1) NOT NULL DEFAULT 0,
  `status_history` LONGTEXT NULL,
  `accepted_by` VARCHAR(150) NULL,
  `accepted_at` VARCHAR(40) NULL,
  `preparing_by` VARCHAR(150) NULL,
  `preparing_at` VARCHAR(40) NULL,
  `delivered_by` VARCHAR(150) NULL,
  `delivered_at` VARCHAR(40) NULL,
  `cancelled_by` VARCHAR(150) NULL,
  `cancelled_by_id` VARCHAR(80) NULL,
  `cancelled_by_name` VARCHAR(150) NULL,
  `cancelled_by_role` VARCHAR(30) NULL,
  `cancellation_reason` VARCHAR(300) NULL,
  `cancelled_at` VARCHAR(40) NULL,
  `completed_at` VARCHAR(40) NULL,
  `completed_by` VARCHAR(150) NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  KEY `idx_orders_restaurant_created` (`restaurant_id`, `created_at`),
  KEY `idx_orders_status_created` (`status`, `created_at`),
  KEY `idx_orders_restaurant_status_created` (`restaurant_id`, `status`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Service Requests (Call waiter, Water, Bill, etc.)
CREATE TABLE IF NOT EXISTS `service_requests` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `restaurant_id` VARCHAR(80) NOT NULL,
  `table_label` VARCHAR(40) NOT NULL,
  `kind` VARCHAR(24) NOT NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'open',
  `created_at` VARCHAR(40) NOT NULL,
  `resolved_at` VARCHAR(40) NULL,
  `resolved_by` VARCHAR(150) NULL,
  KEY `idx_sr_restaurant_status` (`restaurant_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Audit Logs
CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` VARCHAR(80) NOT NULL PRIMARY KEY,
  `action` VARCHAR(60) NOT NULL,
  `actor_id` VARCHAR(80) NULL,
  `actor_email` VARCHAR(190) NULL,
  `actor_role` VARCHAR(30) NULL,
  `target_type` VARCHAR(60) NULL,
  `target_id` VARCHAR(80) NULL,
  `details` LONGTEXT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  KEY `idx_audit_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Reviews & Ratings
CREATE TABLE IF NOT EXISTS `reviews` (
  `id` VARCHAR(80) NOT NULL PRIMARY KEY,
  `restaurant_id` VARCHAR(80) NOT NULL,
  `rating` INT NOT NULL,
  `message` TEXT NOT NULL,
  `name` VARCHAR(150) NOT NULL DEFAULT '',
  `created_at` VARCHAR(40) NOT NULL,
  `read_at` VARCHAR(40) NULL,
  KEY `idx_reviews_restaurant_created` (`restaurant_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Dish Ratings
CREATE TABLE IF NOT EXISTS `dish_ratings` (
  `id` VARCHAR(80) NOT NULL PRIMARY KEY,
  `order_id` VARCHAR(80) NOT NULL,
  `restaurant_id` VARCHAR(80) NOT NULL,
  `dish_id` VARCHAR(80) NOT NULL,
  `dish_name` VARCHAR(150) NOT NULL,
  `rating` INT NOT NULL,
  `comment` TEXT NOT NULL,
  `customer_token` VARCHAR(120) NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  UNIQUE KEY `idx_dish_ratings_order_dish` (`order_id`, `dish_id`),
  KEY `idx_dish_ratings_rest_dish` (`restaurant_id`, `dish_id`),
  KEY `idx_dish_ratings_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Dish Insights & Notifications
CREATE TABLE IF NOT EXISTS `dish_insights_notifications` (
  `id` VARCHAR(80) NOT NULL PRIMARY KEY,
  `restaurant_id` VARCHAR(80) NOT NULL,
  `date` VARCHAR(20) NOT NULL,
  `best_seller_id` VARCHAR(80) NULL,
  `best_seller_name` VARCHAR(150) NULL,
  `best_seller_qty` INT NOT NULL DEFAULT 0,
  `top_rated_id` VARCHAR(80) NULL,
  `top_rated_name` VARCHAR(150) NULL,
  `top_rated_score` DOUBLE NULL,
  `top_rated_count` INT NOT NULL DEFAULT 0,
  `zero_sales_count` INT NOT NULL DEFAULT 0,
  `zero_sales_dishes` TEXT NOT NULL,
  `summary_text` TEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  UNIQUE KEY `idx_dish_insights_rest_date` (`restaurant_id`, `date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. Notification Reads
CREATE TABLE IF NOT EXISTS `notification_reads` (
  `notification_id` VARCHAR(80) NOT NULL,
  `user_email` VARCHAR(190) NOT NULL,
  `read_at` VARCHAR(40) NOT NULL,
  PRIMARY KEY (`notification_id`, `user_email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. App Controls & Remote Config
CREATE TABLE IF NOT EXISTS `app_controls` (
  `scope` VARCHAR(80) NOT NULL PRIMARY KEY,
  `data` LONGTEXT NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  `updated_by` VARCHAR(150) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. Push Notification Tokens
CREATE TABLE IF NOT EXISTS `push_tokens` (
  `token` VARCHAR(190) NOT NULL PRIMARY KEY,
  `user_email` VARCHAR(190) NOT NULL,
  `role` VARCHAR(30) NOT NULL,
  `restaurant_id` VARCHAR(80) NULL,
  `platform` VARCHAR(20) NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  KEY `idx_push_user` (`user_email`),
  KEY `idx_push_restaurant` (`restaurant_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. SaaS Subscriptions
CREATE TABLE IF NOT EXISTS `subscriptions` (
  `restaurant_id` VARCHAR(80) NOT NULL PRIMARY KEY,
  `status` VARCHAR(20) NOT NULL,
  `plan` VARCHAR(20) NULL,
  `trial_ends_at` VARCHAR(40) NULL,
  `period_end` VARCHAR(40) NULL,
  `requested_plan` VARCHAR(20) NULL,
  `requested_at` VARCHAR(40) NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  `updated_by` VARCHAR(190) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 17. SaaS Plans
CREATE TABLE IF NOT EXISTS `plans` (
  `plan_key` VARCHAR(20) NOT NULL PRIMARY KEY,
  `label` VARCHAR(60) NOT NULL,
  `price` INT NOT NULL,
  `strike` INT NOT NULL,
  `months` INT NOT NULL,
  `blurb` VARCHAR(200) NOT NULL,
  `best` TINYINT(1) NOT NULL DEFAULT 0,
  `active` TINYINT(1) NOT NULL DEFAULT 1,
  `sort` INT NOT NULL DEFAULT 0,
  `updated_at` VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 18. Registration Requests
CREATE TABLE IF NOT EXISTS `registration_requests` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `email` VARCHAR(190) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `owner_name` VARCHAR(150) NOT NULL,
  `phone` VARCHAR(40) NOT NULL,
  `restaurant_name` VARCHAR(150) NOT NULL,
  `restaurant_code` VARCHAR(80) NULL,
  `address` VARCHAR(300) NOT NULL,
  `city` VARCHAR(80) NOT NULL,
  `lat` DOUBLE NULL,
  `lng` DOUBLE NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'pending',
  `rejection_reason` VARCHAR(300) NULL,
  `contact_email` VARCHAR(190) NULL,
  `plan_choice` VARCHAR(20) NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  KEY `idx_reg_email` (`email`),
  KEY `idx_reg_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 19. Payments
CREATE TABLE IF NOT EXISTS `payments` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `restaurant_id` VARCHAR(80) NOT NULL,
  `plan_key` VARCHAR(20) NOT NULL,
  `amount` INT NOT NULL,
  `status` VARCHAR(20) NOT NULL,
  `kind` VARCHAR(20) NOT NULL,
  `provider_ref` VARCHAR(100) NULL,
  `provider_payment` VARCHAR(100) NULL,
  `paid_by` VARCHAR(190) NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `paid_at` VARCHAR(40) NULL,
  KEY `idx_pay_restaurant` (`restaurant_id`),
  UNIQUE KEY `idx_payments_ref` (`provider_ref`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 20. Support Questions
CREATE TABLE IF NOT EXISTS `support_questions` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `created_at` VARCHAR(40) NOT NULL,
  `name` VARCHAR(150) NULL,
  `email` VARCHAR(190) NOT NULL,
  `role` VARCHAR(30) NULL,
  `restaurant` VARCHAR(150) NULL,
  `question` TEXT NOT NULL,
  `emailed` TINYINT(1) NOT NULL DEFAULT 0,
  `user_email` VARCHAR(190) NULL,
  `seen_at` VARCHAR(40) NULL,
  `reply` TEXT NULL,
  `replied_at` VARCHAR(40) NULL,
  KEY `idx_support_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 21. Manager Proposals
CREATE TABLE IF NOT EXISTS `manager_proposals` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `restaurant_id` VARCHAR(80) NOT NULL,
  `proposed_by` VARCHAR(190) NOT NULL,
  `proposer_name` VARCHAR(150) NULL,
  `name` VARCHAR(150) NOT NULL,
  `username` VARCHAR(60) NOT NULL,
  `contact_email` VARCHAR(190) NOT NULL,
  `phone` VARCHAR(40) NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'pending',
  `note` VARCHAR(300) NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `reviewed_at` VARCHAR(40) NULL,
  `reviewed_by` VARCHAR(190) NULL,
  KEY `idx_mp_restaurant` (`restaurant_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 22. Guest Accounts & Sandboxes
CREATE TABLE IF NOT EXISTS `guest_accounts` (
  `email` VARCHAR(190) NOT NULL PRIMARY KEY,
  `restaurant_id` VARCHAR(80) NOT NULL,
  `contact_email` VARCHAR(190) NULL,
  `contact_name` VARCHAR(150) NULL,
  `contact_phone` VARCHAR(40) NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `expires_at` VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `guest_used` (
  `email` VARCHAR(190) NOT NULL PRIMARY KEY,
  `first_at` VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 23. Email Codes & Verification
CREATE TABLE IF NOT EXISTS `email_codes` (
  `email` VARCHAR(190) NOT NULL PRIMARY KEY,
  `code_hash` VARCHAR(100) NOT NULL,
  `expires_at` VARCHAR(40) NOT NULL,
  `sent_at` VARCHAR(40) NOT NULL,
  `attempts` INT NOT NULL DEFAULT 0,
  `sends` INT NOT NULL DEFAULT 1,
  `window_start` VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 24. Account Contacts
CREATE TABLE IF NOT EXISTS `account_contacts` (
  `login` VARCHAR(190) NOT NULL PRIMARY KEY,
  `contact_email` VARCHAR(190) NOT NULL,
  `name` VARCHAR(150) NULL,
  `set_by` VARCHAR(190) NULL,
  `updated_at` VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 25. Rate Limits
CREATE TABLE IF NOT EXISTS `rate_limits` (
  `rl_key` VARCHAR(190) NOT NULL PRIMARY KEY,
  `hits` INT NOT NULL,
  `reset_at` BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 26. Mail Log
CREATE TABLE IF NOT EXISTS `mail_log` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `to_email` VARCHAR(190) NOT NULL,
  `subject` VARCHAR(255) NOT NULL,
  `sent` TINYINT(1) NOT NULL,
  `reason` VARCHAR(300) NULL,
  `created_at` VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 27. Schema Marks
CREATE TABLE IF NOT EXISTS `schema_marks` (
  `mark` VARCHAR(60) NOT NULL PRIMARY KEY,
  `applied_at` VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
