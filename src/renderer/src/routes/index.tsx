import { createFileRoute } from '@tanstack/react-router'
import { EditorLayout } from '@renderer/components/layout/EditorLayout'

export const Route = createFileRoute('/')({
  component: HomePage
})

function HomePage() {
  return <EditorLayout />
}
