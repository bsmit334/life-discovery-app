import Link from "next/link";
import LegalPage, { Contact, operatorName } from "@/components/LegalPage";

export const metadata = { title: "Privacy Policy · Lively" };

export default function Page() {
  return (
    <LegalPage title="Privacy Policy">
      <p>
        Lively helps adults in London, Ontario discover new hobbies, places, events and goals. This policy explains, in plain language, what we collect, why, who
        else touches it, and the choices you have. Lively is run by {operatorName()}. We follow Canada's private-sector privacy law (PIPEDA).
      </p>

      <h2>The short version</h2>
      <ul>
        <li>We collect what the app needs to work and to learn what you like. We don't sell your information or show you third-party ads.</li>
        <li>Your Life Board, plans, goals, reflections and survey answers are private to you. Your profile and the posts you share are visible to other members. If you choose a Creator or Business account, your profile, links and posts are public, so anyone with the link can see them.</li>
        <li>Your location for "near me" stays in your browser and is never sent to us.</li>
        <li>You can download everything or delete your account at any time from Settings.</li>
      </ul>

      <h2>What we collect</h2>
      <table>
        <thead><tr><th>Information</th><th>Why</th></tr></thead>
        <tbody>
          <tr><td>Name, email and password (stored only as a secure scrambled hash)</td><td>To create and secure your account, confirm your email and reset your password.</td></tr>
          <tr><td>Confirmation that you're 18 or older, and which version of these terms you accepted</td><td>Lively is for adults. We check your date of birth at sign-up but do not store it.</td></tr>
          <tr><td>Interests and answers you give during set-up, plus your taps (Interested, Want to try, Not for me, saves, plans)</td><td>To recommend things you'll like, and sometimes something new.</td></tr>
          <tr><td>Life Board items, plans, goals, career plans, reflections and notes</td><td>So you can keep track of what you want to try and what you've done.</td></tr>
          <tr><td>Profile details, photos and videos you post, follows, likes, event RSVPs and event notes</td><td>To run the social features. These are visible to other members, and public for Creator and Business accounts.</td></tr>
          <tr><td>Direct messages you send and receive, who you block, and messages you report</td><td>To deliver your messages. Only you and the person you're talking to can read a chat. Curators see a message only if someone in the chat reports it. Deleting your account deletes your messages.</td></tr>
          <tr><td>In-app activity (which ideas you saw, opened, saved or tried)</td><td>To improve recommendations and to measure, in totals, whether the pilot helps people try new things. We do not record IP addresses, device details, location or what you type in search.</td></tr>
          <tr><td>If you turn on phone alerts: the alert address your browser gives us for that device, and which kinds you want</td><td>To send the alerts you asked for. Alerts say who sent a message, never what it says. Turning alerts off or logging out deletes the address.</td></tr>
          <tr><td>Pilot survey answers</td><td>To understand whether Lively is useful. Admins see totals and comments without your name.</td></tr>
          <tr><td>Reports you make about content</td><td>To keep the community safe.</td></tr>
        </tbody>
      </table>

      <h2>Who else handles your information</h2>
      <p>We use a small number of service providers to run Lively. They process information only to provide their service to us.</p>
      <ul>
        <li><b>Vercel</b> hosts the website (servers may be in the United States). Like any website host, it may briefly log technical details such as IP addresses to keep the service running and secure.</li>
        <li><b>Supabase</b> stores the database and uploaded photos and videos, in Canada (Central region).</li>
        <li><b>An email provider</b> (Brevo or Resend) sends account emails such as email confirmation and password reset.</li>
        <li>If you turn on phone alerts, they are delivered by your browser's own service (<b>Apple</b>, <b>Google</b>, <b>Mozilla</b> or <b>Microsoft</b>). What the alert says is encrypted so only your device can read it.</li>
        <li>Your browser loads photos from <b>Unsplash</b>, map tiles from <b>OpenStreetMap</b>, and preview images from some businesses' own websites. Those services see a normal web request from your device.</li>
      </ul>
      <p>Some of these providers are outside Canada, so your information may be processed under the laws of other countries. We may also disclose information if the law requires it.</p>

      <h2>How long we keep it</h2>
      <ul>
        <li>Your account and content: until you delete them or your account.</li>
        <li>In-app activity records: 180 days, then deleted automatically.</li>
        <li>Login sessions: 30 days. Password reset links: 60 minutes. Email confirmation links: 7 days.</li>
        <li>When you delete your account we delete your information from our database straight away. Copies in our providers' backups clear on their normal schedule.</li>
      </ul>

      <h2>Your choices and rights</h2>
      <ul>
        <li><b>See and download:</b> Settings, then "Download my data".</li>
        <li><b>Correct:</b> edit your profile and preferences in Settings at any time.</li>
        <li><b>Reset recommendations:</b> Settings, then "Reset what the feed has learned".</li>
        <li><b>Phone alerts:</b> off unless you turn them on. Settings, then "Phone alerts", to choose which kinds or turn them off.</li>
        <li><b>Delete:</b> Settings, then "Delete my account". This removes your account, posts, board, plans, goals and activity.</li>
        <li><b>Ask or complain:</b> email <Contact />. If you're not satisfied with our answer, you can contact the Office of the Privacy Commissioner of Canada.</li>
      </ul>

      <h2>Security</h2>
      <p>Passwords are hashed, connections are encrypted, and only our own server holds the keys to read or write your data. No system is perfectly secure, so please use a password you don't use anywhere else.</p>

      <h2>Age</h2>
      <p>Lively is only for people 18 and older. If we learn that someone under 18 has an account, we'll delete it.</p>

      <h2>Changes</h2>
      <p>If we change this policy in a meaningful way, we'll tell you in the app before the change takes effect.</p>

      <p>See also our <Link href="/terms">Terms of Use</Link>.</p>
    </LegalPage>
  );
}
