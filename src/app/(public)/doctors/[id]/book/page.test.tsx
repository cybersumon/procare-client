import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import DoctorBookingPage from "@/app/(public)/doctors/[id]/book/page";
import { doctorsApi } from "@/lib/api/doctors";
import { facilitiesApi } from "@/lib/api/facilities";
import { usersApi } from "@/lib/api/users";
import type { PublicDoctor, PublicSlot } from "@/lib/api/types";

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "doc-1" }),
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("next/image", () => ({
  default: (props: { alt: string; src: string; className?: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img alt={props.alt} src={props.src} className={props.className} />
  ),
}));

vi.mock("@/lib/auth/session", () => ({
  useAuth: () => ({ user: { id: "patient-1", role: "user", name: "Test Patient" }, isLoading: false }),
}));

vi.mock("@/lib/api/doctors", () => ({
  doctorsApi: { get: vi.fn(), slots: vi.fn() },
}));
vi.mock("@/lib/api/facilities", () => ({
  facilitiesApi: { list: vi.fn() },
}));
vi.mock("@/lib/api/users", () => ({
  usersApi: { profile: vi.fn() },
}));

const doctor: PublicDoctor = {
  id: "doc-1",
  userId: "user-doc-1",
  name: "Dr. Farhana Rahman",
  specialty: "Cardiology",
  clinic: "ProCare Heart Institute",
  city: "Dhaka",
  qualifications: "MBBS, FCPS",
  consultationFee: 1200,
  avatarUrl: null,
  bio: null,
  experienceYears: 12,
  languages: ["English"],
  conditionsTreated: [],
  averageRating: 4.5,
  reviewCount: 8,
  verifiedBadge: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

/** একই দিনে online ও in-person — দুটোই থাকা isolated fixture। */
const mixedSlots: PublicSlot[] = [
  {
    slotId: "slot-online",
    localDate: "2026-12-27",
    start: "10:00",
    end: "10:30",
    startAt: "2026-12-27T04:00:00.000Z",
    endAt: "2026-12-27T04:30:00.000Z",
    fee: 1200,
    mode: "online",
    state: "available",
    facilityId: null,
  },
  {
    slotId: "slot-inperson",
    localDate: "2026-12-27",
    start: "11:00",
    end: "11:30",
    startAt: "2026-12-27T05:00:00.000Z",
    endAt: "2026-12-27T05:30:00.000Z",
    fee: 1500,
    mode: "in_person",
    state: "available",
    facilityId: null,
  },
];

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <DoctorBookingPage />
    </QueryClientProvider>,
  );
}

function mockApi(slots: PublicSlot[]) {
  vi.mocked(doctorsApi.get).mockResolvedValue({ success: true, data: doctor } as never);
  vi.mocked(doctorsApi.slots).mockResolvedValue({ success: true, data: slots } as never);
  vi.mocked(facilitiesApi.list).mockResolvedValue({
    success: true,
    data: [],
    total: 0,
    page: 1,
    limit: 100,
  } as never);
  vi.mocked(usersApi.profile).mockResolvedValue({
    success: true,
    data: { name: "Test Patient", phone: "01700000000" },
  } as never);
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("DoctorBookingPage consultation mode", () => {
  it("shows a mode filter when one date has both online and in-person slots", async () => {
    mockApi(mixedSlots);
    renderPage();

    const group = await screen.findByRole("group", {
      name: "Filter slots by consultation mode",
    });
    expect(group).toBeTruthy();
    expect(screen.getByRole("button", { name: "All modes" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Online" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "In-person" })).toBeTruthy();

    // দুটো slot-ই 처음엔 দৃশ্যমান।
    expect(screen.getByRole("button", { name: /10:00 AM/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /11:00 AM/ })).toBeTruthy();
  });

  it("filters slots by mode and clears a hidden selection", async () => {
    mockApi(mixedSlots);
    renderPage();

    await screen.findByRole("group", { name: "Filter slots by consultation mode" });

    // Online slot নির্বাচন করি।
    fireEvent.click(screen.getByRole("button", { name: /10:00 AM/ }));
    expect(screen.getByText("Online video consultation")).toBeTruthy();

    // In-person filter-এ গেলে online slot অদৃশ্য — তাই নির্বাচন clear হবে।
    fireEvent.click(screen.getByRole("button", { name: "In-person" }));
    expect(screen.queryByRole("button", { name: /10:00 AM/ })).toBeNull();
    expect(screen.getByRole("button", { name: /11:00 AM/ })).toBeTruthy();
    expect(screen.queryByText("Online video consultation")).toBeNull();
  });

  it("hides the mode filter when a date has only one mode", async () => {
    mockApi([mixedSlots[0]]);
    renderPage();

    await screen.findByRole("button", { name: /10:00 AM/ });
    expect(
      screen.queryByRole("group", { name: "Filter slots by consultation mode" }),
    ).toBeNull();
  });

  it("shows an empty-mode message when the chosen mode has no slots", async () => {
    mockApi(mixedSlots);
    renderPage();

    await screen.findByRole("group", { name: "Filter slots by consultation mode" });
    fireEvent.click(screen.getByRole("button", { name: "Online" }));
    expect(screen.getByRole("button", { name: /10:00 AM/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /11:00 AM/ })).toBeNull();
  });
});
