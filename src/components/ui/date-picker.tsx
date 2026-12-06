"use client";

import * as React from "react";
import { todayDate } from "@ui-sdk/core/date";
import {
  DatePicker as DatePickerRoot,
  DatePickerClear,
  DatePickerContent,
  DatePickerHint,
  DatePickerInput,
  DatePickerPreset,
  DatePickerTrigger,
  type DateMatchers,
} from "@ui-sdk/react/date-picker";
import { Calendar as CalendarIcon } from "lucide-react";
import { CalendarContent } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";

export interface DatePickerProps {
  id?: string;
  name?: string;
  value?: string | null;
  defaultValue?: string | null;
  onChange?: (value: string) => void;
  onBlur?: React.FocusEventHandler<HTMLInputElement>;
  placeholder?: string;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  invalid?: boolean;
  clearable?: boolean;
  min?: string;
  max?: string;
  unavailable?: DateMatchers;
  locale?: string;
  today?: string;
  timeZone?: string;
  captionLayout?: "dropdown" | "label";
  align?: "start" | "center" | "end";
  className?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
}

function DatePicker({
  id,
  name,
  value,
  defaultValue,
  onChange,
  onBlur,
  placeholder,
  disabled,
  readOnly,
  required,
  invalid,
  clearable = false,
  min,
  max,
  unavailable,
  locale,
  today,
  timeZone,
  captionLayout = "dropdown",
  align = "start",
  className,
  "aria-label": ariaLabel,
  "aria-describedby": ariaDescribedBy,
}: DatePickerProps) {
  const [anchor, setAnchor] = React.useState<HTMLDivElement | null>(null);
  const [todayIso, setTodayIso] = React.useState<string | null>(today ?? null);

  React.useEffect(() => {
    if (today) {
      setTodayIso(today);
      return;
    }
    setTodayIso(todayDate(timeZone));
  }, [today, timeZone]);

  const controlledProps =
    value !== undefined
      ? { value: value || null }
      : { defaultValue: defaultValue || null };

  return (
    <DatePickerRoot
      name={name}
      {...controlledProps}
      onValueChange={(next) => {
        onChange?.(typeof next === "string" ? next : "");
      }}
      min={min}
      max={max}
      unavailable={unavailable}
      locale={locale}
      today={todayIso ?? undefined}
      timeZone={timeZone}
      disabled={disabled}
      readOnly={readOnly}
      required={required}
      fixedWeeks
      weekdayFormat="two-letter"
      presentation="auto"
    >
      <div
        ref={setAnchor}
        data-slot="date-picker-box"
        data-invalid={invalid ? "" : undefined}
        className={cn(className)}
      >
        <DatePickerInput
          id={id}
          placeholder={placeholder}
          onBlur={onBlur}
          aria-label={ariaLabel}
          aria-describedby={ariaDescribedBy}
          aria-invalid={invalid || undefined}
        />
        <DatePickerTrigger aria-label="Open calendar">
          <CalendarIcon className="h-4 w-4" aria-hidden="true" />
        </DatePickerTrigger>
      </div>
      <DatePickerHint className="ag-date-picker-hint">
        {(state) => `Enter a valid date, e.g. ${state.example}`}
      </DatePickerHint>
      <DatePickerContent
        anchor={anchor}
        side="bottom"
        align={align}
        sideOffset={4}
        collisionPadding={12}
      >
        <CalendarContent captionLayout={captionLayout} />
        {(todayIso || clearable) && (
          <div className="ag-date-picker-footer">
            {todayIso ? (
              <DatePickerPreset value={todayIso}>Today</DatePickerPreset>
            ) : (
              <span />
            )}
            {clearable ? <DatePickerClear>Clear</DatePickerClear> : null}
          </div>
        )}
      </DatePickerContent>
    </DatePickerRoot>
  );
}

export { DatePicker };
