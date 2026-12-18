import '@fontsource/knewave/latin-400.css'
import '@fontsource/anton/latin-400.css'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-800.css'
import '@fontsource/barlow-condensed/latin-700.css'
import './style.css'
import './match.css'
export const metadata = {
  title: 'PITTHU – Gully Wars',
  description: 'Knock down seven stones, dodge the ball and rebuild the tower with friends.',
}
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#111d32' }
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
