import * as v from "valibot";
import {
  CROP_ACTIVITY_TYPES,
  EXPENSE_CATEGORIES,
  SUPPLIER_CATEGORIES,
} from "./labels";

export interface FormActionState {
  status: "idle" | "success" | "error";
  message?: string;
  redirectUrl?: string;
}

export const initialFormActionState: FormActionState = {
  status: "idle",
};

// 1. Auth Schemas
export const LoginSchema = v.object({
  email: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Email address is required."),
    v.email("Please enter a valid email address.")
  ),
  password: v.pipe(
    v.string(),
    v.nonEmpty("Password is required."),
    v.minLength(8, "Password must be at least 8 characters.")
  ),
});
export type LoginFormValues = v.InferOutput<typeof LoginSchema>;

export const RegisterSchema = v.object({
  name: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Full name is required."),
    v.minLength(2, "Full name must be at least 2 characters.")
  ),
  farmName: v.pipe(v.string(), v.trim()),
  email: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Email address is required."),
    v.email("Please enter a valid email address.")
  ),
  phone: v.pipe(v.string(), v.trim()),
  password: v.pipe(
    v.string(),
    v.nonEmpty("Password is required."),
    v.minLength(8, "Password must be at least 8 characters.")
  ),
});
export type RegisterFormValues = v.InferOutput<typeof RegisterSchema>;

export const ForgotPasswordSchema = v.object({
  email: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Email address is required."),
    v.email("Please enter a valid email address.")
  ),
});
export type ForgotPasswordFormValues = v.InferOutput<
  typeof ForgotPasswordSchema
>;

export const ResetPasswordSchema = v.pipe(
  v.object({
    password: v.pipe(
      v.string(),
      v.nonEmpty("New password is required."),
      v.minLength(8, "Password must be at least 8 characters.")
    ),
    confirmPassword: v.pipe(
      v.string(),
      v.nonEmpty("Please confirm your new password.")
    ),
  }),
  v.forward(
    v.check(
      (val) => val.password === val.confirmPassword,
      "Passwords do not match."
    ),
    ["confirmPassword"]
  )
);
export type ResetPasswordFormValues = v.InferOutput<typeof ResetPasswordSchema>;

// 2. Multi-Tenant Farm Property Schema
export const NewFarmSchema = v.object({
  name: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Farm name is required."),
    v.minLength(2, "Farm name must be at least 2 characters.")
  ),
  legalEntityName: v.pipe(v.string(), v.trim()),
  currency: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Currency is required.")
  ),
  timezone: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Time zone is required.")
  ),
});
export type NewFarmFormValues = v.InferOutput<typeof NewFarmSchema>;

// 3. Farm Worker Schema
export const FarmWorkerSchema = v.object({
  firstName: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("First name is required.")
  ),
  lastName: v.pipe(v.string(), v.trim()),
  employeeCode: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Employee code is required.")
  ),
  workerType: v.picklist(
    [
      "permanent_laborer",
      "seasonal_worker",
      "external_contractor",
      "attending_vet",
    ],
    "Choose a type of work."
  ),
  organizationName: v.pipe(v.string(), v.trim()),
});
export type FarmWorkerFormValues = v.InferOutput<typeof FarmWorkerSchema>;

// 4. Land Parcel Schema
export const LandParcelSchema = v.object({
  name: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Field or camp name is required.")
  ),
  code: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Code is required.")
  ),
  type: v.picklist(
    [
      "arable_field",
      "pasture_camp",
      "orchard",
      "greenhouse",
      "feedlot_pen",
      "kraal",
      "barn_shed",
    ],
    "Choose a type."
  ),
  areaHectares: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Area in hectares is required."),
    v.check(
      (val) => !Number.isNaN(parseFloat(val)) && parseFloat(val) > 0,
      "Area must be greater than 0 hectares."
    )
  ),
  parentParcelId: v.string(),
  soilOrNotes: v.pipe(v.string(), v.trim()),
  boundaryGeojson: v.pipe(v.string(), v.trim()),
});
export type LandParcelFormValues = v.InferOutput<typeof LandParcelSchema>;

