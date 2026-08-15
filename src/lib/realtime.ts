// Supabase Realtime client — see docs/TECH_SPEC.md §6 and
// docs/DATABASE_SCHEMA.md §8, backend/src/main/resources/db/migration.
//
// Principle: Spring Boot writes via the REST API, Supabase Postgres Changes
// broadcasts row changes to subscribed clients. Students don't log in via
// Supabase Auth (PRD §17.3), so the backend issues a short-lived JWT carrying
// a `game_session_id` claim (not the plain anon key) — used here via the
// `accessToken` option so RLS can restrict Postgres Changes to only the rows
// belonging to the game session this device is currently following.
//
// Presence is used for disconnect/reconnect notifications (PRD §5.5): the
// student's phone "tracks" itself on the game session channel, the host
// subscribes to that channel's join/leave presence events to show a toast
// "⚠️ X disconnected" / "🟢 X back" — see docs/pintaria-game-experience.html state H5.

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

const GAMEPLAY_TABLES = ['game_session', 'game_session_team', 'game_session_participant'] as const
type GameplayTable = (typeof GAMEPLAY_TABLES)[number]

export type PresenceInfo = { gameSessionParticipantId: string; name: string }
export type ChannelStatus = 'SUBSCRIBED' | 'CLOSED' | 'CHANNEL_ERROR' | 'TIMED_OUT'

type SubscribeOptions = {
  onChange?: (table: GameplayTable, payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => void
  onStatus?: (status: ChannelStatus) => void
  /** Set when this device (a student's phone) wants to "track" itself for presence. */
  trackSelf?: PresenceInfo
  onPresenceSync?: (participants: PresenceInfo[]) => void
  onPresenceJoin?: (participant: PresenceInfo) => void
  onPresenceLeave?: (participant: PresenceInfo) => void
}

/**
 * Subscribes to row changes for a single `game_session_id`, across the
 * generic gameplay tables (docs/DATABASE_SCHEMA.md §3, §8). Used by both the
 * host device and student phones (PRD §6A.6) — every client reads the same
 * state from the database, none of them compute scores themselves.
 *
 * Reconnect (PRD §5.5) = call this function again + fetch the current state
 * via the REST API; there's no dedicated "replay events" mechanism.
 */
export function subscribeGameSessionRealtime(gameSessionId: string, realtimeToken: string, options: SubscribeOptions) {
  setRealtimeToken(realtimeToken)
  const channel: RealtimeChannel = supabase.channel(`game-session:${gameSessionId}`, {
    config: { presence: { key: options.trackSelf?.gameSessionParticipantId ?? crypto.randomUUID() } },
  })

  if (options.onChange) {
    for (const table of GAMEPLAY_TABLES) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table, filter: table === 'game_session' ? `id=eq.${gameSessionId}` : `game_session_id=eq.${gameSessionId}` },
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
