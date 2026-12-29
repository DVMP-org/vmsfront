import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import {
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  CardTitle,
  Checkbox,
  EmptyState,
  Field,
  InlineAlert,
  Input,
  Modal,
  Select,
  Skeleton,
  SlideOver,
  StatusBadge,
  Switch,
  Textarea,
  Tooltip,
  useConfirmAction,
} from "../src";

describe("@dvmp-org/ui atoms", () => {
  it("renders controls, status labels and empty states", () => {
    render(
      <div>
        <Button>Save work</Button>
        <Input label="Title" error="Title is required" />
        <Select label="Priority" defaultValue="normal">
          <option value="normal">Normal</option>
        </Select>
        <Textarea label="Description" />
        <Checkbox label="Notify assignee" />
        <Switch checked label="Published" onChange={() => {}} />
        <Badge variant="warning">High</Badge>
        <StatusBadge tone="success">Completed</StatusBadge>
        <InlineAlert tone="danger" title="Update failed">
          Retry the request.
        </InlineAlert>
        <Avatar name="Amina Okafor" />
        <Skeleton />
        <EmptyState title="No work orders" description="Nothing scheduled." />
        <Card>
          <CardContent>
            <CardTitle>Summary</CardTitle>
          </CardContent>
        </Card>
        <Field id="target-date" label="Target date" error="Pick a date">
          {(control) => <input {...control} />}
        </Field>
        <Tooltip content="Explains the status">
          <span>Status</span>
        </Tooltip>
      </div>,
    );

    expect(screen.getByRole("button", { name: "Save work" })).toBeEnabled();
    expect(screen.getByRole("textbox", { name: "Title" })).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(screen.getByRole("combobox", { name: "Priority" })).toBeVisible();
    expect(screen.getByText("Title is required")).toBeVisible();
    expect(
      screen.getByRole("checkbox", { name: "Notify assignee" }),
    ).toBeVisible();
    expect(screen.getByRole("switch", { name: "Published" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(screen.getByText("Completed")).toBeVisible();
    expect(
      screen
        .getAllByRole("alert")
        .some((alert) => alert.textContent?.includes("Update failed")),
    ).toBe(true);
    expect(screen.getByText("Retry the request.")).toBeVisible();
    expect(screen.getByRole("img", { name: "Amina Okafor" })).toHaveTextContent(
      "AO",
    );
    expect(screen.getByText("No work orders")).toBeVisible();
    expect(screen.getByText("Summary")).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Target date" })).toBeVisible();
    expect(screen.getByRole("tooltip")).toHaveTextContent(
      "Explains the status",
    );
  });

  it("labels a dialog, traps focus, closes on Escape and restores focus", async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <Button onClick={() => setOpen(true)}>Open dialog</Button>
          <Modal
            isOpen={open}
            onClose={() => setOpen(false)}
            title="Archive work order?"
            description="This removes it from the active register."
          >
            <Button variant="outline">Keep order</Button>
          </Modal>
        </>
      );
    }

    render(<Harness />);
    const trigger = screen.getByRole("button", { name: "Open dialog" });
    trigger.focus();
    fireEvent.click(trigger);

    const dialog = screen.getByRole("dialog", { name: "Archive work order?" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(document.body.style.overflow).toBe("hidden");
    const close = screen.getByRole("button", { name: "Close dialog" });
    await waitFor(() => expect(close).toHaveFocus());
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(trigger).toHaveFocus();
    expect(document.body.style.overflow).not.toBe("hidden");
  });

  it("keeps a busy slideover open while dismissal is disabled", () => {
    const onClose = vi.fn();
    render(
      <SlideOver
        isOpen
        onClose={onClose}
        title="Edit work order"
        dismissible={false}
      >
        <Button>Save</Button>
      </SlideOver>,
    );
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
    expect(
      screen.getByRole("dialog", { name: "Edit work order" }),
    ).toBeVisible();
  });

  it("confirms destructive actions and reports failures", async () => {
    const onConfirm = vi
      .fn()
      .mockRejectedValueOnce(new Error("Removal failed"))
      .mockResolvedValue(undefined);
    function Harness() {
      const { confirmAction, confirmationDialog } = useConfirmAction();
      return (
        <>
          <Button
            onClick={() =>
              confirmAction({
                title: "Delete task?",
                description: "This cannot be undone.",
                confirmLabel: "Delete task",
                onConfirm,
              })
            }
          >
            Remove task
          </Button>
          {confirmationDialog}
        </>
      );
    }
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Remove task" }));
    const dialog = screen.getByRole("dialog", { name: "Delete task?" });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Delete task" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Removal failed",
    );
    fireEvent.click(screen.getByRole("button", { name: "Delete task" }));
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });

  it("keeps the Loader-style spinner decorative", () => {
    render(<Button isLoading>Saving</Button>);
    const button = screen.getByRole("button");
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });
});
