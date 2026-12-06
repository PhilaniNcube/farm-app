DROP INDEX IF EXISTS `idx_crop_catalog_bu`;--> statement-breakpoint
DROP INDEX IF EXISTS `idx_plantings_bu`;--> statement-breakpoint
DROP INDEX IF EXISTS `idx_livestock_bu`;--> statement-breakpoint
DROP INDEX IF EXISTS `idx_yields_bu`;--> statement-breakpoint
DROP INDEX IF EXISTS `idx_purchase_lines_bu`;--> statement-breakpoint
DROP INDEX IF EXISTS `idx_machinery_usage_bu`;--> statement-breakpoint
DROP INDEX IF EXISTS `idx_labor_bu`;--> statement-breakpoint
DROP INDEX IF EXISTS `idx_sale_lines_bu`;--> statement-breakpoint
ALTER TABLE `purchase_line_items` ADD `crop_catalog_id` text REFERENCES crop_catalog(id);--> statement-breakpoint
ALTER TABLE `purchase_line_items` ADD `livestock_species` text;--> statement-breakpoint
CREATE INDEX `idx_purchase_lines_catalog` ON `purchase_line_items` (`crop_catalog_id`);--> statement-breakpoint
CREATE INDEX `idx_purchase_lines_species` ON `purchase_line_items` (`livestock_species`);--> statement-breakpoint
ALTER TABLE `sale_line_items` ADD `crop_catalog_id` text REFERENCES crop_catalog(id);--> statement-breakpoint
ALTER TABLE `sale_line_items` ADD `livestock_species` text;--> statement-breakpoint
CREATE INDEX `idx_sale_lines_catalog` ON `sale_line_items` (`crop_catalog_id`);--> statement-breakpoint
CREATE INDEX `idx_sale_lines_species` ON `sale_line_items` (`livestock_species`);--> statement-breakpoint
ALTER TABLE `machinery_usage_logs` ADD `crop_catalog_id` text REFERENCES crop_catalog(id);--> statement-breakpoint
ALTER TABLE `machinery_usage_logs` ADD `livestock_species` text;--> statement-breakpoint
ALTER TABLE `labor_allocation_logs` ADD `crop_catalog_id` text REFERENCES crop_catalog(id);--> statement-breakpoint
ALTER TABLE `labor_allocation_logs` ADD `livestock_species` text;