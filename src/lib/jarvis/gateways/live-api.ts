import { videoGateway } from "@/lib/jarvis/gateways/video-gateway";

/*
  Client condiviso leggero per gli endpoint reali di jarvis-alpha (/api/v1/*).
  Riusa la sessione cookie OWNER già gestita da videoGateway e restituisce null
  se il backend non è raggiungibile, permettendo alle schede UI di mantenere
  un fallback pulito offline.
*/

async function apiJson<T>(path: string, init?: RequestInit): Promise<T | null> {
  try {
    await videoGateway.ensureSession();
    let res = await fetch(path, { credentials: "include", ...init });
    if (res.status === 401 || res.status === 403) {
      await videoGateway.ensureSession();
      res = await fetch(path, { credentials: "include", ...init });
    }
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export interface LiveSystemStatus {
  server_today: string;
  gemini_configured: boolean;
  gemini_model: string;
  llm_provider?: string;
  llm_model?: string;
  videos_count?: number;
  fts_segments_count?: number;
  worker_paused?: boolean;
  db_dialect: string;
  disk_free_gb: number;
  disk_total_gb: number;
}

export interface LiveRegiaSummary {
  consolidated?: {
    total_real_liquidity_cents?: number;
    total_cash_cents?: number;
    total_tax_reserve_cents?: number;
    total_vat_reserve_cents?: number;
  };
  urgent_f24?: Array<{
    id: string;
    entity_code: string;
    description: string;
    amount_cents: number;
    due_date: string;
    stato: string;
    giorni: number;
  }>;
  deadlines?: Array<{
    id?: string;
    title: string;
    due_date: string;
    urgency: string;
    days_left?: number;
  }>;
}

export interface LiveF24Item {
  id: string;
  entity_code: string;
  description: string;
  amount_cents: number;
  due_date: string;
  paid: boolean;
  paid_at?: string | null;
  stato?: string;
  giorni?: number;
}

export interface LiveFinanceEntity {
  code: string;
  name: string;
  cash_cents: number;
  vat_reserve_cents?: number;
  tax_reserve_cents?: number;
  real_liquidity_cents: number;
}

export interface LiveRentContract {
  id: string;
  entity_code: string;
  label: string;
  monthly_cents: number;
  due_day: number;
  paid_current_month?: boolean;
}

export interface LiveExpenseReport {
  id: string;
  month_label?: string;
  total_cents: number;
  status: string;
}

export interface LiveRoomBooking {
  id: string;
  desk_code: string;
  title: string;
  booking_date: string;
  start_minute: number;
  end_minute: number;
  organizer_name?: string;
  status?: string;
}

export interface LiveTaskItem {
  id: string;
  title: string;
  status: string;
  assignee_role?: string;
  due_date?: string | null;
}

export const liveApi = {
  getStatus: () => apiJson<LiveSystemStatus>("/api/v1/status"),
  getRegia: () => apiJson<LiveRegiaSummary>("/api/v1/regia"),
  getFinanceEntities: () => apiJson<LiveFinanceEntity[]>("/api/v1/finance/entities"),
  getF24List: () => apiJson<LiveF24Item[]>("/api/v1/f24"),
  payF24: (id: string) =>
    apiJson<{ ok?: boolean }>(`/api/v1/f24/${encodeURIComponent(id)}/pay`, { method: "POST" }),
  getRents: () => apiJson<LiveRentContract[]>("/api/v1/rents"),
  payRent: (id: string) =>
    apiJson<{ ok?: boolean }>(`/api/v1/rents/${encodeURIComponent(id)}/pay`, { method: "POST" }),
  getExpenseReports: () => apiJson<LiveExpenseReport[]>("/api/v1/expenses/reports"),
  settleExpenseReport: (id: string) =>
    apiJson<{ ok?: boolean }>(`/api/v1/expenses/reports/${encodeURIComponent(id)}/settle`, { method: "POST" }),
  getRoomBookings: () => apiJson<LiveRoomBooking[]>("/api/v1/rooms/bookings"),
  getTasks: () => apiJson<LiveTaskItem[]>("/api/v1/tasks"),
};
