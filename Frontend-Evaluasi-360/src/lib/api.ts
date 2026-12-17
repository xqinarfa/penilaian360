import type {
  AuthUser,
  PegawaiItem,
  SIKSyncHistoryItem,
  JenisPelatihanItem,
  FokusItem,
  SubdimensiItem,
  ButirPertanyaanItem,
  PeriodeEvaluasiItem,
  PenilaianTertundaItem,
  AlumniItem,
} from "@/types";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8081/api/v1";

function buildApiUrl(path: string, params?: URLSearchParams): string {
  const base = API_BASE_URL.replace(/\/$/, "");
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const qs = params ? params.toString() : "";
  return qs ? `${base}${cleanPath}?${qs}` : `${base}${cleanPath}`;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  code?: string;
}

interface PegawaiListResponse {
  items: PegawaiItem[];
  total: number;
  limit: number;
  offset: number;
}

function getAuthHeader(): Record<string, string> {
  if (typeof window === "undefined") return {};
  const token =
    localStorage.getItem("access_token") || localStorage.getItem("token");
  if (token) {
    return { Authorization: `Bearer ${token}` };
  }
  return {};
}

// ==========================================
// AUTHENTICATION & USER API FUNCTIONS
// ==========================================

export interface LoginResponse {
  token: string;
  tokens?: {
    access_token: string;
    refresh_token: string;
    token_type: string;
  };
  user: AuthUser;
}

export async function loginUser(
  nipOrEmail: string,
  password: string
): Promise<LoginResponse> {
  const isEmail = nipOrEmail.includes("@");
  const body = isEmail
    ? { email: nipOrEmail, password }
    : { nip: nipOrEmail, password };

  const res = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message ||
        errorBody.error ||
        "Login gagal. Periksa NIP/Email dan Kata Sandi Anda."
    );
  }

  const json = await res.json();
  const data: LoginResponse = json.data || json;
  const token = data.token || data.tokens?.access_token;

  if (typeof window !== "undefined") {
    if (token) {
      localStorage.setItem("access_token", token);
      localStorage.setItem("token", token);
      document.cookie = `auth_token=${token}; path=/; max-age=86400; SameSite=Lax`;
    }
    if (data.user) {
      localStorage.setItem("user", JSON.stringify(data.user));
    }
  }

  return data;
}

export async function logoutUser(): Promise<void> {
  try {
    await fetch(`${API_BASE_URL}/auth/logout`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...getAuthHeader(),
      },
    });
  } catch (err) {
    console.error("Logout error:", err);
  } finally {
    if (typeof window !== "undefined") {
      localStorage.removeItem("access_token");
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      document.cookie = "auth_token=; path=/; max-age=0; SameSite=Lax";
    }
  }
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  const res = await fetch(`${API_BASE_URL}/auth/me`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal mengambil profil user: HTTP ${res.status}`
    );
  }

  const json: ApiResponse<AuthUser> = await res.json();
  return json.data;
}

export async function updateCurrentUser(payload: {
  full_name?: string;
  phone?: string;
  avatar_url?: string;
}): Promise<AuthUser> {
  const res = await fetch(`${API_BASE_URL}/users/me`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal memperbarui profil: HTTP ${res.status}`
    );
  }

  const json: ApiResponse<AuthUser> = await res.json();
  return json.data;
}

// ==========================================
// PEGAWAI API FUNCTIONS
// ==========================================

export async function fetchPegawaiList(params?: {
  search?: string;
  unitKerja?: string;
  statusRelasi?: string;
  limit?: number;
  offset?: number;
}): Promise<{ items: PegawaiItem[]; total: number }> {
  const searchParams = new URLSearchParams();
  if (params?.search) searchParams.set("search", params.search);
  if (params?.unitKerja && params.unitKerja !== "Semua unit kerja") {
    searchParams.set("unitKerja", params.unitKerja);
  }
  if (params?.statusRelasi && params.statusRelasi !== "Semua status") {
    searchParams.set("statusRelasi", params.statusRelasi);
  }
  if (params?.limit) searchParams.set("limit", params.limit.toString());
  if (params?.offset) searchParams.set("offset", params.offset.toString());

  const res = await fetch(buildApiUrl("/pegawai", searchParams), {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal mengambil data pegawai: HTTP ${res.status}`
    );
  }

  const json: ApiResponse<PegawaiListResponse> = await res.json();
  return {
    items: json.data?.items || [],
    total: json.data?.total || 0,
  };
}

export async function fetchPegawaiById(id: string): Promise<PegawaiItem> {
  const res = await fetch(`${API_BASE_URL}/pegawai/${id}`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal mengambil detail pegawai: HTTP ${res.status}`
    );
  }

  const json: ApiResponse<PegawaiItem> = await res.json();
  return json.data;
}

