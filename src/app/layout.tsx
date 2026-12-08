// public: the root shell; renders no data
import './globals.css';

export const metadata = { title: { default: 'uptake', template: '%s · uptake' } };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
