import { AsyncContent } from '@/components/async-content'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useAsyncData } from '@/hooks/use-async-data'
import { getOwnerMeetings, type OwnerMeeting } from '@/lib/api'
import {
  formatMoscowDate,
  formatMoscowDateKey,
  formatMoscowTime,
} from '@/lib/format'

/** Московские дата и интервал времени, например `11 декабря, 12:00–12:30`. */
function formatMeetingTime(meeting: OwnerMeeting): string {
  return `${formatMoscowDate(formatMoscowDateKey(meeting.start))}, ${formatMoscowTime(meeting.start)}–${formatMoscowTime(meeting.end)}`
}

export function OwnerMeetings() {
  const meetings = useAsyncData(getOwnerMeetings)

  return (
    <AsyncContent
      resource={meetings}
      errorMessage="Не удалось загрузить встречи."
      isEmpty={(items) => items.length === 0}
      empty={
        <p className="py-10 text-center text-muted-foreground">
          Предстоящих встреч нет.
        </p>
      }
    >
      {(items) => (
        <div className="space-y-4">
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Тип встречи</TableHead>
                  <TableHead>Когда</TableHead>
                  <TableHead>Гость</TableHead>
                  <TableHead>Телефон</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((meeting) => (
                  <TableRow key={meeting.id}>
                    <TableCell className="font-medium">
                      {meeting.meetingTypeName}
                    </TableCell>
                    <TableCell>{formatMeetingTime(meeting)}</TableCell>
                    <TableCell>{meeting.guestName}</TableCell>
                    <TableCell>{meeting.phone}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <ul
            data-testid="owner-meeting-cards"
            className="grid gap-3 md:hidden"
          >
            {items.map((meeting) => (
              <li key={meeting.id}>
                <Card>
                  <CardHeader>
                    <h3 className="font-heading text-base leading-snug font-medium">
                      {meeting.meetingTypeName}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      {formatMeetingTime(meeting)}
                    </p>
                  </CardHeader>
                  <CardContent>
                    <dl className="space-y-1 text-sm">
                      <div className="flex gap-2">
                        <dt className="text-muted-foreground">Гость</dt>
                        <dd>{meeting.guestName}</dd>
                      </div>
                      <div className="flex gap-2">
                        <dt className="text-muted-foreground">Телефон</dt>
                        <dd>{meeting.phone}</dd>
                      </div>
                    </dl>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        </div>
      )}
    </AsyncContent>
  )
}