export interface UpdateRelasiPayload {
  atasan?: string;
  atasanId?: string;
  rekanKerja?: string[];
  rekanIds?: string[];
  bawahan?: string[];
  bawahanIds?: string[];
}

export async function updatePegawaiRelasi(
  id: string,
  payload: UpdateRelasiPayload
): Promise<PegawaiItem> {
  const res = await fetch(`${API_BASE_URL}/pegawai/${id}/relasi`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal memperbarui relasi: HTTP ${res.status}`
    );
  }

  const json: ApiResponse<PegawaiItem> = await res.json();
  return json.data;
}

export interface CreatePegawaiPayload {
  nip: string;
  nama: string;
  jabatan: string;
  unitKerja: string;
  email: string;
  phone?: string;
  role?: string;
  statusPegawai?: string;
  statusLabels?: string[];
  password?: string;
}

export interface UpdatePegawaiPayload {
  nama?: string;
  nip?: string;
  jabatan?: string;
  unitKerja?: string;
  email?: string;
  phone?: string;
  role?: string;
  statusPegawai?: string;
  statusLabels?: string[];
  password?: string;
  isActive?: boolean;
}

export async function createPegawai(
  payload: CreatePegawaiPayload
): Promise<PegawaiItem> {
  const res = await fetch(`${API_BASE_URL}/pegawai`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal menambah pegawai: HTTP ${res.status}`
    );
  }

  const json: ApiResponse<PegawaiItem> = await res.json();
  return json.data;
}

export async function updatePegawai(
  id: string,
  payload: UpdatePegawaiPayload
): Promise<PegawaiItem> {
  const res = await fetch(`${API_BASE_URL}/pegawai/${id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal memperbarui pegawai: HTTP ${res.status}`
    );
  }

  const json: ApiResponse<PegawaiItem> = await res.json();
  return json.data;
}

export async function resetPegawaiPasswordToNIP(
  id: string,
  nip: string
): Promise<PegawaiItem> {
  const cleanNip = (nip || "").trim();
  if (!cleanNip) {
    throw new Error("NIP pegawai kosong sehingga kata sandi tidak dapat direset.");
  }

  const res = await fetch(`${API_BASE_URL}/pegawai/${id}/reset-password`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
  });

  if (res.status === 404) {
    // Fallback if backend process has not been restarted yet
    return updatePegawai(id, { password: cleanNip });
  }

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal mereset kata sandi pegawai: HTTP ${res.status}`
    );
  }

  const json: ApiResponse<PegawaiItem> = await res.json();
  return json.data;
}

export async function deletePegawai(id: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/pegawai/${id}`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal menghapus pegawai: HTTP ${res.status}`
    );
  }
}

export async function deletePegawaiBatch(ids: string[]): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/pegawai`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    body: JSON.stringify({ ids }),
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal menghapus pegawai: HTTP ${res.status}`
    );
  }
}

// ==========================================
// SIK SYNC & AUDIT TRAIL FUNCTIONS
// ==========================================

export async function fetchSyncHistory(): Promise<SIKSyncHistoryItem[]> {
  const res = await fetch(`${API_BASE_URL}/pegawai/sync-history`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message ||
        `Gagal mengambil riwayat sinkronisasi SI-K: HTTP ${res.status}`
    );
  }

  const json: ApiResponse<SIKSyncHistoryItem[]> = await res.json();
  return json.data || [];
}

export async function triggerSyncSIK(
  triggeredBy?: string
): Promise<SIKSyncHistoryItem> {
  const res = await fetch(`${API_BASE_URL}/pegawai/sync-sik`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    body: JSON.stringify({ triggeredBy: triggeredBy || "Administrator Evaluasi 360" }),
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message ||
        `Gagal menjalankan sinkronisasi SI-K: HTTP ${res.status}`
    );
  }

  const json: ApiResponse<SIKSyncHistoryItem> = await res.json();
  return json.data;
}

// ==========================================
// BANK INSTRUMEN API FUNCTIONS
// ==========================================

export async function fetchPelatihanList(): Promise<JenisPelatihanItem[]> {
  const res = await fetch(`${API_BASE_URL}/instrumen/pelatihan`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal mengambil daftar pelatihan: HTTP ${res.status}`
    );
  }

  const json: ApiResponse<JenisPelatihanItem[]> = await res.json();
  return json.data || [];
}

