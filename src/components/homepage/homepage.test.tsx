import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { FeaturedFacilities } from "@/components/homepage/featured-facilities";
import { FeaturedSpecialists } from "@/components/homepage/featured-specialists";
import { HeroDoctorCarousel } from "@/components/homepage/hero-doctor-carousel";
import { HomepageSearch } from "@/components/homepage/homepage-search";
import { HomepageStatistics } from "@/components/homepage/homepage-statistics";
import { HomepageTestimonials } from "@/components/homepage/homepage-testimonials";
import { SpecialtyGrid } from "@/components/homepage/specialty-grid";
import { homepageApi, type HomepageData } from "@/lib/api/homepage";
import type { Facility, PublicDoctor } from "@/lib/api/types";

const pushMock = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("next/image", () => ({
  default: (props: { alt: string; src: string; fill?: boolean; priority?: boolean; sizes?: string; className?: string }) => {
    const { alt, src, className } = props;
    // eslint-disable-next-line @next/next/no-img-element
    return <img alt={alt} src={src} className={className} />;
  },
}));

function makeDoctor(overrides: Partial<PublicDoctor> & { id: string; name: string }): PublicDoctor {
  return {
    userId: `user-${overrides.id}`,
    specialty: "Cardiology",
    clinic: "Clinic A",
    city: "Dhaka",
    qualifications: "MBBS",
    consultationFee: 1200,
    avatarUrl: null,
    bio: null,
    experienceYears: 10,
    languages: ["English"],
    conditionsTreated: [],
    averageRating: 4.5,
    reviewCount: 10,
    verifiedBadge: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function makeFacility(overrides: Partial<Facility> & { id: string; name: string }): Facility {
  return {
    slug: overrides.id,
    type: "clinic",
    description: null,
    address: "1 Road",
    city: "Dhaka",
    phone: null,
    email: null,
    website: null,
    logoUrl: null,
    imageUrl: null,
    departmentIds: [],
    status: "active",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

const EMPTY_HOMEPAGE: HomepageData = {
  heroDoctors: [],
  featuredSpecialists: [],
  featuredFacilities: [],
  specialties: [],
  statistics: {
    eligibleDoctors: 0,
    activeFacilities: 0,
    specialties: 0,
    completedAppointments: 0,
  },
  testimonials: [],
};

describe("homepageApi", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("requests /api/homepage without auth and returns typed data", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: EMPTY_HOMEPAGE }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await homepageApi.get();
    expect(result.success).toBe(true);
    expect(result.data.statistics.eligibleDoctors).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/api/homepage");
    expect(init.method).toBe("GET");
  });

  it("throws ApiError on failure instead of returning fake success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ success: false, message: "Server error" }), {
          status: 500,
          headers: { "content-type": "application/json" },
        }),
      ),
    );
    await expect(homepageApi.get()).rejects.toMatchObject({ status: 500 });
  });
});

describe("HeroDoctorCarousel", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders a meaningful fallback when there are no doctors", () => {
    render(<HeroDoctorCarousel doctors={[]} />);
    expect(screen.getByText(/Verified specialists are being added/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Browse all specialists/i })).toHaveAttribute("href", "/doctors");
  });

  it("renders a single doctor without navigation controls", () => {
    render(<HeroDoctorCarousel doctors={[makeDoctor({ id: "d1", name: "Dr. One" })]} />);
    expect(screen.getByRole("heading", { name: "Dr. One" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Next doctor/i })).not.toBeInTheDocument();
    // Icon-only profile link-এর accessible name doctor-এর নাম ধারণ করে (aria-label)।
    expect(screen.getByRole("link", { name: "View Dr. One profile" })).toHaveAttribute(
      "href",
      "/doctors/d1",
    );
    expect(screen.getByRole("link", { name: "Book Appointment" })).toHaveAttribute("href", "/doctors/d1/book");
  });

  it("navigates between multiple doctors and preserves admin order", () => {
    const doctors = [
      makeDoctor({ id: "d1", name: "Dr. One" }),
      makeDoctor({ id: "d2", name: "Dr. Two" }),
      makeDoctor({ id: "d3", name: "Dr. Three" }),
    ];
    render(<HeroDoctorCarousel doctors={doctors} />);
    expect(screen.getByRole("heading", { name: "Dr. One" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Next doctor/i }));
    expect(screen.getByRole("heading", { name: "Dr. Two" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Previous doctor/i }));
    expect(screen.getByRole("heading", { name: "Dr. One" })).toBeInTheDocument();

    // Desktop thumbnail strip ও mobile dots — দুই tablist-এ একই doctor আছে; desktop strip ব্যবহার করি।
    const desktopTabs = within(screen.getByRole("tablist", { name: /Select featured doctor/i }));
    fireEvent.click(desktopTabs.getByRole("tab", { name: /Show Dr. Three/i }));
    expect(screen.getByRole("heading", { name: "Dr. Three" })).toBeInTheDocument();
  });

  it("caps visible doctors at five", () => {
    const doctors = Array.from({ length: 7 }, (_, index) =>
      makeDoctor({ id: `d${index}`, name: `Dr. ${index}` }),
    );
    render(<HeroDoctorCarousel doctors={doctors} />);
    const desktopTabs = within(screen.getByRole("tablist", { name: /Select featured doctor/i }));
    expect(desktopTabs.getAllByRole("tab")).toHaveLength(5);
  });

  it("autoplays and cleans up the timer on unmount", () => {
    vi.useFakeTimers();
    const doctors = [
      makeDoctor({ id: "d1", name: "Dr. One" }),
      makeDoctor({ id: "d2", name: "Dr. Two" }),
    ];
    const { unmount } = render(<HeroDoctorCarousel doctors={doctors} />);
    expect(screen.getByRole("heading", { name: "Dr. One" })).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(7000);
    });
    expect(screen.getByRole("heading", { name: "Dr. Two" })).toBeInTheDocument();

    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("pauses autoplay on manual interaction", () => {
    vi.useFakeTimers();
    const doctors = [
      makeDoctor({ id: "d1", name: "Dr. One" }),
      makeDoctor({ id: "d2", name: "Dr. Two" }),
    ];
    render(<HeroDoctorCarousel doctors={doctors} />);
    fireEvent.click(screen.getByRole("button", { name: /Pause doctor carousel autoplay/i }));
    act(() => {
      vi.advanceTimersByTime(14000);
    });
    expect(screen.getByRole("heading", { name: "Dr. One" })).toBeInTheDocument();
  });
});

