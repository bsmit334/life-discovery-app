import Link from "next/link";
import LegalPage, { Contact, operatorName } from "@/components/LegalPage";

export const metadata = { title: "Terms of Use · Lively" };

export default function Page() {
  return (
    <LegalPage title="Terms of Use">
      <p>
        These terms are the agreement between you and {operatorName()} (&quot;Lively&quot;, &quot;we&quot;) for using the Lively app and website. By creating an
        account you agree to them, to our <Link href="/guidelines">Community guidelines</Link> and to our <Link href="/privacy">Privacy Policy</Link>. If you
        don&apos;t agree, please don&apos;t use Lively.
      </p>
      <p className="notice">
        <b style={{ color: "var(--ink)" }}>The important parts.</b> Lively suggests things to do. We don&apos;t run them, check them or check the people you meet. You decide
        what&apos;s right for you, and sections 4 and 11 limit what we&apos;re responsible for. Please read those two carefully.
      </p>

      <h2>1. Who can use Lively</h2>
      <p>You must be 18 or older and able to agree to these terms. You can have more than one account, such as your own and one for your business, but not to get around a block, a limit or a suspension. The details you give us must be true. Keep your password private and tell us if you think someone else has used your account.</p>

      <h2>2. It&apos;s a pilot</h2>
      <p>Lively is an early pilot in London and Toronto, Ontario. Features may change, break or be removed, and we may pause or end the pilot. It is free to use during the pilot.</p>

      <h2>3. Ideas, places and events are suggestions</h2>
      <ul>
        <li>Listings, events, prices, hours, guides, photos and career information come from public sources, businesses and members. Some of it will be out of date or wrong. Check with the business or organizer before you go.</li>
        <li>A listing isn&apos;t an endorsement, and it doesn&apos;t mean the business works with us or approves of Lively. Names and logos belong to their owners and are used only to say which place or event we mean.</li>
        <li>Businesses, organizers and instructors are independent. Any booking, ticket or purchase is between you and them.</li>
        <li>Career, education, business and money information is general. It isn&apos;t legal, tax, financial or career advice. Earnings mentioned for side hustles are examples, not promises, and you may earn nothing.</li>
        <li>Fitness, food and outdoor guides are general too. They aren&apos;t medical or safety training. Talk to a professional about allergies, injuries and health conditions.</li>
      </ul>

      <h2>4. Your safety and your choices</h2>
      <ul>
        <li><b>Risk.</b> Things you find on Lively, such as sports, martial arts, travel, water and winter activities, hunting, fishing and nights out, can cause injury, loss or even death. You choose what to do. To the extent the law allows, you accept those risks yourself.</li>
        <li><b>People.</b> We don&apos;t run background checks and we don&apos;t confirm who members are. Take care when you message or meet someone, and follow the <Link href="/guidelines">safety tips</Link>. Members are responsible for how they behave.</li>
        <li><b>Alcohol and cannabis.</b> You must be 19 or older to buy or use either in Ontario. Follow each venue&apos;s age rules, and never drive impaired.</li>
        <li><b>Rules and licences.</b> You&apos;re responsible for any licence, permit, booking, waiver or equipment an activity needs.</li>
        <li><b>Emergencies.</b> Lively isn&apos;t an emergency service. Call 911.</li>
      </ul>

      <h2>5. What you post</h2>
      <ul>
        <li>You keep ownership of what you post. You give us a free, non-exclusive, worldwide permission to store, resize, show and share it inside Lively and in links and previews people share from Lively, so the features work. That ends when you delete it, except for copies others already shared and routine backups.</li>
        <li>You confirm that you made it or have permission to use it, including any music, and that the people clearly shown in it agreed.</li>
        <li>Follow the <Link href="/guidelines">Community guidelines</Link>. Nothing illegal, hateful, harassing, sexually explicit, defamatory or misleading, and nobody&apos;s private information.</li>
        <li>Posts, comments, ratings and recommendations are the opinions of the members who wrote them, not ours. An automatic check blocks some abuse, but we don&apos;t read everything before it appears. You&apos;re free to post an honest review, good or bad.</li>
        <li>Say clearly when you were paid or given something for a post. Canadian advertising law applies to you as well.</li>
      </ul>

      <h2>6. Reports, takedowns and suspensions</h2>
      <ul>
        <li>Anyone can report content in the app, or use the <Link href="/contact">contact form</Link> without an account.</li>
        <li><b>Copyright.</b> If something of yours is here without permission, <Link href="/contact?about=copyright">send us a request</Link> with a link to it. We&apos;ll hide it while we look, and pass your request to the member who posted it. We suspend people who do this repeatedly. Please don&apos;t send false requests.</li>
        <li>We may hide or remove content, or limit, suspend or close an account, when we reasonably believe it breaks these terms, the guidelines or the law, or puts someone at risk. You can <Link href="/contact?about=appeal">appeal</Link>.</li>
        <li>We don&apos;t monitor everything on Lively and don&apos;t promise to.</li>
      </ul>

      <h2>7. Businesses, clubs and organizers</h2>
      <p>If you claim a listing or submit an activity, deal or event, you confirm that you&apos;re allowed to represent it, that the details are accurate, that you hold the licences and insurance it needs, that you&apos;ll honour any deal you post, and that you have the rights to the photos and videos you upload. You&apos;re responsible for your own activity and for the people who attend. We check claims before an account is shown as a location&apos;s official account, and we may remove that status if it turns out to be wrong. &quot;Official account&quot; means we believe the account belongs to the business. It isn&apos;t a recommendation. To correct or remove a listing, <Link href="/contact?about=listing">write to us</Link>.</p>
      <h3 id="referrals">How Lively earns money: referral links</h3>
      <p>Some links to ticket, tour, travel, course and shopping sites (such as Ticketmaster, GetYourGuide, Viator, Booking.com, Coursera, Udemy and Amazon.ca) are referral links. If you buy or book through one, Lively may earn a small commission from that company. It doesn&apos;t change your price, and it never decides what we recommend. We mark these links where they appear. As an Amazon Associate, Lively earns from qualifying purchases. When we count taps on these links we record only the day, the site and which page the link was on, never who tapped it.</p>
      <p>Links that members and businesses add to their own posts, including under &quot;See more&quot;, are theirs. We open them as they were added and don&apos;t earn from them. Whoever added them has to say if they earn from them.</p>
      <p>If we ever show paid placements from businesses, they will always be clearly labelled.</p>
      <p>Businesses that pay to promote on Lively also agree to our <Link href="/advertisers">advertiser agreement</Link>. Paid spots are always labelled Sponsored.</p>

      <h2>8. Fair use of the service</h2>
      <p>Don&apos;t try to break, overload or get around the security of Lively, access other people&apos;s accounts, collect members&apos; information, or copy the app&apos;s content in bulk with automated tools. The Lively name, logo, design and our own writing belong to us.</p>

      <h2>9. Other companies&apos; sites</h2>
      <p>Lively links to other websites and uses other services, such as maps. We don&apos;t control them, and their own terms and privacy policies apply when you use them.</p>

      <h2>10. Ending your account</h2>
      <p>You can delete your account at any time in Settings. We may close accounts when the pilot ends, and we&apos;ll give you time to download your data first. Sections 4, 5, 11 and 12 still apply to things that happened before your account closed.</p>

      <h2>11. Our responsibility</h2>
      <ul>
        <li>Lively is provided &quot;as is&quot; and &quot;as available&quot;. To the extent the law allows, we make no promises or warranties about it, including that it will be accurate, safe, uninterrupted or right for you.</li>
        <li>To the extent the law allows, we aren&apos;t responsible for injury, death, property damage or loss connected with an activity, place, event, business or person you found through Lively, or with what members post or do. We also aren&apos;t responsible for indirect losses, lost profits or lost data. <b>This applies even if we were negligent.</b></li>
        <li>If we are responsible to you for something anyway, the most we&apos;ll owe you in total is $100 or whatever you paid us in the 12 months before, whichever is more.</li>
        <li>If someone makes a claim against us because of something you posted, or because you broke these terms or the law, you agree to cover our reasonable losses and legal costs, to the extent you caused them.</li>
        <li><b>Your legal rights stay.</b> Some rights can&apos;t be limited by an agreement, including under Ontario&apos;s consumer protection law. Nothing here takes those away, and nothing here stops you from going to court, joining a class action or posting a review.</li>
      </ul>

      <h2>12. Law and disputes</h2>
      <p>The laws of Ontario, and the federal laws of Canada that apply there, govern these terms. If something goes wrong, please <Link href="/contact">write to us</Link> first so we can try to sort it out. Otherwise, disputes go to the courts of Ontario, unless the law where you live gives you the right to use the courts there.</p>

      <h2>13. Changes to these terms</h2>
      <p>If we change these terms in a meaningful way, we&apos;ll show you a notice in the app and ask you to agree. If you don&apos;t agree, you can stop using Lively and delete your account. If one part of these terms turns out not to be enforceable, the rest still applies.</p>

      <h2>14. Contact</h2>
      <p>Questions or concerns: use <Contact />.</p>
    </LegalPage>
  );
}