export async function createPelatihan(payload: {
  nama: string;
  useInstrumenInti?: boolean;
  deskripsi?: string;
}): Promise<JenisPelatihanItem> {
  const res = await fetch(`${API_BASE_URL}/instrumen/pelatihan`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal membuat pelatihan: HTTP ${res.status}`
    );
  }

  const json: ApiResponse<JenisPelatihanItem> = await res.json();
  return json.data;
}

export async function fetchFokusList(pelatihanId?: string): Promise<FokusItem[]> {
  const searchParams = new URLSearchParams();
  if (pelatihanId) {
    searchParams.set("pelatihanId", pelatihanId);
  }

  const res = await fetch(buildApiUrl("/instrumen/fokus", searchParams), {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal mengambil daftar fokus evaluasi: HTTP ${res.status}`
    );
  }

  const json: ApiResponse<FokusItem[]> = await res.json();
  return json.data || [];
}

export async function createFokus(payload: {
  pelatihanId?: string;
  number: number;
  title: string;
  isIsianTerbuka?: boolean;
  bobot?: number;
}): Promise<FokusItem> {
  const res = await fetch(`${API_BASE_URL}/instrumen/fokus`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal menambah fokus evaluasi: HTTP ${res.status}`
    );
  }

  const json: ApiResponse<FokusItem> = await res.json();
  return json.data;
}

export async function createSubdimensi(payload: {
  fokusId: string;
  code: string;
  title: string;
}): Promise<SubdimensiItem> {
  const res = await fetch(`${API_BASE_URL}/instrumen/subdimensi`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal menambah subdimensi: HTTP ${res.status}`
    );
  }

  const json: ApiResponse<SubdimensiItem> = await res.json();
  return json.data;
}

export async function createIndikator(payload: {
  subdimensiId: string;
  code: string;
  title: string;
}): Promise<any> {
  const res = await fetch(`${API_BASE_URL}/instrumen/indikator`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal menambah indikator: HTTP ${res.status}`
    );
  }

  const json: ApiResponse<any> = await res.json();
  return json.data;
}

// ==========================================
// PERIODE EVALUASI & PENUGASAN API FUNCTIONS
// ==========================================

export async function fetchPeriodeList(): Promise<PeriodeEvaluasiItem[]> {
  const res = await fetch(`${API_BASE_URL}/periode`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal mengambil daftar periode: HTTP ${res.status}`
    );
  }

  const json: ApiResponse<PeriodeEvaluasiItem[]> = await res.json();
  return json.data || [];
}

export async function fetchPeriodeById(id: string): Promise<PeriodeEvaluasiItem> {
  const res = await fetch(`${API_BASE_URL}/periode/${id}`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal mengambil detail periode: HTTP ${res.status}`
    );
  }

  const json: ApiResponse<PeriodeEvaluasiItem> = await res.json();
  return json.data;
}

export interface ScheduleRulesData {
  id?: string;
  autoScheduleEnabled: boolean;
  delayDaysAfterLms: number;
  prepDays: number;
  durationDays: number;
  minRekanThreshold: number;
  reminders: string[];
  channel: "both" | "email" | "wa";
  updatedAt?: string;
}

export async function fetchScheduleRules(): Promise<ScheduleRulesData> {
  const res = await fetch(`${API_BASE_URL}/periode/schedule-rules`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal memuat aturan penjadwalan: HTTP ${res.status}`
    );
  }

  const json: ApiResponse<ScheduleRulesData> = await res.json();
  return json.data;
}

