import { useState } from 'react'

import { ApiErrorState, LoadingState } from '@/components/api-state'
import { CreateMeetingTypeForm } from '@/components/owner/create-meeting-type-form'
import { Badge } from '@/components/ui/badge'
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
import { getMeetingTypes, getOwner, type MeetingType } from '@/lib/api'
import { formatDuration } from '@/lib/format'

export function OwnerPage() {
  const owner = useAsyncData(getOwner)
  const meetingTypes = useAsyncData(getMeetingTypes)
  const [createdTypes, setCreatedTypes] = useState<MeetingType[]>([])

  const loadedTypes =
    meetingTypes.state.status === 'success' ? meetingTypes.state.data : []
  const typesById = new Map<string, MeetingType>()

  for (const meetingType of loadedTypes) {
    typesById.set(meetingType.id, meetingType)
  }

  for (const meetingType of createdTypes) {
    typesById.set(meetingType.id, meetingType)
  }

  const allTypes = [...typesById.values()].sort(
    (left, right) => left.durationMinutes - right.durationMinutes,
  )

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
          Кабинет владельца
        </h1>
        {owner.state.status === 'success' ? (
          <p className="text-muted-foreground">{owner.state.data.name}</p>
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
                onCreated={(meetingType) =>
                  setCreatedTypes((current) => [...current, meetingType])
                }
              />
            </CardContent>
          </Card>

          <h2 className="font-heading text-2xl font-semibold tracking-tight">
            Все типы
          </h2>

          {meetingTypes.state.status === 'loading' &&
          allTypes.length === 0 ? (
            <LoadingState />
          ) : null}

          {meetingTypes.state.status === 'error' ? (
            <ApiErrorState
              message="Не удалось загрузить типы встреч."
              onRetry={meetingTypes.retry}
            />
          ) : null}

          {meetingTypes.state.status === 'success' &&
          allTypes.length === 0 ? (
            <p className="py-10 text-center text-muted-foreground">
              Типов встреч пока нет. Создайте первый.
            </p>
          ) : null}

          {allTypes.length > 0 ? (
            <ul className="grid gap-3 sm:grid-cols-2">
              {allTypes.map((meetingType) => (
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
          ) : null}
        </TabsContent>

        <TabsContent value="meetings">
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              Предстоящие встречи появятся на следующем этапе.
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
