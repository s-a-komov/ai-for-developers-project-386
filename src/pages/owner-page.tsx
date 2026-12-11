import { AsyncContent } from '@/components/async-content'
import { CreateMeetingTypeForm } from '@/components/owner/create-meeting-type-form'
import { useOwner } from '@/components/owner/owner-context'
import { OwnerMeetings } from '@/components/owner/owner-meetings'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from '@/components/ui/card'
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs'
import { useAsyncData } from '@/hooks/use-async-data'
import { getMeetingTypes } from '@/lib/api'
import { formatDuration } from '@/lib/format'

export function OwnerPage() {
  const owner = useOwner()
  const meetingTypes = useAsyncData(getMeetingTypes)

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
          Кабинет владельца
        </h1>
        {owner.state.status === 'success' ? (
          <p className="text-muted-foreground">{owner.state.data.name}</p>
        ) : null}
        {owner.state.status === 'error' ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-muted-foreground">
              Не удалось загрузить профиль владельца.
            </p>
            <Button variant="outline" size="sm" onClick={owner.retry}>
              Повторить
            </Button>
          </div>
        ) : null}
      </header>

      <Tabs defaultValue="types" className="space-y-4">
        <TabsList>
          <TabsTrigger value="types">Типы встреч</TabsTrigger>
          <TabsTrigger value="meetings">Предстоящие встречи</TabsTrigger>
        </TabsList>

        <TabsContent value="types" className="space-y-4">
          <Card>
            <CardHeader>
              <h2 className="font-heading text-2xl font-semibold tracking-tight">
                Новый тип встречи
              </h2>
            </CardHeader>
            <CardContent>
              <CreateMeetingTypeForm
                onCreated={() => {
                  meetingTypes.retry()
                }}
              />
            </CardContent>
          </Card>

          <h2 className="font-heading text-2xl font-semibold tracking-tight">
            Все типы
          </h2>

          <AsyncContent
            resource={meetingTypes}
            errorMessage="Не удалось загрузить типы встреч."
            isEmpty={(types) => types.length === 0}
            empty={
              <p className="py-10 text-center text-muted-foreground">
                Типов встреч пока нет. Создайте первый.
              </p>
            }
          >
            {(types) => (
              <ul className="grid gap-3 sm:grid-cols-2">
                {types.map((meetingType) => (
                  <li key={meetingType.id}>
                    <Card>
                      <CardHeader>
                        <h3 className="font-heading text-base leading-snug font-medium">
                          {meetingType.name}
                        </h3>
                        <CardDescription>
                          {meetingType.description}
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <Badge variant="secondary">
                          {formatDuration(meetingType.durationMinutes)}
                        </Badge>
                      </CardContent>
                    </Card>
                  </li>
                ))}
              </ul>
            )}
          </AsyncContent>
        </TabsContent>

        <TabsContent value="meetings">
          <OwnerMeetings />
        </TabsContent>
      </Tabs>
    </div>
  )
}
