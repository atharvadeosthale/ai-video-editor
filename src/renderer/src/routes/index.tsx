import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/')({
  component: HomePage
})

function HomePage() {
  return (
    <div className="h-full w-full flex items-center justify-center">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-[--color-text-primary] mb-4">
          AI Video Editor
        </h1>
        <p className="text-[--color-text-secondary] mb-8">
          Load a video to get started
        </p>
        <button
          className="px-6 py-3 bg-[--color-accent] hover:bg-[--color-accent-hover] text-white font-medium rounded-lg transition-colors"
          onClick={() => {
            // Will be implemented with IPC
            console.log('Open video file')
          }}
        >
          Open Video
        </button>
      </div>
    </div>
  )
}
