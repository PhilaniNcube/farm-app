export const roleLabels: Record<string, string> = {
  owner: "Owner",
  admin: "Administrator",
  manager: "Manager",
  agronomist: "Agronomist",
  member: "Member",
};

export const permissionLabels: Record<string, string> = {
  "farm:admin": "Full access",
  "parcels:read": "View land",
  "parcels:write": "Change land",
  "crops:read": "View crops",
  "crops:write": "Change crops",
  "livestock:read": "View livestock",
  "livestock:write": "Change livestock",
  "workers:read": "View people",
  "workers:write": "Change people",
  "storage:read": "View purchases",
  "storage:write": "Change purchases",
  "finances:read": "View finances",
  "finances:write": "Change finances",
};

export const workerTypeLabels: Record<string, string> = {
  permanent_laborer: "Permanent worker",
  seasonal_worker: "Seasonal worker",
  external_contractor: "Contractor",
  attending_vet: "Veterinarian",
};

export const parcelTypeLabels: Record<string, string> = {
  arable_field: "Field",
  greenhouse: "Greenhouse",
  orchard: "Orchard",
  pasture_camp: "Grazing camp",
  barn_shed: "Barn or shed",
  kraal: "Kraal",
  feedlot_pen: "Feedlot pen",
};

export const plantingStatusLabels: Record<string, string> = {
  planned: "Planned",
  in_ground: "Growing",
  harvesting: "Harvesting",
  terminated: "Finished",
  destroyed: "Lost",
};

export const CROP_ACTIVITY_TYPES = [
  "land_clearing",
  "tillage",
  "soil_amendment",
  "ridging",
  "mulching",
  "seeding",
  "transplanting",
  "replanting",
  "fertilization",
  "chemical_spray",
  "irrigation",
  "weeding",
  "thinning",
  "pruning",
  "trellising",
  "scouting",
  "sampling",
  "harvest",
  "mowing",
  "baling",
  "slashing",
  "residue_management",
  "field_maintenance",
  "other",
] as const;

export type CropActivityType = (typeof CROP_ACTIVITY_TYPES)[number];

export const activityTypeLabels: Record<string, string> = {
  land_clearing: "Land clearing",
  tillage: "Tillage",
  soil_amendment: "Liming / Soil conditioning",
  ridging: "Ridging / Earthing up",
  mulching: "Mulching",
  seeding: "Planting seed",
  transplanting: "Transplanting",
  replanting: "Replanting / Gap filling",
  fertilization: "Fertilizer",
  chemical_spray: "Spray",
  irrigation: "Irrigation",
  weeding: "Weeding",
  thinning: "Thinning",
  pruning: "Pruning / Trimming",
  trellising: "Trellising / Staking",
  scouting: "Field check",
  sampling: "Soil / Leaf sampling",
  harvest: "Harvest",
  mowing: "Mowing / Cutting",
  baling: "Baling",
  slashing: "Slashing",
  residue_management: "Residue management",
  field_maintenance: "Field maintenance",
  other: "Other",
};

export const treatmentTypeLabels: Record<string, string> = {
  vaccination: "Vaccination",
  antibiotic: "Antibiotic",
  deworming: "Deworming",
  surgery: "Surgery",
  hoof_care: "Hoof care",
  dipping: "Dipping",
};

export const sexLabels: Record<string, string> = {
  male: "Male",
  female: "Female",
  castrated_male: "Castrated male",
  mixed_flock: "Mixed",
};

export const purchaseStatusLabels: Record<string, string> = {
  draft: "Draft",
  received: "Received",
  paid: "Paid",
  cancelled: "Cancelled",
};

export const lineDestinationLabels: Record<string, string> = {
  inventory_stock: "Stock on hand",
  direct_crop: "Crop input",
  direct_livestock: "Livestock feed",
  farm_overhead: "General farm cost",
};

export const LIVESTOCK_SPECIES = [
  "cattle",
  "sheep",
  "goat",
  "pig",
  "chicken",
  "rabbit",
  "fish",
] as const;

export type LivestockSpecies = (typeof LIVESTOCK_SPECIES)[number];

export const speciesLabels: Record<string, string> = {
  cattle: "Cattle",
  sheep: "Sheep",
  goat: "Goats",
  pig: "Pigs",
  chicken: "Poultry",
  rabbit: "Rabbits",
  fish: "Fish",
};

export const saleStatusLabels: Record<string, string> = {
  draft: "Draft",
  invoiced: "Invoiced",
  paid: "Paid",
  cancelled: "Cancelled",
};

export const saleSourceTypeLabels: Record<string, string> = {
  crop_sale: "Crop sale",
  livestock_sale: "Livestock sale",
  animal_product: "Animal product",
  other_income: "Other income",
};

export const EXPENSE_CATEGORIES = [
  "seasonal_labor",
  "land_clearing_prep",
  "contractor_service",
  "permanent_labor",
  "repairs_maintenance",
  "utilities_water_power",
  "fuel_transport",
  "rent_rates_insurance",
  "admin_misc",
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const expenseCategoryLabels: Record<string, string> = {
  seasonal_labor: "Seasonal / casual labor",
  land_clearing_prep: "Land clearing & prep",
  contractor_service: "Contractor / ad-hoc job",
  permanent_labor: "Permanent wages",
  repairs_maintenance: "Repairs & maintenance",
  utilities_water_power: "Utilities & power",
  fuel_transport: "Fuel & transport",
  rent_rates_insurance: "Rent, rates & insurance",
  admin_misc: "Other farm expense",
};

export const expenseStatusLabels: Record<string, string> = {
  draft: "Draft",
  unpaid: "Unpaid",
  paid: "Paid",
  cancelled: "Cancelled",
};

export const SUPPLIER_CATEGORIES = [
  "fuel_station",
  "coop_agri_store",
  "hardware_workshop",
  "feed_vet_supplier",
  "utility_municipal",
  "service_contractor",
  "other",
] as const;

export type SupplierCategory = (typeof SUPPLIER_CATEGORIES)[number];

export const supplierCategoryLabels: Record<string, string> = {
  fuel_station: "Fuel station",
  coop_agri_store: "Co-op / Agri store",
  hardware_workshop: "Hardware & workshop",
  feed_vet_supplier: "Feed & vet supplier",
  utility_municipal: "Utility & municipal",
  service_contractor: "Service / repair business",
  other: "Other supplier",
};

export const PURCHASE_STOCK_CATEGORIES = [
  "seed",
  "fertilizer",
  "chemical_crop",
  "veterinary_drug",
  "feed_ingredient",
  "concentrate_lick",
  "fuel",
] as const;

export type PurchaseStockCategory = (typeof PURCHASE_STOCK_CATEGORIES)[number];

export const itemCategoryLabels: Record<string, string> = {
  seed: "Seed",
  fertilizer: "Fertilizer",
  chemical_crop: "Crop chemical",
  veterinary_drug: "Veterinary medicine",
  feed_ingredient: "Feed ingredient",
  concentrate_lick: "Lick concentrate",
  fuel: "Fuel",
  harvested_crop: "Harvested crop",
  animal_product: "Animal product",
};

export function plainLabel(labels: Record<string, string>, value: string) {
  return labels[value] || value.replace(/_/g, " ");
}
