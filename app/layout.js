export const metadata = {
  title: 'NavtronPlay — Worlds Awaken',
  description: 'Explore the NavtronPlay game library and launch multiplayer games in your browser.',
}
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#080d12' }
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body style={{ margin: 0 }}>{children}</body>
    </html>
  )
}
