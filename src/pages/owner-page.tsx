import { CalendarPlusIcon, CalendarX2Icon, ClockIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { MEETING_TYPES } from '@/data/mock'

export function OwnerPage() {
  const [isDialogOpen, setIsDialogOpen] = useState(false)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            Кабинет владельца
          </h1>
          <p className="text-muted-foreground">
            Управляйте типами встреч и смотрите предстоящие звонки.
          </p>
        </div>

        <Button type="button" onClick={() => setIsDialogOpen(true)}>
          <CalendarPlusIcon className="size-4" />
          Новый тип
        </Button>
      </div>

      <Tabs defaultValue="types" className="space-y-4">
        <TabsList>
          <TabsTrigger value="types">Типы встреч</TabsTrigger>
          <TabsTrigger value="bookings">Предстоящие встречи</TabsTrigger>
        </TabsList>

        <TabsContent value="types">
          <Card>
            <CardHeader>
              <CardTitle>Типы встреч</CardTitle>
              <CardDescription>
                Название, описание и длительность определяют слоты в календаре.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Название</TableHead>
                    <TableHead>Описание</TableHead>
                    <TableHead className="w-32">Длительность</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {MEETING_TYPES.map((meetingType) => (
                    <TableRow key={meetingType.id}>
                      <TableCell className="font-medium">
                        {meetingType.title}
                      </TableCell>
                      <TableCell className="max-w-md text-muted-foreground">
                        {meetingType.description}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="gap-1">
                          <ClockIcon className="size-3" />
                          {meetingType.durationMinutes} мин
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bookings">
          <Card>
            <CardHeader>
              <CardTitle>Предстоящие встречи</CardTitle>
              <CardDescription>
                Здесь появятся записи гостей после подключения API.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col items-center gap-2 py-10 text-center">
                <CalendarX2Icon className="size-10 text-muted-foreground" />
                <p className="font-medium">Пока никто не записался</p>
                <p className="max-w-sm text-sm text-muted-foreground">
                  Каркас использует данные из памяти. Подключите серверную часть,
                  чтобы видеть реальные бронирования.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              setIsDialogOpen(false)
              toast.info('Каркас готов', {
                description: 'Сохранение типов встреч появится на следующем шаге.',
              })
            }}
          >
            <DialogHeader>
              <DialogTitle>Новый тип встречи</DialogTitle>
              <DialogDescription>
                Поля формы готовы — останется подключить отправку на сервер.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2">
              <Label htmlFor="meeting-title">Название</Label>
              <Input id="meeting-title" placeholder="Например, знакомство" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="meeting-description">Описание</Label>
              <Textarea
                id="meeting-description"
                placeholder="О чём поговорим на встрече"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="meeting-duration">Длительность</Label>
              <Select defaultValue="30">
                <SelectTrigger id="meeting-duration" className="w-full">
                  <SelectValue placeholder="Выберите длительность" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="30">30 минут</SelectItem>
                  <SelectItem value="60">60 минут</SelectItem>
                  <SelectItem value="90">90 минут</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDialogOpen(false)}
              >
                Отмена
              </Button>
              <Button type="submit">Сохранить</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
