-- Personal-only finances: keep just my share of any formerly shared bill, and turn
-- old brother paybacks into plain income/expenses so balances stay exactly the same.
UPDATE `transactions` SET `amount_cents` = `my_share_cents` WHERE `kind` = 'expense' AND `my_share_cents` IS NOT NULL;--> statement-breakpoint
UPDATE `recurring_rules` SET `amount_cents` = `my_share_cents` WHERE `kind` = 'expense' AND `my_share_cents` IS NOT NULL;--> statement-breakpoint
UPDATE `transactions` SET `kind` = 'income', `source` = 'Repayment' WHERE `kind` = 'settlement' AND `settlement_dir` = 'brother_paid_me';--> statement-breakpoint
UPDATE `transactions` SET `kind` = 'expense', `cost_type` = 'variable', `category_id` = (SELECT `id` FROM `categories` WHERE `name` = 'Other') WHERE `kind` = 'settlement';--> statement-breakpoint
ALTER TABLE `recurring_rules` ADD `interval_months` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `recurring_rules` DROP COLUMN `paid_by`;--> statement-breakpoint
ALTER TABLE `recurring_rules` DROP COLUMN `my_share_cents`;--> statement-breakpoint
ALTER TABLE `settings` DROP COLUMN `tab_opening_cents`;--> statement-breakpoint
ALTER TABLE `transactions` DROP COLUMN `paid_by`;--> statement-breakpoint
ALTER TABLE `transactions` DROP COLUMN `my_share_cents`;--> statement-breakpoint
ALTER TABLE `transactions` DROP COLUMN `settlement_dir`;