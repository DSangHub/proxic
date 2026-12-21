import './globals.css';
import Link from 'next/link';

export const metadata = {
  title: 'Proxic — Do more with your time',
  description: 'Assign daily chores to Proxic. Organize bill payments, appointments and daily tasks with approval safeguards.',
};

export default function Layout({children}:{children:React.ReactNode}) {
  return (
    <html lang="en">
      <body>
        <nav className="site-nav" aria-label="Main navigation">
          <Link href="/" className="site-brand" aria-label="Proxic home">PROXIC</Link>
          <div className="site-nav-links">
            <Link href="/">Home</Link>
            <Link href="/dashboard">Dashboard</Link>
            <Link href="/assistant">AI Assistant</Link>
            <Link href="/calendar">Calendar</Link>
            <Link href="/proxies">Proxies</Link>
            <Link href="/approvals">Approvals</Link>
          </div>
        </nav>
        {children}
      </body>
    </html>
  );
}
