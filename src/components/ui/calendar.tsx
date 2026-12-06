"use client";

import * as React from "react";
import {
  Calendar as CalendarPrimitive,
  CalendarDay,
  CalendarGrid,
  CalendarHeading,
  CalendarMonthSelect,
  CalendarNext,
  CalendarPrevious,
  CalendarWeekday,
  CalendarWeekdays,
  CalendarWeeks,
  CalendarYearSelect,
  type CalendarValue,
  type DateMatcher,
  type DateMatchers,
} from "@ui-sdk/react/calendar";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface CalendarContentProps {
  months?: number;
  captionLayout?: "dropdown" | "label";
}

function CalendarContent({
  months = 1,
  captionLayout = "dropdown",
}: CalendarContentProps) {
  const offsets = React.useMemo(
    () => Array.from({ length: Math.max(1, months) }, (_, index) => index),
    [months]
  );

  return (
    <>
      <div className="ag-calendar-header">
        <CalendarPrevious>
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </CalendarPrevious>
        {captionLayout === "dropdown" ? (
          <>
            <CalendarHeading className="sr-only" />
            <div className="ag-calendar-selects">
              <CalendarMonthSelect aria-label="Month" />
              <CalendarYearSelect aria-label="Year" />
            </div>
          </>
        ) : (
          <CalendarHeading />
        )}
        <CalendarNext>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </CalendarNext>
      </div>
      <div className="ag-calendar-grids">
        {offsets.map((offset) => (
          <CalendarGrid key={offset} offset={offset}>
            <CalendarWeekdays>
              {(index) => <CalendarWeekday index={index} />}
            </CalendarWeekdays>
            <CalendarWeeks>
              {(cell) => <CalendarDay value={cell.date} />}
            </CalendarWeeks>
          </CalendarGrid>
        ))}
      </div>
    </>
  );
}

type CalendarRootProps = React.ComponentProps<typeof CalendarPrimitive>;

export interface CalendarProps extends CalendarRootProps {
  captionLayout?: "dropdown" | "label";
  footer?: React.ReactNode;
}

function Calendar({
  months = 1,
  fixedWeeks = true,
  weekdayFormat = "two-letter",
  captionLayout = "dropdown",
  footer,
  children,
  ...props
}: CalendarProps) {
  return (
    <CalendarPrimitive
      months={months}
      fixedWeeks={fixedWeeks}
      weekdayFormat={weekdayFormat}
      {...props}
    >
      {children ?? (
        <>
          <CalendarContent months={months} captionLayout={captionLayout} />
          {footer}
        </>
      )}
    </CalendarPrimitive>
  );
}

export { Calendar, CalendarContent };
export type { CalendarValue, DateMatcher, DateMatchers };
