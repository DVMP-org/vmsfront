"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Input } from "@/components/ui/Input";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { DEFAULT_CURRENCY, formatMoney, toAmount } from "@/lib/currency";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import type { BookingChargeInput } from "../api-types";
import { useAddBookingCharge } from "../queries";

/** The things a property bills for most often, offered as one tap. */
const QUICK_ITEMS: Array<{
  label: string;
  category: NonNullable<BookingChargeInput["category"]>;
}> = [
  { label: "Restaurant", category: "service" },
  { label: "Laundry", category: "service" },
  { label: "Room service", category: "service" },
  { label: "Extra bedding", category: "service" },
  { label: "Damage charge", category: "charge" },
];

/**
 * Putting something the guest bought on their bill.
 *
 * This posts a folio line, so it needs a stay: the bill opens when a booking is
 * confirmed, and until then there is nothing to charge against. The total is
 * derived from quantity and unit price — the desk types what the receipt says
 * instead of doing arithmetic that later has to be explained.
 *
 * Shared by the drawer and the details page, so it owns no chrome.
 */
export function AddChargeForm({
  bookingId,
  currency,
  onDone,
  onCancel,
}: {
  bookingId: string;
  currency?: string;
  onDone?: () => void;
  onCancel?: () => void;
}) {
  const addCharge = useAddBookingCharge(bookingId);
  const [description, setDescription] = useState("");
  const [category, setCategory] =
    useState<NonNullable<BookingChargeInput["category"]>>("service");
  const [quantity, setQuantity] = useState("1");
  const [unitPrice, setUnitPrice] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function clearFieldError(field: string) {
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  const code = currency ?? DEFAULT_CURRENCY;
  const count = toAmount(quantity);
  const price = toAmount(unitPrice);
  const total = count !== null && price !== null ? count * price : null;
  const valid =
    description.trim().length > 0 &&
    count !== null &&
    count > 0 &&
    price !== null &&
    price >= 0 &&
    total !== null &&
    total > 0;

  async function submit() {
    setError(null);
    const nextErrors: Record<string, string> = {};
    if (!description.trim()) {
      nextErrors["charge-description"] = "Enter an item or service.";
    }
    if (count === null || count <= 0) {
      nextErrors["charge-quantity"] = "Enter a quantity greater than zero.";
    }
    if (price === null || price < 0) {
      nextErrors["charge-unit-price"] = "Enter a valid unit price.";
    }
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    try {
      await addCharge.mutateAsync({
        description: description.trim(),
        category,
        quantity: quantity.trim(),
        unit_price: unitPrice.trim(),
      });
      onDone?.();
    } catch (cause) {
      const parsed = parseApiError(cause);
      const mapped = mapApiFieldErrors(parsed.fieldErrors, {
        description: "charge-description",
        category: "charge-category",
        quantity: "charge-quantity",
        unit_price: "charge-unit-price",
        amount: "charge-unit-price",
      });
      setFieldErrors(mapped.errors);
      setError(
        mapped.hasUnmappedErrors || !Object.keys(mapped.errors).length
          ? parsed.message
          : null,
      );
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-1.5">
        {QUICK_ITEMS.map((item) => (
          <Button
            key={item.label}
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setDescription(item.label);
              setCategory(item.category);
              clearFieldError("charge-description");
            }}
          >
            {item.label}
          </Button>
        ))}
      </div>

      <div className="flex flex-col gap-1">
        <label
          htmlFor="charge-description"
          className="text-xs font-medium text-[var(--vms-ink)]"
        >
          Item or service
        </label>
        <Input
          id="charge-description"
          value={description}
          error={fieldErrors["charge-description"]}
          onChange={(event) => {
            setDescription(event.target.value);
            clearFieldError("charge-description");
          }}
          placeholder="Restaurant — dinner for two"
        />
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="flex flex-col gap-1">
          <label
            htmlFor="charge-quantity"
            className="text-xs font-medium text-[var(--vms-ink)]"
          >
            Quantity
          </label>
          <Input
            id="charge-quantity"
            inputMode="decimal"
            error={fieldErrors["charge-quantity"]}
            value={quantity}
            onChange={(event) => {
              setQuantity(event.target.value);
              clearFieldError("charge-quantity");
            }}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label
            htmlFor="charge-unit-price"
            className="text-xs font-medium text-[var(--vms-ink)]"
          >
            Unit price
          </label>
          <Input
            id="charge-unit-price"
            inputMode="decimal"
            error={fieldErrors["charge-unit-price"]}
            value={unitPrice}
            onChange={(event) => {
              setUnitPrice(event.target.value);
              clearFieldError("charge-unit-price");
            }}
            placeholder="0.00"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label
            htmlFor="charge-category"
            className="text-xs font-medium text-[var(--vms-ink)]"
          >
            Category
          </label>
          <Field
            id="charge-category"
            label="Category"
            error={fieldErrors["charge-category"]}
            className="[&>label]:sr-only"
          >
            {(control) => (
              <select
                {...control}
                value={category}
                onChange={(event) => {
                  setCategory(
                    event.target.value as NonNullable<
                      BookingChargeInput["category"]
                    >,
                  );
                  clearFieldError("charge-category");
                }}
                className={fieldControlClassName}
              >
                <option value="service">Service</option>
                <option value="charge">Charge</option>
                <option value="room">Room</option>
              </select>
            )}
          </Field>
        </div>
      </div>

      <p className="text-[11px] text-[var(--vms-ink-muted)]">
        {code} · charged at the moment you save, against the stay this booking
        opened. It appears in the guest&apos;s folio immediately.
      </p>

      {error ? (
        <InlineAlert
          tone="danger"
          title="Charge was not added"
          onDismiss={() => setError(null)}
        >
          {error}
        </InlineAlert>
      ) : null}

      <div className="flex items-center justify-between gap-2">
        <span className="text-sm">
          <span className="text-xs text-[var(--vms-ink-muted)]">Total </span>
          <strong className="tabular-nums">
            {total === null ? "—" : formatMoney(total, code)}
          </strong>
        </span>
        <div className="flex items-center gap-2">
          {onCancel ? (
            <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
              Back
            </Button>
          ) : null}
          <Button
            type="button"
            size="sm"
            disabled={!valid || addCharge.isPending}
            isLoading={addCharge.isPending}
            onClick={() => void submit()}
          >
            Add to bill
          </Button>
        </div>
      </div>
    </div>
  );
}
