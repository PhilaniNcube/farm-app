"use client";

import * as React from "react";
import { useForm, Controller, useWatch } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import {
  FlaskConical,
  Sprout,
  Wheat,
  Boxes,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  CloudSun,
  Droplets,
  Tractor,
  Layers,
  Sparkles,
} from "lucide-react";
import { logCropActivityAction } from "@/lib/actions";
import {
  CropActivitySchema,
  type CropActivityFormValues,
  type FormActionState,
  initialFormActionState,
} from "@/lib/schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { activityTypeLabels, type CropActivityType } from "@/lib/labels";
import { DialogFooter } from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";

export interface CropPlantingOption {
  id: string;
  label: string;
  cropName?: string;
  cropVariety?: string | null;
  cropDaysToMaturity?: number | null;
  parcelName?: string;
  parcelCode?: string;
  areaHectares?: number;
  plantingStatus?: string;
  seasonIdentifier?: string;
  targetYieldTons?: number | null;
}

export interface InventoryBatchOption {
  id: string;
  batchNumber: string | null;
  quantityOnHand?: number;
  unitCost?: number;
  storageLocation?: string | null;
  item?: {
    id: string;
    name: string;
    category: string;
    unitOfMeasure: string;
  } | undefined;
}

const FUEL_TRACKED_ACTIVITIES = new Set<CropActivityType>([
  "land_clearing",
  "tillage",
  "ridging",
  "weeding",
  "mowing",
  "baling",
  "slashing",
  "residue_management",
]);

const ACTIVITY_TYPE_GROUPS: {
  label: string;
  items: CropActivityType[];
}[] = [
  {
    label: "Land prep & soil",
    items: [
      "land_clearing",
      "tillage",
      "soil_amendment",
      "ridging",
      "mulching",
    ],
  },
  {
    label: "Planting & establishment",
    items: ["seeding", "transplanting", "replanting"],
  },
  {
    label: "Crop care & inputs",
    items: [
      "chemical_spray",
      "fertilization",
      "irrigation",
      "weeding",
      "thinning",
      "pruning",
      "trellising",
    ],
  },
  {
    label: "Inspection & testing",
    items: ["scouting", "sampling"],
  },
  {
    label: "Harvest, forage & post-harvest",
    items: ["harvest", "mowing", "baling", "slashing", "residue_management"],
  },
  {
    label: "Maintenance & other",
    items: ["field_maintenance", "other"],
  },
];

interface CropActivityFormProps {
  plantings: CropPlantingOption[];
  workers: {
    id: string;
    firstName: string;
    lastName: string | null;
    workerType: string;
  }[];
  inventoryBatches?: InventoryBatchOption[];
  chemicalBatches?: InventoryBatchOption[];
  defaultPlantingId?: string;
  onSuccess?: () => void;
}

