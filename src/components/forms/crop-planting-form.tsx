"use client";

import * as React from "react";
import { useForm, Controller } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import {
  Sparkles,
  MapPin,
  Sprout,
  Calendar,
  TrendingUp,
  AlertCircle,
  RotateCcw,
  CheckCircle2,
} from "lucide-react";
import { createCropPlantingAction } from "@/lib/actions";
import {
  CropPlantingSchema,
  type CropPlantingFormValues,
  type FormActionState,
  initialFormActionState,
} from "@/lib/schemas";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DialogFooter } from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";

interface LandParcelItem {
  id: string;
  name: string;
  code: string | null;
  type?: string | null;
  areaHectares: number;
}

interface CropCatalogItem {
  id: string;
  commonName: string;
  variety: string;
  botanicalName?: string | null;
  typicalDaysToMaturity?: number | null;
}

interface ExistingPlantingItem {
  id?: string;
  landParcelId: string;
  seasonIdentifier?: string;
  status: string;
  allocatedHectares: number;
  targetYieldTons?: number | null;
  cropCatalogId?: string;
}

function calculateHarvestDate(
  plantingDateStr: string,
  daysToMaturity?: number | null
): string {
  if (!plantingDateStr || !daysToMaturity || Number.isNaN(daysToMaturity)) {
    return "";
  }
  const parts = plantingDateStr.split("-").map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    return "";
  }
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  date.setDate(date.getDate() + Number(daysToMaturity));
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function deriveSeasonIdentifier(
  plantingDateStr: string,
  isPerennial?: boolean
): string {
  const parts = plantingDateStr ? plantingDateStr.split("-").map(Number) : [];
  const year = parts[0] || new Date().getFullYear();
  const month = parts[1] || new Date().getMonth() + 1;

  if (isPerennial) {
    return `${year}/${year + 1} Perennial`;
  }

  // Southern Hemisphere standard agricultural seasons
  if (month >= 8) {
    return `${year}/${year + 1} Summer`;
  } else if (month <= 2) {
    return `${year - 1}/${year} Summer`;
  } else {
    return `${year} Winter Rotation`;
  }
}

function deriveStatusFromDate(
  plantingDateStr: string
): "planned" | "in_ground" {
  if (!plantingDateStr) return "planned";
  const today = new Date().toISOString().slice(0, 10);
  return plantingDateStr > today ? "planned" : "in_ground";
}

function getExpectedYieldPerHa(
  cultivarId: string,
  cultivar: CropCatalogItem | undefined,
  plantings?: ExistingPlantingItem[]
): number {
  const past = plantings?.filter(
    (p) =>
      p.cropCatalogId === cultivarId &&
      p.allocatedHectares > 0 &&
      (p.targetYieldTons || 0) > 0
  );

  if (past && past.length > 0) {
    const sumYield = past.reduce((s, p) => s + (p.targetYieldTons || 0), 0);
    const sumHa = past.reduce((s, p) => s + p.allocatedHectares, 0);
    if (sumHa > 0) {
      return Number((sumYield / sumHa).toFixed(2));
    }
  }

  // Fallback benchmarks based on cultivar name and agronomic standards
  const text = `${cultivar?.commonName || ""} ${cultivar?.variety || ""}`.toLowerCase();
  if (text.includes("maize") || text.includes("corn")) return 12.0;
  if (text.includes("soy") || text.includes("soya")) return 3.2;
  if (text.includes("wheat")) return 7.5;
  if (text.includes("macadamia") || text.includes("nut")) return 3.5;
  if (text.includes("sunflower")) return 2.2;
  if (text.includes("canola")) return 2.8;
  if (text.includes("barley")) return 6.0;
  if (text.includes("potato")) return 40.0;
  return 5.0;
}

