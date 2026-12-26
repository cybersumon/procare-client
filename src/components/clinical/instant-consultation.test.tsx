import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { InstantConsultButton } from "@/components/clinical/instant-consult-button";
import { InstantConsultationDialog } from "@/components/clinical/instant-consultation-dialog";
import { WaitingRoom } from "@/components/clinical/waiting-room";
import { instantConsultationsApi } from "@/lib/api/instant-consultations";
import { consultationsApi } from "@/lib/api/patient";

vi.mock("react-toastify", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/lib/auth/session", () => ({
  useAuth: () => ({ user: { id: "patient-1", role: "user", name: "Test Patient" }, isLoading: false }),
}));

vi.mock("@/lib/api/instant-consultations", () => ({
  instantConsultationsApi: {
    availability: vi.fn(),
    mine: vi.fn(),
    create: vi.fn(),
    cancel: vi.fn(),
  },
}));

vi.mock("@/lib/api/patient", () => ({
  consultationsApi: { meetingStatus: vi.fn(), joinMeeting: vi.fn() },
}));

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

const acceptingAvailability = {
  doctorId: "doc-1",
  eligible: true,
  enabled: true,
  accepting: true,
  capacity: 2,
  activeAccepted: 0,
  fee: 1200,
};

afterEach(() => {
  vi.clearAllMocks();
});

describe("InstantConsultButton", () => {
  it("shows the Available Now action only when the doctor is accepting", async () => {
    vi.mocked(instantConsultationsApi.availability).mockResolvedValue({
      success: true,
      data: acceptingAvailability,
    } as never);

    renderWithQuery(<InstantConsultButton doctorId="doc-1" doctorName="Dr. Farhana Rahman" />);

    expect(await screen.findByRole("button", { name: /Available Now/ })).toBeTruthy();
  });

  it("hides the action when the doctor is not accepting", async () => {
    vi.mocked(instantConsultationsApi.availability).mockResolvedValue({
      success: true,
      data: { ...acceptingAvailability, accepting: false },
    } as never);

    renderWithQuery(<InstantConsultButton doctorId="doc-1" doctorName="Dr. Farhana Rahman" />);

    // Query resolve হওয়ার পরও button থাকবে না।
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole("button", { name: /Available Now/ })).toBeNull();
  });
});

describe("InstantConsultationDialog", () => {
  it("shows the request form when the doctor is accepting", async () => {
    vi.mocked(instantConsultationsApi.availability).mockResolvedValue({
      success: true,
      data: acceptingAvailability,
    } as never);
    vi.mocked(instantConsultationsApi.mine).mockResolvedValue({
      success: true,
      data: [],
    } as never);

    renderWithQuery(
      <InstantConsultationDialog
        doctorId="doc-1"
        doctorName="Dr. Farhana Rahman"
        open
        onOpenChange={vi.fn()}
      />,
    );

    expect(await screen.findByText(/Accepting now/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Send request/ })).toBeTruthy();
  });

  it("validates the reason before sending", async () => {
    vi.mocked(instantConsultationsApi.availability).mockResolvedValue({
      success: true,
      data: acceptingAvailability,
    } as never);
    vi.mocked(instantConsultationsApi.mine).mockResolvedValue({
      success: true,
      data: [],
    } as never);

    renderWithQuery(
      <InstantConsultationDialog
        doctorId="doc-1"
        doctorName="Dr. Farhana Rahman"
        open
        onOpenChange={vi.fn()}
      />,
    );

    await screen.findByText(/Accepting now/);
    fireEvent.click(screen.getByRole("button", { name: /Send request/ }));

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(instantConsultationsApi.create).not.toHaveBeenCalled();
  });

  it("shows the pending state with queue position and cancel action", async () => {
    vi.mocked(instantConsultationsApi.availability).mockResolvedValue({
      success: true,
      data: acceptingAvailability,
    } as never);
    vi.mocked(instantConsultationsApi.mine).mockResolvedValue({
      success: true,
      data: [
        {
          id: "req-1",
          reference: "PRC-INS-ABCD1234",
          doctorId: "doc-1",
          doctorUserId: "user-doc-1",
          doctorName: "Dr. Farhana Rahman",
          clinic: "ProCare Heart Institute",
          fee: 1200,
          mode: "online",
          reason: "Chest discomfort",
          status: "pending",
          expiresAt: "2026-12-26T12:05:00.000Z",
          createdAt: "2026-12-26T12:00:00.000Z",
          updatedAt: "2026-12-26T12:00:00.000Z",
          queuePosition: 2,
        },
      ],
    } as never);

    renderWithQuery(
      <InstantConsultationDialog
        doctorId="doc-1"
        doctorName="Dr. Farhana Rahman"
        open
        onOpenChange={vi.fn()}
      />,
    );

    expect(await screen.findByText(/Queue position: 2/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Cancel request/ })).toBeTruthy();
  });

  it("explains when the doctor is not accepting instant consultations", async () => {
    vi.mocked(instantConsultationsApi.availability).mockResolvedValue({
      success: true,
      data: { ...acceptingAvailability, accepting: false },
    } as never);
    vi.mocked(instantConsultationsApi.mine).mockResolvedValue({
      success: true,
      data: [],
    } as never);

    renderWithQuery(
      <InstantConsultationDialog
        doctorId="doc-1"
        doctorName="Dr. Farhana Rahman"
        open
        onOpenChange={vi.fn()}
      />,
    );

    expect(await screen.findByText(/Not accepting instant consultations/)).toBeTruthy();
  });
});

describe("WaitingRoom", () => {
  it("shows waiting state when the doctor has not started the meeting", async () => {
    vi.mocked(consultationsApi.meetingStatus).mockResolvedValue({
      success: true,
      data: {
        appointmentId: "appt-1",
        mode: "online",
        appointmentStatus: "confirmed",
        readiness: "not_started",
        canJoin: false,
        canStart: false,
      },
    } as never);

    renderWithQuery(<WaitingRoom appointmentId="appt-1" />);

    expect(await screen.findByText(/Waiting for the doctor/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Join Consultation/ })).toBeNull();
  });

  it("shows the join action when the meeting is ready", async () => {
    vi.mocked(consultationsApi.meetingStatus).mockResolvedValue({
      success: true,
      data: {
        appointmentId: "appt-1",
        mode: "online",
        appointmentStatus: "confirmed",
        readiness: "ready",
        canJoin: true,
        canStart: false,
      },
    } as never);

    renderWithQuery(<WaitingRoom appointmentId="appt-1" />);

    expect(await screen.findByText(/Ready to join/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Join Consultation/ })).toBeTruthy();
  });

  it("shows the closed state without a join action", async () => {
    vi.mocked(consultationsApi.meetingStatus).mockResolvedValue({
      success: true,
      data: {
        appointmentId: "appt-1",
        mode: "online",
        appointmentStatus: "completed",
        readiness: "closed",
        canJoin: false,
        canStart: false,
      },
    } as never);

    renderWithQuery(<WaitingRoom appointmentId="appt-1" />);

    expect(await screen.findByText(/Meeting closed/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Join Consultation/ })).toBeNull();
  });

  it("shows an error with retry when the status request fails", async () => {
    vi.mocked(consultationsApi.meetingStatus).mockRejectedValue(new Error("Network error"));

    renderWithQuery(<WaitingRoom appointmentId="appt-1" />);

    expect(await screen.findByRole("button", { name: /Retry/ })).toBeTruthy();
  });
});
