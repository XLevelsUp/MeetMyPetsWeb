"use client";

import { FilterSelect } from "@/components/users/filter-select";
import { copy } from "@/config/admin";
import { usePlaceOptions } from "@/hooks/use-users";
import { PLACE_OUTSIDE, PLACE_UNKNOWN } from "@/lib/users-contract";

const ANY = "all";
const f = copy.users.filters;
const label = (name: string, count: number) =>
  f.placeOption.replace("{name}", name).replace("{count}", count.toLocaleString("en-IN"));

// State + District dropdowns for Users and Pets; `count` picks which number each option shows.
export function PlaceFilters({
  idPrefix,
  state,
  district,
  count,
  onChange,
}: {
  idPrefix: string;
  state?: string;
  district?: string;
  count: "accounts" | "pets";
  onChange: (next: { state?: string; district?: string }) => void;
}) {
  const places = usePlaceOptions();
  const data = places.data;

  // A pending or failed fetch still offers "Anywhere", so the filter degrades to a no-op, not a dead end.
  const stateOptions = [
    { value: ANY, label: f.anyPlace },
    ...(data?.states ?? []).map((s) => ({ value: s.state, label: label(s.state, s[count]) })),
    ...(data && data.outside[count] > 0 ? [{ value: PLACE_OUTSIDE, label: label(f.outsideIndia, data.outside[count]) }] : []),
    ...(data && data.unknown[count] > 0 ? [{ value: PLACE_UNKNOWN, label: label(f.noLocation, data.unknown[count]) }] : []),
  ];
  // Keep a linked state selectable even if nobody is there any more, so the dropdown never shows a raw value.
  if (state && !stateOptions.some((o) => o.value === state)) stateOptions.push({ value: state, label: state });

  const isIndianState = Boolean(state) && state !== PLACE_OUTSIDE && state !== PLACE_UNKNOWN;
  const unknownHere = data?.noDistrict.find((d) => d.state === state)?.[count] ?? 0;
  const districtOptions = isIndianState
    ? [
        { value: ANY, label: f.allDistricts },
        ...(data?.districts ?? [])
          .filter((d) => d.state === state)
          .map((d) => ({ value: d.district, label: label(d.district, d[count]) })),
        ...(unknownHere > 0 ? [{ value: PLACE_UNKNOWN, label: label(f.districtUnknown, unknownHere) }] : []),
      ]
    : [{ value: ANY, label: f.pickStateFirst }];
  if (isIndianState && district && !districtOptions.some((o) => o.value === district)) {
    districtOptions.push({ value: district, label: district });
  }

  return (
    <>
      <FilterSelect
        id={`${idPrefix}-state`}
        label={f.state}
        value={state ?? ANY}
        options={stateOptions}
        // A new state always clears the district, which belonged to the old one.
        onChange={(next) => onChange({ state: next === ANY ? undefined : next, district: undefined })}
        className="w-48"
      />
      <FilterSelect
        id={`${idPrefix}-district`}
        label={f.district}
        value={isIndianState ? (district ?? ANY) : ANY}
        options={districtOptions}
        disabled={!isIndianState}
        onChange={(next) => onChange({ state, district: next === ANY ? undefined : next })}
        className="w-48"
      />
    </>
  );
}