export function CropActivityForm({
  plantings,
  workers,
  inventoryBatches,
  chemicalBatches = [],
  defaultPlantingId,
  onSuccess,
}: CropActivityFormProps) {
  // Consolidate batches: prioritize inventoryBatches if passed, else chemicalBatches
  const allBatches = React.useMemo(() => {
    return inventoryBatches && inventoryBatches.length > 0
      ? inventoryBatches
      : chemicalBatches;
  }, [inventoryBatches, chemicalBatches]);

  const [showAllBatches, setShowAllBatches] = React.useState(false);
  const [manualQuantityOverride, setManualQuantityOverride] = React.useState(false);

  const form = useForm<CropActivityFormValues>({
    resolver: valibotResolver(CropActivitySchema),
    defaultValues: {
      plantingId: defaultPlantingId || plantings[0]?.id || "",
      activityType: "chemical_spray",
      supervisorWorkerId: "none",
      inventoryBatchId: "none",
      appliedQuantity: "",
      targetPestDisease: "",
      activeIngredient: "",
      applicationRatePerHa: "1.5",
      waterVolumePerHa: "150",
      phiDays: "14",
      weatherConditions: "",
      notes: "",
      harvestCommodity: "",
      harvestQuantity: "",
      harvestQualityGrade: "Grade 1",
    },
  });

  const selectedPlantingId = useWatch({
    control: form.control,
    name: "plantingId",
  });
  const selectedActivityType = useWatch({
    control: form.control,
    name: "activityType",
  });
  const selectedBatchId = useWatch({
    control: form.control,
    name: "inventoryBatchId",
  });
  const applicationRateStr = useWatch({
    control: form.control,
    name: "applicationRatePerHa",
  });
  const appliedQuantityStr = useWatch({
    control: form.control,
    name: "appliedQuantity",
  });
  const harvestQuantityStr = useWatch({
    control: form.control,
    name: "harvestQuantity",
  });

  // 1. Current Target Planting Context
  const currentPlanting = React.useMemo(
    () => plantings.find((p) => p.id === selectedPlantingId) || plantings[0],
    [plantings, selectedPlantingId]
  );
  const parcelArea = currentPlanting?.areaHectares || 0;

  // 2. Filter Inventory Batches dynamically based on activity type
  const relevantBatches = React.useMemo(() => {
    if (showAllBatches) return allBatches;

    switch (selectedActivityType) {
      case "chemical_spray":
        return allBatches.filter((b) => b.item?.category === "chemical_crop");
      case "fertilization":
      case "soil_amendment":
        return allBatches.filter((b) => b.item?.category === "fertilizer");
      case "seeding":
      case "replanting":
        return allBatches.filter((b) => b.item?.category === "seed");
      case "harvest":
        return allBatches.filter((b) => b.item?.category === "fuel");
      default:
        if (FUEL_TRACKED_ACTIVITIES.has(selectedActivityType)) {
          return allBatches.filter((b) => b.item?.category === "fuel");
        }
        return allBatches;
    }
  }, [allBatches, selectedActivityType, showAllBatches]);

  // 3. Current Selected Inventory Batch
  const currentBatch = React.useMemo(
    () => allBatches.find((b) => b.id === selectedBatchId),
    [allBatches, selectedBatchId]
  );
  const batchUnit = currentBatch?.item?.unitOfMeasure || (selectedActivityType === "chemical_spray" ? "L" : "kg");

  // 4. Live calculated consumption (Rate * Area)
  const rateVal = parseFloat(applicationRateStr || "0") || 0;
  const calculatedTotalQuantity = React.useMemo(() => {
    if (parcelArea > 0 && rateVal > 0) {
      return Number((rateVal * parcelArea).toFixed(2));
    }
    return 0;
  }, [rateVal, parcelArea]);

  // Keep appliedQuantity synchronized with (Rate * Area) unless overridden
  React.useEffect(() => {
    if (!manualQuantityOverride && calculatedTotalQuantity > 0) {
      form.setValue("appliedQuantity", calculatedTotalQuantity.toString());
    }
  }, [calculatedTotalQuantity, manualQuantityOverride, form]);

  // 5. Dynamic Pest/Weed Suggestions based on Selected Crop
  const pestSuggestions = React.useMemo(() => {
    const crop = (currentPlanting?.cropName || "").toLowerCase();
    if (crop.includes("maize") || crop.includes("corn")) {
      return ["Fall Armyworm", "Broadleaf Weeds", "Stalk Borer", "Grey Leaf Spot"];
    }
    if (crop.includes("soy") || crop.includes("soya")) {
      return ["Soybean Rust", "Red Spider Mite", "Velvet Bean Caterpillar", "Grass Weeds"];
    }
    if (crop.includes("wheat") || crop.includes("barley")) {
      return ["Stem Rust", "Powdery Mildew", "Russian Wheat Aphid", "Wild Oats"];
    }
    if (crop.includes("sunflower")) {
      return ["Sclerotinia Head Rot", "Cutworms", "Weeds (Pre-emerge)"];
    }
    return ["Broadleaf Weeds", "Cutworms", "Aphids", "Fungal Blight"];
  }, [currentPlanting?.cropName]);

  // Auto-fill active ingredient from selected batch item name if blank
  React.useEffect(() => {
    if (currentBatch?.item?.name) {
      const currentActive = form.getValues("activeIngredient");
      if (!currentActive) {
        form.setValue("activeIngredient", currentBatch.item.name);
      }
    }
  }, [currentBatch, form]);

  // Auto-default harvest commodity name when harvest is picked
  React.useEffect(() => {
    if (selectedActivityType === "harvest" && currentPlanting?.cropName) {
      const existing = form.getValues("harvestCommodity");
      if (!existing) {
        form.setValue("harvestCommodity", `${currentPlanting.cropName} Grain`);
      }
    }
  }, [selectedActivityType, currentPlanting, form]);

  // Check stock sufficiency
  const effectiveApplied = parseFloat(appliedQuantityStr || "0") || calculatedTotalQuantity;
  const stockAvailable = currentBatch?.quantityOnHand ?? null;
  const isStockInsufficient =
    stockAvailable !== null && effectiveApplied > 0 && effectiveApplied > stockAvailable;

  // Live yield calculation for harvest
  const harvestQtyVal = parseFloat(harvestQuantityStr || "0") || 0;
  const yieldPerHectare =
    parcelArea > 0 && harvestQtyVal > 0
      ? (harvestQtyVal / parcelArea).toFixed(2)
      : null;

  const [state, dispatchAction, isPending] = React.useActionState<
    FormActionState,
    CropActivityFormValues
  >(async (_prevState, values) => {
    try {
      const formData = new FormData();
      formData.set("plantingId", values.plantingId);
      formData.set("activityType", values.activityType);
      formData.set("supervisorWorkerId", values.supervisorWorkerId);
      formData.set(
        "inventoryBatchId",
        values.inventoryBatchId && values.inventoryBatchId !== "none"
          ? values.inventoryBatchId
          : ""
      );
      formData.set("appliedQuantity", values.appliedQuantity || "");
      formData.set("applicationRatePerHa", values.applicationRatePerHa || "");
      formData.set("targetPestDisease", values.targetPestDisease || "");
      formData.set("activeIngredient", values.activeIngredient || "");
      formData.set("waterVolumePerHa", values.waterVolumePerHa || "");
      formData.set("phiDays", values.phiDays || "");
      formData.set("weatherConditions", values.weatherConditions || "");
      formData.set("notes", values.notes || "");
      formData.set("harvestCommodity", values.harvestCommodity || "");
      formData.set("harvestQuantity", values.harvestQuantity || "");
      formData.set("harvestQualityGrade", values.harvestQualityGrade || "");

      await logCropActivityAction(formData);
      onSuccess?.();
      return {
        status: "success",
        message: "Field work recorded and stock updated.",
      };
    } catch (err) {
      return {
        status: "error",
        message:
          err instanceof Error ? err.message : "Could not record the field work.",
      };
    }
  }, initialFormActionState);

  function onSubmit(values: CropActivityFormValues) {
    React.startTransition(() => {
      dispatchAction(values);
    });
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {state.status === "error" && state.message && (
        <div className="border border-ink-strong bg-surface-strong p-2.5 text-xs text-ink-strong">
          {state.message}
        </div>
      )}

      <FieldGroup>
        {/* 1. Target Crop Planting */}
        <Controller
          name="plantingId"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="activity-plantingId">
                Planting
              </FieldLabel>
              <Select
                value={field.value}
                onValueChange={(val) => {
                  field.onChange(val);
                  setManualQuantityOverride(false);
                }}
                name={field.name}
              >
                <SelectTrigger
                  id="activity-plantingId"
                  aria-invalid={fieldState.invalid}
                >
                  <SelectValue placeholder="Choose a planting" />
                </SelectTrigger>
                <SelectContent>
                  {plantings.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        {/* Dynamic Target Crop Context Pill */}
        {currentPlanting && (
          <div className=" bg-neutral-50 border border-neutral-200 p-3 space-y-1.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-neutral-900">
                  📍 {currentPlanting.parcelName || currentPlanting.parcelCode || "Field"}
                </span>
                {parcelArea > 0 && (
                  <Badge variant="outline" className="bg-white text-neutral-800 border-neutral-300">
                    📐 {parcelArea} hectares
                  </Badge>
                )}
                <span className="text-neutral-700">
                  🌾 {currentPlanting.cropName || "Crop"}
                  {currentPlanting.cropVariety ? ` (${currentPlanting.cropVariety})` : ""}
                </span>
              </div>
              <Badge
                variant={
                  currentPlanting.plantingStatus === "in_ground"
                    ? "success"
                    : currentPlanting.plantingStatus === "planned"
                    ? "info"
                    : "warning"
                }
              >
                {(currentPlanting.plantingStatus || "active")
                  .replace("_", " ")
                  .toUpperCase()}
              </Badge>
            </div>
            {currentPlanting.targetYieldTons && currentPlanting.targetYieldTons > 0 && (
              <p className="text-xs text-neutral-500">
                Target Season Yield: <strong>{currentPlanting.targetYieldTons} tons</strong>{" "}
                ({(currentPlanting.targetYieldTons / (parcelArea || 1)).toFixed(2)} t/ha)
              </p>
            )}
          </div>
        )}

        {/* 2. Type of work & Supervised by Grid */}
        <div className="grid grid-cols-2 gap-3">
          <Controller
            name="activityType"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="activity-activityType">
                  Type of work
                </FieldLabel>
                <Select
                  value={field.value}
                  onValueChange={(val) => {
                    field.onChange(val);
                    setManualQuantityOverride(false);
                    form.setValue("inventoryBatchId", "none");
                    form.setValue("appliedQuantity", "");
                  }}
                  name={field.name}
                >
                  <SelectTrigger
                    id="activity-activityType"
                    aria-invalid={fieldState.invalid}
                  >
                    <SelectValue placeholder="Choose the type of work" />
                  </SelectTrigger>
                  <SelectContent>
                    {ACTIVITY_TYPE_GROUPS.map((group) => (
                      <SelectGroup key={group.label}>
                        <SelectLabel>{group.label}</SelectLabel>
                        {group.items.map((value) => (
                          <SelectItem key={value} value={value}>
                            {activityTypeLabels[value]}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    ))}
                  </SelectContent>
                </Select>
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />

          <Controller
            name="supervisorWorkerId"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="activity-supervisorWorkerId">
                  Supervised by
                </FieldLabel>
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  name={field.name}
                >
                  <SelectTrigger
                    id="activity-supervisorWorkerId"
                    aria-invalid={fieldState.invalid}
                  >
                    <SelectValue placeholder="Choose a supervisor" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Not assigned</SelectItem>
                    {workers.map((w) => (
                      <SelectItem key={w.id} value={w.id}>
                        {w.firstName} {w.lastName} ({w.workerType.replace("_", " ")})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
        </div>

        {/* 3. DYNAMIC SECTION: CHEMICAL SPRAYING */}
        {selectedActivityType === "chemical_spray" && (
          <FieldSet className=" border border-neutral-200 bg-neutral-50/40 p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <FieldLegend variant="label" className="text-neutral-900 mb-0 flex items-center gap-1.5 font-semibold text-xs">
                <FlaskConical className="h-4 w-4 text-neutral-700" />
                Chemical used
              </FieldLegend>
              <button
                type="button"
                onClick={() => setShowAllBatches(!showAllBatches)}
                className="text-xs text-neutral-800 hover:underline"
              >
                {showAllBatches ? "Filter to Crop Chemicals" : "Show All Batches"}
              </button>
            </div>

            {/* Inventory Batch Selection */}
            <Controller
              name="inventoryBatchId"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="activity-inventoryBatchId">
                    Chemical from stock
                  </FieldLabel>
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                    name={field.name}
                  >
                    <SelectTrigger id="activity-inventoryBatchId" aria-invalid={fieldState.invalid}>
                      <SelectValue placeholder="Choose a chemical" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Chemical not in stock</SelectItem>
                      {relevantBatches.map((b) => (
                        <SelectItem key={b.id} value={b.id}>
                          {b.item?.name} • Batch: {b.batchNumber || "N/A"} ({b.quantityOnHand}{" "}
                          {b.item?.unitOfMeasure} available)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />

            {/* Stock indicator badge if batch selected */}
            {currentBatch && (
              <div className="flex items-center justify-between text-xs bg-white/80 p-2 border border-neutral-200/70">
                <span className="text-neutral-600">
                  Location: <strong>{currentBatch.storageLocation || "Main Store"}</strong> • Batch:{" "}
                  <strong>{currentBatch.batchNumber || "N/A"}</strong>
                </span>
                <span className="font-semibold text-neutral-800">
                  Available: {currentBatch.quantityOnHand} {currentBatch.item?.unitOfMeasure}
                </span>
              </div>
            )}

            {/* Target Pest / Weed with Dynamic Suggestions based on selected Crop */}
            <div className="space-y-1.5">
              <Controller
                name="targetPestDisease"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="activity-targetPestDisease">
                      What it targets
                    </FieldLabel>
                    <Input
                      {...field}
                      id="activity-targetPestDisease"
                      placeholder="e.g. Fall Armyworm, Broadleaf Weeds, Rust"
                      aria-invalid={fieldState.invalid}
                    />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-neutral-500 font-medium">Suggestions for {currentPlanting?.cropName || "Crop"}:</span>
                {pestSuggestions.map((pest) => (
                  <button
                    key={pest}
                    type="button"
                    onClick={() => form.setValue("targetPestDisease", pest)}
                    className=" bg-white px-2 py-0.5 border border-neutral-200 hover:border-neutral-400 hover:bg-neutral-50 text-neutral-700 transition-colors"
                  >
                    + {pest}
                  </button>
                ))}
              </div>
            </div>

            {/* Active Ingredient */}
            <Controller
              name="activeIngredient"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="activity-activeIngredient">
                    Chemical name
                  </FieldLabel>
                  <Input
                    {...field}
                    id="activity-activeIngredient"
                    placeholder="e.g. Glyphosate 540g/L / Chlorantraniliprole"
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />

            {/* Rates & Live Area Calculation */}
            <div className="grid grid-cols-3 gap-2">
              <Controller
                name="applicationRatePerHa"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="activity-applicationRatePerHa">
                      Rate / ha ({batchUnit})
                    </FieldLabel>
                    <Input
                      {...field}
                      id="activity-applicationRatePerHa"
                      type="number"
                      step="0.05"
                      aria-invalid={fieldState.invalid}
                    />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />

              <Controller
                name="waterVolumePerHa"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="activity-waterVolumePerHa">
                      Water per ha (L)
                    </FieldLabel>
                    <Input
                      {...field}
                      id="activity-waterVolumePerHa"
                      type="number"
                      aria-invalid={fieldState.invalid}
                    />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />

              <Controller
                name="phiDays"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="activity-phiDays">Days before harvest</FieldLabel>
                    <Input
                      {...field}
                      id="activity-phiDays"
                      type="number"
                      aria-invalid={fieldState.invalid}
                    />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />
            </div>

            {/* Total Applied Quantity calculation banner */}
            <div className=" bg-white p-2.5 border border-neutral-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-neutral-500">Chemical needed:</span>
                <div className="font-semibold text-neutral-900">
                  {parcelArea} ha × {rateVal} {batchUnit}/ha ={" "}
                  <strong className="text-neutral-950 font-bold">
                    {calculatedTotalQuantity} {batchUnit}
                  </strong>
                </div>
              </div>

              {isStockInsufficient && (
                <div className="flex items-center gap-1.5 text-ink-strong bg-surface-strong border border-ink-strong px-2 py-1 text-xs">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>Exceeds in-stock ({stockAvailable} {batchUnit})</span>
                </div>
              )}
            </div>
          </FieldSet>
        )}

        {/* 4. DYNAMIC SECTION: FERTILIZATION / SOIL CONDITIONING */}
        {(selectedActivityType === "fertilization" ||
          selectedActivityType === "soil_amendment") && (
          <FieldSet className=" border border-neutral-200 bg-neutral-50/40 p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <FieldLegend variant="label" className="text-neutral-950 mb-0 flex items-center gap-1.5 font-semibold text-xs">
                <Sprout className="h-4 w-4 text-neutral-700" />
                {selectedActivityType === "soil_amendment"
                  ? "Liming / soil conditioner used"
                  : "Fertilizer used"}
              </FieldLegend>
              <button
                type="button"
                onClick={() => setShowAllBatches(!showAllBatches)}
                className="text-xs text-neutral-800 hover:underline"
              >
                {showAllBatches ? "Filter to Fertilizers" : "Show All Batches"}
              </button>
            </div>

            {/* Fertilizer Batch Selection */}
            <Controller
              name="inventoryBatchId"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="fert-inventoryBatchId">
                    {selectedActivityType === "soil_amendment"
                      ? "Product from stock"
                      : "Fertilizer from stock"}
                  </FieldLabel>
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                    name={field.name}
                  >
                    <SelectTrigger id="fert-inventoryBatchId" aria-invalid={fieldState.invalid}>
                      <SelectValue
                        placeholder={
                          selectedActivityType === "soil_amendment"
                            ? "Choose a product"
                            : "Choose a fertilizer"
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">
                        {selectedActivityType === "soil_amendment"
                          ? "Product not in stock"
                          : "Fertilizer not in stock"}
                      </SelectItem>
                      {relevantBatches.map((b) => (
                        <SelectItem key={b.id} value={b.id}>
                          {b.item?.name} • Batch: {b.batchNumber || "N/A"} ({b.quantityOnHand}{" "}
                          {b.item?.unitOfMeasure} available)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />

            {/* Stock indicator badge if batch selected */}
            {currentBatch && (
              <div className="flex items-center justify-between text-xs bg-white/80 p-2 border border-neutral-200/70">
                <span className="text-neutral-600">
                  Location: <strong>{currentBatch.storageLocation || "Main Store"}</strong> • Batch:{" "}
                  <strong>{currentBatch.batchNumber || "N/A"}</strong>
                </span>
                <span className="font-semibold text-neutral-800">
                  Available: {currentBatch.quantityOnHand} {currentBatch.item?.unitOfMeasure}
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <Controller
                name="applicationRatePerHa"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="fert-applicationRatePerHa">
                      Rate per ha ({batchUnit})
                    </FieldLabel>
                    <Input
                      {...field}
                      id="fert-applicationRatePerHa"
                      type="number"
                      step="any"
                      placeholder="e.g. 200"
                      aria-invalid={fieldState.invalid}
                    />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />

              <Controller
                name="appliedQuantity"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <div className="flex items-center justify-between">
                      <FieldLabel htmlFor="fert-appliedQuantity">
                        Amount used ({batchUnit})
                      </FieldLabel>
                      {manualQuantityOverride && (
                        <button
                          type="button"
                          onClick={() => {
                            setManualQuantityOverride(false);
                            form.setValue("appliedQuantity", calculatedTotalQuantity.toString());
                          }}
                          className="text-xs text-neutral-800 hover:underline"
                        >
                          Use the suggested rate
                        </button>
                      )}
                    </div>
                    <Input
                      {...field}
                      id="fert-appliedQuantity"
                      type="number"
                      step="any"
                      onChange={(e) => {
                        setManualQuantityOverride(true);
                        field.onChange(e);
                      }}
                      placeholder={calculatedTotalQuantity ? calculatedTotalQuantity.toString() : "0"}
                      aria-invalid={fieldState.invalid}
                    />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />
            </div>

            {/* Live Fertilizer calculation banner */}
            <div className=" bg-white p-2.5 border border-neutral-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-neutral-500">Area this will cover:</span>
                <div className="font-semibold text-neutral-900">
                  {parcelArea} ha × {rateVal} {batchUnit}/ha ={" "}
                  <strong className="text-neutral-950 font-bold">
                    {calculatedTotalQuantity} {batchUnit}
                  </strong>
                </div>
              </div>

              {isStockInsufficient && (
                <div className="flex items-center gap-1.5 text-ink-strong bg-surface-strong border border-ink-strong px-2 py-1 text-xs">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>Exceeds in-stock ({stockAvailable} {batchUnit})</span>
                </div>
              )}
            </div>
          </FieldSet>
        )}

        {/* 5. DYNAMIC SECTION: SEEDING / REPLANTING */}
        {(selectedActivityType === "seeding" ||
          selectedActivityType === "replanting") && (
          <FieldSet className=" border border-neutral-200 bg-neutral-50/40 p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <FieldLegend variant="label" className="text-neutral-950 mb-0 flex items-center gap-1.5 font-semibold text-xs">
                <Wheat className="h-4 w-4 text-neutral-700" />
                Seed used
              </FieldLegend>
              <button
                type="button"
                onClick={() => setShowAllBatches(!showAllBatches)}
                className="text-xs text-neutral-800 hover:underline"
              >
                {showAllBatches ? "Filter to Seeds" : "Show All Batches"}
              </button>
            </div>

            {/* Seed Batch Selection */}
            <Controller
              name="inventoryBatchId"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="seed-inventoryBatchId">
                    Seed from stock
                  </FieldLabel>
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                    name={field.name}
                  >
                    <SelectTrigger id="seed-inventoryBatchId" aria-invalid={fieldState.invalid}>
                      <SelectValue placeholder="Choose a seed" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Seed not in stock</SelectItem>
                      {relevantBatches.map((b) => (
                        <SelectItem key={b.id} value={b.id}>
                          {b.item?.name} • Batch: {b.batchNumber || "N/A"} ({b.quantityOnHand}{" "}
                          {b.item?.unitOfMeasure} available)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />

            {/* Stock indicator badge if batch selected */}
            {currentBatch && (
              <div className="flex items-center justify-between text-xs bg-white/80 p-2 border border-neutral-200/70">
                <span className="text-neutral-600">
                  Location: <strong>{currentBatch.storageLocation || "Main Store"}</strong> • Batch:{" "}
                  <strong>{currentBatch.batchNumber || "N/A"}</strong>
                </span>
                <span className="font-semibold text-neutral-900">
                  Available: {currentBatch.quantityOnHand} {currentBatch.item?.unitOfMeasure}
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <Controller
                name="applicationRatePerHa"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="seed-applicationRatePerHa">
                      Rate per ha ({batchUnit})
                    </FieldLabel>
                    <Input
                      {...field}
                      id="seed-applicationRatePerHa"
                      type="number"
                      step="any"
                      placeholder="e.g. 25 kg/ha or 1.2 bags/ha"
                      aria-invalid={fieldState.invalid}
                    />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />

              <Controller
                name="appliedQuantity"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <div className="flex items-center justify-between">
                      <FieldLabel htmlFor="seed-appliedQuantity">
                        Amount sown ({batchUnit})
                      </FieldLabel>
                      {manualQuantityOverride && (
                        <button
                          type="button"
                          onClick={() => {
                            setManualQuantityOverride(false);
                            form.setValue("appliedQuantity", calculatedTotalQuantity.toString());
                          }}
                          className="text-xs text-neutral-800 hover:underline"
                        >
                          Use the suggested rate
                        </button>
                      )}
                    </div>
                    <Input
                      {...field}
                      id="seed-appliedQuantity"
                      type="number"
                      step="any"
                      onChange={(e) => {
                        setManualQuantityOverride(true);
                        field.onChange(e);
                      }}
                      placeholder={calculatedTotalQuantity ? calculatedTotalQuantity.toString() : "0"}
                      aria-invalid={fieldState.invalid}
                    />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />
            </div>

            <div className=" bg-white p-2.5 border border-neutral-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-neutral-500">Seed needed:</span>
                <div className="font-semibold text-neutral-900">
                  {parcelArea} ha × {rateVal} {batchUnit}/ha ={" "}
                  <strong className="text-neutral-950 font-bold">
                    {calculatedTotalQuantity} {batchUnit}
                  </strong>
                </div>
              </div>

              {isStockInsufficient && (
                <div className="flex items-center gap-1.5 text-ink-strong bg-surface-strong border border-ink-strong px-2 py-1 text-xs">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>Exceeds in-stock ({stockAvailable} {batchUnit})</span>
                </div>
              )}
            </div>

            {selectedActivityType === "seeding" &&
              currentPlanting?.plantingStatus === "planned" && (
                <p className="text-xs text-neutral-900 bg-neutral-100/60 p-2 ">
                  ℹ️ Recording planting seed changes this planting from <strong>Planned</strong> to <strong>Growing</strong>, using today's date.
                </p>
              )}
          </FieldSet>
        )}

        {selectedActivityType === "transplanting" &&
          currentPlanting?.plantingStatus === "planned" && (
            <p className="text-xs text-neutral-900 bg-neutral-100/60 p-2">
              ℹ️ Recording transplanting changes this planting from <strong>Planned</strong> to <strong>Growing</strong>, using today&apos;s date.
            </p>
          )}

        {/* 6. DYNAMIC SECTION: HARVEST */}
        {selectedActivityType === "harvest" && (
          <FieldSet className=" border border-neutral-300 bg-neutral-50/50 p-3.5 space-y-3">
            <FieldLegend variant="label" className="text-neutral-950 mb-0 flex items-center gap-1.5 font-semibold text-xs">
              <Tractor className="h-4 w-4 text-neutral-700" />
              Harvest
            </FieldLegend>

            <div className="grid grid-cols-2 gap-3">
              <Controller
                name="harvestCommodity"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="harvest-commodity">
                      What was harvested
                    </FieldLabel>
                    <Input
                      {...field}
                      id="harvest-commodity"
                      placeholder="e.g. Maize Grain / Soybeans"
                      aria-invalid={fieldState.invalid}
                    />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />

              <Controller
                name="harvestQualityGrade"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="harvest-quality">
                      Grade
                    </FieldLabel>
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      name={field.name}
                    >
                      <SelectTrigger id="harvest-quality" aria-invalid={fieldState.invalid}>
                        <SelectValue placeholder="Choose a grade" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Grade 1">Grade 1 (Food / Milling)</SelectItem>
                        <SelectItem value="Grade 2">Grade 2 (Feed Grade)</SelectItem>
                        <SelectItem value="Grade 3">Grade 3 (Standard / Commercial)</SelectItem>
                        <SelectItem value="Silage">Silage / Green Chop</SelectItem>
                      </SelectContent>
                    </Select>
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Controller
                name="harvestQuantity"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="harvest-quantity">
                      Amount harvested (tons)
                    </FieldLabel>
                    <Input
                      {...field}
                      id="harvest-quantity"
                      type="number"
                      step="any"
                      placeholder="e.g. 350.0"
                      aria-invalid={fieldState.invalid}
                    />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />

              {yieldPerHectare && (
                <div className="flex flex-col justify-center bg-white p-2.5 border border-neutral-200 text-xs">
                  <span className="text-neutral-500">Expected harvest:</span>
                  <span className="font-bold text-neutral-950 text-sm">
                    {yieldPerHectare} tons / ha
                  </span>
                </div>
              )}
            </div>
          </FieldSet>
        )}

        {/* 7. DYNAMIC SECTION: MECHANIZED / FUEL TRACKING */}
        {FUEL_TRACKED_ACTIVITIES.has(selectedActivityType) && (
          <FieldSet className=" border border-neutral-200 bg-neutral-50/60 p-3 space-y-2">
            <FieldLegend variant="label" className="text-neutral-900 mb-0 flex items-center gap-1.5 font-semibold text-xs">
              <Tractor className="h-4 w-4 text-neutral-700" />
              Fuel used (optional)
            </FieldLegend>

            <div className="grid grid-cols-2 gap-3">
              <Controller
                name="inventoryBatchId"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="fuel-inventoryBatchId">
                      Fuel from stock
                    </FieldLabel>
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      name={field.name}
                    >
                      <SelectTrigger id="fuel-inventoryBatchId" aria-invalid={fieldState.invalid}>
                        <SelectValue placeholder="Choose a fuel" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No fuel used</SelectItem>
                        {allBatches
                          .filter((b) => b.item?.category === "fuel" || showAllBatches)
                          .map((b) => (
                            <SelectItem key={b.id} value={b.id}>
                              {b.item?.name} ({b.quantityOnHand} {b.item?.unitOfMeasure} available)
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />

              <Controller
                name="appliedQuantity"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="fuel-appliedQuantity">
                      Fuel used (L)
                    </FieldLabel>
                    <Input
                      {...field}
                      id="fuel-appliedQuantity"
                      type="number"
                      step="any"
                      placeholder="e.g. 120 L"
                      aria-invalid={fieldState.invalid}
                    />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />
            </div>
          </FieldSet>
        )}

        {/* 8. Weather & Notes */}
        <div className="grid grid-cols-1 gap-3">
          <Controller
            name="weatherConditions"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="activity-weatherConditions">
                  Weather
                </FieldLabel>
                <Input
                  {...field}
                  id="activity-weatherConditions"
                  aria-invalid={fieldState.invalid}
                  placeholder="e.g. 22°C, Wind 8km/h NE, Humidity 62%"
                />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />

          <Controller
            name="notes"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="activity-notes">Notes</FieldLabel>
                <Textarea
                  {...field}
                  id="activity-notes"
                  aria-invalid={fieldState.invalid}
                  placeholder="What you saw in the field"
                />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
        </div>
      </FieldGroup>

      <DialogFooter>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Logging Activity..." : "Log Field Activity"}
        </Button>
      </DialogFooter>
    </form>
  );
}
