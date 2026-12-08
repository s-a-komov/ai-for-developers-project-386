import { SettingsIcon } from 'lucide-react'
import { Link } from 'react-router'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from '@/components/ui/card'

export function OwnerPage() {
  return (
    <Card className="mx-auto max-w-md text-center">
      <CardHeader>
        <SettingsIcon className="mx-auto size-10 text-muted-foreground" />
        <h1 className="font-heading text-base leading-snug font-medium">
          Кабинет владельца в разработке
        </h1>
        <CardDescription>
          Управление типами встреч и предстоящими встречами появится на
          следующем этапе.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button asChild>
          <Link to="/">На главную</Link>
        </Button>
      </CardContent>
    </Card>
  )
}
