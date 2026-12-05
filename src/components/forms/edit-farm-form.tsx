"use client";

import * as React from "react";
import { useActionState } from "react";
import {
  Building2,
  Coins,
  Globe,
  MapPin,
  Calendar,
  Receipt,
  CheckCircle2,
  AlertCircle,
  Save,
} from "lucide-react";
import { updateFarmDetailsAction } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface FarmPropertyData {
  id: string;
  name: string;
  slug?: string;
  currency: string;
  timezone: string;
  legalEntityName?: string | null;
  metadata?: string | null;
}

interface ActionState {
  status: "idle" | "success" | "error";
  message?: string;
}

const CURRENCY_OPTIONS = [
  { code: "ZAR", label: "ZAR - South African Rand (R)" },
  { code: "USD", label: "USD - US Dollar ($)" },
  { code: "EUR", label: "EUR - Euro (€)" },
  { code: "GBP", label: "GBP - British Pound (£)" },
  { code: "NAD", label: "NAD - Namibian Dollar (N$)" },
  { code: "BWP", label: "BWP - Botswana Pula (P)" },
  { code: "MZN", label: "MZN - Mozambican Metical (MT)" },
  { code: "KES", label: "KES - Kenyan Shilling (KSh)" },
  { code: "ZMW", label: "ZMW - Zambian Kwacha (ZK)" },
  { code: "AUD", label: "AUD - Australian Dollar (A$)" },
];

const TIMEZONE_OPTIONS = [
  { value: "Africa/Johannesburg", label: "Africa/Johannesburg (SAST, UTC+2)" },
  { value: "Africa/Windhoek", label: "Africa/Windhoek (CAT, UTC+2)" },
  { value: "Africa/Harare", label: "Africa/Harare (CAT, UTC+2)" },
  { value: "Africa/Maputo", label: "Africa/Maputo (CAT, UTC+2)" },
  { value: "Africa/Nairobi", label: "Africa/Nairobi (EAT, UTC+3)" },
  { value: "Africa/Lusaka", label: "Africa/Lusaka (CAT, UTC+2)" },
  { value: "Europe/London", label: "Europe/London (GMT/BST, UTC+0/+1)" },
  { value: "UTC", label: "UTC (Universal Coordinated Time)" },
  { value: "America/New_York", label: "America/New_York (EST/EDT, UTC-5/-4)" },
  { value: "Australia/Sydney", label: "Australia/Sydney (AEST, UTC+10)" },
];

export function EditFarmForm({
  farm,
  onSuccess,
}: {
  farm: FarmPropertyData;
  onSuccess?: () => void;
}) {
  const initialMeta = (() => {
    try {
      return JSON.parse(farm.metadata || "{}");
    } catch {
      return {};
    }
  })();

  const [currency, setCurrency] = React.useState(farm.currency || "ZAR");
  const [timezone, setTimezone] = React.useState(
    farm.timezone || "Africa/Johannesburg"
  );

  const [state, dispatchAction, isPending] = useActionState<
    ActionState,
    FormData
  >(async (_prev, formData) => {
    formData.set("currency", currency);
    formData.set("timezone", timezone);
    formData.set("farmId", farm.id);

    try {
      const res = await updateFarmDetailsAction(formData);
      if (res.status === "error") {
        return { status: "error", message: res.message };
      }
      setTimeout(() => {
        onSuccess?.();
      }, 700);
      return { status: "success", message: res.message };
    } catch (err: unknown) {
      return {
        status: "error",
        message:
          err instanceof Error
            ? err.message
            : "Could not save the farm details.",
      };
    }
  }, { status: "idle" });

  return (
    <form action={dispatchAction} className="space-y-4 pt-1">
      {state.status === "error" && (
        <div className="flex items-start gap-2.5 border border-ink-strong bg-surface-strong p-3 text-xs text-ink-strong">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{state.message}</span>
        </div>
      )}

      {state.status === "success" && (
        <div className="flex items-start gap-2.5 border border-line-strong bg-surface-strong p-3 text-xs text-ink-strong">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{state.message}</span>
        </div>
      )}

      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="farm-name">Farm name</Label>
          <div className="relative">
            <Building2 className="pointer-events-none absolute inset-bs-1/2 start-3 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              id="farm-name"
              name="name"
              required
              defaultValue={farm.name}
              placeholder="e.g. Highveld Heritage Estate"
              className="ps-9 text-xs"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="legal-name">Registered name</Label>
          <Input
            id="legal-name"
            name="legalEntityName"
            defaultValue={farm.legalEntityName || farm.name}
            placeholder="e.g. Highveld Heritage Agri (Pty) Ltd"
            className="text-xs"
          />
          <p className="text-xs text-muted">
            Used on tax documents, sales invoices and contracts.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label className="flex items-center gap-1">
            <Coins className="h-3.5 w-3.5 text-muted" />
            Currency
          </Label>
          <Select value={currency} onValueChange={setCurrency}>
            <SelectTrigger className="text-xs">
              <SelectValue placeholder="Choose a currency" />
            </SelectTrigger>
            <SelectContent>
              {CURRENCY_OPTIONS.map((c) => (
                <SelectItem key={c.code} value={c.code} className="text-xs">
                  {c.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted">
            All prices, purchases and harvest values use this currency.
          </p>
        </div>

        <div className="space-y-1.5">
          <Label className="flex items-center gap-1">
            <Globe className="h-3.5 w-3.5 text-muted" />
            Time zone
          </Label>
          <Select value={timezone} onValueChange={setTimezone}>
            <SelectTrigger className="text-xs">
              <SelectValue placeholder="Choose a time zone" />
            </SelectTrigger>
            <SelectContent>
              {TIMEZONE_OPTIONS.map((tz) => (
                <SelectItem key={tz.value} value={tz.value} className="text-xs">
                  {tz.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-3 border border-line bg-surface p-3">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-strong">
          <MapPin className="h-3.5 w-3.5 text-muted" />
          Location and farm details
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="province">Province or region</Label>
            <Input
              id="province"
              name="province"
              defaultValue={initialMeta.province || ""}
              placeholder="e.g. Mpumalanga"
              className="text-xs"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="nearestTown">Nearest town</Label>
            <Input
              id="nearestTown"
              name="nearestTown"
              defaultValue={initialMeta.nearestTown || ""}
              placeholder="e.g. Bethal"
              className="text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <Label htmlFor="totalTitleDeedHa">Total area (ha)</Label>
            <Input
              id="totalTitleDeedHa"
              name="totalTitleDeedHa"
              type="number"
              step="0.01"
              defaultValue={initialMeta.totalTitleDeedHa || ""}
              placeholder="e.g. 1450"
              className="text-xs"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="rainSeason" className="flex items-center gap-1">
              <Calendar className="h-3 w-3 text-muted" />
              Rainy season
            </Label>
            <Input
              id="rainSeason"
              name="rainSeason"
              defaultValue={initialMeta.rainSeason || ""}
              placeholder="e.g. Summer (Oct to Mar)"
              className="text-xs"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="vatNumber" className="flex items-center gap-1">
              <Receipt className="h-3 w-3 text-muted" />
              Tax number
            </Label>
            <Input
              id="vatNumber"
              name="vatNumber"
              defaultValue={initialMeta.vatNumber || ""}
              placeholder="e.g. 4010293847"
              className="text-xs"
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-2 border-t border-line pt-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onSuccess?.()}
          className="text-xs"
        >
          Cancel
        </Button>
        <Button type="submit" disabled={isPending} size="sm" className="text-xs">
          <Save className="h-3.5 w-3.5" />
          {isPending ? "Saving..." : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
