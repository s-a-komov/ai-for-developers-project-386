import { AlertCircleIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from '@/components/ui/card'

export function LoadingState() {
  return (
    <p role="status" className="py-10 text-center text-muted-foreground">
      Загрузка…
    </p>
  )
}

export function ApiErrorState({
  message,
  onRetry,
}: {
  message: string
  onRetry: () => void
}) {
  return (
    <Card className="mx-auto max-w-md text-center">
      <CardHeader>
        <AlertCircleIcon className="mx-auto size-10 text-muted-foreground" />
        <CardDescription>{message}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button onClick={onRetry}>Повторить</Button>
      </CardContent>
    </Card>
  )
}
