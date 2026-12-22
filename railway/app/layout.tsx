import './globals.css';
import SiteNav from './site-nav';
import {LanguageProvider} from './language-provider';

export const metadata = {
  title: 'Proxic — Do more with your time',
  description: 'Assign daily chores to Proxic. Organize bill payments, appointments and daily tasks with approval safeguards.',
};

export default function Layout({children}:{children:React.ReactNode}) {
  return (
    <html lang="en">
      <body>
        <LanguageProvider>
          <SiteNav />
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}
