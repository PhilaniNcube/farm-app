CREATE TABLE `business_units` (
	`id` text PRIMARY KEY NOT NULL,
	`farm_id` text NOT NULL,
	`name` text NOT NULL,
	`code` text,
	`unit_type` text NOT NULL,
	`species` text,
	`description` text,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`farm_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_business_units_farm` ON `business_units` (`farm_id`,`unit_type`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_business_units_farm_name` ON `business_units` (`farm_id`,`name`);--> statement-breakpoint
CREATE TABLE `sale_line_items` (
	`id` text PRIMARY KEY NOT NULL,
	`sale_id` text NOT NULL,
	`business_unit_id` text,
	`source_type` text NOT NULL,
	`description` text NOT NULL,
	`quantity` real NOT NULL,
	`unit_of_measure` text NOT NULL,
	`unit_price_net` real NOT NULL,
	`tax_rate` real DEFAULT 0.15,
	`line_total_net` real GENERATED ALWAYS AS (ROUND(quantity * unit_price_net, 2)) STORED,
	`crop_planting_id` text,
	`livestock_group_id` text,
	`production_yield_id` text,
	`account_id` text NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`sale_id`) REFERENCES `sales`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`business_unit_id`) REFERENCES `business_units`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`crop_planting_id`) REFERENCES `crop_plantings`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`livestock_group_id`) REFERENCES `livestock_groups`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`production_yield_id`) REFERENCES `production_yields`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`account_id`) REFERENCES `chart_of_accounts`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE INDEX `idx_sale_lines_parent` ON `sale_line_items` (`sale_id`);--> statement-breakpoint
CREATE INDEX `idx_sale_lines_bu` ON `sale_line_items` (`business_unit_id`);--> statement-breakpoint
CREATE INDEX `idx_sale_lines_crop` ON `sale_line_items` (`crop_planting_id`);--> statement-breakpoint
CREATE INDEX `idx_sale_lines_livestock` ON `sale_line_items` (`livestock_group_id`);--> statement-breakpoint
CREATE TABLE `sales` (
	`id` text PRIMARY KEY NOT NULL,
	`farm_id` text NOT NULL,
	`buyer_name` text NOT NULL,
	`invoice_number` text,
	`sale_date` text NOT NULL,
	`status` text DEFAULT 'paid' NOT NULL,
	`total_tax_amount` real DEFAULT 0,
	`total_gross_amount` real NOT NULL,
	`payment_method` text,
	`notes` text,
	`recorded_by` text NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`farm_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`recorded_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_sales_farm` ON `sales` (`farm_id`,`sale_date`);--> statement-breakpoint
ALTER TABLE `crop_catalog` ADD `business_unit_id` text REFERENCES business_units(id);--> statement-breakpoint
CREATE INDEX `idx_crop_catalog_bu` ON `crop_catalog` (`business_unit_id`);--> statement-breakpoint
ALTER TABLE `crop_plantings` ADD `business_unit_id` text REFERENCES business_units(id);--> statement-breakpoint
CREATE INDEX `idx_plantings_bu` ON `crop_plantings` (`business_unit_id`);--> statement-breakpoint
ALTER TABLE `labor_allocation_logs` ADD `business_unit_id` text REFERENCES business_units(id);--> statement-breakpoint
CREATE INDEX `idx_labor_bu` ON `labor_allocation_logs` (`business_unit_id`);--> statement-breakpoint
ALTER TABLE `livestock_groups` ADD `business_unit_id` text REFERENCES business_units(id);--> statement-breakpoint
CREATE INDEX `idx_livestock_bu` ON `livestock_groups` (`business_unit_id`);--> statement-breakpoint
ALTER TABLE `machinery_usage_logs` ADD `business_unit_id` text REFERENCES business_units(id);--> statement-breakpoint
CREATE INDEX `idx_machinery_usage_bu` ON `machinery_usage_logs` (`business_unit_id`);--> statement-breakpoint
ALTER TABLE `production_yields` ADD `business_unit_id` text REFERENCES business_units(id);--> statement-breakpoint
CREATE INDEX `idx_yields_bu` ON `production_yields` (`business_unit_id`);--> statement-breakpoint
ALTER TABLE `purchase_line_items` ADD `business_unit_id` text REFERENCES business_units(id);--> statement-breakpoint
CREATE INDEX `idx_purchase_lines_bu` ON `purchase_line_items` (`business_unit_id`);