// Terms, privacy policy and refund policy. Open to everyone, signed in or not.
import type { ReactNode } from "react";
import { LEGAL } from "../lib/legal";
import { TRIAL_DAYS } from "../lib/backend";
import { PASS_MONTHS, PRICES, money } from "../lib/pricing";
import { Logo } from "../components/ui";

export type LegalPage = "terms" | "privacy" | "refunds";
const TITLES: Record<LegalPage, string> = { terms: "Terms of use", privacy: "Privacy policy", refunds: "Refund policy" };

const Mail = () => (
  <a className="underline" href={`mailto:${LEGAL.email}`}>
    {LEGAL.email}
  </a>
);

function H({ children }: { children: ReactNode }) {
  return <h2 className="text-lg font-bold text-[var(--tx-14213D)] mt-7 mb-2">{children}</h2>;
}

/** Small row of links to the legal pages, for footers and checkout areas. */
export function LegalLinks({ className = "", dark = false }: { className?: string; dark?: boolean }) {
  const c = dark ? "text-white/70 hover:text-white" : "text-[var(--tx-475569)] hover:text-[var(--tx-14213D)]";
  return (
    <nav aria-label="Legal" className={`flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs ${className}`}>
      <a className={`underline ${c}`} href="#/legal/terms">Terms</a>
      <a className={`underline ${c}`} href="#/legal/privacy">Privacy</a>
      <a className={`underline ${c}`} href="#/legal/refunds">Refunds</a>
      <a className={`underline ${c}`} href={`mailto:${LEGAL.email}`}>Contact</a>
    </nav>
  );
}

/** One line under every Buy button: what the student agrees to and the refund promise. */
export function BuyNote({ className = "" }: { className?: string }) {
  return (
    <p className={`m-0 text-xs text-[var(--tx-64748B)] ${className}`}>
      One-time payment, no subscription. {LEGAL.refundDays}-day money-back guarantee. By buying you agree to the{" "}
      <a className="underline" href="#/legal/terms">Terms</a> and <a className="underline" href="#/legal/refunds">Refund policy</a>.
    </p>
  );
}

function Terms() {
  return (
    <>
      <p>
        Clutch Up! (Exam Rescue, Coursework Command and Student Balance) is run by {LEGAL.sellerName}, {LEGAL.sellerType} based in {LEGAL.country}. By creating an
        account or buying access you agree to these terms. Contact: <Mail />.
      </p>
      <H>What you get</H>
      <p>
        Each tool starts with a free {TRIAL_DAYS}-day trial, no card needed. After that you can buy a {PASS_MONTHS}-month pass for one tool ({money(PRICES.single)}),
        any two tools ({money(PRICES.two)}) or all three ({money(PRICES.all)}). Prices include VAT. A pass is a one-time payment: it is not a subscription and does
        not renew automatically. Access starts as soon as your payment is confirmed and ends after {PASS_MONTHS} months.
      </p>
      <H>Payments</H>
      <p>
        Checkout is handled by Stripe, which acts as the reseller (merchant of record) for these purchases. Stripe takes your payment, charges the right tax and
        emails your receipt. Its own buyer terms apply to the payment itself. We never see or store your card details.
      </p>
      <H>Invite bonus</H>
      <p>
        When a friend joins with your invite link, they get 7 extra free days and you get 7 extra days on your tools, for up to 5 friends. Invites are for real people
        you know: we may remove bonus days that come from fake or duplicate accounts. Bonus days have no cash value.
      </p>
      <H>Your account</H>
      <p>
        Keep your sign-in details to yourself; a pass is for one person. You must give a real email address. If you are under 18, ask a parent or guardian before
        buying. Don't misuse the service: no attempts to break, overload or copy it, and no use that breaks the law.
      </p>
      <H>Plans are guidance, not guarantees</H>
      <p>
        The tools suggest study schedules, priorities, budgets and work-study balances based on what you enter. They are planning aids. They can't guarantee exam
        results, deadlines met or money saved, and they are not financial, medical or professional advice. Check important dates and figures yourself.
      </p>
      <H>Availability and changes</H>
      <p>
        We work to keep Clutch Up! running and your data safe, but the service may sometimes be unavailable. We may improve or change features. If we ever close a
        tool while your pass is still active, you will get a refund for the unused months.
      </p>
      <H>Liability</H>
      <p>
        Nothing in these terms removes your rights as a consumer under the law of {LEGAL.country} and the EU. Beyond those rights, our total liability to you is
        limited to the amount you paid in the last 12 months.
      </p>
      <H>Ending your account</H>
      <p>
        You can stop using Clutch Up! at any time and ask us to delete your account by emailing <Mail />. We may close accounts that break these terms.
      </p>
      <H>Law</H>
      <p>These terms are governed by the law of {LEGAL.country}. If we change them, we will update the date at the top and tell you in the app for major changes.</p>
    </>
  );
}

