export type MeetingType = {
  id: string
  title: string
  description: string
  durationMinutes: number
}

export type Booking = {
  id: string
  meetingTypeId: string
  startsAt: string
  guestName: string
  guestEmail: string
}