export async function updateScheduleRules(
  payload: ScheduleRulesData
): Promise<ScheduleRulesData> {
  const res = await fetch(`${API_BASE_URL}/periode/schedule-rules`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal menyimpan aturan penjadwalan: HTTP ${res.status}`
    );
  }

  const json: ApiResponse<ScheduleRulesData> = await res.json();
  return json.data;
}

export interface CreatePeriodePenilaiInput {
  pegawaiId: string;
  kategori: "D" | "A" | "R" | "B";
  kanal?: "mail" | "wa" | "both";
}

export interface CreatePeriodeAlumniAssignmentInput {
  pegawaiId: string;
  penilai?: CreatePeriodePenilaiInput[];
}

export async function createPeriode(payload: {
  nama: string;
  pelatihanId: string;
  startDate: string;
  endDate: string;
  status?: string;
  alumniPegawaiIds?: string[];
  alumniAssignments?: CreatePeriodeAlumniAssignmentInput[];
}): Promise<PeriodeEvaluasiItem> {
  const res = await fetch(`${API_BASE_URL}/periode`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal membuat periode: HTTP ${res.status}`
    );
  }

  const json: ApiResponse<PeriodeEvaluasiItem> = await res.json();
  return json.data;
}

export async function fetchAlumniList(periodeId?: string): Promise<AlumniItem[]> {
  const searchParams = new URLSearchParams();
  if (periodeId) {
    searchParams.set("periodeId", periodeId);
  }

  const res = await fetch(buildApiUrl("/alumni", searchParams), {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal mengambil daftar alumni: HTTP ${res.status}`
    );
  }

  const json: ApiResponse<AlumniItem[]> = await res.json();
  return json.data || [];
}

export async function addAlumniToPeriode(
  periodeId: string,
  pegawaiIds: string[]
): Promise<AlumniItem[]> {
  const res = await fetch(
    `${API_BASE_URL}/periode/${encodeURIComponent(periodeId)}/alumni`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...getAuthHeader(),
      },
      body: JSON.stringify({ pegawaiIds }),
    }
  );

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message ||
        `Gagal menambahkan peserta alumni ke periode: HTTP ${res.status}`
    );
  }

  const json: ApiResponse<AlumniItem[]> = await res.json();
  return json.data || [];
}

export async function fetchAlumniDetail(id: string): Promise<{
  alumni: any;
  penilaiList: any[];
}> {
  const res = await fetch(`${API_BASE_URL}/alumni/${id}`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal mengambil detail alumni: HTTP ${res.status}`
    );
  }

  const json: ApiResponse<{ alumni: any; penilaiList: any[] }> = await res.json();
  return json.data;
}

export async function addPenilaiBatch(
  alumniId: string,
  items: { pegawaiId: string; kategori: "D" | "A" | "R" | "B"; kanal?: "mail" | "wa" | "both" }[]
): Promise<any[]> {
  const res = await fetch(
    `${API_BASE_URL}/alumni/${encodeURIComponent(alumniId)}/penilai`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...getAuthHeader(),
      },
      body: JSON.stringify({ items }),
    }
  );

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal menambahkan penilai: HTTP ${res.status}`
    );
  }

  const json: ApiResponse<any[]> = await res.json();
  return json.data || [];
}

export async function gantiPenilai(
  penugasanId: string,
  payload: { calonPegawaiId: string; kanal?: string }
): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/penugasan/${penugasanId}/ganti-penilai`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal mengganti penilai: HTTP ${res.status}`
    );
  }
}

export async function batalkanPenugasan(
  penugasanId: string,
  alasan?: string
): Promise<void> {
  const searchParams = new URLSearchParams();
  if (alasan) searchParams.set("alasan", alasan);

  const res = await fetch(buildApiUrl(`/penugasan/${penugasanId}`, searchParams), {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal membatalkan penugasan: HTTP ${res.status}`
    );
  }
}

export async function kirimPengingatPenugasan(
  penugasanId: string,
  payload?: { kanal?: string }
): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/penugasan/${penugasanId}/pengingat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    body: JSON.stringify(payload || {}),
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal mengirim pengingat: HTTP ${res.status}`
    );
  }
}

export async function fetchPenilaianTertundaList(): Promise<PenilaianTertundaItem[]> {
  const res = await fetch(`${API_BASE_URL}/penilaian-tertunda`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal mengambil penilaian tertunda: HTTP ${res.status}`
    );
  }

  const json: ApiResponse<PenilaianTertundaItem[]> = await res.json();
  return json.data || [];
}

