export interface Country {
  code: string
  name: string
  latest_date: string
  latest_video_count: number
  [key: string]: string | number
}

export interface ChannelRef {
  id: string
  title: string | null
  subscribers: number | null
  thumbnail: string | null
  country: string | null
}

export interface GenreRef {
  id: number
  name: string
}

export interface Metrics {
  views: number | null
  likes: number | null
  comments: number | null
  engagement_rate: number | null
  collected_at: string | null
}

export interface TrendingInfo {
  country: string
  date: string
  chart_position: number | null
  country_rank: number
  collection_category_id: number | null
  collection_categories: number[]
  hours: number[]
  observations: number
}

export interface Reach {
  country_count: number
  countries: string[]
}

export interface TrendingVideo {
  video_id: string
  title: string | null
  url: string
  thumbnail: string | null
  duration_seconds: number | null
  published_at: string | null
  channel: ChannelRef
  genre: GenreRef
  metrics: Metrics
  trending: TrendingInfo
  reach: Reach | null
  context: { genre_mean_views: number | null; above_genre_mean: boolean } | null
  latest: { views: number | null; likes: number | null; comments: number | null } | null
}

export interface TrendingMeta {
  country: string
  date: string | null
  source?: string
  observations?: number
  distinct_videos?: number
  hours_available?: number[]
  generation?: number
  generated_at?: string
}

export interface TrendingResponse {
  data: TrendingVideo[]
  meta?: TrendingMeta
}

export interface StatsSummary {
  distinct_videos?: number | null
  observations?: number | null
  distinct_channels?: number | null
  countries?: string[]
  total_views?: number | null
  total_likes?: number | null
  total_comments?: number | null
}

export interface StatsGenre {
  genre_id: number
  genre_name: string
  video_count?: number | null
  avg_views?: number | null
  median_views?: number | null
  total_views?: number | null
  total_likes?: number | null
  total_comments?: number | null
}

export interface StatsResponse {
  data?: {
    summary?: StatsSummary
    genres?: StatsGenre[]
  }
}

export interface TimeseriesPoint {
  date: string
  videos?: number
  observations?: number
  total_views?: number
  total_likes?: number
  total_comments?: number
}

export interface TimeseriesResponse {
  data?: TimeseriesPoint[]
}

export interface LeaderboardChannel {
  channel_id: string
  title: string | null
  video_count: number
  total_views?: number | null
  subscribers?: number | null
}

export interface LeaderboardVideo {
  video_id: string
  title: string | null
  thumbnail: string | null
  channel_title: string | null
  channel_id?: string | null
  // The leaderboard's ranking metric. For `longest_trending`, this is the number
  // of days the video appeared in the chart across the queried window.
  value?: number | null
}

export interface LeaderboardsResponse {
  data?: {
    longest_trending?: LeaderboardVideo[]
    top_channels?: LeaderboardChannel[]
    top_genres?: Array<{ genre_id: number; name: string; video_count: number }>
  }
}

export interface CategoryRow {
  id: number
  name: string
  assignable?: boolean
  charted?: boolean
}

export interface CategoriesResponse {
  data?: CategoryRow[]
}

export type DurationBucket = 'lt3' | '3to5' | '5to20' | 'gt20'

export const DURATION_BUCKETS: Array<{
  id: DurationBucket
  label: string
  min: number
  max: number | null
}> = [
  { id: 'lt3', label: '< 3m', min: 0, max: 180 },
  { id: '3to5', label: '3–5m', min: 180, max: 300 },
  { id: '5to20', label: '5–20m', min: 300, max: 1200 },
  { id: 'gt20', label: '20m+', min: 1200, max: null },
]

export function videoInDurationBucket(v: TrendingVideo, id: DurationBucket): boolean {
  let d = v.duration_seconds ?? 0
  let b = DURATION_BUCKETS.find((x) => x.id === id)
  if (!b) return false
  if (b.max == null) return d >= b.min
  return d >= b.min && d < b.max
}

/**
 * Coarse form-factor filter. The API has no explicit "is this a Short" flag, so
 * we approximate by duration: <3m is a Short, ≥3m is a regular Video. Videos
 * with an unknown duration are excluded from both narrow options (only "all"
 * keeps them).
 */
export type FormatFilter = 'all' | 'shorts' | 'videos'

export const SHORTS_MAX_SECONDS = 180

export function videoMatchesFormat(v: TrendingVideo, format: FormatFilter): boolean {
  if (format === 'all') return true
  let d = v.duration_seconds
  if (d == null) return false
  return format === 'shorts' ? d < SHORTS_MAX_SECONDS : d >= SHORTS_MAX_SECONDS
}

export interface Filter {
  categoryId: number | null
  durations: DurationBucket[]
  format: FormatFilter
}

export interface PanelData {
  trending: TrendingResponse | null
  stats: StatsResponse | null
  timeseries: TimeseriesResponse | null
  leaderboards: LeaderboardsResponse | null
  categories: CategoriesResponse | null
  errors: {
    trending: boolean
    stats: boolean
    timeseries: boolean
    leaderboards: boolean
    categories: boolean
  }
}
