import type { MeetingType } from './api/generated'

export const durationOptions: readonly MeetingType['durationMinutes'][] = [15, 30, 60]

// Unicode White_Space соответствует strings.TrimSpace на сервере (включая U+0085).
export const trimMeetingText = (text: string) => text.replace(/^\p{White_Space}+|\p{White_Space}+$/gu, '')

export function usableMeetingType(item: MeetingType | null | undefined) {
  return item != null && typeof item.id === 'string' && item.id.length > 0 &&
    typeof item.title === 'string' && trimMeetingText(item.title).length > 0 &&
    typeof item.description === 'string' && trimMeetingText(item.description).length > 0 &&
    durationOptions.includes(item.durationMinutes)
}

export function isJson(response: Response | undefined) {
  return response?.headers.get('content-type')?.split(';')[0].trim().toLowerCase() === 'application/json'
}