export async function createButir(payload: {
  pelatihanId?: string;
  fokusId?: string;
  indikatorId?: string;
  code: string;
  text: string;
  agendaHint?: string;
  categories: string[];
  isOpenEnded?: boolean;
}): Promise<ButirPertanyaanItem> {
  const res = await fetch(`${API_BASE_URL}/instrumen/butir`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal menambah butir instrumen: HTTP ${res.status}`
    );
  }

  const json: ApiResponse<ButirPertanyaanItem> = await res.json();
  return json.data;
}

export async function updateButir(
  id: string,
  payload: {
    text: string;
    agendaHint?: string;
    categories: string[];
    isOpenEnded?: boolean;
  }
): Promise<ButirPertanyaanItem> {
  const res = await fetch(`${API_BASE_URL}/instrumen/butir/${id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal mengubah butir instrumen: HTTP ${res.status}`
    );
  }

  const json: ApiResponse<ButirPertanyaanItem> = await res.json();
  return json.data;
}

export async function deleteButir(id: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/instrumen/butir/${id}`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal menghapus butir instrumen: HTTP ${res.status}`
    );
  }
}

export async function duplicateInstrumen(payload: {
  sourcePelatihanId: string;
  targetPelatihanId?: string;
  newVersion?: string;
}): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/instrumen/duplikat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal menduplikasi instrumen: HTTP ${res.status}`
    );
  }
}

// ==========================================
// SIK (SISTEM INFORMASI KEPEGAWAIAN) API
// ==========================================

export interface RefSatuanKerjaItem {
  id: string;
  kode: string;
  nama: string;
  singkatan?: string;
  instansi_induk?: string;
  total_unit: number;
}

export interface RefUnitKerjaItem {
  id: string;
  kode: string;
  nama: string;
  satuan_kerja_id: string;
  satuan_kerja_nama: string;
  eselon?: string;
  lokasi?: string;
  alamat?: string;
  total_pegawai: number;
  total_sub_unit_kerja?: number;
}

export interface RefSubUnitKerjaItem {
  id: string;
  kode: string;
  nama: string;
  unit_kerja_id: string;
  unit_kerja_nama: string;
  satuan_kerja_id?: string;
  satuan_kerja_nama?: string;
  deskripsi?: string;
  total_pegawai?: number;
}

export interface SIKSyncInstansiResponse {
  total_satuan_kerja: number;
  total_unit_kerja: number;
  inserted: number;
  updated: number;
  source: string;
  synced_at: string;
  message: string;
  history_id?: string;
}

export interface SIKSyncPegawaiResponse {
  total_pegawai: number;
  total_inserted: number;
  total_updated: number;
  total_unchanged: number;
  total_failed: number;
  source: string;
  synced_at: string;
  message: string;
  history_id?: string;
}

export async function fetchSIKSatuanKerja(query = ""): Promise<RefSatuanKerjaItem[]> {
  const qs = query ? `?q=${encodeURIComponent(query)}` : "";
  const res = await fetch(`${API_BASE_URL}/sik/satuan-kerja${qs}`, {
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
  });
  if (!res.ok) throw new Error(`Gagal memuat satuan kerja: HTTP ${res.status}`);
  const json: ApiResponse<RefSatuanKerjaItem[]> = await res.json();
  return json.data || [];
}

export async function fetchSIKUnitKerja(satkerId = "", query = ""): Promise<RefUnitKerjaItem[]> {
  const params = new URLSearchParams();
  if (satkerId) params.set("satuan_kerja_id", satkerId);
  if (query) params.set("q", query);
  const qs = params.toString() ? `?${params.toString()}` : "";
  const res = await fetch(`${API_BASE_URL}/sik/unit-kerja${qs}`, {
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
  });
  if (!res.ok) throw new Error(`Gagal memuat unit kerja: HTTP ${res.status}`);
  const json: ApiResponse<RefUnitKerjaItem[]> = await res.json();
  return json.data || [];
}

export async function fetchSIKSubUnitKerja(
  satkerId = "",
  unitId = "",
  query = ""
): Promise<RefSubUnitKerjaItem[]> {
  const params = new URLSearchParams();
  if (satkerId) params.set("satuan_kerja_id", satkerId);
  if (unitId) params.set("unit_kerja_id", unitId);
  if (query) params.set("q", query);
  const qs = params.toString() ? `?${params.toString()}` : "";
  const res = await fetch(`${API_BASE_URL}/sik/sub-unit-kerja${qs}`, {
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
  });
  if (!res.ok) throw new Error(`Gagal memuat sub unit kerja: HTTP ${res.status}`);
  const json: ApiResponse<RefSubUnitKerjaItem[]> = await res.json();
  return json.data || [];
}