function formatParcelType(type?: string | null): string {
  if (!type) return "Parcel";
  return type
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function CropPlantingForm({
  parcels,
  catalog,
  plantings = [],
  onSuccess,
}: {
  parcels: LandParcelItem[];
  catalog: CropCatalogItem[];
  plantings?: ExistingPlantingItem[];
  onSuccess?: () => void;
}) {
  const todayIso = React.useMemo(
    () => new Date().toISOString().slice(0, 10),
    []
  );

  const initialParcel = parcels[0];
  const initialCatalog = catalog[0];

  const initialAllocatedHectares = initialParcel
    ? String(initialParcel.areaHectares)
    : "0";
  const initialYieldRate = getExpectedYieldPerHa(
    initialCatalog?.id || "",
    initialCatalog,
    plantings
  );
  const initialTargetYield = (
    parseFloat(initialAllocatedHectares || "0") * initialYieldRate
  ).toFixed(1);

  const initialMaturity = initialCatalog?.typicalDaysToMaturity ?? 135;
  const initialHarvestDate = calculateHarvestDate(todayIso, initialMaturity);
  const initialSeason = deriveSeasonIdentifier(todayIso);

  const form = useForm<CropPlantingFormValues>({
    resolver: valibotResolver(CropPlantingSchema),
    defaultValues: {
      landParcelId: initialParcel?.id || "",
      cropCatalogId: initialCatalog?.id || "",
      seasonIdentifier: initialSeason,
      status: deriveStatusFromDate(todayIso),
      plantingDate: todayIso,
      expectedHarvestDate: initialHarvestDate,
      allocatedHectares: initialAllocatedHectares,
      targetYieldTons: initialTargetYield,
    },
  });

  const selectedParcelId = form.watch("landParcelId");
  const selectedCropId = form.watch("cropCatalogId");
  const currentPlantingDate = form.watch("plantingDate");
  const currentAllocatedHa = form.watch("allocatedHectares");
  const currentHarvestDate = form.watch("expectedHarvestDate");
  const currentTargetYield = form.watch("targetYieldTons");
  const currentSeason = form.watch("seasonIdentifier");

  const selectedParcel = React.useMemo(
    () => parcels.find((p) => p.id === selectedParcelId) || parcels[0],
    [parcels, selectedParcelId]
  );

  const selectedCultivar = React.useMemo(
    () => catalog.find((c) => c.id === selectedCropId) || catalog[0],
    [catalog, selectedCropId]
  );

  // Parcel capacity calculations
  const parcelActivePlantings = React.useMemo(() => {
    if (!selectedParcel) return [];
    return plantings.filter(
      (p) =>
        p.landParcelId === selectedParcel.id &&
        p.status !== "terminated" &&
        p.status !== "destroyed"
    );
  }, [plantings, selectedParcel]);

  const allocatedOnSelectedParcel = React.useMemo(() => {
    return parcelActivePlantings.reduce(
      (sum, p) => sum + (p.allocatedHectares || 0),
      0
    );
  }, [parcelActivePlantings]);

  const parcelTotalArea = selectedParcel?.areaHectares || 0;
  const availableParcelHectares = Math.max(
    0,
    Number((parcelTotalArea - allocatedOnSelectedParcel).toFixed(1))
  );

  // The maximum allocated hectares cannot exceed the target land parcel's area
  // If active plantings exist, it recommends available space, capped strictly at total parcel area
  const maxAllocatedHectares = React.useMemo(() => {
    if (availableParcelHectares > 0) {
      return availableParcelHectares;
    }
    return parcelTotalArea;
  }, [availableParcelHectares, parcelTotalArea]);

  // Agronomic derivations
  const yieldBenchmarkRate = React.useMemo(() => {
    return getExpectedYieldPerHa(
      selectedCropId || "",
      selectedCultivar,
      plantings
    );
  }, [selectedCropId, selectedCultivar, plantings]);

  const derivedHarvestDate = React.useMemo(() => {
    return calculateHarvestDate(
      currentPlantingDate,
      selectedCultivar?.typicalDaysToMaturity
    );
  }, [currentPlantingDate, selectedCultivar?.typicalDaysToMaturity]);

  const derivedTargetYield = React.useMemo(() => {
    const ha = parseFloat(currentAllocatedHa || "0");
    if (Number.isNaN(ha) || ha <= 0) return "0.0";
    return (ha * yieldBenchmarkRate).toFixed(1);
  }, [currentAllocatedHa, yieldBenchmarkRate]);

  // Dynamic derivations on Land Parcel change
  const handleParcelChange = React.useCallback(
    (newParcelId: string) => {
      form.setValue("landParcelId", newParcelId, { shouldValidate: true });

      const newParcel = parcels.find((p) => p.id === newParcelId);
      if (!newParcel) return;

      const activeOnNew = plantings
        .filter(
          (p) =>
            p.landParcelId === newParcel.id &&
            p.status !== "terminated" &&
            p.status !== "destroyed"
        )
        .reduce((sum, p) => sum + (p.allocatedHectares || 0), 0);

      const availableOnNew = Math.max(
        0,
        Number((newParcel.areaHectares - activeOnNew).toFixed(1))
      );
      const newMax = availableOnNew > 0 ? availableOnNew : newParcel.areaHectares;

      const currentHaNum = parseFloat(form.getValues("allocatedHectares") || "0");
      // Auto-set or clamp allocated hectares to the new parcel maximum
      if (Number.isNaN(currentHaNum) || currentHaNum <= 0 || currentHaNum > newMax) {
        form.setValue("allocatedHectares", String(newMax), {
          shouldValidate: true,
        });
        // Also update derived yield
        const newYield = (newMax * yieldBenchmarkRate).toFixed(1);
        form.setValue("targetYieldTons", newYield, { shouldValidate: true });
      }
    },
    [form, parcels, plantings, yieldBenchmarkRate]
  );

  // Dynamic derivations on Crop and variety change
  const handleCropChange = React.useCallback(
    (newCropId: string) => {
      form.setValue("cropCatalogId", newCropId, { shouldValidate: true });

      const newCultivar = catalog.find((c) => c.id === newCropId);
      const newYieldRate = getExpectedYieldPerHa(
        newCropId,
        newCultivar,
        plantings
      );

      // Auto-derive harvest date based on typical days to maturity
      const plantingDateVal = form.getValues("plantingDate");
      if (newCultivar?.typicalDaysToMaturity && plantingDateVal) {
        const autoHarvest = calculateHarvestDate(
          plantingDateVal,
          newCultivar.typicalDaysToMaturity
        );
        if (autoHarvest) {
          form.setValue("expectedHarvestDate", autoHarvest, {
            shouldValidate: true,
          });
        }
      }

      // Auto-derive season if perennial cultivar
      const isPerennial =
        newCultivar?.commonName?.toLowerCase().includes("macadamia") ||
        newCultivar?.variety?.toLowerCase().includes("orchard");
      if (isPerennial) {
        form.setValue(
          "seasonIdentifier",
          deriveSeasonIdentifier(plantingDateVal, true),
          { shouldValidate: true }
        );
      }

      // Auto-derive target total yield
      const currentHa = parseFloat(form.getValues("allocatedHectares") || "0");
      if (!Number.isNaN(currentHa) && currentHa > 0) {
        form.setValue(
          "targetYieldTons",
          (currentHa * newYieldRate).toFixed(1),
          { shouldValidate: true }
        );
      }
    },
    [form, catalog, plantings]
  );

  // Dynamic derivations on Planting Date change
  const handlePlantingDateChange = React.useCallback(
    (newDate: string) => {
      form.setValue("plantingDate", newDate, { shouldValidate: true });

      // Update expected harvest date from cultivar maturity
      if (selectedCultivar?.typicalDaysToMaturity && newDate) {
        const autoHarvest = calculateHarvestDate(
          newDate,
          selectedCultivar.typicalDaysToMaturity
        );
        if (autoHarvest) {
          form.setValue("expectedHarvestDate", autoHarvest, {
            shouldValidate: true,
          });
        }
      }

      // Update season identifier based on planting date
      const isPerennial = currentSeason.toLowerCase().includes("perennial");
      form.setValue(
        "seasonIdentifier",
        deriveSeasonIdentifier(newDate, isPerennial),
        { shouldValidate: true }
      );

      // Update status (planned if in future, in_ground if past/today)
      form.setValue("status", deriveStatusFromDate(newDate), {
        shouldValidate: true,
      });
    },
    [form, selectedCultivar?.typicalDaysToMaturity, currentSeason]
  );

  // Dynamic derivations on Area planted (ha) change
  const handleAllocatedHaChange = React.useCallback(
    (newHaStr: string) => {
      form.setValue("allocatedHectares", newHaStr, { shouldValidate: true });
      const ha = parseFloat(newHaStr || "0");
      if (!Number.isNaN(ha) && ha > 0) {
        const calculatedYield = (ha * yieldBenchmarkRate).toFixed(1);
        form.setValue("targetYieldTons", calculatedYield, {
          shouldValidate: true,
        });
      }
    },
    [form, yieldBenchmarkRate]
  );

  const [state, dispatchAction, isPending] = React.useActionState<
    FormActionState,
    CropPlantingFormValues
  >(async (_prevState, values) => {
    try {
      const ha = parseFloat(values.allocatedHectares);
      if (ha > parcelTotalArea) {
        return {
          status: "error",
          message: `Allocated hectares (${ha} ha) exceeds target land parcel total area (${parcelTotalArea} ha).`,
        };
      }

      const formData = new FormData();
      formData.set("landParcelId", values.landParcelId);
      formData.set("cropCatalogId", values.cropCatalogId);
      formData.set("seasonIdentifier", values.seasonIdentifier);
      formData.set("status", values.status);
      formData.set("plantingDate", values.plantingDate || "");
      formData.set("expectedHarvestDate", values.expectedHarvestDate || "");
      formData.set("allocatedHectares", values.allocatedHectares);
      formData.set("targetYieldTons", values.targetYieldTons || "");

      await createCropPlantingAction(formData);
      onSuccess?.();
      return {
        status: "success",
        message: "Planting added.",
      };
    } catch (err) {
      return {
        status: "error",
        message:
          err instanceof Error
            ? err.message
            : "Could not add the planting.",
      };
    }
  }, initialFormActionState);

  function onSubmit(values: CropPlantingFormValues) {
    const ha = parseFloat(values.allocatedHectares);
    if (ha > parcelTotalArea) {
      form.setError("allocatedHectares", {
        type: "manual",
        message: `Allocated hectares cannot exceed parcel maximum of ${parcelTotalArea} ha.`,
      });
      return;
    }

    React.startTransition(() => {
      dispatchAction(values);
    });
  }

  const currentHaNumber = parseFloat(currentAllocatedHa || "0");
  const isOverAllocated =
    !Number.isNaN(currentHaNumber) && currentHaNumber > maxAllocatedHectares;
  const isOverTotalParcel =
    !Number.isNaN(currentHaNumber) && currentHaNumber > parcelTotalArea;

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      className="space-y-4"
      noValidate
    >
      {state.status === "error" && state.message && (
        <div className="flex items-center gap-2 border border-ink-strong bg-surface-strong p-3 text-xs text-ink-strong">
          <AlertCircle className="h-4 w-4 shrink-0 text-neutral-600" />
          <span>{state.message}</span>
        </div>
      )}

      <FieldGroup className="space-y-4">
        {/* LAND PARCEL SELECTION & DYNAMIC CAPACITY INFO */}
        <div className="space-y-2">
          <Controller
            name="landParcelId"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <div className="flex items-center justify-between">
                  <FieldLabel htmlFor="planting-landParcelId">
                    Field
                  </FieldLabel>
                  {selectedParcel && (
                    <Badge variant="outline" className="text-xs font-mono">
                      {formatParcelType(selectedParcel.type)}
                    </Badge>
                  )}
                </div>
                <Select
                  value={field.value}
                  onValueChange={handleParcelChange}
                  name={field.name}
                >
                  <SelectTrigger
                    id="planting-landParcelId"
                    aria-invalid={fieldState.invalid}
                  >
                    <SelectValue placeholder="Choose a field" />
                  </SelectTrigger>
                  <SelectContent>
                    {parcels.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name} ({p.code || "No code"} · {p.areaHectares} ha total)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          {/* Dynamic Parcel Capacity Card */}
          {selectedParcel && (
            <div className=" bg-neutral-50 border border-neutral-200/80 p-2.5 text-xs text-neutral-600 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-neutral-700 shrink-0" />
                <span>
                  Field size:{" "}
                  <strong className="text-neutral-900">
                    {selectedParcel.areaHectares} ha
                  </strong>
                </span>
                <span className="text-neutral-300">•</span>
                <span>
                  Already planted:{" "}
                  <strong className="text-neutral-900">
                    {allocatedOnSelectedParcel.toFixed(1)} ha
                  </strong>{" "}
                  ({parcelActivePlantings.length} planting
                  {parcelActivePlantings.length === 1 ? "" : "s"})
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-neutral-500">Free:</span>
                <Badge
                  variant={availableParcelHectares > 0 ? "success" : "warning"}
                  className="font-mono text-xs"
                >
                  {availableParcelHectares.toFixed(1)} ha
                </Badge>
              </div>
            </div>
          )}
        </div>

        {/* CROP CULTIVAR SELECTION & AGRONOMIC BENCHMARK */}
        <div className="space-y-2">
          <Controller
            name="cropCatalogId"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="planting-cropCatalogId">
                  Crop and variety
                </FieldLabel>
                <Select
                  value={field.value}
                  onValueChange={handleCropChange}
                  name={field.name}
                >
                  <SelectTrigger
                    id="planting-cropCatalogId"
                    aria-invalid={fieldState.invalid}
                  >
                    <SelectValue placeholder="Choose a crop" />
                  </SelectTrigger>
                  <SelectContent>
                    {catalog.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.commonName} · {c.variety}{" "}
                        {c.typicalDaysToMaturity
                          ? `(~${c.typicalDaysToMaturity}d)`
                          : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          {/* Cultivar agronomic traits */}
          {selectedCultivar && (
            <div className=" bg-neutral-50/70 border border-neutral-200/70 p-2.5 text-xs text-neutral-900 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sprout className="h-3.5 w-3.5 text-neutral-700 shrink-0" />
                <span className="italic font-medium">
                  {selectedCultivar.botanicalName || selectedCultivar.commonName}
                </span>
                <span className="text-neutral-300">•</span>
                <span>
                  Variety: <strong>{selectedCultivar.variety}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-neutral-800">
                  Ready in:{" "}
                  <strong>
                    {selectedCultivar.typicalDaysToMaturity
                      ? `${selectedCultivar.typicalDaysToMaturity} days`
                      : "Not set"}
                  </strong>
                </span>
                <span className="text-neutral-300">•</span>
                <span className="text-neutral-800">
                  Usual yield: <strong>~{yieldBenchmarkRate} t/ha</strong>
                </span>
              </div>
            </div>
          )}
        </div>

        {/* SEASON IDENTIFIER & STATUS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Controller
            name="seasonIdentifier"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <div className="flex items-center justify-between">
                  <FieldLabel htmlFor="planting-seasonIdentifier">
                    Season
                  </FieldLabel>
                  <span className="text-xs text-neutral-500">
                    Filled in for you
                  </span>
                </div>
                <Input
                  {...field}
                  id="planting-seasonIdentifier"
                  aria-invalid={fieldState.invalid}
                  placeholder="e.g. 2026/2027 Summer"
                />
                {/* Quick season presets */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {[
                    `${new Date().getFullYear()}/${new Date().getFullYear() + 1} Summer`,
                    `${new Date().getFullYear()} Winter Rotation`,
                    `${new Date().getFullYear()}/${new Date().getFullYear() + 1} Perennial`,
                  ].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() =>
                        form.setValue("seasonIdentifier", s, {
                          shouldValidate: true,
                        })
                      }
                      className={`text-xs px-1.5 py-0.5  border transition-colors ${
                        field.value === s
                          ? "bg-neutral-100 border-neutral-300 text-neutral-900 font-medium"
                          : "bg-white border-neutral-200 text-neutral-600 hover:bg-neutral-50"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="status"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <div className="flex items-center justify-between">
                  <FieldLabel htmlFor="planting-status">
                    Status
                  </FieldLabel>
                  <span className="text-xs text-neutral-500">
                    Follows the dates
                  </span>
                </div>
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  name={field.name}
                >
                  <SelectTrigger
                    id="planting-status"
                    aria-invalid={fieldState.invalid}
                  >
                    <SelectValue placeholder="Choose a status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="planned">Planned</SelectItem>
                    <SelectItem value="in_ground">Growing</SelectItem>
                    <SelectItem value="harvesting">Harvesting</SelectItem>
                  </SelectContent>
                </Select>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </div>

        {/* PLANTING DATE & EXPECTED HARVEST DATE */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Controller
            name="plantingDate"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="planting-plantingDate">
                  Planting Date
                </FieldLabel>
                <DatePicker
                  id="planting-plantingDate"
                  name={field.name}
                  value={field.value}
                  onChange={handlePlantingDateChange}
                  onBlur={field.onBlur}
                  invalid={fieldState.invalid}
                  clearable
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="expectedHarvestDate"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <div className="flex items-center justify-between">
                  <FieldLabel htmlFor="planting-expectedHarvestDate">
                    Expected harvest date
                  </FieldLabel>
                  {selectedCultivar?.typicalDaysToMaturity && (
                    <button
                      type="button"
                      title="Reset to cultivar maturity calculation"
                      onClick={() => {
                        if (derivedHarvestDate) {
                          form.setValue(
                            "expectedHarvestDate",
                            derivedHarvestDate,
                            { shouldValidate: true }
                          );
                        }
                      }}
                      className="text-xs text-neutral-700 hover:text-neutral-800 flex items-center gap-0.5"
                    >
                      <RotateCcw className="h-2.5 w-2.5" />
                      +{selectedCultivar.typicalDaysToMaturity}d maturity
                    </button>
                  )}
                </div>
                <DatePicker
                  id="planting-expectedHarvestDate"
                  name={field.name}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  invalid={fieldState.invalid}
                  clearable
                />
                {derivedHarvestDate && field.value === derivedHarvestDate && (
                  <p className="text-xs text-neutral-500 flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3 text-neutral-600" />
                    Worked out from the days to mature (
                    {selectedCultivar?.typicalDaysToMaturity} days).
                  </p>
                )}
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </div>

        {/* ALLOCATED HECTARES & TARGET TOTAL YIELD */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Controller
            name="allocatedHectares"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid || isOverTotalParcel}>
                <div className="flex items-center justify-between">
                  <FieldLabel htmlFor="planting-allocatedHectares">
                    Area planted (ha)
                  </FieldLabel>
                  <button
                    type="button"
                    onClick={() =>
                      handleAllocatedHaChange(String(maxAllocatedHectares))
                    }
                    className="text-xs text-neutral-700 hover:text-neutral-800 font-medium underline flex items-center gap-0.5"
                  >
                    Use the most ({maxAllocatedHectares} ha)
                  </button>
                </div>
                <div className="relative">
                  <Input
                    {...field}
                    id="planting-allocatedHectares"
                    type="number"
                    step="0.1"
                    min="0.1"
                    max={parcelTotalArea}
                    onChange={(e) => handleAllocatedHaChange(e.target.value)}
                    aria-invalid={fieldState.invalid || isOverTotalParcel}
                    className={
                      isOverTotalParcel
                        ? "border-ink-strong"
                        : isOverAllocated
                        ? "border-ink-strong"
                        : ""
                    }
                  />
                  <span className="absolute right-3 top-2.5 text-xs text-neutral-400 pointer-events-none">
                    ha
                  </span>
                </div>

                {isOverTotalParcel ? (
                  <p className="text-xs text-neutral-600 font-medium">
                    More than the field holds ({parcelTotalArea} ha).
                  </p>
                ) : isOverAllocated ? (
                  <p className="text-xs text-neutral-700 font-medium">
                    Note: more than the free space (
                    {maxAllocatedHectares} ha available).
                  </p>
                ) : (
                  <p className="text-xs text-neutral-500">
                    Most you can plant here: {parcelTotalArea} ha.
                  </p>
                )}

                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="targetYieldTons"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <div className="flex items-center justify-between">
                  <FieldLabel htmlFor="planting-targetYieldTons">
                    Target harvest (tons)
                  </FieldLabel>
                  <button
                    type="button"
                    title="Work the target out again from the usual yield"
                    onClick={() => {
                      form.setValue("targetYieldTons", derivedTargetYield, {
                        shouldValidate: true,
                      });
                    }}
                    className="text-xs text-neutral-700 hover:text-neutral-800 flex items-center gap-0.5"
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                    Reset to ~{yieldBenchmarkRate} t/ha
                  </button>
                </div>
                <div className="relative">
                  <Input
                    {...field}
                    id="planting-targetYieldTons"
                    type="number"
                    step="0.1"
                    aria-invalid={fieldState.invalid}
                  />
                  <span className="absolute right-3 top-2.5 text-xs text-neutral-400 pointer-events-none">
                    tons
                  </span>
                </div>
                <p className="text-xs text-neutral-500 flex items-center gap-1">
                  <Sparkles className="h-3 w-3 text-neutral-600 shrink-0" />
                  <span>
                    Worked out: {currentHaNumber || 0} ha × {yieldBenchmarkRate} t/ha
                    = <strong>{derivedTargetYield} tons</strong>
                  </span>
                </p>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </div>
      </FieldGroup>

      <DialogFooter className="pt-2">
        <Button
          type="submit"
          disabled={isPending || isOverTotalParcel}
          className="w-full sm:w-auto"
        >
          {isPending ? "Creating Planting..." : "Create Crop Planting"}
        </Button>
      </DialogFooter>
    </form>
  );
}