describe("HomepageSearch", () => {
  beforeEach(() => {
    pushMock.mockReset();
  });

  it("navigates to doctors with search and city params", () => {
    render(<HomepageSearch />);
    fireEvent.change(screen.getByPlaceholderText(/Cardiology/i), { target: { value: "Cardiology" } });
    fireEvent.change(screen.getByLabelText(/Location/i), { target: { value: "Dhaka" } });
    fireEvent.click(screen.getByRole("button", { name: /Search/i }));
    expect(pushMock).toHaveBeenCalledWith("/doctors?search=Cardiology&city=Dhaka");
  });

  it("navigates to facilities when a facility type is selected", () => {
    render(<HomepageSearch />);
    fireEvent.change(screen.getByLabelText(/Healthcare facility/i), { target: { value: "clinic" } });
    fireEvent.click(screen.getByRole("button", { name: /Search/i }));
    expect(pushMock).toHaveBeenCalledWith("/facilities?type=clinic");
  });

  it("handles empty search by navigating to the doctors directory", () => {
    render(<HomepageSearch />);
    fireEvent.click(screen.getByRole("button", { name: /Search/i }));
    expect(pushMock).toHaveBeenCalledWith("/doctors");
  });
});

describe("HomepageStatistics", () => {
  it("renders accurate labels and zero values", () => {
    render(<HomepageStatistics statistics={EMPTY_HOMEPAGE.statistics} />);
    expect(screen.getByText("Verified Doctors")).toBeInTheDocument();
    expect(screen.getByText("Completed Appointments")).toBeInTheDocument();
    expect(screen.queryByText(/patients/i)).not.toBeInTheDocument();
    expect(screen.getAllByText("0")).toHaveLength(4);
  });

  it("renders actual non-zero values", () => {
    render(
      <HomepageStatistics
        statistics={{ eligibleDoctors: 12, activeFacilities: 4, specialties: 6, completedAppointments: 30 }}
      />,
    );
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
    expect(screen.getByText("6")).toBeInTheDocument();
    expect(screen.getByText("30")).toBeInTheDocument();
  });
});

describe("SpecialtyGrid", () => {
  it("renders actual specialties with counts and links to filtered directory", () => {
    render(
      <SpecialtyGrid
        specialties={[
          { specialty: "Cardiology", doctorCount: 3 },
          { specialty: "Neurology", doctorCount: 2 },
        ]}
      />,
    );
    expect(screen.getByText("Cardiology")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Cardiology/i })).toHaveAttribute(
      "href",
      "/doctors?specialty=Cardiology",
    );
  });

  it("renders an empty message when no specialties exist", () => {
    render(<SpecialtyGrid specialties={[]} />);
    expect(screen.getByText(/Specialty listings will appear/i)).toBeInTheDocument();
  });
});

