CREATE TABLE `account` (
	`id` text PRIMARY KEY NOT NULL,
	`accountId` text NOT NULL,
	`providerId` text NOT NULL,
	`userId` text NOT NULL,
	`accessToken` text,
	`refreshToken` text,
	`idToken` text,
	`accessTokenExpiresAt` text,
	`refreshTokenExpiresAt` text,
	`scope` text,
	`password` text,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_account_userId` ON `account` (`userId`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_account_provider_account` ON `account` (`providerId`,`accountId`);--> statement-breakpoint
CREATE TABLE `chart_of_accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`farm_id` text NOT NULL,
	`account_code` text NOT NULL,
	`name` text NOT NULL,
	`classification` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	FOREIGN KEY (`farm_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_coa_farm_code` ON `chart_of_accounts` (`farm_id`,`account_code`);--> statement-breakpoint
CREATE TABLE `chemical_applications` (
	`id` text PRIMARY KEY NOT NULL,
	`crop_activity_id` text NOT NULL,
	`inventory_batch_id` text NOT NULL,
	`target_pest_disease` text,
	`active_ingredient` text,
	`application_rate_per_ha` real NOT NULL,
	`water_volume_per_ha` real,
	`phi_days` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`crop_activity_id`) REFERENCES `crop_activities`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`inventory_batch_id`) REFERENCES `inventory_batches`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE TABLE `crop_activities` (
	`id` text PRIMARY KEY NOT NULL,
	`farm_id` text NOT NULL,
	`planting_id` text NOT NULL,
	`activity_type` text NOT NULL,
	`executed_by_user_id` text,
	`supervisor_worker_id` text,
	`started_at` text NOT NULL,
	`completed_at` text,
	`weather_conditions` text,
	`notes` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`farm_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`planting_id`) REFERENCES `crop_plantings`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`executed_by_user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`supervisor_worker_id`) REFERENCES `farm_workers`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_crop_activities_planting` ON `crop_activities` (`planting_id`);--> statement-breakpoint
CREATE TABLE `crop_catalog` (
	`id` text PRIMARY KEY NOT NULL,
	`farm_id` text NOT NULL,
	`common_name` text NOT NULL,
	`botanical_name` text,
	`variety` text NOT NULL,
	`typical_days_to_maturity` integer,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`farm_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `crop_plantings` (
	`id` text PRIMARY KEY NOT NULL,
	`farm_id` text NOT NULL,
	`land_parcel_id` text NOT NULL,
	`crop_catalog_id` text NOT NULL,
	`season_identifier` text NOT NULL,
	`status` text DEFAULT 'planned' NOT NULL,
	`planting_date` text,
	`expected_harvest_date` text,
	`actual_termination_date` text,
	`allocated_hectares` real NOT NULL,
	`target_yield_tons` real,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`farm_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`land_parcel_id`) REFERENCES `land_parcels`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`crop_catalog_id`) REFERENCES `crop_catalog`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE INDEX `idx_plantings_farm` ON `crop_plantings` (`farm_id`,`status`);--> statement-breakpoint
