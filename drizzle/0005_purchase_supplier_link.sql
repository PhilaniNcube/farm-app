ALTER TABLE `purchases` ADD `supplier_id` text REFERENCES `farm_suppliers`(`id`) ON DELETE set null;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_purchases_supplier` ON `purchases` (`supplier_id`);
