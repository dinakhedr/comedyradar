export type ShowRow = {
  id: string;
  slug: string;
  title: string;
  starts_at: string;
  status: "published" | "sold_out";
  zone: "local" | "outbound" | "inbound";
  display_signal: "none" | "new" | "strong" | "fading";
  ticket_url: string | null;
  poster_url: string | null;
  /** Tall poster (3:4) for phone list rows: own or tour's, the wide one when there is no tall one. */
  poster_tall_url?: string | null;
  tour_id: string | null;
  city_name: string;
  city_slug: string;
  country_code: string;
  venue_name: string | null;
  /** Published venue only; null hides the link. */
  venue_slug?: string | null;
  headliner_type: "comedian" | "group" | null;
  headliner_name: string | null;
  headliner_slug: string | null;
  headliner_photo_url: string | null;
  /** The main act is a group ticked as a comedy club. */
  headliner_is_club: boolean;
  /** The main act is a group set as a show organiser (production house or venue). */
  headliner_is_organiser?: boolean;
  comedian_ids: string[];
  group_ids: string[];
  performer_count: number;
  /** Every act on the bill, main act first (billing order). */
  lineup_names: string[];
  /** Free Entry: no tickets to buy (ticket_url, if any, is a booking link). */
  free_entry: boolean;
  /** "Show all comedians equally": the card lists the whole lineup, not just the main act. */
  equal_lineup: boolean;
  /** Booking by phone (no ticket link): digits with country code, and which buttons show. */
  booking_phone?: string | null;
  booking_whatsapp?: boolean;
  booking_calls?: boolean;
};

export type TourRow = {
  id: string;
  slug: string;
  name: string;
  poster_url: string | null;
  /** The tour's own vertical (4:5) poster, where it has one; filled only by getActiveTours. */
  poster_tall_url?: string | null;
  owner_type: "comedian" | "group";
  owner_name: string;
  owner_slug: string;
  owner_photo_url: string | null;
  /** Group owners: a comedy club or a show organiser (v_tours, Dina 2026-12-08). */
  owner_is_club?: boolean;
  owner_is_organiser?: boolean;
  first_show_at: string;
  last_show_at: string;
  next_show_at: string;
  show_count: number;
  country_count: number;
  cities: string[];
  next_city_name?: string | null;
};

export type City = { id: string; name: string; slug: string; country_code: string; country_name: string };

export type TrackItem = {
  kind: "comedian" | "group";
  id: string;
  name: string;
  slug: string;
  photo_url: string | null;
  member_count: number;
  /** Groups only: a comedy club, shown with a CLUB tag instead of GROUP. */
  is_club: boolean;
  /** Groups only: a show organiser, shown with an ORGANISER tag. */
  is_organiser?: boolean;
  upcoming_count: number;
  on_tour: boolean;
  created_at: string;
};
