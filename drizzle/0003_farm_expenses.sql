CREATE TABLE IF NOT EXISTS `farm_expenses` (
	`id` text PRIMARY KEY NOT NULL,
	`farm_id` text NOT NULL REFERENCES `organization`(`id`) ON DELETE cascade,
	`expense_date` text NOT NULL,
	`category` text NOT NULL CHECK (`category` IN (
		'seasonal_labor', 'land_clearing_prep', 'contractor_service',
		'permanent_labor', 'repairs_maintenance', 'utilities_water_power',
		'fuel_transport', 'rent_rates_insurance', 'admin_misc'
	)),
	`description` text NOT NULL,
	`payee_name` text NOT NULL,
	`worker_id` text REFERENCES `farm_workers`(`id`) ON DELETE set null,
	`amount_net` real NOT NULL CHECK (`amount_net` > 0),
	`tax_rate` real DEFAULT 0 NOT NULL,
	`tax_amount` real DEFAULT 0 NOT NULL,
	`total_gross_amount` real NOT NULL CHECK (`total_gross_amount` > 0),
	`payment_method` text,
	`status` text DEFAULT 'paid' NOT NULL CHECK (`status` IN ('draft', 'unpaid', 'paid', 'cancelled')),
	`reference_number` text,
	`notes` text,
	`land_parcel_id` text REFERENCES `land_parcels`(`id`) ON DELETE set null,
	`crop_planting_id` text REFERENCES `crop_plantings`(`id`) ON DELETE set null,
	`crop_catalog_id` text REFERENCES `crop_catalog`(`id`) ON DELETE set null,
	`livestock_group_id` text REFERENCES `livestock_groups`(`id`) ON DELETE set null,
	`livestock_species` text CHECK (`livestock_species` IS NULL OR `livestock_species` IN ('cattle', 'sheep', 'goat', 'pig', 'chicken', 'rabbit', 'fish')),
	`account_id` text NOT NULL REFERENCES `chart_of_accounts`(`id`) ON DELETE restrict,
	`recorded_by` text NOT NULL REFERENCES `user`(`id`),
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_farm_expenses_farm` ON `farm_expenses` (`farm_id`,`expense_date`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_farm_expenses_crop` ON `farm_expenses` (`crop_planting_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_farm_expenses_livestock` ON `farm_expenses` (`livestock_group_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_farm_expenses_parcel` ON `farm_expenses` (`land_parcel_id`);
