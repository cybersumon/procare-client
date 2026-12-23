import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { CardEntrance, FadeIn, FadeUp, StaggerGroup } from "@/components/motion";

describe("motion utilities", () => {
  it("renders children for all motion wrappers", () => {
    render(
      <StaggerGroup>
        <FadeIn>
          <span>fade-in</span>
        </FadeIn>
        <FadeUp>
          <span>fade-up</span>
        </FadeUp>
        <CardEntrance>
          <span>card</span>
        </CardEntrance>
      </StaggerGroup>,
    );
    expect(screen.getByText("fade-in")).toBeInTheDocument();
    expect(screen.getByText("fade-up")).toBeInTheDocument();
    expect(screen.getByText("card")).toBeInTheDocument();
  });
});
