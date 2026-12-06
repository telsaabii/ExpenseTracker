CREATE TABLE `categories` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`default_cost_type` text NOT NULL,
	`monthly_budget_cents` integer,
	`sort_order` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `categories_name_unique` ON `categories` (`name`);--> statement-breakpoint
CREATE TABLE `recurring_rules` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`kind` text NOT NULL,
	`name` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`account` text NOT NULL,
	`category_id` integer,
	`cost_type` text,
	`paid_by` text,
	`my_share_cents` integer,
	`source` text,
	`day_of_month` integer NOT NULL,
	`start_date` text NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`last_generated_date` text,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`start_date` text NOT NULL,
	`bank_opening_cents` integer DEFAULT 0 NOT NULL,
	`cash_opening_cents` integer DEFAULT 0 NOT NULL,
	`tab_opening_cents` integer DEFAULT 0 NOT NULL,
	`currency` text DEFAULT 'USD' NOT NULL,
	`emergency_buffer_cents` integer DEFAULT 0 NOT NULL,
	`projection_months` integer DEFAULT 6 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`kind` text NOT NULL,
	`date` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`account` text NOT NULL,
	`to_account` text,
	`category_id` integer,
	`cost_type` text,
	`paid_by` text,
	`my_share_cents` integer,
	`source` text,
	`settlement_dir` text,
	`recurring_rule_id` integer,
	`note` text,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`recurring_rule_id`) REFERENCES `recurring_rules`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `txn_rule_date` ON `transactions` (`recurring_rule_id`,`date`);--> statement-breakpoint
CREATE TABLE `wishlist` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`price_cents` integer NOT NULL,
	`priority` integer DEFAULT 2 NOT NULL,
	`target_date` text,
	`planned_month` text,
	`url` text,
	`note` text,
	`bought_txn_id` integer,
	FOREIGN KEY (`bought_txn_id`) REFERENCES `transactions`(`id`) ON UPDATE no action ON DELETE set null
);
