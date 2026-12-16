"use client";

import { FilterSelect } from "@/components/users/filter-select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { copy } from "@/config/admin";
import { useBusinessFilterOptions } from "@/hooks/use-businesses";
import type { BusinessesQuery } from "@/lib/business-contract";

const text = copy.businesses.filters;
const ANY_STATE = "__any";

// Category, state and joined dates, rendered inside ListToolbar.
export function BusinessFilters({ query, onChange }: { query: BusinessesQuery; onChange: (next: Partial<BusinessesQuery>) => void }) {
  const options = useBusinessFilterOptions();
  const categories = [{ value: "all", label: text.allCategories }, ...(options.data?.categories ?? []).map((c) => ({ value: c.id, label: c.name }))];
  const states = [{ value: ANY_STATE, label: text.anyState }, ...(options.data?.states ?? []).map((s) => ({ value: s, label: s }))];

  return (
    <>
      <FilterSelect
        id="businesses-category"
        label={text.category}
        value={query.categoryId}
        options={categories}
        onChange={(categoryId) => onChange({ categoryId: categoryId as BusinessesQuery["categoryId"] })}
        disabled={!options.data}
        className="w-48"
      />
      <FilterSelect
        id="businesses-state"
        label={text.state}
        value={query.state ?? ANY_STATE}
        options={states}
        onChange={(state) => onChange({ state: state === ANY_STATE ? undefined : state })}
        disabled={!options.data}
        className="w-44"
      />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="businesses-joined-from">{text.joinedFrom}</Label>
        <Input
          id="businesses-joined-from"
          type="date"
          className="w-40"
          value={query.joinedFrom ?? ""}
          onChange={(event) => onChange({ joinedFrom: event.target.value || undefined })}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="businesses-joined-to">{text.joinedTo}</Label>
        <Input
          id="businesses-joined-to"
          type="date"
          className="w-40"
          value={query.joinedTo ?? ""}
          onChange={(event) => onChange({ joinedTo: event.target.value || undefined })}
        />
      </div>
    </>
  );
}