describe("FeaturedSpecialists", () => {
  it("renders at most six doctors in API order", () => {
    const doctors = Array.from({ length: 8 }, (_, index) =>
      makeDoctor({ id: `d${index}`, name: `Dr. ${index}` }),
    );
    render(<FeaturedSpecialists doctors={doctors} />);
    const headings = screen.getAllByRole("heading", { level: 3 });
    expect(headings).toHaveLength(6);
    expect(headings[0]).toHaveTextContent("Dr. 0");
    expect(headings[5]).toHaveTextContent("Dr. 5");
  });

  it("does not fabricate doctors when fewer than six are configured", () => {
    render(<FeaturedSpecialists doctors={[makeDoctor({ id: "d1", name: "Dr. One" })]} />);
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(1);
  });

  it("handles missing optional fields gracefully", () => {
    render(
      <FeaturedSpecialists
        doctors={[
          makeDoctor({
            id: "d1",
            name: "Dr. Minimal",
            qualifications: "",
            clinic: "",
            city: "",
            experienceYears: undefined,
            averageRating: null,
            reviewCount: 0,
            verifiedBadge: false,
            consultationFee: 0,
          }),
        ]}
      />,
    );
    expect(screen.getByRole("heading", { name: "Dr. Minimal" })).toBeInTheDocument();
    // Card-এর ভেতরে fabricated verified badge বা experience দেখানো হয় না।
    const card = screen.getByRole("heading", { name: "Dr. Minimal" }).closest("article");
    expect(card).not.toBeNull();
    expect(within(card as HTMLElement).queryByText(/^Verified$/)).not.toBeInTheDocument();
    expect(within(card as HTMLElement).queryByText(/yrs exp/i)).not.toBeInTheDocument();
  });

  it("renders an empty state when no featured specialists exist", () => {
    render(<FeaturedSpecialists doctors={[]} />);
    expect(screen.getByText(/No featured specialists available/i)).toBeInTheDocument();
  });
});

describe("FeaturedFacilities", () => {
  it("renders up to six facilities with profile links", () => {
    const facilities = Array.from({ length: 8 }, (_, index) =>
      makeFacility({ id: `f${index}`, name: `Facility ${index}` }),
    );
    render(<FeaturedFacilities facilities={facilities} />);
    const links = screen.getAllByRole("link", { name: /Facility \d/i });
    expect(links).toHaveLength(6);
    expect(links[0]).toHaveAttribute("href", "/facilities/f0");
  });

  it("renders an empty state when no facilities exist", () => {
    render(<FeaturedFacilities facilities={[]} />);
    expect(screen.getByText(/No featured facilities available/i)).toBeInTheDocument();
  });
});

describe("HomepageTestimonials", () => {
  it("hides the section when there are no testimonials", () => {
    const { container } = render(<HomepageTestimonials testimonials={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders only safe fields without patient identity", () => {
    render(
      <HomepageTestimonials
        testimonials={[
          {
            id: "t1",
            rating: 5,
            feedback: "Great care",
            createdAt: "2026-01-01T00:00:00.000Z",
            doctorName: "Dr. One",
            doctorSpecialty: "Cardiology",
          },
        ]}
      />,
    );
    expect(screen.getByText("Great care")).toBeInTheDocument();
    expect(screen.getByText("Dr. One")).toBeInTheDocument();
    expect(screen.getByText("Cardiology")).toBeInTheDocument();
    // Testimonial figure-এ কোনো patient name/photo/identity field render হয় না।
    const figure = screen.getByText("Great care").closest("figure");
    expect(figure).not.toBeNull();
    expect(within(figure as HTMLElement).queryByRole("img")).not.toBeInTheDocument();
    expect(within(figure as HTMLElement).queryByText(/patient/i)).not.toBeInTheDocument();
  });
});

describe("HomePage integration", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("keeps static sections visible and shows localized error with retry on API failure", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: false, message: "Server error" }), {
          status: 500,
          headers: { "content-type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true, data: EMPTY_HOMEPAGE }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const { default: HomePage } = await import("@/app/(public)/page");
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={queryClient}>
        <HomePage />
      </QueryClientProvider>,
    );

    // Static hero ও FAQ API ব্যর্থ হলেও দৃশ্যমান থাকে।
    expect(screen.getByRole("heading", { name: /Exceptional care/i })).toBeInTheDocument();
    expect(screen.getByText(/Frequently asked questions/i)).toBeInTheDocument();

    expect(await screen.findByRole("alert")).toHaveTextContent("Server error");
    // Hero ও featured section — দুই জায়গায় localized retry আছে; যেকোনোটি একই query refetch করে।
    fireEvent.click(screen.getAllByRole("button", { name: /Retry/i })[0]);
    expect(await screen.findByText(/Verified specialists are being added/i)).toBeInTheDocument();
  });
});
