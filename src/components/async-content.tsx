import type { ReactNode } from 'react'

import { ApiErrorState, LoadingState } from '@/components/api-state'
import type { AsyncResource } from '@/hooks/use-async-data'

interface AsyncContentProps<T> {
  resource: AsyncResource<T>
  /** Текст ошибки загрузки; рядом рендерится «Повторить». */
  errorMessage: string
  /** Признак пустого результата; вместо детей рендерится `empty`. */
  isEmpty?: (data: T) => boolean
  empty?: ReactNode
  children: (data: T) => ReactNode
}

/**
 * Единое отображение состояний загрузки, ошибки и успеха для ресурса
 * `useAsyncData`: загрузка, карточка ошибки с «Повторить», пустое состояние
 * или содержимое.
 */
export function AsyncContent<T>({
  resource,
  errorMessage,
  isEmpty,
  empty,
  children,
}: AsyncContentProps<T>) {
  const { state, retry } = resource

  if (state.status === 'loading') {
    return <LoadingState />
  }

  if (state.status === 'error') {
    return <ApiErrorState message={errorMessage} onRetry={retry} />
  }

  if (isEmpty?.(state.data)) {
    return <>{empty}</>
  }

  return <>{children(state.data)}</>
}