export const EditLandParcelSchema = v.object({
  parcelId: v.pipe(v.string(), v.nonEmpty("Parcel ID is required.")),
  name: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Field or camp name is required.")
  ),
  code: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Code is required.")
  ),
  type: v.picklist(
    [
      "arable_field",
      "pasture_camp",
      "orchard",
      "greenhouse",
      "feedlot_pen",
      "kraal",
      "barn_shed",
    ],
    "Choose a type."
  ),
  areaHectares: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Area in hectares is required."),
    v.check(
      (val) => !Number.isNaN(parseFloat(val)) && parseFloat(val) > 0,
      "Area must be greater than 0 hectares."
    )
  ),
  parentParcelId: v.string(),
  soilOrNotes: v.pipe(v.string(), v.trim()),
  boundaryGeojson: v.pipe(v.string(), v.trim()),
});
export type EditLandParcelFormValues = v.InferOutput<typeof EditLandParcelSchema>;

// 5. Crop Schemas
export const CropCatalogSchema = v.object({
  commonName: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Crop name is required.")
  ),
  botanicalName: v.pipe(v.string(), v.trim()),
  variety: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Variety is required.")
  ),
  typicalDaysToMaturity: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Days to mature is required."),
    v.check(
      (val) => !Number.isNaN(parseInt(val, 10)) && parseInt(val, 10) > 0,
      "Days to mature must be more than 0."
    )
  ),
});
export type CropCatalogFormValues = v.InferOutput<typeof CropCatalogSchema>;

export const CropPlantingSchema = v.object({
  landParcelId: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Field is required.")
  ),
  cropCatalogId: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Crop and variety is required.")
  ),
  seasonIdentifier: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Season is required.")
  ),
  status: v.picklist(
    ["planned", "in_ground", "harvesting"],
    "Choose a status."
  ),
  plantingDate: v.string(),
  expectedHarvestDate: v.string(),
  allocatedHectares: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Area planted is required."),
    v.check(
      (val) => !Number.isNaN(parseFloat(val)) && parseFloat(val) > 0,
      "Area planted must be more than 0."
    )
  ),
  targetYieldTons: v.string(),
});
export type CropPlantingFormValues = v.InferOutput<typeof CropPlantingSchema>;

export const CropActivitySchema = v.object({
  plantingId: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Planting is required.")
  ),
  activityType: v.picklist(CROP_ACTIVITY_TYPES, "Choose the type of work."),
  supervisorWorkerId: v.string(),
  inventoryBatchId: v.string(),
  appliedQuantity: v.string(),
  targetPestDisease: v.string(),
  activeIngredient: v.string(),
  applicationRatePerHa: v.string(),
  waterVolumePerHa: v.string(),
  phiDays: v.string(),
  weatherConditions: v.string(),
  notes: v.string(),
  harvestCommodity: v.string(),
  harvestQuantity: v.string(),
  harvestQualityGrade: v.string(),
});
export type CropActivityFormValues = v.InferOutput<typeof CropActivitySchema>;

// 6. Livestock Schemas
export const LivestockGroupSchema = v.object({
  trackingMode: v.picklist(["individual", "cohort_batch"]),
  species: v.picklist(["cattle", "sheep", "goat", "pig", "chicken", "rabbit", "fish"]),
  identifier: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Ear tag or group name is required.")
  ),
  breed: v.string(),
  sex: v.picklist(["female", "male", "castrated_male", "mixed_flock"]),
  headCount: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Number of animals is required."),
    v.check(
      (val) => !Number.isNaN(parseInt(val, 10)) && parseInt(val, 10) >= 1,
      "There must be at least 1 animal."
    )
  ),
  birthDate: v.string(),
  rfidTag: v.string(),
  sireId: v.string(),
  damId: v.string(),
  currentParcelId: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Camp is required.")
  ),
});
export type LivestockGroupFormValues = v.InferOutput<typeof LivestockGroupSchema>;

export const LivestockMovementSchema = v.object({
  livestockGroupId: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Animal or group is required.")
  ),
  toParcelId: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Camp to move to is required.")
  ),
  movementReason: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Reason for the move is required.")
  ),
});
export type LivestockMovementFormValues = v.InferOutput<
  typeof LivestockMovementSchema
>;

