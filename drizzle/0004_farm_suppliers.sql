CREATE TABLE IF NOT EXISTS `farm_suppliers` (
	`id` text PRIMARY KEY NOT NULL,
	`farm_id` text NOT NULL REFERENCES `organization`(`id`) ON DELETE cascade,
	`name` text NOT NULL,
	`category` text DEFAULT 'other' NOT NULL CHECK (`category` IN (
		'fuel_station', 'coop_agri_store', 'hardware_workshop',
		'feed_vet_supplier', 'utility_municipal', 'service_contractor', 'other'
	)),
	`phone` text,
	`account_number` text,
	`notes` text,
	`is_active` integer DEFAULT 1 NOT NULL CHECK (`is_active` IN (0, 1)),
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_farm_suppliers_farm` ON `farm_suppliers` (`farm_id`,`is_active`);--> statement-breakpoint
ALTER TABLE `farm_expenses` ADD `supplier_id` text REFERENCES `farm_suppliers`(`id`) ON DELETE set null;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_farm_expenses_supplier` ON `farm_expenses` (`supplier_id`);
