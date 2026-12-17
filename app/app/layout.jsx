import '../style.css'

export const metadata = {
  title: '高雄漫步 · 中央公園',
  icons: { icon: 'data:,' },
}

export default function RootLayout({ children }) {
  return (
    <html lang="zh-Hant">
      <body>{children}</body>
    </html>
  )
}