export const LivestockHealthSchema = v.object({
  livestockGroupId: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Animal or group is required.")
  ),
  treatmentType: v.picklist([
    "vaccination",
    "deworming",
    "antibiotic",
    "dipping",
    "hoof_care",
    "surgery",
  ]),
  inventoryBatchId: v.string(),
  administeredByWorkerId: v.string(),
  dosage: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Dosage is required."),
    v.check(
      (val) => !Number.isNaN(parseFloat(val)) && parseFloat(val) > 0,
      "Dosage must be greater than 0."
    )
  ),
  dosageUnit: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Dosage unit is required.")
  ),
  administrationRoute: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("How it was given is required.")
  ),
  meatWithdrawalDays: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Days before slaughter is required.")
  ),
  milkWithdrawalDays: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Days before milk use is required.")
  ),
  supervisingVetName: v.string(),
  vetPrescriptionNumber: v.string(),
  notes: v.string(),
});
export type LivestockHealthFormValues = v.InferOutput<
  typeof LivestockHealthSchema
>;

export const LivestockWeightSchema = v.object({
  livestockGroupId: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Animal or group is required.")
  ),
  weightKg: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Weight is required."),
    v.check(
      (val) => !Number.isNaN(parseFloat(val)) && parseFloat(val) > 0,
      "Weight must be greater than 0 kg."
    )
  ),
  isSampleAverage: v.picklist(["false", "true"]),
});
export type LivestockWeightFormValues = v.InferOutput<
  typeof LivestockWeightSchema
>;

// 7. Purchase & Receipt Upload Schema
export const UploadReceiptSchema = v.object({
  supplierId: v.string(),
  newSupplierCategory: v.string(),
  vendorName: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Supplier name is required.")
  ),
  invoiceNumber: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Invoice number is required.")
  ),
  purchaseDate: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Purchase date is required.")
  ),
  totalGrossAmount: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Total amount is required."),
    v.check(
      (val) => !Number.isNaN(parseFloat(val)) && parseFloat(val) > 0,
      "Total amount must be more than 0."
    )
  ),
  paymentMethod: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Payment method is required.")
  ),
});
export type UploadReceiptFormValues = v.InferOutput<typeof UploadReceiptSchema>;

// 8. Purchase Line Item Allocation Schema
export const AddPurchaseLineItemSchema = v.object({
  purchaseId: v.pipe(v.string(), v.nonEmpty("Purchase ID is required.")),
  lineDestination: v.picklist(
    ["inventory_stock", "direct_crop", "direct_livestock", "farm_overhead"],
    "Choose where this goes."
  ),
  description: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("What was bought is required.")
  ),
  quantity: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Quantity is required."),
    v.check(
      (val) => !Number.isNaN(parseFloat(val)) && parseFloat(val) > 0,
      "Quantity must be greater than 0."
    )
  ),
  unitOfMeasure: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Unit is required.")
  ),
  unitPriceNet: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Unit price is required."),
    v.check(
      (val) => !Number.isNaN(parseFloat(val)) && parseFloat(val) >= 0,
      "Unit price must be positive."
    )
  ),
  taxRate: v.string(),
  itemCategory: v.string(),
  storageLocation: v.string(),
  cropPlantingId: v.string(),
  cropCatalogId: v.string(),
  livestockGroupId: v.string(),
  livestockSpecies: v.string(),
});
export type AddPurchaseLineItemFormValues = v.InferOutput<
  typeof AddPurchaseLineItemSchema
>;

// 9. Sales / Income Schemas
export const RecordSaleSchema = v.object({
  buyerName: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Buyer name is required.")
  ),
  invoiceNumber: v.pipe(v.string(), v.trim()),
  saleDate: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Sale date is required.")
  ),
  status: v.picklist(["draft", "invoiced", "paid"], "Choose a status."),
  totalGrossAmount: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Total amount is required."),
    v.check(
      (val) => !Number.isNaN(parseFloat(val)) && parseFloat(val) > 0,
      "Total amount must be more than 0."
    )
  ),
  paymentMethod: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Payment method is required.")
  ),
  notes: v.pipe(v.string(), v.trim()),
});
export type RecordSaleFormValues = v.InferOutput<typeof RecordSaleSchema>;

