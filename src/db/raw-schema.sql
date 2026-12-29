-- ============================================================================
-- 1. BETTER AUTH CORE SCHEMA & ORGANIZATION PLUGIN (MULTI-TENANCY)
-- ============================================================================

CREATE TABLE IF NOT EXISTS user (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    emailVerified INTEGER NOT NULL DEFAULT 0 CHECK (emailVerified IN (0, 1)),
    image TEXT,
    phoneNumber TEXT,
    createdAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updatedAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_user_email ON user(email);

CREATE TABLE IF NOT EXISTS organization (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    logo TEXT,
    currency TEXT NOT NULL DEFAULT 'ZAR',
    timezone TEXT NOT NULL DEFAULT 'Africa/Johannesburg',
    legalEntityName TEXT,
    metadata TEXT NOT NULL DEFAULT '{}',
    createdAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updatedAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS session (
    id TEXT PRIMARY KEY,
    expiresAt TEXT NOT NULL,
    token TEXT NOT NULL UNIQUE,
    createdAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updatedAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    ipAddress TEXT,
    userAgent TEXT,
    userId TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
    activeOrganizationId TEXT REFERENCES organization(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_session_userId ON session(userId);
CREATE INDEX IF NOT EXISTS idx_session_token ON session(token);

CREATE TABLE IF NOT EXISTS account (
    id TEXT PRIMARY KEY,
    accountId TEXT NOT NULL,
    providerId TEXT NOT NULL,
    userId TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
    accessToken TEXT,
    refreshToken TEXT,
    idToken TEXT,
    accessTokenExpiresAt TEXT,
    refreshTokenExpiresAt TEXT,
    scope TEXT,
    password TEXT,
    createdAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updatedAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE (providerId, accountId)
);

CREATE INDEX IF NOT EXISTS idx_account_userId ON account(userId);

CREATE TABLE IF NOT EXISTS verification (
    id TEXT PRIMARY KEY,
    identifier TEXT NOT NULL,
    value TEXT NOT NULL,
    expiresAt TEXT NOT NULL,
    createdAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updatedAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS member (
    id TEXT PRIMARY KEY,
    organizationId TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
    userId TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'member',
    permissions TEXT NOT NULL DEFAULT '[]',
    createdAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE (organizationId, userId)
);

CREATE INDEX IF NOT EXISTS idx_member_org ON member(organizationId);
CREATE INDEX IF NOT EXISTS idx_member_user ON member(userId);

CREATE TABLE IF NOT EXISTS invitation (
    id TEXT PRIMARY KEY,
    organizationId TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'member',
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'canceled')),
    expiresAt TEXT NOT NULL,
    inviterId TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
    createdAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS farm_workers (
    id TEXT PRIMARY KEY,
    farm_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
    first_name TEXT NOT NULL,
    last_name TEXT,
    employee_code TEXT,
    worker_type TEXT NOT NULL DEFAULT 'permanent_laborer' 
        CHECK (worker_type IN ('permanent_laborer', 'seasonal_worker', 'external_contractor', 'attending_vet')),
    organization_name TEXT,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE (farm_id, employee_code)
);

CREATE INDEX IF NOT EXISTS idx_farm_workers_farm ON farm_workers(farm_id, is_active);

-- ============================================================================
-- 2. SPATIAL & LAND INFRASTRUCTURE
-- ============================================================================

CREATE TABLE IF NOT EXISTS land_parcels (
    id TEXT PRIMARY KEY,
    farm_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
    parent_parcel_id TEXT REFERENCES land_parcels(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    code TEXT,
    type TEXT NOT NULL CHECK (type IN (
        'arable_field', 'greenhouse', 'orchard', 'pasture_camp', 'barn_shed', 'kraal', 'feedlot_pen'
    )),
    boundary_geojson TEXT,
    area_hectares REAL NOT NULL DEFAULT 0.0,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    metadata TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_land_parcels_farm ON land_parcels(farm_id);
CREATE INDEX IF NOT EXISTS idx_land_parcels_parent ON land_parcels(parent_parcel_id);

-- ============================================================================
-- 3. INVENTORY & RESOURCE MANAGEMENT
-- ============================================================================

CREATE TABLE IF NOT EXISTS inventory_items (
    id TEXT PRIMARY KEY,
    farm_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN (
        'seed', 'fertilizer', 'chemical_crop', 'veterinary_drug', 
        'feed_ingredient', 'concentrate_lick', 'fuel', 'harvested_crop', 'animal_product'
    )),
    unit_of_measure TEXT NOT NULL,
    sku TEXT,
    reorder_point REAL DEFAULT 0.0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_inventory_items_farm ON inventory_items(farm_id, category);

CREATE TABLE IF NOT EXISTS inventory_batches (
    id TEXT PRIMARY KEY,
    farm_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
    item_id TEXT NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
    batch_number TEXT,
    quantity_on_hand REAL NOT NULL DEFAULT 0.0 CHECK (quantity_on_hand >= 0),
    unit_cost REAL NOT NULL DEFAULT 0.0,
    expiration_date TEXT,
    storage_location TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_inventory_batches_item ON inventory_batches(item_id);

CREATE TABLE IF NOT EXISTS inventory_transactions (
    id TEXT PRIMARY KEY,
    farm_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
    batch_id TEXT NOT NULL REFERENCES inventory_batches(id) ON DELETE RESTRICT,
    quantity_delta REAL NOT NULL,
    transaction_type TEXT NOT NULL CHECK (transaction_type IN (
        'purchase', 'field_application', 'animal_feed', 'spoilage', 'sale'
    )),
    reference_id TEXT,
    created_by TEXT REFERENCES user(id),
    transaction_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_inventory_tx_batch ON inventory_transactions(batch_id);

-- ============================================================================
-- 4. CROPS & PLANTING LIFECYCLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS crop_catalog (
    id TEXT PRIMARY KEY,
    farm_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
    common_name TEXT NOT NULL,
    botanical_name TEXT,
    variety TEXT NOT NULL,
    typical_days_to_maturity INTEGER,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS crop_plantings (
    id TEXT PRIMARY KEY,
    farm_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
    land_parcel_id TEXT NOT NULL REFERENCES land_parcels(id) ON DELETE RESTRICT,
    crop_catalog_id TEXT NOT NULL REFERENCES crop_catalog(id) ON DELETE RESTRICT,
    season_identifier TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN (
        'planned', 'in_ground', 'harvesting', 'terminated', 'destroyed'
    )),
    planting_date TEXT,
    expected_harvest_date TEXT,
    actual_termination_date TEXT,
    allocated_hectares REAL NOT NULL,
    target_yield_tons REAL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_plantings_farm ON crop_plantings(farm_id, status);
CREATE INDEX IF NOT EXISTS idx_plantings_parcel ON crop_plantings(land_parcel_id);

CREATE TABLE IF NOT EXISTS crop_activities (
    id TEXT PRIMARY KEY,
    farm_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
    planting_id TEXT NOT NULL REFERENCES crop_plantings(id) ON DELETE CASCADE,
    activity_type TEXT NOT NULL CHECK (activity_type IN (
        'land_clearing', 'tillage', 'soil_amendment', 'ridging', 'mulching',
        'seeding', 'transplanting', 'replanting', 'fertilization',
        'chemical_spray', 'irrigation', 'weeding', 'thinning', 'pruning',
        'trellising', 'scouting', 'sampling', 'harvest', 'mowing', 'baling',
        'slashing', 'residue_management', 'field_maintenance', 'other'
    )),
    executed_by_user_id TEXT REFERENCES user(id),
    supervisor_worker_id TEXT REFERENCES farm_workers(id),
    started_at TEXT NOT NULL,
    completed_at TEXT,
    weather_conditions TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_crop_activities_planting ON crop_activities(planting_id);

CREATE TABLE IF NOT EXISTS chemical_applications (
    id TEXT PRIMARY KEY,
    crop_activity_id TEXT NOT NULL REFERENCES crop_activities(id) ON DELETE CASCADE,
    inventory_batch_id TEXT NOT NULL REFERENCES inventory_batches(id) ON DELETE RESTRICT,
    target_pest_disease TEXT,
    active_ingredient TEXT,
    application_rate_per_ha REAL NOT NULL,
    water_volume_per_ha REAL,
    phi_days INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- ============================================================================
-- 5. LIVESTOCK SYSTEM (INDIVIDUALS & COHORTS)
-- ============================================================================

CREATE TABLE IF NOT EXISTS livestock_groups (
    id TEXT PRIMARY KEY,
    farm_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
    tracking_mode TEXT NOT NULL CHECK (tracking_mode IN ('individual', 'cohort_batch')),
    species TEXT NOT NULL CHECK (species IN ('cattle', 'sheep', 'goat', 'pig', 'chicken', 'rabbit', 'fish')),
    breed TEXT,
    identifier TEXT NOT NULL,
    rfid_tag TEXT,
    sex TEXT NOT NULL CHECK (sex IN ('male', 'female', 'castrated_male', 'mixed_flock')),
    birth_date TEXT,
    dam_id TEXT REFERENCES livestock_groups(id) ON DELETE SET NULL,
    sire_id TEXT REFERENCES livestock_groups(id) ON DELETE SET NULL,
    current_parcel_id TEXT REFERENCES land_parcels(id) ON DELETE RESTRICT,
    initial_head_count INTEGER NOT NULL DEFAULT 1,
    current_head_count INTEGER NOT NULL DEFAULT 1 CHECK (current_head_count >= 0),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN (
        'active', 'sold', 'culled', 'slaughtered', 'deceased', 'quarantined'
    )),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE (farm_id, identifier)
);

CREATE INDEX IF NOT EXISTS idx_livestock_farm_status ON livestock_groups(farm_id, status);
CREATE INDEX IF NOT EXISTS idx_livestock_parcel ON livestock_groups(current_parcel_id);

CREATE TABLE IF NOT EXISTS livestock_movements (
    id TEXT PRIMARY KEY,
    farm_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
    livestock_group_id TEXT NOT NULL REFERENCES livestock_groups(id) ON DELETE CASCADE,
    from_parcel_id TEXT REFERENCES land_parcels(id) ON DELETE RESTRICT,
    to_parcel_id TEXT NOT NULL REFERENCES land_parcels(id) ON DELETE RESTRICT,
    moved_by_user_id TEXT REFERENCES user(id),
    head_count INTEGER NOT NULL,
    movement_reason TEXT,
    movement_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS livestock_health_treatments (
    id TEXT PRIMARY KEY,
    farm_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
    livestock_group_id TEXT NOT NULL REFERENCES livestock_groups(id) ON DELETE CASCADE,
    inventory_batch_id TEXT REFERENCES inventory_batches(id) ON DELETE RESTRICT,
    treatment_type TEXT NOT NULL CHECK (treatment_type IN (
        'vaccination', 'antibiotic', 'deworming', 'surgery', 'hoof_care', 'dipping'
    )),
    recorded_by TEXT NOT NULL REFERENCES user(id),
    administered_by_worker_id TEXT REFERENCES farm_workers(id) ON DELETE SET NULL,
    administrator_name_override TEXT,
    supervising_vet_name TEXT,
    vet_prescription_number TEXT,
    dosage REAL NOT NULL,
    dosage_unit TEXT NOT NULL,
    administration_route TEXT,
    meat_withdrawal_days INTEGER NOT NULL DEFAULT 0,
    milk_withdrawal_days INTEGER NOT NULL DEFAULT 0,
    treated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_health_livestock ON livestock_health_treatments(livestock_group_id);

CREATE TABLE IF NOT EXISTS livestock_weight_logs (
    id TEXT PRIMARY KEY,
    farm_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
    livestock_group_id TEXT NOT NULL REFERENCES livestock_groups(id) ON DELETE CASCADE,
    recorded_by TEXT REFERENCES user(id),
    weight_kg REAL NOT NULL,
    is_sample_average INTEGER NOT NULL DEFAULT 0 CHECK (is_sample_average IN (0, 1)),
    weighed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_weight_logs_group ON livestock_weight_logs(livestock_group_id, weighed_at DESC);

-- ============================================================================
-- 6. PRODUCTION & HARVEST YIELDS
-- ============================================================================

CREATE TABLE IF NOT EXISTS production_yields (
    id TEXT PRIMARY KEY,
    farm_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
    source_type TEXT NOT NULL CHECK (source_type IN ('crop_planting', 'livestock_group')),
    crop_planting_id TEXT REFERENCES crop_plantings(id) ON DELETE SET NULL,
    livestock_group_id TEXT REFERENCES livestock_groups(id) ON DELETE SET NULL,
    recorded_by TEXT REFERENCES user(id),
    commodity_name TEXT NOT NULL,
    quantity REAL NOT NULL,
    unit_of_measure TEXT NOT NULL,
    quality_grade TEXT,
    harvested_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    CHECK (
        (source_type = 'crop_planting' AND crop_planting_id IS NOT NULL AND livestock_group_id IS NULL) OR
        (source_type = 'livestock_group' AND livestock_group_id IS NOT NULL AND crop_planting_id IS NULL)
    )
);

CREATE INDEX IF NOT EXISTS idx_yields_crop ON production_yields(crop_planting_id);
CREATE INDEX IF NOT EXISTS idx_yields_livestock ON production_yields(livestock_group_id);

-- ============================================================================
-- 7. PURCHASES, INVOICES & COST ATTRIBUTION
-- ============================================================================

CREATE TABLE IF NOT EXISTS chart_of_accounts (
    id TEXT PRIMARY KEY,
    farm_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
    account_code TEXT NOT NULL,
    name TEXT NOT NULL,
    classification TEXT NOT NULL CHECK (classification IN (
        'revenue', 'direct_cost_crop', 'direct_cost_livestock', 
        'operating_expense', 'overhead_expense', 'asset', 'liability'
    )),
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    UNIQUE (farm_id, account_code)
);

CREATE TABLE IF NOT EXISTS farm_suppliers (
    id TEXT PRIMARY KEY,
    farm_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'other' CHECK (category IN (
        'fuel_station', 'coop_agri_store', 'hardware_workshop',
        'feed_vet_supplier', 'utility_municipal', 'service_contractor', 'other'
    )),
    phone TEXT,
    account_number TEXT,
    notes TEXT,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_farm_suppliers_farm ON farm_suppliers(farm_id, is_active);

CREATE TABLE IF NOT EXISTS purchases (
    id TEXT PRIMARY KEY,
    farm_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
    supplier_id TEXT REFERENCES farm_suppliers(id) ON DELETE SET NULL,
    vendor_name TEXT NOT NULL,
    invoice_number TEXT,
    purchase_date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('draft', 'received', 'paid', 'cancelled')),
    total_tax_amount REAL DEFAULT 0.0,
    total_gross_amount REAL NOT NULL,
    payment_method TEXT,
    receipt_image_url TEXT,
    recorded_by TEXT NOT NULL REFERENCES user(id),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_purchases_farm ON purchases(farm_id, purchase_date DESC);
CREATE INDEX IF NOT EXISTS idx_purchases_supplier ON purchases(supplier_id);

CREATE TABLE IF NOT EXISTS purchase_line_items (
    id TEXT PRIMARY KEY,
    purchase_id TEXT NOT NULL REFERENCES purchases(id) ON DELETE CASCADE,
    line_destination TEXT NOT NULL CHECK (line_destination IN (
        'inventory_stock', 'direct_crop', 'direct_livestock', 'farm_overhead'
    )),
    description TEXT NOT NULL,
    quantity REAL NOT NULL CHECK (quantity > 0),
    unit_of_measure TEXT NOT NULL,
    unit_price_net REAL NOT NULL,
    tax_rate REAL DEFAULT 0.15,
    line_total_net REAL GENERATED ALWAYS AS (ROUND(quantity * unit_price_net, 2)) STORED,
    
    inventory_item_id TEXT REFERENCES inventory_items(id) ON DELETE SET NULL,
    created_inventory_batch_id TEXT REFERENCES inventory_batches(id) ON DELETE SET NULL,
    crop_planting_id TEXT REFERENCES crop_plantings(id) ON DELETE SET NULL,
    crop_catalog_id TEXT REFERENCES crop_catalog(id) ON DELETE SET NULL,
    livestock_group_id TEXT REFERENCES livestock_groups(id) ON DELETE SET NULL,
    livestock_species TEXT CHECK (livestock_species IS NULL OR livestock_species IN ('cattle', 'sheep', 'goat', 'pig', 'chicken', 'rabbit', 'fish')),
    land_parcel_id TEXT REFERENCES land_parcels(id) ON DELETE SET NULL,
    account_id TEXT NOT NULL REFERENCES chart_of_accounts(id) ON DELETE RESTRICT,
    
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    CHECK (
        (line_destination = 'inventory_stock' AND inventory_item_id IS NOT NULL) OR
        (line_destination = 'direct_crop' AND (crop_planting_id IS NOT NULL OR crop_catalog_id IS NOT NULL)) OR
        (line_destination = 'direct_livestock' AND (livestock_group_id IS NOT NULL OR livestock_species IS NOT NULL)) OR
        (line_destination = 'farm_overhead')
    )
);

CREATE INDEX IF NOT EXISTS idx_purchase_lines_parent ON purchase_line_items(purchase_id);
CREATE INDEX IF NOT EXISTS idx_purchase_lines_crop ON purchase_line_items(crop_planting_id);
CREATE INDEX IF NOT EXISTS idx_purchase_lines_catalog ON purchase_line_items(crop_catalog_id);
CREATE INDEX IF NOT EXISTS idx_purchase_lines_livestock ON purchase_line_items(livestock_group_id);
CREATE INDEX IF NOT EXISTS idx_purchase_lines_species ON purchase_line_items(livestock_species);

-- ============================================================================
-- 7B. SALES, INCOME & REVENUE ATTRIBUTION
-- ============================================================================

CREATE TABLE IF NOT EXISTS sales (
    id TEXT PRIMARY KEY,
    farm_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
    buyer_name TEXT NOT NULL,
    invoice_number TEXT,
    sale_date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'paid' CHECK (status IN ('draft', 'invoiced', 'paid', 'cancelled')),
    total_tax_amount REAL DEFAULT 0.0,
    total_gross_amount REAL NOT NULL,
    payment_method TEXT,
    notes TEXT,
    recorded_by TEXT NOT NULL REFERENCES user(id),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_sales_farm ON sales(farm_id, sale_date DESC);

CREATE TABLE IF NOT EXISTS sale_line_items (
    id TEXT PRIMARY KEY,
    sale_id TEXT NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
    source_type TEXT NOT NULL CHECK (source_type IN (
        'crop_sale', 'livestock_sale', 'animal_product', 'other_income'
    )),
    description TEXT NOT NULL,
    quantity REAL NOT NULL CHECK (quantity > 0),
    unit_of_measure TEXT NOT NULL,
    unit_price_net REAL NOT NULL,
    tax_rate REAL DEFAULT 0.15,
    line_total_net REAL GENERATED ALWAYS AS (ROUND(quantity * unit_price_net, 2)) STORED,
    crop_planting_id TEXT REFERENCES crop_plantings(id) ON DELETE SET NULL,
    crop_catalog_id TEXT REFERENCES crop_catalog(id) ON DELETE SET NULL,
    livestock_group_id TEXT REFERENCES livestock_groups(id) ON DELETE SET NULL,
    livestock_species TEXT CHECK (livestock_species IS NULL OR livestock_species IN ('cattle', 'sheep', 'goat', 'pig', 'chicken', 'rabbit', 'fish')),
    production_yield_id TEXT REFERENCES production_yields(id) ON DELETE SET NULL,
    account_id TEXT NOT NULL REFERENCES chart_of_accounts(id) ON DELETE RESTRICT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_sale_lines_parent ON sale_line_items(sale_id);
CREATE INDEX IF NOT EXISTS idx_sale_lines_crop ON sale_line_items(crop_planting_id);
CREATE INDEX IF NOT EXISTS idx_sale_lines_catalog ON sale_line_items(crop_catalog_id);
CREATE INDEX IF NOT EXISTS idx_sale_lines_livestock ON sale_line_items(livestock_group_id);
CREATE INDEX IF NOT EXISTS idx_sale_lines_species ON sale_line_items(livestock_species);

-- ============================================================================
-- 7C. GENERAL FARM EXPENSES & AD-HOC COSTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS farm_expenses (
    id TEXT PRIMARY KEY,
    farm_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
    expense_date TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN (
        'seasonal_labor', 'land_clearing_prep', 'contractor_service',
        'permanent_labor', 'repairs_maintenance', 'utilities_water_power',
        'fuel_transport', 'rent_rates_insurance', 'admin_misc'
    )),
    description TEXT NOT NULL,
    payee_name TEXT NOT NULL,
    supplier_id TEXT REFERENCES farm_suppliers(id) ON DELETE SET NULL,
    worker_id TEXT REFERENCES farm_workers(id) ON DELETE SET NULL,
    amount_net REAL NOT NULL CHECK (amount_net > 0),
    tax_rate REAL NOT NULL DEFAULT 0.0,
    tax_amount REAL NOT NULL DEFAULT 0.0,
    total_gross_amount REAL NOT NULL CHECK (total_gross_amount > 0),
    payment_method TEXT,
    status TEXT NOT NULL DEFAULT 'paid' CHECK (status IN ('draft', 'unpaid', 'paid', 'cancelled')),
    reference_number TEXT,
    notes TEXT,
    land_parcel_id TEXT REFERENCES land_parcels(id) ON DELETE SET NULL,
    crop_planting_id TEXT REFERENCES crop_plantings(id) ON DELETE SET NULL,
    crop_catalog_id TEXT REFERENCES crop_catalog(id) ON DELETE SET NULL,
    livestock_group_id TEXT REFERENCES livestock_groups(id) ON DELETE SET NULL,
    livestock_species TEXT CHECK (livestock_species IS NULL OR livestock_species IN ('cattle', 'sheep', 'goat', 'pig', 'chicken', 'rabbit', 'fish')),
    account_id TEXT NOT NULL REFERENCES chart_of_accounts(id) ON DELETE RESTRICT,
    recorded_by TEXT NOT NULL REFERENCES user(id),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_farm_expenses_farm ON farm_expenses(farm_id, expense_date DESC);
CREATE INDEX IF NOT EXISTS idx_farm_expenses_supplier ON farm_expenses(supplier_id);
CREATE INDEX IF NOT EXISTS idx_farm_expenses_crop ON farm_expenses(crop_planting_id);
CREATE INDEX IF NOT EXISTS idx_farm_expenses_livestock ON farm_expenses(livestock_group_id);
CREATE INDEX IF NOT EXISTS idx_farm_expenses_parcel ON farm_expenses(land_parcel_id);

-- ============================================================================
-- 8. OVERHEAD ENGINE: MACHINERY & LABOR CREWS
-- ============================================================================

CREATE TABLE IF NOT EXISTS farm_machinery (
    id TEXT PRIMARY KEY,
    farm_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('tractor', 'harvester', 'implement', 'irrigation_pump', 'generator', 'vehicle')),
    hourly_fuel_burn_liters REAL DEFAULT 0.0,
    hourly_maintenance_rate REAL DEFAULT 0.0,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS machinery_usage_logs (
    id TEXT PRIMARY KEY,
    farm_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
    machinery_id TEXT NOT NULL REFERENCES farm_machinery(id) ON DELETE RESTRICT,
    operator_worker_id TEXT REFERENCES farm_workers(id),
    crop_planting_id TEXT REFERENCES crop_plantings(id) ON DELETE SET NULL,
    crop_catalog_id TEXT REFERENCES crop_catalog(id) ON DELETE SET NULL,
    livestock_group_id TEXT REFERENCES livestock_groups(id) ON DELETE SET NULL,
    livestock_species TEXT CHECK (livestock_species IS NULL OR livestock_species IN ('cattle', 'sheep', 'goat', 'pig', 'chicken', 'rabbit', 'fish')),
    land_parcel_id TEXT REFERENCES land_parcels(id) ON DELETE SET NULL,
    hours_run REAL NOT NULL CHECK (hours_run > 0),
    logged_date TEXT NOT NULL,
    fuel_allocated_liters REAL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS farm_labor_crews (
    id TEXT PRIMARY KEY,
    farm_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
    crew_name TEXT NOT NULL,
    default_hourly_rate REAL NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS labor_allocation_logs (
    id TEXT PRIMARY KEY,
    farm_id TEXT NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
    crew_id TEXT REFERENCES farm_labor_crews(id) ON DELETE RESTRICT,
    supervisor_user_id TEXT REFERENCES user(id),
    crop_planting_id TEXT REFERENCES crop_plantings(id) ON DELETE SET NULL,
    crop_catalog_id TEXT REFERENCES crop_catalog(id) ON DELETE SET NULL,
    livestock_group_id TEXT REFERENCES livestock_groups(id) ON DELETE SET NULL,
    livestock_species TEXT CHECK (livestock_species IS NULL OR livestock_species IN ('cattle', 'sheep', 'goat', 'pig', 'chicken', 'rabbit', 'fish')),
    land_parcel_id TEXT REFERENCES land_parcels(id) ON DELETE SET NULL,
    number_of_workers INTEGER NOT NULL CHECK (number_of_workers > 0),
    hours_worked REAL NOT NULL CHECK (hours_worked > 0),
    effective_hourly_rate REAL NOT NULL,
    total_labor_cost REAL GENERATED ALWAYS AS (ROUND(number_of_workers * hours_worked * effective_hourly_rate, 2)) STORED,
    work_date TEXT NOT NULL,
    task_description TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_labor_planting ON labor_allocation_logs(crop_planting_id);
CREATE INDEX IF NOT EXISTS idx_labor_livestock ON labor_allocation_logs(livestock_group_id);

