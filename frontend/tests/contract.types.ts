// Compile-time examples of the generated SDK contract; no requests are sent.
import type { CreateAppointmentData, CreateMeetingTypeData } from '../src/api/generated'

declare function createType(body: CreateMeetingTypeData['body']): void
declare function book(body: CreateAppointmentData['body']): void

const type = { title: 'Встреча', description: 'Обсуждение', durationMinutes: 30 } as const
const booking = { meetingTypeId: 'm', date: '2026-12-14', start: '10:00', guestName: 'Аня', guestEmail: 'a@example.org' }
createType(type)
book(booking)
// @ts-expect-error The server assigns the meeting type ID.
createType({ ...type, id: 'my-id' })
// @ts-expect-error The server computes the end of the appointment.
book({ ...booking, end: '10:30' })