export const AddSaleLineItemSchema = v.object({
  saleId: v.pipe(v.string(), v.nonEmpty("Sale ID is required.")),
  sourceType: v.picklist(
    ["crop_sale", "livestock_sale", "animal_product", "other_income"],
    "Choose what was sold."
  ),
  cropPlantingId: v.string(),
  cropCatalogId: v.string(),
  livestockGroupId: v.string(),
  livestockSpecies: v.string(),
  description: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Description is required.")
  ),
  quantity: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Quantity is required."),
    v.check(
      (val) => !Number.isNaN(parseFloat(val)) && parseFloat(val) > 0,
      "Quantity must be greater than 0."
    )
  ),
  unitOfMeasure: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Unit is required.")
  ),
  unitPriceNet: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Unit price is required."),
    v.check(
      (val) => !Number.isNaN(parseFloat(val)) && parseFloat(val) >= 0,
      "Unit price must be 0 or higher."
    )
  ),
  taxRate: v.string(),
});
export type AddSaleLineItemFormValues = v.InferOutput<
  typeof AddSaleLineItemSchema
>;

// 10. Direct Entity Expense & Income Schemas (for Crop & Livestock detail pages)
export const DirectEntityExpenseSchema = v.pipe(
  v.object({
    entityType: v.picklist(["crop_planting", "livestock_group"]),
    entityId: v.pipe(
      v.string(),
      v.trim(),
      v.nonEmpty("Target item is required.")
    ),
    entryMode: v.picklist([
      "new_purchase",
      "existing_purchase",
      "link_existing_line",
    ]),
    existingPurchaseId: v.pipe(v.string(), v.trim()),
    existingLineId: v.pipe(v.string(), v.trim()),
    isStockItem: v.boolean(),
    itemCategory: v.pipe(v.string(), v.trim()),
    supplierId: v.string(),
    newSupplierCategory: v.string(),
    vendorName: v.pipe(v.string(), v.trim()),
    invoiceNumber: v.pipe(v.string(), v.trim()),
    purchaseDate: v.pipe(v.string(), v.trim()),
    paymentMethod: v.pipe(v.string(), v.trim()),
    status: v.picklist(["paid", "received", "draft"], "Choose a status."),
    description: v.pipe(v.string(), v.trim()),
    quantity: v.pipe(v.string(), v.trim()),
    unitOfMeasure: v.pipe(v.string(), v.trim()),
    unitPriceNet: v.pipe(v.string(), v.trim()),
    taxRate: v.pipe(v.string(), v.trim()),
  }),
  v.forward(
    v.check(
      (val) => val.entryMode !== "new_purchase" || val.vendorName.length > 0,
      "Supplier or payee is required."
    ),
    ["vendorName"]
  ),
  v.forward(
    v.check(
      (val) => val.entryMode !== "new_purchase" || val.purchaseDate.length > 0,
      "Date is required."
    ),
    ["purchaseDate"]
  ),
  v.forward(
    v.check(
      (val) =>
        val.entryMode !== "new_purchase" || val.paymentMethod.length > 0,
      "Payment method is required."
    ),
    ["paymentMethod"]
  ),
  v.forward(
    v.check(
      (val) =>
        val.entryMode !== "existing_purchase" ||
        val.existingPurchaseId.length > 0,
      "Choose a purchase."
    ),
    ["existingPurchaseId"]
  ),
  v.forward(
    v.check(
      (val) =>
        val.entryMode !== "link_existing_line" || val.existingLineId.length > 0,
      "Choose a purchase line item."
    ),
    ["existingLineId"]
  ),
  v.forward(
    v.check(
      (val) =>
        val.entryMode === "link_existing_line" || val.description.length > 0,
      "Description is required."
    ),
    ["description"]
  ),
  v.forward(
    v.check(
      (val) =>
        val.entryMode === "link_existing_line" ||
        (val.quantity.length > 0 &&
          !Number.isNaN(parseFloat(val.quantity)) &&
          parseFloat(val.quantity) > 0),
      "Quantity must be greater than 0."
    ),
    ["quantity"]
  ),
  v.forward(
    v.check(
      (val) =>
        val.entryMode === "link_existing_line" || val.unitOfMeasure.length > 0,
      "Unit is required."
    ),
    ["unitOfMeasure"]
  ),
  v.forward(
    v.check(
      (val) =>
        val.entryMode === "link_existing_line" ||
        (val.unitPriceNet.length > 0 &&
          !Number.isNaN(parseFloat(val.unitPriceNet)) &&
          parseFloat(val.unitPriceNet) >= 0),
      "Unit price must be 0 or higher."
    ),
    ["unitPriceNet"]
  ),
  v.forward(
    v.check(
      (val) =>
        !val.isStockItem ||
        (val.itemCategory.length > 0 && val.itemCategory !== "none"),
      "Choose the stock type."
    ),
    ["itemCategory"]
  )
);
export type DirectEntityExpenseFormValues = v.InferOutput<
  typeof DirectEntityExpenseSchema
