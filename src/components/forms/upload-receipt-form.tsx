"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { useForm, Controller, useWatch } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import { Plus, Trash2, Calculator } from "lucide-react";
import { uploadReceiptAndCreatePurchaseAction } from "@/lib/actions";
import { uploadDocumentDirect } from "@/lib/client-upload";
import {
  MAX_DIRECT_UPLOAD_BYTES,
  MAX_SERVER_UPLOAD_BYTES,
  formatBytes,
  resolveDocumentContentType,
} from "@/lib/document-upload";
import {
  UploadReceiptSchema,
  type UploadReceiptFormValues,
  type FormActionState,
  initialFormActionState,
} from "@/lib/schemas";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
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
import { formatCurrency } from "@/lib/utils";
import {
  PURCHASE_STOCK_CATEGORIES,
  SUPPLIER_CATEGORIES,
  itemCategoryLabels,
  plainLabel,
  supplierCategoryLabels,
} from "@/lib/labels";

interface LineItemDraft {
  id: string;
  lineDestination:
    | "inventory_stock"
    | "direct_crop"
    | "direct_livestock"
    | "farm_overhead";
  description: string;
  quantity: string;
  unitOfMeasure: string;
  unitPriceNet: string;
  itemCategory?: string;
  storageLocation?: string;
  cropPlantingId?: string;
  cropCatalogId?: string;
  livestockGroupId?: string;
  livestockSpecies?: string;
}

interface UploadReceiptFormProps {
  onSuccess?: () => void;
  currency?: string;
  cropOptions?: { id: string; label: string }[];
  cropPlantings?: {
    id: string;
    label: string;
    cropCatalogId?: string;
  }[];
  livestockGroups?: {
    id: string;
    label: string;
    species?: string;
  }[];
  suppliers?: {
    id: string;
    name: string;
    category: string;
    label: string;
  }[];
  defaultSupplierId?: string;
}

