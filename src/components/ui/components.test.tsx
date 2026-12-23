import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Pagination } from "@/components/ui/pagination";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState, ErrorState } from "@/components/ui/states";

describe("Button", () => {
  it("renders and handles clicks", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Book now</Button>);
    fireEvent.click(screen.getByRole("button", { name: "Book now" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("respects disabled state", () => {
    render(<Button disabled>Disabled</Button>);
    expect(screen.getByRole("button", { name: "Disabled" })).toBeDisabled();
  });
});

describe("FormField", () => {
  it("shows error with alert role", () => {
    render(
      <FormField id="email" label="Email" error="Email is required">
        <input id="email" />
      </FormField>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Email is required");
  });
});

describe("StatusBadge", () => {
  it("renders readable text for known and unknown statuses", () => {
    const { rerender } = render(<StatusBadge status="confirmed" />);
    expect(screen.getByText("Confirmed")).toBeInTheDocument();
    rerender(<StatusBadge status="custom_state" />);
    expect(screen.getByText("custom_state")).toBeInTheDocument();
  });
});

describe("Pagination", () => {
  it("disables previous on first page and calls onPageChange", () => {
    const onPageChange = vi.fn();
    render(<Pagination page={1} limit={10} total={25} onPageChange={onPageChange} />);
    expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it("renders nothing for a single page", () => {
    const { container } = render(
      <Pagination page={1} limit={10} total={5} onPageChange={() => undefined} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});

describe("EmptyState and ErrorState", () => {
  it("renders empty state title and description", () => {
    render(<EmptyState title="No facilities" description="Try another filter" />);
    expect(screen.getByText("No facilities")).toBeInTheDocument();
    expect(screen.getByText("Try another filter")).toBeInTheDocument();
  });

  it("renders error state with retry", () => {
    const onRetry = vi.fn();
    render(<ErrorState message="Failed to load" onRetry={onRetry} />);
    fireEvent.click(screen.getByRole("button", { name: /retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