export async function syncSIKInstansi(triggeredBy = "Administrator"): Promise<SIKSyncInstansiResponse> {
  const res = await fetch(`${API_BASE_URL}/sik/sync/instansi`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
    body: JSON.stringify({ triggered_by: triggeredBy }),
  });
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody.message || `Gagal sinkronisasi instansi SIK: HTTP ${res.status}`);
  }
  const json: ApiResponse<SIKSyncInstansiResponse> = await res.json();
  return json.data;
}

export async function syncSIKPegawai(payload: {
  unit_kerja_ids?: string[];
  unit_kerja_names?: string[];
  triggered_by?: string;
}): Promise<SIKSyncPegawaiResponse> {
  const res = await fetch(`${API_BASE_URL}/sik/sync/pegawai`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody.message || `Gagal sinkronisasi pegawai SIK: HTTP ${res.status}`);
  }
  const json: ApiResponse<SIKSyncPegawaiResponse> = await res.json();
  return json.data;
}

export interface SIKAtasanCandidate {
  nip: string;
  nama: string;
  jabatan: string;
  eselon: string;
  unit_kerja: string;
  sub_unit_kerja?: string;
  is_same_subkantor: boolean;
  display_label: string;
}

export interface SIKAtasanCheckResult {
  pegawai_nip: string;
  pegawai_nama: string;
  unit_kerja: string;
  sub_unit_kerja?: string;
  candidates: SIKAtasanCandidate[];
  source: string;
}

export async function checkAtasanSIK(nip: string): Promise<SIKAtasanCheckResult> {
  const res = await fetch(`${API_BASE_URL}/sik/pegawai/${encodeURIComponent(nip)}/atasan`, {
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
  });
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody.message || `Gagal memeriksa atasan dari SI-K: HTTP ${res.status}`);
  }
  const json: ApiResponse<SIKAtasanCheckResult> = await res.json();
  return json.data;
}

// ==========================================
// PENILAIAN AKTIF & FORM KUESIONER 360 API
// ==========================================

export interface PertanyaanFormItem {
  butirId: string;
  fokusTitle: string;
  code: string;
  text: string;
  agendaHint?: string;
}

export interface PertanyaanTerbukaItem {
  fokusId: string;
  code: string;
  text: string;
}

export interface FormPenilaianResponse {
  penugasanId: string;
  kategori: string;
  kategoriLabel: string;
  alumniNama: string;
  alumniNip: string;
  pelatihanNama: string;
  deadline: string;
  pertanyaanList: PertanyaanFormItem[];
  pertanyaanTerbuka: PertanyaanTerbukaItem[];
}

export interface SubmitJawabanItem {
  butirId: string;
  skor: number;
  catatan?: string;
}

export interface SubmitJawabanTerbukaItem {
  fokusId: string;
  pertanyaanId: string;
  jawaban: string;
  kategoriHambatan?: string;
}

export async function fetchFormPenilaian(
  penugasanId: string
): Promise<FormPenilaianResponse> {
  const res = await fetch(
    `${API_BASE_URL}/penilaian/form/${encodeURIComponent(penugasanId)}`,
    {
      headers: { "Content-Type": "application/json", ...getAuthHeader() },
    }
  );
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal memuat formulir penilaian: HTTP ${res.status}`
    );
  }
  const json: ApiResponse<FormPenilaianResponse> = await res.json();
  return json.data;
}

export async function submitFormPenilaian(payload: {
  penugasanId: string;
  jawaban: SubmitJawabanItem[];
  jawabanTerbuka?: SubmitJawabanTerbukaItem[];
}): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/penilaian/submit`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(
      errorBody.message || `Gagal mengirim penilaian: HTTP ${res.status}`
    );
  }
}


// ==========================================
// SYSTEM SETTINGS & INTEGRATIONS API
// ==========================================

export interface SystemSettingData {
  id?: string;
  appName: string;
  appSubtitle: string;
  instansiNama: string;
  kementerianNama: string;
  supportEmail: string;
  supportPhone: string;
  defaultLikertScale: number;
  minRekanAnonymity: number;
  showIndividualScore: boolean;
  requireKmsBeforeEval: boolean;
  autoEscalationDays: number;
  timezone: string;
  updatedAt?: string;
}

