import './globals.css';
import Link from 'next/link';
import Image from 'next/image';
import proxicMark from './proxic-mark.webp';

export const metadata = {
  title: 'Proxic — Do more with your time',
  description: 'Assign daily chores to Proxic. Organize bill payments, appointments and daily tasks with approval safeguards.',
};

export default function Layout({children}:{children:React.ReactNode}) {
  return (
    <html lang="en">
      <body>
        <nav className="site-nav" aria-label="Main navigation">
          <Link href="/" className="site-brand" aria-label="Proxic home">
            <Image className="site-brand-mark" src={proxicMark} width={46} height={46} alt="" priority unoptimized />
            <span>PROXIC</span>
          </Link>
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
