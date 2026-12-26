import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { HealthTimeline } from "@/components/clinical/health-timeline";
import { appointmentsApi } from "@/lib/api/appointments";
import { consultationsApi } from "@/lib/api/patient";
import { medicalDocumentsApi } from "@/lib/api/medical-documents";

vi.mock("@/lib/api/appointments", () => ({
  appointmentsApi: { mine: vi.fn() },
}));
vi.mock("@/lib/api/patient", () => ({
  consultationsApi: { history: vi.fn() },
}));
vi.mock("@/lib/api/medical-documents", () => ({
  medicalDocumentsApi: { list: vi.fn() },
}));

function renderTimeline() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <HealthTimeline />
    </QueryClientProvider>,
  );
}

const appointment = {
  id: "appt-1",
  doctorName: "Dr. Farhana Rahman",
  clinic: "ProCare Heart Institute",
  mode: "online" as const,
  status: "confirmed",
  startAt: "2026-12-20T10:00:00.000Z",
  bookingReference: "PRC-APT-001",
};

const consultation = {
  consultationId: "cons-1",
  appointmentId: "appt-1",
  date: "2026-12-18T09:00:00.000Z",
  doctorId: "doc-1",
  doctorName: "Dr. Farhana Rahman",
  clinic: "ProCare Heart Institute",
  mode: "online" as const,
  symptoms: ["Chest pain"],
  notes: "Reviewed",
  diagnosis: "Stable angina",
  followUpDate: "2026-12-30T09:00:00.000Z",
  prescriptions: [
    {
      id: "rx-1",
      medicineName: "Aspirin",
      dosage: "75mg",
      frequency: "Once daily",
      duration: "30 days",
      instructions: null,
    },
  ],
  prescriptionStatus: "finalized" as const,
};

const document = {
  id: "doc-1",
  patientId: "patient-1",
  appointmentId: null,
  consultationId: null,
  uploadedBy: "patient-1",
  uploadedByRole: "user",
  title: "Blood test report",
  originalFilename: "blood-test.pdf",
  mimeType: "application/pdf",
  sizeBytes: 1024,
  sha256: "abc",
  category: "laboratory_report" as const,
  description: null,
  scanStatus: "clean" as const,
  scanDetail: null,
  status: "active" as const,
  deletedAt: null,
  createdAt: "2026-12-19T08:00:00.000Z",
  updatedAt: "2026-12-19T08:00:00.000Z",
};

function mockAll() {
  vi.mocked(appointmentsApi.mine).mockResolvedValue({
    success: true,
    data: [appointment],
    total: 1,
    page: 1,
    limit: 50,
  } as never);
  vi.mocked(consultationsApi.history).mockResolvedValue({
    success: true,
    data: [consultation],
    total: 1,
    page: 1,
    limit: 50,
  } as never);
  vi.mocked(medicalDocumentsApi.list).mockResolvedValue({
    success: true,
    data: [document],
    total: 1,
    page: 1,
    limit: 50,
  } as never);
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("HealthTimeline", () => {
  it("merges appointments, consultations, documents and follow-ups chronologically", async () => {
    mockAll();
    renderTimeline();

    expect(await screen.findByText("Health timeline")).toBeTruthy();
    // 4 entries: appointment, consultation, document, follow-up
    expect(await screen.findByText("Blood test report")).toBeTruthy();
    expect(screen.getByText(/1 prescription recorded/)).toBeTruthy();
    expect(screen.getByText(/Follow-up with Dr\. Farhana Rahman/)).toBeTruthy();
    expect(screen.getByText(/Dr\. Farhana Rahman · Online/)).toBeTruthy();

    // Newest first: follow-up (Dec 30) before appointment (Dec 20)
    const items = screen.getAllByRole("listitem");
    expect(items.length).toBe(4);
    expect(items[0]?.textContent).toContain("Follow-up");
  });

  it("filters entries by kind", async () => {
    mockAll();
    renderTimeline();
    await screen.findByText("Blood test report");

    fireEvent.click(screen.getByRole("tab", { name: /Documents/ }));
    expect(screen.getAllByRole("listitem").length).toBe(1);
    expect(screen.getByText("Blood test report")).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: /Follow-ups/ }));
    expect(screen.getAllByRole("listitem").length).toBe(1);
    expect(screen.getByText(/Follow-up with/)).toBeTruthy();
  });

  it("shows an empty state when there are no records", async () => {
    vi.mocked(appointmentsApi.mine).mockResolvedValue({
      success: true,
      data: [],
      total: 0,
      page: 1,
      limit: 50,
    } as never);
    vi.mocked(consultationsApi.history).mockResolvedValue({
      success: true,
      data: [],
      total: 0,
      page: 1,
      limit: 50,
    } as never);
    vi.mocked(medicalDocumentsApi.list).mockResolvedValue({
      success: true,
      data: [],
      total: 0,
      page: 1,
      limit: 50,
    } as never);

    renderTimeline();
    expect(await screen.findByText("No health events yet")).toBeTruthy();
  });
});