export interface IntegrationConfigItem {
  key: string;
  name: string;
  category: "kepegawaian" | "pembelajaran" | "notifikasi" | string;
  description: string;
  endpointUrl: string;
  authMode: string;
  apiKeyMasked: string;
  enabled: boolean;
  status: "Terhubung" | "Perlu Konfigurasi" | "Nonaktif" | string;
  autoSyncCron: string;
  lastSyncAt?: string;
  lastSyncSummary: string;
  updatedAt?: string;
}

export async function fetchSystemSettings(): Promise<SystemSettingData> {
  const res = await fetch(`${API_BASE_URL}/system/settings`, {
    method: "GET",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
    cache: "no-store",
  });
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody.message || `Gagal memuat pengaturan sistem: HTTP ${res.status}`);
  }
  const json: ApiResponse<SystemSettingData> = await res.json();
  return json.data;
}

export async function updateSystemSettings(
  payload: SystemSettingData
): Promise<SystemSettingData> {
  const res = await fetch(`${API_BASE_URL}/system/settings`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody.message || `Gagal menyimpan pengaturan sistem: HTTP ${res.status}`);
  }
  const json: ApiResponse<SystemSettingData> = await res.json();
  return json.data;
}

export async function fetchIntegrations(): Promise<IntegrationConfigItem[]> {
  const res = await fetch(`${API_BASE_URL}/system/integrations`, {
    method: "GET",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
    cache: "no-store",
  });
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody.message || `Gagal memuat daftar integrasi: HTTP ${res.status}`);
  }
  const json: ApiResponse<IntegrationConfigItem[]> = await res.json();
  return json.data || [];
}

export async function updateIntegrationConfig(
  key: string,
  payload: {
    endpointUrl: string;
    apiKeyMasked: string;
    enabled: boolean;
    autoSyncCron: string;
  }
): Promise<IntegrationConfigItem> {
  const res = await fetch(`${API_BASE_URL}/system/integrations/${encodeURIComponent(key)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody.message || `Gagal menyimpan konfigurasi integrasi: HTTP ${res.status}`);
  }
  const json: ApiResponse<IntegrationConfigItem> = await res.json();
  return json.data;
}

export async function testIntegrationConnection(
  key: string
): Promise<IntegrationConfigItem> {
  const res = await fetch(`${API_BASE_URL}/system/integrations/${encodeURIComponent(key)}/test`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
  });
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody.message || `Gagal menguji koneksi integrasi: HTTP ${res.status}`);
  }
  const json: ApiResponse<IntegrationConfigItem> = await res.json();
  return json.data;
}

export async function changePassword(payload: {
  old_password: string;
  new_password: string;
}): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/auth/change-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody.message || `Gagal mengubah kata sandi: HTTP ${res.status}`);
  }
}


// ==========================================
// SIK LOOKUP & INDIVIDUAL SYNC API
// ==========================================

export interface SIKPegawaiRecordItem {
  nip: string;
  nama: string;
  email: string;
  phone: string;
  jabatan: string;
  jenis_jabatan?: string;
  unit_kerja: string;
  sub_unit_kerja?: string;
  satuan_kerja?: string;
  pangkat?: string;
  golongan?: string;
  eselon?: string;
  status_kepegawaian?: string;
}

export interface SIKPegawaiLookupItem {
  pegawai: SIKPegawaiRecordItem;
  already_exists: boolean;
}

export interface SIKPegawaiLookupResponse {
  items: SIKPegawaiLookupItem[];
  total: number;
  source: string;
  searched_scope: string;
  hint?: string;
}

export interface SIKIndividualSyncResponse {
  total_synced: number;
  total_inserted: number;
  total_updated: number;
  total_unchanged: number;
  total_failed: number;
  source: string;
  synced_at: string;
  message: string;
  history_id?: string;
}

export async function lookupSIKPegawai(payload: {
  nip?: string;
  nama?: string;
  unit_kerja?: string;
}): Promise<SIKPegawaiLookupResponse> {
  const res = await fetch(`${API_BASE_URL}/sik/pegawai/lookup`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody.message || `Gagal mencari pegawai di SI-K: HTTP ${res.status}`);
  }
  const json: ApiResponse<SIKPegawaiLookupResponse> = await res.json();
  return json.data;
}

export async function syncSIKPegawaiIndividual(payload: {
  nip?: string;
  nips?: string[];
  triggered_by?: string;
}): Promise<SIKIndividualSyncResponse> {
  const res = await fetch(`${API_BASE_URL}/sik/pegawai/sync`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody.message || `Gagal menyinkronkan pegawai dari SI-K: HTTP ${res.status}`);
  }
  const json: ApiResponse<SIKIndividualSyncResponse> = await res.json();
  return json.data;
}


// ==========================================
// INSTRUMEN FULL EDIT & DELETE API HELPERS
// ==========================================

export async function updatePelatihan(
  id: string,
  payload: { nama: string; useInstrumenInti?: boolean; deskripsi?: string }
): Promise<JenisPelatihanItem> {
  const res = await fetch(`${API_BASE_URL}/instrumen/pelatihan/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Gagal memperbarui pelatihan: HTTP ${res.status}`);
  }
  const json: ApiResponse<JenisPelatihanItem> = await res.json();
  return json.data;
}

export async function deletePelatihan(id: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/instrumen/pelatihan/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Gagal menghapus pelatihan: HTTP ${res.status}`);
  }
}

