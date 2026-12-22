import Link from "next/link";
import LegalPage, { Contact, operatorName } from "@/components/LegalPage";
import { AD_PRODUCTS, AGREEMENT_VERSION, OFFER_CLAIM_CENTS, money, priceLabel } from "@/lib/adProducts";

export const metadata = { title: "Advertiser agreement · Lively" };

/** The agreement a business accepts before buying a Sponsored spot, Pro, an event boost or first-timer offers. */
export default function Page() {
  return (
    <LegalPage title="Advertiser agreement">
      <p>
        This agreement is between your business ("you") and {operatorName()} ("Lively", "we"). It applies when you buy anything on Lively to promote your business:
        a Sponsored spot, Lively Pro, an event boost, or first-timer offers. You accept it by ticking the box when you order. Our{" "}
        <Link href="/terms">Terms of Use</Link> also apply to your account. Version {AGREEMENT_VERSION}.
      </p>

      <h2>1. What you can buy</h2>
      <ul>
        {Object.values(AD_PRODUCTS).map((p) => <li key={p.id}><b>{p.name}</b> ({priceLabel(p)}): {p.blurb}</li>)}
        <li><b>First-timer offers</b> ({money(OFFER_CLAIM_CENTS)} per claim): members claim your offer for a code they show you. You must honour every code you see from a claim, while the offer is live.</li>
      </ul>
      <p>Prices are in Canadian dollars. Sales tax is added where it applies. The price you see when you order is the price you pay for that order.</p>

      <h2>2. How ads look on Lively</h2>
      <ul>
        <li>Every paid spot is labelled <b>Sponsored</b>, in plain words, next to the ad. We never present paid content as our own pick or as a member's recommendation.</li>
        <li>We show Sponsored cards only to signed-in people whose interests match, at most about one card in ten. We do not promise a number of views, taps, visits or sales.</li>
        <li>We match by interests people chose or showed in the app. We never give you anyone's name, contact details or activity. Your stats are totals only.</li>
      </ul>

      <h2>3. Your promises</h2>
      <ul>
        <li>What your ad, listing, deal or event says is true and not misleading, including prices, dates, what is included and any conditions. You will honour the deals and offers you post.</li>
        <li>You have the right to use every photo, video, name and logo in your ad.</li>
        <li>Your business, ad and offer follow the law, including the Competition Act, consumer protection law, privacy law, and any licence your business needs.</li>
        <li>Ads for alcohol or cannabis must follow the rules for those products and must be for people of legal age (19 or older in Ontario). We may decline them.</li>
        <li>No ads for gambling, weapons, tobacco or vaping, adult content, payday loans, crypto investments, or health claims that aren't proven. No ads that target or exclude people because of a protected ground under human rights law.</li>
      </ul>

      <h2>4. We check every ad</h2>
      <p>
        A person at Lively checks every order before it goes live, usually within a day. We may ask you to change an ad, or decline it. If we decline a paid order, we refund it in full.
        We may remove a live ad at any time if it breaks this agreement, a member reports a real problem with it, or the law requires it.
      </p>

      <h2>5. Billing, cancelling and refunds</h2>
      <ul>
        <li>Monthly products (Sponsored spot, Pro) renew each month on the day you first paid, until you cancel. Cancel any time from "Receipts and billing" on your business dashboard. Your ad stops at the end of the month you paid for.</li>
        <li>An event boost is a one-time payment and runs until the event day.</li>
        <li>First-timer offers are billed after each month for the claims made that month.</li>
        <li>Card payments are handled by Stripe. We never see or store your full card number.</li>
        <li>If we remove your ad for a reason that isn't your fault, we refund the unused part of that month or boost. If we remove it because it broke this agreement, we don't refund it.</li>
      </ul>

      <h2>6. Responsibility</h2>
      <ul>
        <li>You are responsible for your ad, your business, and the products, services and offers you provide. If someone makes a claim against Lively because of your ad or your offer (for example that it was false, or used someone's photo without permission), you will cover the reasonable costs of that claim.</li>
        <li>Lively is provided as it is during the pilot. Apart from what this agreement says, we make no promise about results. Our total liability to you under this agreement is limited to what you paid us in the three months before the claim. Nothing here limits rights that the law says can't be limited.</li>
      </ul>

      <h2>7. Changes and ending</h2>
      <p>
        We may change this agreement or our prices for future orders and renewals. We will tell you by email at least 30 days before a change affects something you already pay for, and you can cancel before it does.
        Either of us can end this agreement at any time; section 5 says what happens to payments.
      </p>

      <h2>8. Law and disputes</h2>
      <p>
        This agreement is governed by the laws of Ontario and the federal laws of Canada that apply there. If we disagree, let's first try to sort it out by talking. If we can't, either of us can go to
        the courts of Ontario, including Small Claims Court. There is no forced arbitration.
      </p>

      <h2>9. Contact and complaints</h2>
      <p>
        Questions about an ad or a bill: <Contact />. If you think an ad on Lively is misleading or uses your content without permission, tell us through the{" "}
        <Link href="/contact">contact and complaints form</Link>.
      </p>
    </LegalPage>
  );
}