>;

export const DirectEntityIncomeSchema = v.pipe(
  v.object({
    entityType: v.picklist(["crop_planting", "livestock_group"]),
    entityId: v.pipe(
      v.string(),
      v.trim(),
      v.nonEmpty("Target item is required.")
    ),
    entryMode: v.picklist([
      "new_sale",
      "existing_sale",
      "link_existing_line",
    ]),
    existingSaleId: v.pipe(v.string(), v.trim()),
    existingLineId: v.pipe(v.string(), v.trim()),
    sourceType: v.picklist(
      ["crop_sale", "livestock_sale", "animal_product", "other_income"],
      "Choose what was sold."
    ),
    buyerName: v.pipe(v.string(), v.trim()),
    invoiceNumber: v.pipe(v.string(), v.trim()),
    saleDate: v.pipe(v.string(), v.trim()),
    paymentMethod: v.pipe(v.string(), v.trim()),
    status: v.picklist(["paid", "invoiced", "draft"], "Choose a status."),
    description: v.pipe(v.string(), v.trim()),
    quantity: v.pipe(v.string(), v.trim()),
    unitOfMeasure: v.pipe(v.string(), v.trim()),
    unitPriceNet: v.pipe(v.string(), v.trim()),
    taxRate: v.pipe(v.string(), v.trim()),
    notes: v.pipe(v.string(), v.trim()),
  }),
  v.forward(
    v.check(
      (val) => val.entryMode !== "new_sale" || val.buyerName.length > 0,
      "Buyer name is required."
    ),
    ["buyerName"]
  ),
  v.forward(
    v.check(
      (val) => val.entryMode !== "new_sale" || val.saleDate.length > 0,
      "Date is required."
    ),
    ["saleDate"]
  ),
  v.forward(
    v.check(
      (val) => val.entryMode !== "new_sale" || val.paymentMethod.length > 0,
      "Payment method is required."
    ),
    ["paymentMethod"]
  ),
  v.forward(
    v.check(
      (val) =>
        val.entryMode !== "existing_sale" || val.existingSaleId.length > 0,
      "Choose a sale."
    ),
    ["existingSaleId"]
  ),
  v.forward(
    v.check(
      (val) =>
        val.entryMode !== "link_existing_line" || val.existingLineId.length > 0,
      "Choose a sale line item."
    ),
    ["existingLineId"]
  ),
  v.forward(
    v.check(
      (val) =>
        val.entryMode === "link_existing_line" || val.description.length > 0,
      "Description is required."
    ),
    ["description"]
  ),
  v.forward(
    v.check(
      (val) =>
        val.entryMode === "link_existing_line" ||
        (val.quantity.length > 0 &&
          !Number.isNaN(parseFloat(val.quantity)) &&
          parseFloat(val.quantity) > 0),
      "Quantity must be greater than 0."
    ),
    ["quantity"]
  ),
  v.forward(
    v.check(
      (val) =>
        val.entryMode === "link_existing_line" || val.unitOfMeasure.length > 0,
      "Unit is required."
    ),
    ["unitOfMeasure"]
  ),
  v.forward(
    v.check(
      (val) =>
        val.entryMode === "link_existing_line" ||
        (val.unitPriceNet.length > 0 &&
          !Number.isNaN(parseFloat(val.unitPriceNet)) &&
          parseFloat(val.unitPriceNet) >= 0),
      "Unit price must be 0 or higher."
    ),
    ["unitPriceNet"]
  )
);
export type DirectEntityIncomeFormValues = v.InferOutput<
  typeof DirectEntityIncomeSchema
