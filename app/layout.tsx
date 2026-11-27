import type { Metadata, Viewport } from 'next'
import { Radio_Canada } from 'next/font/google'
import type { ReactNode } from 'react'
import { site } from '@/lib/portfolio'
import './globals.css'

const radioCanada = Radio_Canada({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-radio-canada',
  display: 'swap',
})

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: site.title,
  description: site.description,
  icons: { icon: '/favicon.png', apple: '/apple-touch-icon.png' },
  openGraph: {
    title: site.title,
    description: site.description,
    url: site.url,
    type: 'website',
  },
}

export const viewport: Viewport = {
  themeColor: '#ffffff',
  colorScheme: 'light',
}

type RootLayoutProps = { children: ReactNode }

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en" className={radioCanada.variable}>
      <body>{children}</body>
    </html>
  )
}