function Privacy() {
  return (
    <>
      <p>
        This policy explains what Clutch Up! stores about you and why. The data controller is {LEGAL.sellerName}, {LEGAL.country}. Questions or requests: <Mail />.
      </p>
      <H>What we collect</H>
      <ul className="list-disc pl-5 space-y-1">
        <li><b>Account:</b> your email address, and your name and profile picture if you sign in with Google.</li>
        <li><b>Exam Rescue:</b> your subjects, exam dates, topics, confidence ratings, available study time and session history.</li>
        <li><b>Coursework Command:</b> your assignments, deadlines, tasks and progress.</li>
        <li><b>Student Balance:</b> the shifts, pay, income, expenses, budgets and savings goals you enter.</li>
        <li><b>Purchases:</b> which passes you bought and when they end. Stripe gives us a payment reference, never your card details.</li>
        <li><b>Invites:</b> if you joined with a friend's invite link, which account invited you, so both of you get your bonus days.</li>
        <li><b>Emails we sent you:</b> which trial reminder emails you've had, so you never get the same one twice.</li>
        <li><b>Visit statistics:</b> anonymous counts of page visits (such as which page and country), without cookies and without identifying you.</li>
      </ul>
      <p className="mt-2">We don't use advertising or tracking cookies, and we never sell your data.</p>
      <H>Why we use it</H>
      <p>
        Only to run the tools you signed up for: to save your data, build your plans, show which tools you can use and answer you when you contact us. The legal basis
        is our contract with you (providing the service) and, for payment records, our legal duty to keep accounts.
      </p>
      <p className="mt-2">
        During a free trial we may email you once before it ends and once after it ends, to remind you. Every reminder has an unsubscribe link, and you can also
        email <Mail /> to stop them. Sign-in emails are only sent when you ask for them. We use anonymous visit statistics to see which pages are useful and to improve
        the site (our legitimate interest).
      </p>
      <H>Who processes it for us</H>
      <ul className="list-disc pl-5 space-y-1">
        <li><b>Supabase</b>: database and sign-in. Your data is stored in Frankfurt, Germany (EU).</li>
        <li><b>Vercel</b>: hosts the website and counts anonymous visits (Vercel Web Analytics).</li>
        <li><b>Resend</b>: sends our emails (sign-in links and trial reminders).</li>
        <li><b>Stripe</b>: payments, receipts and refunds.</li>
        <li><b>Google</b>: only if you choose "Sign in with Google".</li>
      </ul>
      <p className="mt-2">Some of these companies may handle data outside the EU under the EU's approved safeguards (standard contractual clauses).</p>
      <H>How long we keep it</H>
      <p>
        Your data stays while you have an account. When you ask us to delete your account, we delete your plans and personal data within 30 days. We keep payment
        records for as long as tax law requires.
      </p>
      <H>Your rights</H>
      <p>
        You can ask to see, correct, export or delete your data, or object to how we use it, by emailing <Mail />. We reply within one month. You can also complain to
        the Information and Data Protection Commissioner in Malta (idpc.org.mt). If you are under 13, a parent or guardian must agree before you create an account.
      </p>
      <H>Storage in your browser</H>
      <p>
        The app saves your sign-in session and, in demo mode, your data in your browser's local storage so it works when you come back. This is needed for the app to
        work and isn't used for tracking.
      </p>
    </>
  );
}

function Refunds() {
  return (
    <>
      <p>
        <b>{LEGAL.refundDays}-day money-back guarantee.</b> If Clutch Up! isn't right for you, ask for a refund within {LEGAL.refundDays} days of buying a pass and you
        get your money back in full. No reason needed.
      </p>
      <H>How to ask</H>
      <p>
        Email <Mail /> from the email on your account and say which pass you bought, or reply to your Stripe receipt. Refunds go back to the card or method you paid
        with, usually within 5–10 working days. Access to the refunded tools ends when the refund is made.
      </p>
      <H>After {LEGAL.refundDays} days</H>
      <p>
        Passes aren't refundable after {LEGAL.refundDays} days, except where the law gives you a right to one, or if we close a tool while your pass is active (then
        you get back the unused months).
      </p>
      <H>Try before you buy</H>
      <p>Every tool has a free {TRIAL_DAYS}-day trial with no card needed, so you can check it works for you first.</p>
    </>
  );
}

export function Legal({ page }: { page: string | undefined }) {
  const p: LegalPage = page === "privacy" || page === "refunds" ? page : "terms";
  const back = () => (history.length > 1 ? history.back() : (location.hash = "#/"));
  return (
    <div className="min-h-screen bg-[var(--bg-F8FAFC)]">
      <header className="bg-[var(--bg-14213D)] text-white">
        <div className="max-w-[720px] mx-auto px-5 py-4 flex items-center justify-between gap-3">
          <a href="#/" aria-label="Clutch Up! home">
            <Logo subtitle={false} />
          </a>
          <button className="text-sm underline text-white/80 hover:text-white" onClick={back}>
            Back
          </button>
        </div>
      </header>
      <main className="max-w-[720px] mx-auto px-5 py-8 text-[15px] leading-relaxed text-[var(--tx-1E293B)]">
        <h1 className="text-2xl font-extrabold text-[var(--tx-14213D)]">{TITLES[p]}</h1>
        <p className="text-sm text-[var(--tx-64748B)] mt-1 mb-5">Last updated {LEGAL.updated}</p>
        {p === "terms" ? <Terms /> : p === "privacy" ? <Privacy /> : <Refunds />}
        <LegalLinks className="mt-10" />
      </main>
    </div>
  );
}