>;

// 11. Suppliers & General Farm Expenses Schemas
export const FarmSupplierSchema = v.object({
  name: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("Supplier name is required.")
  ),
  category: v.picklist(SUPPLIER_CATEGORIES, "Choose a supplier type."),
  phone: v.pipe(v.string(), v.trim()),
  accountNumber: v.pipe(v.string(), v.trim()),
  notes: v.pipe(v.string(), v.trim()),
});
export type FarmSupplierFormValues = v.InferOutput<typeof FarmSupplierSchema>;

export const RecordExpenseSchema = v.pipe(
  v.object({
    category: v.picklist(EXPENSE_CATEGORIES, "Choose an expense category."),
    description: v.pipe(
      v.string(),
      v.trim(),
      v.nonEmpty("Describe what this expense was for.")
    ),
    payeeType: v.picklist(
      ["supplier", "worker", "other"],
      "Choose who was paid."
    ),
    supplierId: v.string(),
    newSupplierCategory: v.string(),
    workerId: v.string(),
    payeeName: v.pipe(v.string(), v.trim()),
    expenseDate: v.pipe(
      v.string(),
      v.trim(),
      v.nonEmpty("Expense date is required.")
    ),
    amountNet: v.pipe(
      v.string(),
      v.trim(),
      v.nonEmpty("Amount is required."),
      v.check(
        (val) => !Number.isNaN(parseFloat(val)) && parseFloat(val) > 0,
        "Amount must be greater than 0."
      )
    ),
    taxRate: v.string(),
    paymentMethod: v.pipe(
      v.string(),
      v.trim(),
      v.nonEmpty("Payment method is required.")
    ),
    status: v.picklist(
      ["paid", "unpaid", "draft", "cancelled"],
      "Choose a status."
    ),
    referenceNumber: v.pipe(v.string(), v.trim()),
    notes: v.pipe(v.string(), v.trim()),
    landParcelId: v.string(),
    enterpriseType: v.picklist(
      ["none", "crop", "livestock"],
      "Choose how to charge this cost."
    ),
    cropCatalogId: v.string(),
    cropPlantingId: v.string(),
    livestockSpecies: v.string(),
    livestockGroupId: v.string(),
  }),
  v.forward(
    v.check(
      (val) =>
        val.payeeType !== "supplier" ||
        (val.supplierId.trim().length > 0 &&
          val.supplierId !== "none" &&
          val.supplierId !== "__new__") ||
        (val.supplierId === "__new__" && val.payeeName.length > 0),
      "Choose a supplier or add a new supplier name."
    ),
    ["supplierId"]
  ),
  v.forward(
    v.check(
      (val) =>
        val.payeeType !== "worker" ||
        (val.workerId.trim().length > 0 && val.workerId !== "none"),
      "Choose a farm worker or contractor."
    ),
    ["workerId"]
  ),
  v.forward(
    v.check(
      (val) =>
        val.payeeType === "worker" ||
        (val.payeeType === "supplier" && val.supplierId !== "__new__") ||
        val.payeeName.length > 0,
      "Enter who was paid."
    ),
    ["payeeName"]
  ),
  v.forward(
    v.check(
      (val) =>
        val.enterpriseType !== "crop" ||
        (val.cropCatalogId.trim().length > 0 && val.cropCatalogId !== "none") ||
        (val.cropPlantingId.trim().length > 0 && val.cropPlantingId !== "none"),
      "Choose a crop or planting."
    ),
    ["cropCatalogId"]
  ),
  v.forward(
    v.check(
      (val) =>
        val.enterpriseType !== "livestock" ||
        (val.livestockSpecies.trim().length > 0 &&
          val.livestockSpecies !== "none") ||
        (val.livestockGroupId.trim().length > 0 &&
          val.livestockGroupId !== "none"),
      "Choose an animal type or group."
    ),
    ["livestockSpecies"]
  )
);
export type RecordExpenseFormValues = v.InferOutput<typeof RecordExpenseSchema>;
