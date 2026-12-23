import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { Container, IconContainer, Section, SectionHeading, SurfaceCard } from "@/components/layout/primitives";

describe("layout primitives", () => {
  it("renders Container and Section with children", () => {
    render(
      <Container>
        <Section>
          <p>Content</p>
        </Section>
      </Container>,
    );
    expect(screen.getByText("Content")).toBeInTheDocument();
  });

  it("renders SectionHeading with eyebrow, title and description", () => {
    render(
      <SectionHeading eyebrow="Care" title="Featured Specialists" description="Verified doctors" />,
    );
    expect(screen.getByText("Care")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Featured Specialists" })).toBeInTheDocument();
    expect(screen.getByText("Verified doctors")).toBeInTheDocument();
  });

  it("renders SurfaceCard and IconContainer", () => {
    render(
      <SurfaceCard>
        <IconContainer>
          <span>icon</span>
        </IconContainer>
      </SurfaceCard>,
    );
    expect(screen.getByText("icon")).toBeInTheDocument();
  });
});
