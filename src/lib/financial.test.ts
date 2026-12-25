import { describe, expect, it } from "vitest";

import {
  REFUND_STATUS_LABELS,
  commissionNetTaka,
  formatMinorAmount,
  invoiceFileName,
  nextRefundStatuses,
  refundStatusTone,
  resolveDateRangePreset,
} from "@/lib/financial";

describe("refund status helpers", () => {
  it("maps allowed next statuses", () => {
    expect(nextRefundStatuses("pending")).toEqual(["approved", "rejected"]);
    expect(nextRefundStatuses("approved")).toEqual(["processing", "failed"]);
    expect(nextRefundStatuses("processing")).toEqual(["failed"]);
    expect(nextRefundStatuses("completed")).toEqual([]);
    expect(nextRefundStatuses("rejected")).toEqual([]);
  });

  it("labels and tones every status", () => {
    expect(REFUND_STATUS_LABELS.completed).toBe("Completed");
    expect(refundStatusTone("completed")).toBe("success");
    expect(refundStatusTone("failed")).toBe("danger");
    expect(refundStatusTone("pending")).toBe("muted");
  });
});

describe("invoice filename safety", () => {
  it("strips unsafe characters", () => {
    expect(invoiceFileName("PRC-INV-2026-ABCD1234")).toBe(
      "ProCare-invoice-PRC-INV-2026-ABCD1234.pdf",
    );
    expect(invoiceFileName("../../etc/passwd")).toBe("ProCare-invoice-etcpasswd.pdf");
    expect(invoiceFileName("")).toBe("ProCare-invoice-record.pdf");
  });
});

describe("date range presets", () => {
  it("resolves 30d, 90d, ytd and all", () => {
    expect(resolveDateRangePreset("30d", "2026-12-26")).toEqual({
      from: "2026-11-27",
      to: "2026-12-26",
    });
    expect(resolveDateRangePreset("90d", "2026-12-26")).toEqual({
      from: "2026-09-28",
      to: "2026-12-26",
    });
    expect(resolveDateRangePreset("ytd", "2026-12-26")).toEqual({
      from: "2026-01-01",
      to: "2026-12-26",
    });
    expect(resolveDateRangePreset("all", "2026-12-26")).toEqual({});
  });
});

describe("minor unit formatting", () => {
  it("formats paisa to taka", () => {
    expect(formatMinorAmount(120_000)).toBe("1200.00");
    expect(formatMinorAmount(5)).toBe("0.05");
    expect(formatMinorAmount(Number.NaN)).toBe("0.00");
  });

  it("derives gross, commission and net from a snapshot", () => {
    expect(
      commissionNetTaka({ grossMinor: 120_000, commissionMinor: 12_000, netMinor: 108_000 }),
    ).toEqual({ gross: 1200, commission: 120, net: 1080 });
  });
});
