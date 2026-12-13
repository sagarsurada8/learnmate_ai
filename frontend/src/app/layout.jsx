import './globals.css'
import { LearningProvider } from './providers/LearningProvider'
import AppLayout from '../components/layout/AppLayout'

export const metadata = {
  title: 'LearnMate AI — Your personal AI study tutor',
  description: 'Learn from your own study materials with grounded AI tutoring and practice.',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <LearningProvider>
          <AppLayout>{children}</AppLayout>
        </LearningProvider>
      </body>
    </html>
  )
}
