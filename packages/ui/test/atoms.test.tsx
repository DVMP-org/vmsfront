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
  ActionMenu,
  Avatar,
  AvatarGroup,
  Badge,
  Button,
  Card,
  CardContent,
  CardTitle,
  Checkbox,
  DefinitionItem,
  DefinitionList,
  EmptyState,
  Field,
  InlineAlert,
  Input,
  MetricCard,
  Modal,
  Progress,
  ProgressRing,
  ProgressSteps,
  Select,
  Skeleton,
  SlideOver,
  StatusBadge,
  Switch,
  Tabs,
  Textarea,
  Timeline,
  TimelineItem,
  Tooltip,
  useConfirmAction,
} from "../src";

function TestMetricIcon({ className }: { className?: string }) {
  return <svg className={className} aria-hidden="true" />;
}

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
        <MetricCard
          icon={TestMetricIcon}
          label="Avg response"
          value="3.4h"
          hint="First response after intake"
        />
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
    expect(screen.getByText("Avg response")).toBeVisible();
    expect(screen.getByText("3.4h")).toBeVisible();
    expect(screen.getByText("First response after intake")).toBeVisible();
    expect(screen.getByText("Summary")).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Target date" })).toBeVisible();
    const tooltips = screen.getAllByRole("tooltip");
    expect(
      tooltips.some((tooltip) =>
        tooltip.textContent?.includes("Explains the status"),
      ),
    ).toBe(true);
    expect(
      tooltips.some((tooltip) =>
        tooltip.textContent?.includes("First response after intake"),
      ),
    ).toBe(true);
  });

  it("supports checkbox errors and dismissible inline alerts", () => {
    const onDismiss = vi.fn();
    render(
      <div>
        <Checkbox label="Notify assignee" error="Choose a recipient" />
        <InlineAlert tone="success" title="Saved" onDismiss={onDismiss}>
          Changes are live.
        </InlineAlert>
      </div>,
    );

    const checkbox = screen.getByRole("checkbox", {
      name: "Notify assignee",
    });
    expect(checkbox).toHaveAttribute("aria-invalid", "true");
    expect(checkbox).toHaveAccessibleDescription("Choose a recipient");
    expect(screen.getByRole("alert")).toHaveAttribute(
      "id",
      `${checkbox.id}-error`,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Dismiss notification" }),
    );
    expect(onDismiss).toHaveBeenCalledOnce();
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

  it("lets tabs switch by click and arrow keys with roving focus", () => {
    function Harness() {
      const [value, setValue] = useState("plan");
      return (
        <Tabs
          ariaLabel="Work order sections"
          value={value}
          onChange={setValue}
          idBase="wo"
          items={[
            { id: "plan", label: "Plan", count: 3 },
            { id: "activity", label: "Activity" },
          ]}
        />
      );
    }
    render(<Harness />);
    const plan = screen.getByRole("tab", { name: /Plan/ });
    const activity = screen.getByRole("tab", { name: "Activity" });
    expect(plan).toHaveAttribute("aria-selected", "true");
    expect(plan).toHaveAttribute("aria-controls", "wo-panel-plan");
    expect(plan).toHaveTextContent("3");
    expect(activity).toHaveAttribute("tabindex", "-1");

    fireEvent.keyDown(plan, { key: "ArrowRight" });
    expect(activity).toHaveAttribute("aria-selected", "true");
    expect(activity).toHaveFocus();

    fireEvent.keyDown(activity, { key: "Home" });
    expect(plan).toHaveAttribute("aria-selected", "true");
  });

  it("reports progress, ring and step state to assistive tech", () => {
    render(
      <div>
        <Progress
          value={4}
          max={5}
          label="Tasks complete"
          valueLabel="4 of 5"
        />
        <ProgressRing value={40} aria-label="Completion" />
        <ProgressSteps
          ariaLabel="Work order lifecycle"
          currentId="assigned"
          steps={[
            { id: "open", label: "Open" },
            { id: "triaged", label: "Triaged" },
            { id: "assigned", label: "Assigned", description: "In progress" },
            { id: "closed", label: "Closed", state: "blocked" },
          ]}
        />
      </div>,
    );
    const bars = screen.getAllByRole("progressbar");
    expect(bars[0]).toHaveAttribute("aria-valuenow", "4");
    expect(bars[0]).toHaveAttribute("aria-valuemax", "5");
    expect(bars[0]).toHaveAccessibleName("Tasks complete");
    expect(bars[1]).toHaveAccessibleName("Completion");
    expect(bars[1]).toHaveTextContent("40%");

    const steps = screen.getByRole("list", { name: "Work order lifecycle" });
    const items = within(steps).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Completed");
    expect(items[2]).toHaveAttribute("aria-current", "step");
    expect(items[3]).toHaveTextContent("Blocked");
  });

  it("renders definition lists, timelines and grouped avatars", () => {
    render(
      <div>
        <DefinitionList columns={2}>
          <DefinitionItem label="Place">Harbour Tower</DefinitionItem>
          <DefinitionItem label="Priority">High</DefinitionItem>
        </DefinitionList>
        <Timeline ariaLabel="Activity">
          <TimelineItem title="Assigned to Dana" meta="Today · 09:20" tone="success">
            Lead manager
          </TimelineItem>
        </Timeline>
        <AvatarGroup
          max={2}
          people={[
            { name: "Dana Reyes" },
            { name: "Amina Okafor" },
            { name: "Liam Chen" },
          ]}
        />
      </div>,
    );
    expect(screen.getByText("Harbour Tower").tagName).toBe("DD");
    expect(screen.getByText("Place").tagName).toBe("DT");
    expect(
      screen.getByRole("list", { name: "Activity" }),
    ).toHaveTextContent("Lead manager");
    const group = screen.getByRole("group", {
      name: "Dana Reyes, Amina Okafor and 1 more",
    });
    expect(group).toHaveTextContent("+1");
  });

  it("opens an action menu, selects an item and closes on Escape", () => {
    const onChangeStatus = vi.fn();
    render(
      <ActionMenu
        label="Change status"
        trigger="Change status"
        items={[
          {
            id: "in_progress",
            label: "Start work",
            description: "Move to In progress",
            onSelect: onChangeStatus,
          },
          {
            id: "closed",
            label: "Close order",
            tone: "danger",
            disabled: true,
            onSelect: vi.fn(),
          },
        ]}
      />,
    );
    const trigger = screen.getByRole("button", { name: "Change status" });
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const menu = screen.getByRole("menu", { name: "Change status" });
    const start = within(menu).getByRole("menuitem", { name: /Start work/ });
    const close = within(menu).getByRole("menuitem", { name: "Close order" });
    expect(close).toBeDisabled();
    fireEvent.click(start);
    expect(onChangeStatus).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();

    fireEvent.click(trigger);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("keeps a disabled action menu closed", () => {
    render(
      <ActionMenu
        label="Change status"
        trigger="Change status"
        disabled
        items={[{ id: "closed", label: "Close", onSelect: vi.fn() }]}
      />,
    );
    const trigger = screen.getByRole("button", { name: "Change status" });
    expect(trigger).toBeDisabled();
    fireEvent.click(trigger);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });
});
