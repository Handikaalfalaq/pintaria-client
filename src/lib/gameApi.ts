// Thin client for the game endpoints — docs/API_CONTRACT.md §5, §6.
import { api } from './api'

export type GameSessionStatus = 'waiting' | 'in_progress' | 'finished'
export type DistributionMethod = 'random' | 'manual'

export type GameSessionResponse = {
  id: string
  token: string
  classGroupId: string
  nameClassGroup: string
  countQuestion: number
  countGroup: number
  distributionMethod: DistributionMethod
  modeDevice: string | null
  status: GameSessionStatus
  isPaused: boolean
  questionActiveSequence: number | null
  createdAt: string
  realtimeToken: string | null
}

export type ParticipantDetail = { id: string; studentId: string; name: string; teamId: string | null; scoreIndividual: number }
export type TeamDetail = { id: string; nameTeam: string; totalScore: number; members: ParticipantDetail[] }
export type GameSessionDetailResponse = { gameSession: GameSessionResponse; teams: TeamDetail[]; participantsWithoutTeam: ParticipantDetail[] }

export type QuestionActiveResponse = {
  sequence: number
  totalQuestion: number
  question: string
  optionAnswer: string[] | null
  questionStartAt: string
  durationSeconds: number
  isPaused: boolean
}

export type ExplanationResponse = { sequence: number; question: string; correctAnswer: string }
export type AnswerResponse = { correct: boolean; pointsEarned: number; currentScoreIndividual: number }

export type RankedTeam = { id: string; nameTeam: string; totalScore: number; ranking: number }
export type RankedIndividual = { studentId: string; name: string; scoreIndividual: number; ranking: number }
export type ResultResponse = { rankingTeam: RankedTeam[]; rankingIndividual: RankedIndividual[]; tiedTeam: boolean }

export type GameSessionCreateRequest = {
  classGroupId: string
  questionSource: 'random' | 'question_set'
  questionSetId?: string | null
  level?: number | null
  operation?: string[] | null
  countQuestion?: number | null
  countGroup: number
  distributionMethod: DistributionMethod
  modeDevice?: string | null
}

export type LeaderboardIndividualEntry = { studentId: string; name: string; totalScore: number; countGameSessionsJoined: number; countWon: number }
export type LeaderboardTeamEntry = { gameSessionId: string; date: string; nameTeam: string; totalScore: number; won: boolean }

export type GameSessionPublicInfo = { gameSessionId: string; nameClassGroup: string; status: GameSessionStatus; modeDevice: string | null }
export type StudentOption = { studentId: string; name: string; alreadyJoined: boolean }
export type JoinResult = { gameSessionParticipantId: string; teamId: string | null; nameTeam: string | null; realtimeToken: string }

export const gameApi = {
  publicInfo: (token: string) => api.get<GameSessionPublicInfo>(`/game-session/${token}`),
  studentList: (token: string) => api.get<StudentOption[]>(`/game-session/${token}/student-list`),
  join: (token: string, studentId: string) => api.post<JoinResult>(`/game-session/${token}/join`, { studentId }),

  createGameSession: (body: GameSessionCreateRequest) => api.post<GameSessionResponse>('/teacher/game-session', body),
  detail: (gameSessionId: string) => api.get<GameSessionDetailResponse>(`/teacher/game-session/${gameSessionId}`),
  startRound: (gameSessionId: string) => api.post<GameSessionResponse>(`/teacher/game-session/${gameSessionId}/start-round`),
  roundNext: (gameSessionId: string) => api.post<GameSessionResponse>(`/teacher/game-session/${gameSessionId}/round-next`),
  finish: (gameSessionId: string) => api.patch<GameSessionResponse>(`/teacher/game-session/${gameSessionId}/finish`),
  pause: (gameSessionId: string) => api.patch<GameSessionResponse>(`/teacher/game-session/${gameSessionId}/pause`),
  resume: (gameSessionId: string) => api.patch<GameSessionResponse>(`/teacher/game-session/${gameSessionId}/resume`),
  assignTeam: (gameSessionId: string, participantId: string, teamId: string) =>
    api.post<void>(`/teacher/game-session/${gameSessionId}/participant/${participantId}/team?teamId=${teamId}`),
  result: (gameSessionId: string) => api.get<ResultResponse>(`/teacher/game-session/${gameSessionId}/result`),
  publicResult: (gameSessionId: string) => api.get<ResultResponse>(`/game-session-result/${gameSessionId}`),
  history: (classGroupId?: string) => api.get<GameSessionResponse[]>(`/teacher/game-session${classGroupId ? `?classGroupId=${classGroupId}` : ''}`),

  questionActive: (token: string) => api.get<QuestionActiveResponse>(`/game-session/${token}/question-active`),
  explanation: (token: string, sequence: number) => api.get<ExplanationResponse>(`/game-session/${token}/explanation?sequence=${sequence}`),
  answer: (token: string, gameSessionParticipantId: string, answer: string) =>
    api.post<AnswerResponse>(`/game-session/${token}/answer`, { gameSessionParticipantId, answer }),
  realtimeToken: (token: string) => api.get<string>(`/game-session/${token}/realtime-token`),

  leaderboardIndividual: (classGroupId: string) =>
    api.get<LeaderboardIndividualEntry[]>(`/teacher/class-group/${classGroupId}/leaderboard?filter=individual`),
  leaderboardTeam: (classGroupId: string) =>
    api.get<LeaderboardTeamEntry[]>(`/teacher/class-group/${classGroupId}/leaderboard?filter=team`),
}
