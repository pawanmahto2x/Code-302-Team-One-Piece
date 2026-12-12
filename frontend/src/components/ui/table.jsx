import * as React from "react";
import { cn } from "@/lib/utils";

export const Table = React.forwardRef(function Table({ className, ...props }, ref) {
  return (
    <div
      data-lenis-prevent=""
      className="relative w-full overflow-x-auto rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]"
    >
      <table ref={ref} className={cn("w-full caption-bottom text-xs tabular-nums", className)} {...props} />
    </div>
  );
});

export const TableHeader = React.forwardRef(function TableHeader({ className, ...props }, ref) {
  return (
    <thead
      ref={ref}
      className={cn("border-b border-[var(--border)] bg-[var(--surface-muted)]", className)}
      {...props}
    />
  );
});

export const TableBody = React.forwardRef(function TableBody({ className, ...props }, ref) {
  return <tbody ref={ref} className={cn("divide-y divide-[var(--border)]", className)} {...props} />;
});

export const TableRow = React.forwardRef(function TableRow({ className, ...props }, ref) {
  return (
    <tr
      ref={ref}
      className={cn("transition-colors hover:bg-[var(--background)]", className)}
      {...props}
    />
  );
});

export const TableHead = React.forwardRef(function TableHead({ className, ...props }, ref) {
  return (
    <th
      ref={ref}
      className={cn(
        "h-9 px-3 text-left align-middle font-medium text-[var(--text-secondary)]",
        className
      )}
      {...props}
    />
  );
});

export const TableCell = React.forwardRef(function TableCell({ className, ...props }, ref) {
  return (
    <td
      ref={ref}
      className={cn("px-3 py-2.5 align-middle text-[var(--text-primary)]", className)}
      {...props}
    />
  );
});
