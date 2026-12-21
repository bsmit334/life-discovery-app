import Link from "next/link";
import LegalPage, { Contact, operatorName } from "@/components/LegalPage";

export const metadata = { title: "Terms of Use · Lively" };

export default function Page() {
  return (
    <LegalPage title="Terms of Use">
      <p>
        These terms are the agreement between you and {operatorName()} ("Lively", "we") for using the Lively app and website. By creating an account you agree to
        them and to our <Link href="/privacy">Privacy Policy</Link>.
      </p>

      <h2>1. Who can use Lively</h2>
      <p>You must be 18 or older and able to agree to these terms. One account per person, and the details you give us must be true. Keep your password private: you're responsible for what happens on your account.</p>

      <h2>2. It's a pilot</h2>
      <p>Lively is an early pilot in London, Ontario. Features may change, break or be removed, and we may pause or end the pilot. It is free to use during the pilot.</p>

      <h2>3. Ideas, places and events are suggestions</h2>
      <ul>
        <li>Listings, events, prices, hours, guides and career information come from public sources, businesses and members. We try to keep them accurate but can't promise they are complete or current. Check with the business or organizer before you go.</li>
        <li>Businesses and organizers are independent. We don't run their activities and aren't responsible for them. Any booking or purchase is between you and them.</li>
        <li>Some activities carry real risk (for example sports, martial arts, travel, fishing, nightlife). You choose what to do, take sensible precautions, and follow the rules of the venue. Career and education information is general and isn't professional advice.</li>
      </ul>

      <h2>4. What you post</h2>
      <ul>
        <li>You keep ownership of the photos, videos and text you post. You give Lively permission to store and show them in the app so the features work. This ends when you delete them, except where others have already shared or saved them inside Lively.</li>
        <li>Only post things you have the right to share, and get permission before posting clear photos of other people.</li>
        <li>Don't post anything illegal, hateful, harassing, sexually explicit, violent, misleading, or that shares someone's private information. No spam or unauthorized advertising.</li>
        <li>Anyone can report a post, event or idea. We may hide or remove content and suspend accounts that break these rules.</li>
      </ul>

      <h2>5. Businesses and clubs</h2>
      <p>If you submit an activity, deal or event for a business or club, you confirm you are allowed to represent it, the details are accurate, and you have the rights to any photos or videos you upload.</p>
      <h3 id="referrals">How Lively earns money: referral links</h3>
      <p>Some links to ticket, tour, travel, course and shopping sites (such as Ticketmaster, GetYourGuide, Viator, Booking.com, Coursera, Udemy and Amazon.ca) are referral links. If you buy or book through one, Lively may earn a small commission from that company. It doesn't change your price, and it never decides what we recommend. We mark these links where they appear. As an Amazon Associate, Lively earns from qualifying purchases. When we count taps on these links we record only the day, the site and which page the link was on, never who tapped it.</p>
      <p>If we ever show paid placements from businesses, they will always be labelled &quot;Featured&quot;.</p>

      <h2>6. Fair use of the service</h2>
      <p>Don't try to break, overload or get around the security of Lively, access other people's accounts, or copy the app's content in bulk with automated tools.</p>

      <h2>7. Ending your account</h2>
      <p>You can delete your account at any time in Settings. We may suspend or close accounts that break these terms, or when the pilot ends.</p>

      <h2>8. Our responsibility</h2>
      <p>Lively is provided "as is". To the extent the law allows, we aren't liable for indirect losses, or for anything that happens at activities, venues or events you find through the app. Nothing in these terms limits rights you have under consumer protection laws that can't be excluded.</p>

      <h2>9. Changes and law</h2>
      <p>We may update these terms. If a change is meaningful, we'll tell you in the app before it takes effect, and continuing to use Lively means you accept it. These terms are governed by the laws of Ontario and the federal laws of Canada that apply there.</p>

      <h2>10. Contact</h2>
      <p>Questions or concerns: <Contact />.</p>
    </LegalPage>
  );
}