CREATE INDEX `idx_plantings_parcel` ON `crop_plantings` (`land_parcel_id`);--> statement-breakpoint
CREATE TABLE `farm_labor_crews` (
	`id` text PRIMARY KEY NOT NULL,
	`farm_id` text NOT NULL,
	`crew_name` text NOT NULL,
	`default_hourly_rate` real NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`farm_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `farm_machinery` (
	`id` text PRIMARY KEY NOT NULL,
	`farm_id` text NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`hourly_fuel_burn_liters` real DEFAULT 0,
	`hourly_maintenance_rate` real DEFAULT 0,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`farm_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `farm_workers` (
	`id` text PRIMARY KEY NOT NULL,
	`farm_id` text NOT NULL,
	`first_name` text NOT NULL,
	`last_name` text,
	`employee_code` text,
	`worker_type` text DEFAULT 'permanent_laborer' NOT NULL,
	`organization_name` text,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`farm_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_farm_workers_farm` ON `farm_workers` (`farm_id`,`is_active`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_farm_workers_code` ON `farm_workers` (`farm_id`,`employee_code`);--> statement-breakpoint
CREATE TABLE `inventory_batches` (
	`id` text PRIMARY KEY NOT NULL,
	`farm_id` text NOT NULL,
	`item_id` text NOT NULL,
	`batch_number` text,
	`quantity_on_hand` real DEFAULT 0 NOT NULL,
	`unit_cost` real DEFAULT 0 NOT NULL,
	`expiration_date` text,
	`storage_location` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`farm_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`item_id`) REFERENCES `inventory_items`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_inventory_batches_item` ON `inventory_batches` (`item_id`);--> statement-breakpoint
CREATE TABLE `inventory_items` (
	`id` text PRIMARY KEY NOT NULL,
	`farm_id` text NOT NULL,
	`name` text NOT NULL,
	`category` text NOT NULL,
	`unit_of_measure` text NOT NULL,
	`sku` text,
	`reorder_point` real DEFAULT 0,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`farm_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_inventory_items_farm` ON `inventory_items` (`farm_id`,`category`);--> statement-breakpoint
CREATE TABLE `inventory_transactions` (
	`id` text PRIMARY KEY NOT NULL,
	`farm_id` text NOT NULL,
	`batch_id` text NOT NULL,
	`quantity_delta` real NOT NULL,
	`transaction_type` text NOT NULL,
	`reference_id` text,
	`created_by` text,
	`transaction_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`farm_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`batch_id`) REFERENCES `inventory_batches`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_inventory_tx_batch` ON `inventory_transactions` (`batch_id`);--> statement-breakpoint
CREATE TABLE `invitation` (
	`id` text PRIMARY KEY NOT NULL,
	`organizationId` text NOT NULL,
	`email` text NOT NULL,
	`role` text DEFAULT 'member' NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`expiresAt` text NOT NULL,
	`inviterId` text NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`organizationId`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`inviterId`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `labor_allocation_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`farm_id` text NOT NULL,
	`crew_id` text,
	`supervisor_user_id` text,
	`crop_planting_id` text,
	`livestock_group_id` text,
	`land_parcel_id` text,
	`number_of_workers` integer NOT NULL,
	`hours_worked` real NOT NULL,
	`effective_hourly_rate` real NOT NULL,
	`total_labor_cost` real GENERATED ALWAYS AS (ROUND(number_of_workers * hours_worked * effective_hourly_rate, 2)) STORED,
	`work_date` text NOT NULL,
	`task_description` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`farm_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`crew_id`) REFERENCES `farm_labor_crews`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`supervisor_user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`crop_planting_id`) REFERENCES `crop_plantings`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`livestock_group_id`) REFERENCES `livestock_groups`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`land_parcel_id`) REFERENCES `land_parcels`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_labor_planting` ON `labor_allocation_logs` (`crop_planting_id`);--> statement-breakpoint
CREATE INDEX `idx_labor_livestock` ON `labor_allocation_logs` (`livestock_group_id`);--> statement-breakpoint
CREATE TABLE `land_parcels` (
	`id` text PRIMARY KEY NOT NULL,
	`farm_id` text NOT NULL,
	`parent_parcel_id` text,
	`name` text NOT NULL,
	`code` text,
	`type` text NOT NULL,
	`boundary_geojson` text,
	`area_hectares` real DEFAULT 0 NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`metadata` text DEFAULT '{}' NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`farm_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`parent_parcel_id`) REFERENCES `land_parcels`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_land_parcels_farm` ON `land_parcels` (`farm_id`);--> statement-breakpoint
CREATE INDEX `idx_land_parcels_parent` ON `land_parcels` (`parent_parcel_id`);--> statement-breakpoint
CREATE TABLE `livestock_groups` (
	`id` text PRIMARY KEY NOT NULL,
	`farm_id` text NOT NULL,
	`tracking_mode` text NOT NULL,
	`species` text NOT NULL,
	`breed` text,
	`identifier` text NOT NULL,
	`rfid_tag` text,
	`sex` text NOT NULL,
	`birth_date` text,
	`dam_id` text,
	`sire_id` text,
	`current_parcel_id` text,
	`initial_head_count` integer DEFAULT 1 NOT NULL,
	`current_head_count` integer DEFAULT 1 NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`farm_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`dam_id`) REFERENCES `livestock_groups`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`sire_id`) REFERENCES `livestock_groups`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`current_parcel_id`) REFERENCES `land_parcels`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE INDEX `idx_livestock_farm_status` ON `livestock_groups` (`farm_id`,`status`);--> statement-breakpoint
CREATE INDEX `idx_livestock_parcel` ON `livestock_groups` (`current_parcel_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_livestock_farm_identifier` ON `livestock_groups` (`farm_id`,`identifier`);--> statement-breakpoint
CREATE TABLE `livestock_health_treatments` (
	`id` text PRIMARY KEY NOT NULL,
	`farm_id` text NOT NULL,
	`livestock_group_id` text NOT NULL,
	`inventory_batch_id` text,
	`treatment_type` text NOT NULL,
	`recorded_by` text NOT NULL,
	`administered_by_worker_id` text,
	`administrator_name_override` text,
	`supervising_vet_name` text,
	`vet_prescription_number` text,
	`dosage` real NOT NULL,
	`dosage_unit` text NOT NULL,
	`administration_route` text,
	`meat_withdrawal_days` integer DEFAULT 0 NOT NULL,
	`milk_withdrawal_days` integer DEFAULT 0 NOT NULL,
	`treated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`notes` text,
	FOREIGN KEY (`farm_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`livestock_group_id`) REFERENCES `livestock_groups`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`inventory_batch_id`) REFERENCES `inventory_batches`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`recorded_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`administered_by_worker_id`) REFERENCES `farm_workers`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_health_livestock` ON `livestock_health_treatments` (`livestock_group_id`);--> statement-breakpoint
CREATE TABLE `livestock_movements` (
	`id` text PRIMARY KEY NOT NULL,
	`farm_id` text NOT NULL,
	`livestock_group_id` text NOT NULL,
	`from_parcel_id` text,
	`to_parcel_id` text NOT NULL,
	`moved_by_user_id` text,
	`head_count` integer NOT NULL,
	`movement_reason` text,
	`movement_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`farm_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`livestock_group_id`) REFERENCES `livestock_groups`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`from_parcel_id`) REFERENCES `land_parcels`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`to_parcel_id`) REFERENCES `land_parcels`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`moved_by_user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `livestock_weight_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`farm_id` text NOT NULL,
	`livestock_group_id` text NOT NULL,
	`recorded_by` text,
	`weight_kg` real NOT NULL,
	`is_sample_average` integer DEFAULT false NOT NULL,
	`weighed_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`farm_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`livestock_group_id`) REFERENCES `livestock_groups`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`recorded_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_weight_logs_group` ON `livestock_weight_logs` (`livestock_group_id`,`weighed_at`);--> statement-breakpoint
CREATE TABLE `machinery_usage_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`farm_id` text NOT NULL,
	`machinery_id` text NOT NULL,
	`operator_worker_id` text,
	`crop_planting_id` text,
	`livestock_group_id` text,
	`land_parcel_id` text,
	`hours_run` real NOT NULL,
	`logged_date` text NOT NULL,
	`fuel_allocated_liters` real,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`farm_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`machinery_id`) REFERENCES `farm_machinery`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`operator_worker_id`) REFERENCES `farm_workers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`crop_planting_id`) REFERENCES `crop_plantings`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`livestock_group_id`) REFERENCES `livestock_groups`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`land_parcel_id`) REFERENCES `land_parcels`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `member` (
	`id` text PRIMARY KEY NOT NULL,
	`organizationId` text NOT NULL,
	`userId` text NOT NULL,
	`role` text DEFAULT 'member' NOT NULL,
	`permissions` text DEFAULT '[]' NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`organizationId`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_member_org` ON `member` (`organizationId`);--> statement-breakpoint
CREATE INDEX `idx_member_user` ON `member` (`userId`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_member_org_user` ON `member` (`organizationId`,`userId`);--> statement-breakpoint
CREATE TABLE `organization` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`slug` text NOT NULL,
	`logo` text,
	`currency` text DEFAULT 'ZAR' NOT NULL,
	`timezone` text DEFAULT 'Africa/Johannesburg' NOT NULL,
	`legalEntityName` text,
	`metadata` text DEFAULT '{}' NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `organization_slug_unique` ON `organization` (`slug`);--> statement-breakpoint
CREATE TABLE `production_yields` (
	`id` text PRIMARY KEY NOT NULL,
	`farm_id` text NOT NULL,
	`source_type` text NOT NULL,
	`crop_planting_id` text,
	`livestock_group_id` text,
	`recorded_by` text,
	`commodity_name` text NOT NULL,
	`quantity` real NOT NULL,
	`unit_of_measure` text NOT NULL,
	`quality_grade` text,
	`harvested_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`farm_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`crop_planting_id`) REFERENCES `crop_plantings`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`livestock_group_id`) REFERENCES `livestock_groups`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`recorded_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_yields_crop` ON `production_yields` (`crop_planting_id`);--> statement-breakpoint
CREATE INDEX `idx_yields_livestock` ON `production_yields` (`livestock_group_id`);--> statement-breakpoint
CREATE TABLE `purchase_line_items` (
	`id` text PRIMARY KEY NOT NULL,
	`purchase_id` text NOT NULL,
	`line_destination` text NOT NULL,
	`description` text NOT NULL,
	`quantity` real NOT NULL,
	`unit_of_measure` text NOT NULL,
	`unit_price_net` real NOT NULL,
	`tax_rate` real DEFAULT 0.15,
	`line_total_net` real GENERATED ALWAYS AS (ROUND(quantity * unit_price_net, 2)) STORED,
	`inventory_item_id` text,
	`created_inventory_batch_id` text,
	`crop_planting_id` text,
	`livestock_group_id` text,
	`land_parcel_id` text,
	`account_id` text NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`purchase_id`) REFERENCES `purchases`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`inventory_item_id`) REFERENCES `inventory_items`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`created_inventory_batch_id`) REFERENCES `inventory_batches`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`crop_planting_id`) REFERENCES `crop_plantings`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`livestock_group_id`) REFERENCES `livestock_groups`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`land_parcel_id`) REFERENCES `land_parcels`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`account_id`) REFERENCES `chart_of_accounts`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE INDEX `idx_purchase_lines_parent` ON `purchase_line_items` (`purchase_id`);--> statement-breakpoint