export async function updateFokus(
  id: string,
  payload: { title: string; isIsianTerbuka?: boolean; bobot?: number }
): Promise<FokusItem> {
  const res = await fetch(`${API_BASE_URL}/instrumen/fokus/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Gagal memperbarui fokus: HTTP ${res.status}`);
  }
  const json: ApiResponse<FokusItem> = await res.json();
  return json.data;
}

export async function deleteFokus(id: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/instrumen/fokus/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Gagal menghapus fokus: HTTP ${res.status}`);
  }
}

export async function updateSubdimensi(
  id: string,
  payload: { title: string }
): Promise<SubdimensiItem> {
  const res = await fetch(`${API_BASE_URL}/instrumen/subdimensi/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Gagal memperbarui subdimensi: HTTP ${res.status}`);
  }
  const json: ApiResponse<SubdimensiItem> = await res.json();
  return json.data;
}

export async function deleteSubdimensi(id: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/instrumen/subdimensi/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Gagal menghapus subdimensi: HTTP ${res.status}`);
  }
}

export async function updateIndikator(
  id: string,
  payload: { title: string }
): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/instrumen/indikator/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Gagal memperbarui indikator: HTTP ${res.status}`);
  }
}

export async function deleteIndikator(id: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/instrumen/indikator/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Gagal menghapus indikator: HTTP ${res.status}`);
  }
}


// ==========================================
// LAPORAN REKAP & DETAIL INDIVIDU API
// ==========================================

export interface FetchLaporanRekapParams {
  periodeId?: string;
  pelatihan?: string;
  tahun?: string;
  unitKerja?: string;
  search?: string;
}

export async function fetchLaporanRekap(
  params?: FetchLaporanRekapParams
): Promise<any> {
  const searchParams = new URLSearchParams();
  if (params?.periodeId && !params.periodeId.toLowerCase().startsWith("semua")) {
    searchParams.set("periodeId", params.periodeId);
  }
  if (params?.pelatihan && !params.pelatihan.toLowerCase().startsWith("semua")) {
    searchParams.set("pelatihan", params.pelatihan);
  }
  if (params?.tahun && !params.tahun.toLowerCase().startsWith("semua")) {
    searchParams.set("tahun", params.tahun);
  }
  if (params?.unitKerja && !params.unitKerja.toLowerCase().startsWith("semua")) {
    searchParams.set("unitKerja", params.unitKerja);
  }
  if (params?.search && params.search.trim()) {
    searchParams.set("search", params.search.trim());
  }

  const res = await fetch(buildApiUrl("/laporan/rekap", searchParams), {
    method: "GET",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
    cache: "no-store",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      err.message || `Gagal memuat rekap laporan dari database: HTTP ${res.status}`
    );
  }
  const json: ApiResponse<any> = await res.json();
  return json.data;
}

export async function fetchLaporanDetailIndividu(alumniId: string): Promise<any> {
  const id = alumniId || "default";
  const res = await fetch(
    `${API_BASE_URL}/laporan/alumni/${encodeURIComponent(id)}`,
    {
      method: "GET",
      headers: { "Content-Type": "application/json", ...getAuthHeader() },
      cache: "no-store",
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      err.message || `Gagal memuat detail hasil individu: HTTP ${res.status}`
    );
  }
  const json: ApiResponse<any> = await res.json();
  return json.data;
}
