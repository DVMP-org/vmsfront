import { playStorySmoke } from "@/components/ui/storybook-play";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Building2, Mail } from "lucide-react";

import { Button } from "./Button";
import { Input } from "./Input";
import { FormErrorSummary } from "./form/FormErrorSummary";
import { Field, SelectControl } from "./form/Field";
import { FormSection } from "./form/FormSection";
import { PasswordInput } from "./password-input";

const meta = {
  play: playStorySmoke,
  title: "Atoms/Forms/Form patterns",
  component: FormSection,
  args: { title: "Form section", children: null },
  tags: ["autodocs"],
} satisfies Meta<typeof FormSection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Fields: Story = {
  render: () => (
    <div className="w-full max-w-xl space-y-5 rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5">
      <Field
        id="site-name"
        label="Site name"
        required
        description="Use the name residents and staff recognize."
        icon={Building2}
      >
        {(control) => <Input {...control} placeholder="e.g. Lakeside Court" />}
      </Field>
      <Field
        id="contact-email"
        label="Contact email"
        hint="Used for operational notices and invitations."
        error="Enter a valid email address."
        icon={Mail}
      >
        {(control) => (
          <Input
            {...control}
            type="email"
            defaultValue="operations"
            placeholder="name@example.com"
          />
        )}
      </Field>
      <Field id="operating-type" label="Operating type" required>
        {(control) => (
          <SelectControl {...control} defaultValue="residential">
            <option value="residential">Residential</option>
            <option value="commercial">Commercial</option>
            <option value="hospitality">Hospitality</option>
          </SelectControl>
        )}
      </Field>
      <Field
        id="password"
        label="Password"
        description="Use at least 12 characters."
      >
        {(control) => (
          <PasswordInput {...control} placeholder="Enter a password" />
        )}
      </Field>
    </div>
  ),
};

export const SectionAndValidation: Story = {
  render: () => (
    <div className="w-full max-w-4xl space-y-6 rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-6">
      <FormErrorSummary
        errors={{
          "billing-email": "Enter a billing email address.",
          "billing-cycle": "Choose a billing cycle.",
        }}
      />
      <FormSection
        title="Billing contact"
        description="Choose who receives statements and notices."
        icon={Mail}
      >
        <Field id="billing-email" label="Billing email" required>
          {(control) => (
            <Input
              {...control}
              type="email"
              placeholder="finance@example.com"
            />
          )}
        </Field>
        <Field id="billing-cycle" label="Billing cycle" required>
          {(control) => (
            <SelectControl {...control} defaultValue="monthly">
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
            </SelectControl>
          )}
        </Field>
      </FormSection>
      <div className="flex justify-end gap-2 border-t border-[var(--vms-line)] pt-4">
        <Button variant="secondary">Cancel</Button>
        <Button>Save billing details</Button>
      </div>
    </div>
  ),
};

export const ValidatedField: Story = {
  render: () => (
    <div className="w-full max-w-md rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5">
      <Field
        id="organization-email"
        label="Organization email"
        required
        error="Enter a valid email address."
      >
        {(control) => <Input {...control} type="email" defaultValue="team" />}
      </Field>
    </div>
  ),
};