CREATE INDEX `idx_purchase_lines_crop` ON `purchase_line_items` (`crop_planting_id`);--> statement-breakpoint
CREATE INDEX `idx_purchase_lines_livestock` ON `purchase_line_items` (`livestock_group_id`);--> statement-breakpoint
CREATE TABLE `purchases` (
	`id` text PRIMARY KEY NOT NULL,
	`farm_id` text NOT NULL,
	`vendor_name` text NOT NULL,
	`invoice_number` text,
	`purchase_date` text NOT NULL,
	`status` text DEFAULT 'received' NOT NULL,
	`total_tax_amount` real DEFAULT 0,
	`total_gross_amount` real NOT NULL,
	`payment_method` text,
	`receipt_image_url` text,
	`recorded_by` text NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`farm_id`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`recorded_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_purchases_farm` ON `purchases` (`farm_id`,`purchase_date`);--> statement-breakpoint
CREATE TABLE `session` (
	`id` text PRIMARY KEY NOT NULL,
	`expiresAt` text NOT NULL,
	`token` text NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`ipAddress` text,
	`userAgent` text,
	`userId` text NOT NULL,
	`activeOrganizationId` text,
	FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`activeOrganizationId`) REFERENCES `organization`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `session_token_unique` ON `session` (`token`);--> statement-breakpoint
CREATE INDEX `idx_session_userId` ON `session` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_session_token` ON `session` (`token`);--> statement-breakpoint
CREATE TABLE `user` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`emailVerified` integer DEFAULT false NOT NULL,
	`image` text,
	`phoneNumber` text,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_email_unique` ON `user` (`email`);--> statement-breakpoint
CREATE INDEX `idx_user_email` ON `user` (`email`);--> statement-breakpoint
CREATE TABLE `verification` (
	`id` text PRIMARY KEY NOT NULL,
	`identifier` text NOT NULL,
	`value` text NOT NULL,
	`expiresAt` text NOT NULL,
	`createdAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updatedAt` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