export function UploadReceiptForm({
  onSuccess,
  currency = "ZAR",
  cropOptions = [],
  cropPlantings = [],
  livestockGroups = [],
  suppliers = [],
  defaultSupplierId,
}: UploadReceiptFormProps) {
  const params = useParams<{ tenant_id?: string }>();
  const tenantId =
    typeof params?.tenant_id === "string" ? params.tenant_id : undefined;
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [uploadPhase, setUploadPhase] = React.useState<"idle" | "uploading" | "saving">(
    "idle"
  );
  const [lineItems, setLineItems] = React.useState<LineItemDraft[]>([]);
  const [showLineItemsSection, setShowLineItemsSection] = React.useState(false);

  const todayStr = React.useMemo(() => new Date().toISOString().slice(0, 10), []);

  const defaultSupplierMatch = defaultSupplierId
    ? suppliers.find((s) => s.id === defaultSupplierId)
    : undefined;

  const form = useForm<UploadReceiptFormValues>({
    resolver: valibotResolver(UploadReceiptSchema),
    defaultValues: {
      supplierId: defaultSupplierId || "none",
      newSupplierCategory: "coop_agri_store",
      vendorName: defaultSupplierMatch?.name || "",
      invoiceNumber: "",
      purchaseDate: todayStr,
      totalGrossAmount: "",
      paymentMethod: "EFT / Account",
    },
  });

  const supplierId = useWatch({ control: form.control, name: "supplierId" });

  const [state, dispatchAction, isPending] = React.useActionState<
    FormActionState,
    UploadReceiptFormValues
  >(async (_prevState, values) => {
    try {
      const formData = new FormData();
      if (tenantId) {
        formData.set("farmId", tenantId);
      }
      formData.set("supplierId", values.supplierId || "none");
      formData.set(
        "newSupplierCategory",
        values.newSupplierCategory || "coop_agri_store"
      );
      formData.set("vendorName", values.vendorName);
      formData.set("invoiceNumber", values.invoiceNumber);
      formData.set("purchaseDate", values.purchaseDate);
      formData.set("totalGrossAmount", values.totalGrossAmount);
      formData.set("paymentMethod", values.paymentMethod);

      if (selectedFile) {
        setUploadPhase("uploading");
        let uploadedDirectly = false;

        try {
          // Browser -> R2 directly, so the file bytes never hit the Server Action body.
          const direct = await uploadDocumentDirect({
            file: selectedFile,
            folder: "receipts",
            farmId: tenantId,
          });
          if (direct.status === "uploaded") {
            formData.set("receiptFileKey", direct.key);
            uploadedDirectly = true;
          }
        } catch {
          // Direct upload unavailable (e.g. bucket CORS not configured yet).
        }

        if (!uploadedDirectly) {
          if (selectedFile.size > MAX_SERVER_UPLOAD_BYTES) {
            return {
              status: "error",
              message: `That receipt is ${formatBytes(
                selectedFile.size
              )}. Direct cloud upload is unavailable, and the server can only accept ${formatBytes(
                MAX_SERVER_UPLOAD_BYTES
              )} for now.`,
            };
          }
          formData.set("receiptFile", selectedFile);
        }
      }

      if (lineItems.length > 0) {
        formData.set("lineItemsJson", JSON.stringify(lineItems));
      }

      setUploadPhase("saving");
      await uploadReceiptAndCreatePurchaseAction(formData);
      onSuccess?.();
      return {
        status: "success",
        message: "Purchase saved.",
      };
    } catch (err) {
      return {
        status: "error",
        message:
          err instanceof Error
            ? err.message
            : "Could not save the purchase.",
      };
    } finally {
      setUploadPhase("idle");
    }
  }, initialFormActionState);

  function handleFileChange(file: File | null) {
    setFileError(null);

    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (!resolveDocumentContentType(file.name, file.type)) {
      setSelectedFile(null);
      setFileError("Choose a PDF, or a JPG, PNG, WEBP, HEIC or HEIF photo.");
      return;
    }

    if (file.size > MAX_DIRECT_UPLOAD_BYTES) {
      setSelectedFile(null);
      setFileError(
        `That file is ${formatBytes(file.size)}. The largest upload is ${formatBytes(
          MAX_DIRECT_UPLOAD_BYTES
        )}.`
      );
      return;
    }

    setSelectedFile(file);
  }

  function onSubmit(values: UploadReceiptFormValues) {
    React.startTransition(() => {
      dispatchAction(values);
    });
  }

  function handleAddLineDraft() {
    setLineItems((prev) => [
      ...prev,
      {
        id: `draft_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
        lineDestination: "inventory_stock",
        description: "",
        quantity: "1",
        unitOfMeasure: "bag",
        unitPriceNet: "",
        itemCategory: "seed",
        storageLocation: "Main Store",
        cropPlantingId: "none",
        cropCatalogId: cropOptions[0]?.id || "none",
        livestockGroupId: "none",
        livestockSpecies: "none",
      },
    ]);
    setShowLineItemsSection(true);
  }

  function handleRemoveLineDraft(id: string) {
    setLineItems((prev) => prev.filter((item) => item.id !== id));
  }

  function handleUpdateLineDraft(id: string, updates: Partial<LineItemDraft>) {
    setLineItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...updates } : item))
    );
  }

  function handleCalculateTotalFromLines() {
    const netSum = lineItems.reduce((acc, item) => {
      const q = parseFloat(item.quantity) || 0;
      const p = parseFloat(item.unitPriceNet) || 0;
      return acc + q * p;
    }, 0);
    const grossSum = netSum * 1.15; // standard 15% VAT estimate
    form.setValue("totalGrossAmount", grossSum.toFixed(2));
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {state.status === "error" && state.message && (
        <div className="border border-ink-strong bg-surface-strong p-2.5 text-xs text-ink-strong">
          {state.message}
        </div>
      )}

      <FieldGroup>
        <div className="space-y-3 border border-line bg-surface p-3">
          <Controller
            name="supplierId"
            control={form.control}
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor="receipt-supplierId">Supplier</FieldLabel>
                <Select
                  value={field.value || "none"}
                  onValueChange={(val) => {
                    field.onChange(val);
                    form.clearErrors(["vendorName"]);
                    if (val === "none" || val === "__new__") {
                      form.setValue("vendorName", "");
                    } else {
                      const matched = suppliers.find((s) => s.id === val);
                      if (matched) {
                        form.setValue("vendorName", matched.name, {
                          shouldValidate: true,
                        });
                      }
                    }
                  }}
                  name={field.name}
                >
                  <SelectTrigger id="receipt-supplierId">
                    <SelectValue placeholder="Choose or enter a supplier" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">
                      One-off / enter supplier name
                    </SelectItem>
                    {suppliers.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.label}
                      </SelectItem>
                    ))}
                    <SelectItem value="__new__">
                      + Add &amp; save new regular supplier...
                    </SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            )}
          />

          {supplierId === "none" && (
            <Controller
              name="vendorName"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="receipt-vendorName">
                    Supplier name
                  </FieldLabel>
                  <Input
                    {...field}
                    id="receipt-vendorName"
                    aria-invalid={fieldState.invalid}
                    placeholder="e.g. Seedco / Afgri / TWK / Senwes"
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
          )}

          {supplierId === "__new__" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Controller
                name="vendorName"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="receipt-vendorName">
                      New supplier name
                    </FieldLabel>
                    <Input
                      {...field}
                      id="receipt-vendorName"
                      aria-invalid={fieldState.invalid}
                      placeholder="e.g. Engen Bethal, TWK Agri"
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />

              <Controller
                name="newSupplierCategory"
                control={form.control}
                render={({ field }) => (
                  <Field>
                    <FieldLabel htmlFor="receipt-newSupplierCategory">
                      Supplier type
                    </FieldLabel>
                    <Select
                      value={field.value || "coop_agri_store"}
                      onValueChange={field.onChange}
                      name={field.name}
                    >
                      <SelectTrigger id="receipt-newSupplierCategory">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {SUPPLIER_CATEGORIES.map((cat) => (
                          <SelectItem key={cat} value={cat}>
                            {plainLabel(supplierCategoryLabels, cat)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                )}
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Controller
            name="invoiceNumber"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="receipt-invoiceNumber">
                  Invoice Number
                </FieldLabel>
                <Input
                  {...field}
                  id="receipt-invoiceNumber"
                  aria-invalid={fieldState.invalid}
                  placeholder="e.g. INV-2026-9901"
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="purchaseDate"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="receipt-purchaseDate">
                  Purchase Date
                </FieldLabel>
                <DatePicker
                  id="receipt-purchaseDate"
                  name={field.name}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  invalid={fieldState.invalid}
                  required
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Controller
            name="totalGrossAmount"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="receipt-totalGrossAmount">
                  Total Gross ({currency})
                </FieldLabel>
                <Input
                  {...field}
                  id="receipt-totalGrossAmount"
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />

          <Controller
            name="paymentMethod"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="receipt-paymentMethod">
                  Payment Method
                </FieldLabel>
                <Input
                  {...field}
                  id="receipt-paymentMethod"
                  placeholder="e.g. EFT / Production Credit"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </div>

        <Field>
          <FieldLabel htmlFor="receipt-file">
            Receipt or invoice (PDF or photo)
          </FieldLabel>
          <Input
            id="receipt-file"
            name="receiptFile"
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/webp,image/heic,image/heif"
            onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
          />
          <p className="text-xs text-muted">
            PDF or photo, up to {formatBytes(MAX_DIRECT_UPLOAD_BYTES)}. Uploads go
            straight to secure cloud storage.
          </p>
          {selectedFile && !fileError && (
            <p className="text-xs text-muted">
              {selectedFile.name} · {formatBytes(selectedFile.size)}
            </p>
          )}
          {fileError && (
            <p className="text-xs font-medium text-ink-strong">{fileError}</p>
          )}
        </Field>

        {/* Optional Line Items Allocation Section */}
        <div className="pt-2 border-t border-neutral-200">
          <div className="flex items-center justify-between mb-2">
            <div>
              <span className="text-xs font-semibold text-neutral-800">
                What was bought (optional)
              </span>
              <p className="text-xs text-neutral-500">
                You can add lines now or add them directly on the purchase card later.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddLineDraft}
              className="text-xs h-7 gap-1"
            >
              <Plus className="h-3 w-3" />
              Add a line
            </Button>
          </div>

          {showLineItemsSection && lineItems.length > 0 && (
            <div className="space-y-3 bg-neutral-50 p-3 border border-neutral-200">
              {lineItems.map((item, index) => (
                <div
                  key={item.id}
                  className="bg-white p-3 border border-neutral-200 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between font-medium text-neutral-700">
                    <span>Line #{index + 1}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveLineDraft(item.id)}
                      className="text-neutral-400 hover:text-neutral-600 transition-colors"
                      title="Remove line"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs text-neutral-500">Goes to</label>
                      <Select
                        value={item.lineDestination}
                        onValueChange={(val: any) =>
                          handleUpdateLineDraft(item.id, {
                            lineDestination: val,
                            cropPlantingId: "none",
                            cropCatalogId:
                              val === "direct_crop"
                                ? cropOptions[0]?.id || "none"
                                : "none",
                            livestockGroupId: "none",
                            livestockSpecies:
                              val === "direct_livestock" ? "cattle" : "none",
                            itemCategory:
                              val === "inventory_stock"
                                ? item.itemCategory && item.itemCategory !== "none"
                                  ? item.itemCategory
                                  : "seed"
                                : "none",
                          })
                        }
                      >
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="inventory_stock">
                            Stock on hand
                          </SelectItem>
                          <SelectItem value="direct_crop">
                            Crop input
                          </SelectItem>
                          <SelectItem value="direct_livestock">
                            Livestock feed or medicine
                          </SelectItem>
                          <SelectItem value="farm_overhead">
                            General farm cost
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <label className="text-xs text-neutral-500">Description</label>
                      <Input
                        value={item.description}
                        onChange={(e) =>
                          handleUpdateLineDraft(item.id, {
                            description: e.target.value,
                          })
                        }
                        placeholder="e.g. Maize Seed 50kg bag"
                        className="h-8 text-xs"
                      />
                    </div>
                  </div>

                  {item.lineDestination === "inventory_stock" && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div>
                        <label className="text-xs text-neutral-500">
                          Type of stock
                        </label>
                        <Select
                          value={item.itemCategory || "seed"}
                          onValueChange={(val) =>
                            handleUpdateLineDraft(item.id, {
                              itemCategory: val,
                            })
                          }
                        >
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {PURCHASE_STOCK_CATEGORIES.map((category) => (
                              <SelectItem key={category} value={category}>
                                {plainLabel(itemCategoryLabels, category)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <label className="text-xs text-neutral-500">
                          Where it is kept
                        </label>
                        <Input
                          value={item.storageLocation || "Main Store"}
                          onChange={(e) =>
                            handleUpdateLineDraft(item.id, {
                              storageLocation: e.target.value,
                            })
                          }
                          placeholder="e.g. Main Store"
                          className="h-8 text-xs"
                        />
                      </div>
                    </div>
                  )}

                  {item.lineDestination === "direct_crop" && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div>
                        <label className="text-xs text-neutral-500">Crop</label>
                        <Select
                          value={item.cropCatalogId || "none"}
                          onValueChange={(val) =>
                            handleUpdateLineDraft(item.id, {
                              cropCatalogId: val,
                            })
                          }
                        >
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Choose a crop</SelectItem>
                            {cropOptions.map((c) => (
                              <SelectItem key={c.id} value={c.id}>
                                {c.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      {cropPlantings.length > 0 && (
                        <div>
                          <label className="text-xs text-neutral-500">
                            Planting (optional)
                          </label>
                          <Select
                            value={item.cropPlantingId || "none"}
                            onValueChange={(val) => {
                              const matched = cropPlantings.find(
                                (p) => p.id === val
                              );
                              handleUpdateLineDraft(item.id, {
                                cropPlantingId: val,
                                ...(matched?.cropCatalogId
                                  ? { cropCatalogId: matched.cropCatalogId }
                                  : {}),
                              });
                            }}
                          >
                            <SelectTrigger className="h-8 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">
                                Any planting of this crop
                              </SelectItem>
                              {cropPlantings.map((p) => (
                                <SelectItem key={p.id} value={p.id}>
                                  {p.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                    </div>
                  )}

                  {item.lineDestination === "direct_livestock" && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div>
                        <label className="text-xs text-neutral-500">
                          Animal type
                        </label>
                        <Select
                          value={item.livestockSpecies || "none"}
                          onValueChange={(val) =>
                            handleUpdateLineDraft(item.id, {
                              livestockSpecies: val,
                            })
                          }
                        >
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">
                              Choose animal type
                            </SelectItem>
                            <SelectItem value="cattle">Cattle</SelectItem>
                            <SelectItem value="sheep">Sheep</SelectItem>
                            <SelectItem value="goat">Goats</SelectItem>
                            <SelectItem value="pig">Pigs</SelectItem>
                            <SelectItem value="chicken">Poultry</SelectItem>
                            <SelectItem value="rabbit">Rabbits</SelectItem>
                            <SelectItem value="fish">Fish</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      {livestockGroups.length > 0 && (
                        <div>
                          <label className="text-xs text-neutral-500">
                            Animal / group (optional)
                          </label>
                          <Select
                            value={item.livestockGroupId || "none"}
                            onValueChange={(val) => {
                              const matched = livestockGroups.find(
                                (g) => g.id === val
                              );
                              handleUpdateLineDraft(item.id, {
                                livestockGroupId: val,
                                ...(matched?.species
                                  ? { livestockSpecies: matched.species }
                                  : {}),
                              });
                            }}
                          >
                            <SelectTrigger className="h-8 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">
                                All animals of this type
                              </SelectItem>
                              {livestockGroups.map((g) => (
                                <SelectItem key={g.id} value={g.id}>
                                  {g.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                    </div>
                  )}

                  {(item.lineDestination === "direct_crop" ||
                    item.lineDestination === "direct_livestock") && (
                    <div>
                      <label className="text-xs text-neutral-500">
                        Stock type (if stock item)
                      </label>
                      <Select
                        value={item.itemCategory || "none"}
                        onValueChange={(val) =>
                          handleUpdateLineDraft(item.id, {
                            itemCategory: val,
                          })
                        }
                      >
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Not a stock item</SelectItem>
                          {PURCHASE_STOCK_CATEGORIES.map((category) => (
                            <SelectItem key={category} value={category}>
                              {plainLabel(itemCategoryLabels, category)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-xs text-neutral-500">Quantity</label>
                      <Input
                        type="number"
                        step="any"
                        value={item.quantity}
                        onChange={(e) =>
                          handleUpdateLineDraft(item.id, {
                            quantity: e.target.value,
                          })
                        }
                        className="h-8 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-neutral-500">Unit</label>
                      <Input
                        value={item.unitOfMeasure}
                        onChange={(e) =>
                          handleUpdateLineDraft(item.id, {
                            unitOfMeasure: e.target.value,
                          })
                        }
                        placeholder="bag, kg, L"
                        className="h-8 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-neutral-500">
                        Unit Price Net ({currency})
                      </label>
                      <Input
                        type="number"
                        step="0.01"
                        value={item.unitPriceNet}
                        onChange={(e) =>
                          handleUpdateLineDraft(item.id, {
                            unitPriceNet: e.target.value,
                          })
                        }
                        placeholder="0.00"
                        className="h-8 text-xs"
                      />
                    </div>
                  </div>
                </div>
              ))}

              <div className="flex items-center justify-between pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleCalculateTotalFromLines}
                  className="text-xs h-7 gap-1 text-neutral-800 hover:text-neutral-900"
                >
                  <Calculator className="h-3 w-3" />
                  Work out the total from the lines
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddLineDraft}
                  className="text-xs h-7 gap-1"
                >
                  <Plus className="h-3 w-3" />
                  Add another line
                </Button>
              </div>
            </div>
          )}
        </div>
      </FieldGroup>

      <DialogFooter>
        <Button type="submit" disabled={isPending || Boolean(fileError)}>
          {uploadPhase === "uploading"
            ? "Uploading receipt…"
            : uploadPhase === "saving"
              ? "Saving purchase…"
              : "Upload & Save Purchase"}
        </Button>
      </DialogFooter>
    </form>
  );
}
