// Klien Supabase Realtime — lihat docs/TECH_SPEC.md §6 dan
// docs/DATABASE_SCHEMA.md §8, docs/supabase/migrations/0017_rls_extended.sql.
//
// Prinsip: Spring Boot menulis lewat REST API, Supabase Postgres Changes
// menyiarkan perubahan baris ke klien yang subscribe. Siswa tidak login
// lewat Supabase Auth (PRD §17.3), jadi backend menerbitkan JWT pendek
// berklaim `sesi_id` (bukan anon key polos) — dipakai di sini lewat opsi
// `accessToken` supaya RLS bisa membatasi Postgres Changes hanya ke baris
// milik sesi yang sedang diikuti device ini.
//
// Presence dipakai untuk notifikasi disconnect/reconnect (PRD §5.5): HP
// siswa "track" dirinya sendiri di channel sesi, host subscribe ke event
// join/leave presence itu untuk menampilkan toast "⚠️ X terputus" / "🟢 X
// kembali" — lihat docs/pintaria-game-experience.html state H5.

import { createClient, type RealtimePostgresChangesPayload, type RealtimeChannel } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

let currentRealtimeToken: string | null = null

export function setRealtimeToken(token: string | null) {
  currentRealtimeToken = token
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  accessToken: async () => currentRealtimeToken ?? supabaseAnonKey,
})

const GAMEPLAY_TABLES = ['sesi_game', 'sesi_team', 'sesi_peserta'] as const
type GameplayTable = (typeof GAMEPLAY_TABLES)[number]

export type PresenceInfo = { sesiPesertaId: string; nama: string }
export type ChannelStatus = 'SUBSCRIBED' | 'CLOSED' | 'CHANNEL_ERROR' | 'TIMED_OUT'

type SubscribeOptions = {
  onChange?: (table: GameplayTable, payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => void
  onStatus?: (status: ChannelStatus) => void
  /** Diisi kalau device ini (HP siswa) mau "track" dirinya sendiri untuk presence. */
  trackSelf?: PresenceInfo
  onPresenceSync?: (peserta: PresenceInfo[]) => void
  onPresenceJoin?: (peserta: PresenceInfo) => void
  onPresenceLeave?: (peserta: PresenceInfo) => void
}

/**
 * Subscribe ke perubahan baris untuk satu `sesi_id`, di tabel-tabel
 * gameplay generik (docs/DATABASE_SCHEMA.md §3, §8). Dipakai baik oleh
 * device host maupun HP siswa (PRD §6A.6) — semua klien membaca state yang
 * sama dari database, tidak ada yang menghitung skor sendiri.
 *
 * Reconnect (PRD §5.5) = panggil ulang fungsi ini + fetch state terkini
 * lewat REST API; tidak ada mekanisme "replay event" khusus.
 */
export function subscribeSesiRealtime(sesiId: string, realtimeToken: string, options: SubscribeOptions) {
  setRealtimeToken(realtimeToken)
  const channel: RealtimeChannel = supabase.channel(`sesi:${sesiId}`, {
    config: { presence: { key: options.trackSelf?.sesiPesertaId ?? crypto.randomUUID() } },
  })

  if (options.onChange) {
    for (const table of GAMEPLAY_TABLES) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table, filter: table === 'sesi_game' ? `id=eq.${sesiId}` : `sesi_id=eq.${sesiId}` },
        (payload) => options.onChange!(table, payload),
      )
    }
  }

  if (options.onPresenceSync || options.onPresenceJoin || options.onPresenceLeave) {
    channel
      .on('presence', { event: 'sync' }, () => {
        if (!options.onPresenceSync) return
        const state = channel.presenceState<PresenceInfo>()
        const all = Object.values(state).flat()
        options.onPresenceSync(all)
      })
      .on('presence', { event: 'join' }, ({ newPresences }) => {
        options.onPresenceJoin?.(newPresences[0] as unknown as PresenceInfo)
      })
      .on('presence', { event: 'leave' }, ({ leftPresences }) => {
        options.onPresenceLeave?.(leftPresences[0] as unknown as PresenceInfo)
      })
  }

  channel.subscribe(async (status) => {
    options.onStatus?.(status as ChannelStatus)
    if (status === 'SUBSCRIBED' && options.trackSelf) {
      await channel.track(options.trackSelf)
    }
  })

  return () => {
    supabase.removeChannel(channel)
  }
}
