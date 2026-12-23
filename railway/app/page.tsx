'use client';
import {useLanguage} from "./language-provider";
import Link from 'next/link';

const services = [
  { title: 'Pay Bills', description: 'Keep track of bills and prepare payment requests for your review and approval.' },
  { title: 'Set Appointments', description: 'Delegate scheduling requests and prepare appointments for confirmation.' },
  { title: 'Assign Daily Tasks', description: 'Organize reminders, errands, deadlines and everyday chores.' },
];

export default function Home() {
 const {tr}=useLanguage();
  return (
    <main className="landing">
      <section className="landing-hero" aria-labelledby="landing-title">
        <h1 id="landing-title">{tr("Do more with your time.")}</h1>
        <p className="landing-subtitle">{tr("Assign daily chores to Proxic.")}</p>
        <p className="landing-description">{tr("Let Proxic help you organize bills, appointments and daily tasks, so you can focus on what matters most. ")}</p>
        <div className="landing-actions">
          <Link href="/assistant" className="home-cta">{tr("Type or speak a chore")}</Link>
          <Link href="/proxies" className="landing-secondary">{tr("Try proxy preview")}</Link>
        </div>
      </section>
      <section className="landing-services" aria-label={tr("Proxic functions")}>
        {services.map(service => (
          <article className="landing-card" key={service.title}>
            <h2>{tr(service.title)}</h2>
            <p>{tr(service.description)}</p>
          </article>
        ))}
      </section>
      <p className="landing-note">
        <strong>{tr("You stay in control.")}</strong>{tr(" Proxic currently prepares proposed actions for your approval. Payments and appointment bookings are not executed yet. ")}</p>
    </main>
  );
}
