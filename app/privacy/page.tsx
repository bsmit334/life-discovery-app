import Link from "next/link";
import { helperIsPublic } from "@/lib/helper";
import LegalPage, { Contact, operatorName } from "@/components/LegalPage";

/** Read on each visit, so what it says always matches what is switched on. */
export const dynamic = "force-dynamic";
export const metadata = { title: "Privacy Policy · Lively" };

export default function Page() {
  return (
    <LegalPage title="Privacy Policy">
      <p>
        Lively helps adults in London and Toronto, Ontario discover new hobbies, places, events and goals. This policy explains, in plain language, what we collect, why, who
        else touches it, and the choices you have. Lively is run by {operatorName()}. We follow Canada's private-sector privacy law (PIPEDA). {operatorName()} is also accountable for how your information is handled, and you can reach us through <Contact />.
      </p>

      <h2>The short version</h2>
      <ul>
        <li>We collect what the app needs to work and to learn what you like. We don't sell your information or show you third-party ads.</li>
        <li>Your goals, reflections and survey answers are private to you. So are your Life Board, plans and trips, until you share them or invite someone. Your profile, comments and the posts you share are visible to other members. Other members can find you by your name or username, and may see you suggested when you have friends in common, share a group chat or a plan, or one of you invited the other; you can turn that off in Settings. Ratings you write and places or events you add are public, with your username. If you choose a Creator or Business account, your profile, links and posts are public, so anyone with the link can see them.</li>
        <li>Your location for "near me" stays in your browser and is never sent to us.</li>
        <li>You can download everything or delete your account at any time from Settings.</li>
      </ul>

      <h2>What we collect</h2>
      <table>
        <thead><tr><th>Information</th><th>Why</th></tr></thead>
        <tbody>
          <tr><td>Name, email and password (stored only as a secure scrambled hash)</td><td>To create and secure your account, confirm your email and reset your password.</td></tr>
          <tr><td>Confirmation that you're 18 or older, and which version of these terms you accepted</td><td>Lively is for adults. We check your date of birth at sign-up but do not store it.</td></tr>
          <tr><td>Interests and answers you give during set-up, plus what you do in Lively (ideas you open, save, plan, try, rate or skip, events you're going to, and posts you like or save)</td><td>To recommend things you'll like, and sometimes something new. We also look at plans and boards your friends openly share.</td></tr>
          <tr><td>Your age range, only if you choose to share it</td><td>To move a few ideas slightly higher for you. It never hides anything, never changes prices, ads, jobs or courses, and nobody else sees it. Clear it any time in Settings.</td></tr>
          <tr><td>Life Board items, plans, goals, career plans, reflections and notes</td><td>So you can keep track of what you want to try and what you've done.</td></tr>
          <tr><td>Notes, recipes, products and links you add under &quot;See more&quot; on a post</td><td>To show them to whoever can see the post. You see how many times it was opened and each link was tapped, never by whom. To count each person once a day, we keep a scrambled code for up to a day.</td></tr>
          <tr><td>Recipes and fitness plans you write</td><td>To keep them for you. Private unless you choose to share one with other members.</td></tr>
          <tr><td>Your food diary, if you use it: what you ate, calories, protein, carbs and fat, and daily numbers if you set them</td><td>To show it back to you. Nobody else can see it, it is never used for recommendations, and you can delete all of it from the diary&apos;s settings.</td></tr>
          {helperIsPublic() && <tr><td>If you turn on the helper: what you ask it, and the changes it suggests</td><td>To make the changes you ask for. It reads your boards, plans, recipes and lists when a request needs them, and your food diary only if you allow it. It never opens your journals, messages, bookings, photos or logged workouts. We don&apos;t keep the conversation. Changes it suggested are kept for 30 days so you can undo them, and turning the helper off deletes that list.</td></tr>}
          <tr><td>Photos you add to an album on a Life Board, and the day each was taken</td><td>To keep your memories in one place. They sit in private storage, and only you can open them unless you let the friends editing that board see them. In an album you share, everyone you invite sees every photo in it. They never show to people who only view a board. If someone reports a photo, a curator can open that one until the report is closed.</td></tr>
          <tr><td>Journals you keep on a Life Board: what you write, how you felt, goals you track, and photos you add to a page</td><td>So you can keep a journal and look back on it. Only you can open them, even on a board you edit with friends, and they never affect what we recommend. They aren&apos;t end-to-end encrypted, so the people who run Lively&apos;s database could technically access them, and would only do so if the law required it or to deal with a serious safety or security problem.</td></tr>
          <tr><td>Workout plans, cookbooks and lists you make on a Life Board, and the workouts you write down: sets, weights, times, how hard it was and notes</td><td>To keep them for you and show your progress. Only you can open them, unless you share one with friends who edit that board. A recipe you put in a cookbook you share opens for those friends too. Your workouts stay with you even then: friends see the plan, never what you did. None of it affects what we recommend, and you can delete any workout.</td></tr>
          <tr><td>Plan pieces you add to a Life Board: flow charts, bookings, links, checklists, budgets, progress goals and notes</td><td>To keep your plans in one place. Private to you unless you share them. On a board you edit with friends, you can choose to share one with them. People who only view a board see flow charts, checklists and goals only if you turn that on, and then just the names and what&apos;s ticked off.</td></tr>
          <tr><td>2027 goals: your goals, the progress and notes you add, things to do together, and cheers</td><td>To track them for you, and to show them to anyone you share the board with. Everyone who joins a board sees the goals on it and how far along they are, except goals you mark as only yours. Notes on your own goals are only shown to you. Anyone on a board can invite others. Someone with the invite link sees the board&apos;s name and who&apos;s on it before joining, never your goals. When you leave a board, your list goes with you.</td></tr>
          <tr><td>Profile details, photos and videos you post, follows, likes, comments, stories, event RSVPs and event notes</td><td>To run the social features. These are visible to other members, and public for Creator and Business accounts. Photos and videos sit at long, unguessable web addresses, so someone who is given the exact address can open the file without logging in.</td></tr>
          <tr><td>If you answer a friend's invite without an account: the first name you type and whether you're in</td><td>To tell the people in that plan who's coming. Only they see your name. We don't ask for your email or phone number. You can remove your answer from the same page, and we delete it 30 days after the plan (or 180 days after you answer, if no day was set).</td></tr>
          <tr><td>If you ask someone out: their first name if you add it, your note, ideas and days. If you're asked: your answer, and your first name if you say yes</td><td>To put the two of you on the same page. Only the two of you see the answer, and anyone else who opens the link after a yes sees only that it's been answered. You don't need an account to answer, and we don't ask for your email or phone number. We delete both names and the note 30 days after the date (180 days after the invite, if no day was picked).</td></tr>
          <tr><td>Cards you swipe, alone or with friends, and your first name if you join a friend&apos;s cards without an account</td><td>To remember today&apos;s cards and show what you agree on. Friends see your name, whether you&apos;ve finished, and the cards at least two of you said yes to, never what you skipped. Your own swipes are deleted after 90 days, and cards you share with friends about five weeks after you start them.</td></tr>
          <tr><td>Where you say you&apos;re going, who you let see it, and how many past nights you went to each place</td><td>To show the people you chose that you&apos;ll be there. A plan is deleted after the night. We keep only a count and the latest night for each place, so your usual spots can come up again. Only you see it, and removing a spot stops its count. It comes from what you tap, never from your location.</td></tr>
          <tr><td>Story activity: who watched, liked, voted or answered, your close friends, muted and hidden lists, and your archive of past photo stories</td><td>To run stories. The person who posted a story sees who watched and answered it. Your lists and archive are only for you. You can turn the archive off, or delete anything in it.</td></tr>
          <tr><td>Ratings, and places, activities, skills and events you add</td><td>To help everyone find good things to do. These are public and show your username. We look up the address you type with OpenStreetMap to put it on the map.</td></tr>
          <tr><td>Direct messages and group chats you're in, who you block, and messages you report</td><td>To deliver your messages. They're private to the people in the chat, and curators see a message only if someone in the chat reports it. They aren't end-to-end encrypted, so the people who run Lively's database could technically access them, and would only do so if the law required it or to deal with a serious safety or security problem. A copy of a reported message is kept with the report, even if it is unsent. Photos, videos and voice messages sent in a chat are kept in private storage, and the app checks you're in the chat each time it opens one. Videos are deleted after 30 days, and unsending a message deletes what was in it, unless someone reported it and a curator still has to look. People in the chat see your reactions and poll votes, except anyone you've blocked. Someone added to a group sees messages from then on, not earlier ones. Deleting your account deletes your messages.</td></tr>
          <tr><td>Addresses you add to a plan with friends</td><td>So your friends can find the spot. A home address shows only to whoever made the plan, friends you invited and people you say yes to. It never shows on an invite link, and we delete it a week after the plan (or 60 days after you add it, if no day was set). We look up the address of a public place, never a home, with OpenStreetMap to put it on the map.</td></tr>
          <tr><td>Trips you plan: where and when, each day's stops, times, addresses, links, costs, notes, lists and budget, and who's planning with you</td><td>To keep the plan in one place. Only you and the people on the trip can open it, and all of them can see and change everything in it. Someone with the invite link sees the trip's name, place, first day and length, and the name of whoever made it, until they join. We keep a trip until whoever made it deletes the trip or their account, and then it goes for everyone on it.</td></tr>
          <tr><td>If you connect your calendar: a private link, what you choose to include, and when Apple, Google, Outlook or another calendar app last checked it</td><td>So your plans show up in your own calendar and stay up to date. The link holds what, when, and public places. It never holds home addresses, booking codes, notes or who&apos;s coming. Anyone who has the link can read it, so keep it to yourself. You can replace it or turn it off at any time. We can&apos;t see anything else in your calendar.</td></tr>
          <tr><td>In-app activity (which ideas you saw, opened, saved or tried, and which posts you watched)</td><td>To improve recommendations, show you something new when you come back, give people totals for their own posts, and to measure, in totals, whether the pilot helps people try new things. This record has no IP address, device details, location or search words in it.</td></tr>
          <tr><td>If you turn on phone alerts: the alert address your browser gives us for that device, and which kinds you want</td><td>To send the alerts you asked for. Alerts say who sent a message, never what it says. Turning alerts off or logging out deletes the address.</td></tr>
          <tr><td>Pilot survey answers</td><td>To understand whether Lively is useful. Admins see totals and comments without your name.</td></tr>
          <tr><td>If you claim a business location: your role, work email, phone and note, and which checks you passed</td><td>To make sure the business is really yours. Only curators see these. If we approve the claim, your account shows publicly as the official account for that location.</td></tr>
          <tr><td>Comments, captions, reviews and profile text our automatic word check refuses</td><td>To spot repeated abuse. Curators can read them. Deleted after 90 days. The check runs on our own server and doesn&apos;t send your words to anyone.</td></tr>
          <tr><td>Reports you make about content or people</td><td>To keep the community safe.</td></tr>
          <tr><td>What you write in the contact form, with your name and email</td><td>To answer you, and to keep a record of takedown, privacy and safety requests.</td></tr>
          <tr><td>A scrambled version of your IP address or email when you log in, sign up, upload, use the contact form or answer an invite</td><td>To stop password guessing and spam. We don't keep the address itself, and the scrambled version is deleted within about two days.</td></tr>
        </tbody>
      </table>

      <h3>Photo and video details</h3>
      <p>Phones often save the exact place a photo was taken inside the file. We remove that from videos and from JPEG, PNG and WebP photos on your device before they upload. We can't do this for GIFs.</p>

      <h3>Cookies and storage on your device</h3>
      <p>We use only what the app needs: a cookie that keeps you logged in (30 days), one that keeps your other accounts logged in if you add more than one on the same device (30 days), one that remembers your city, one that notes when you last refreshed your feed (12 hours), one that remembers you when you answer an invite or swipe with a friend without an account (180 days), and one that lasts a day if a sign-up is refused because of age. Your browser also stores small things like tips you closed, who invited you, today's swipes if you're signed out, a list of your last few searches (it stays on your device, and you can clear it from the search box), and draft plans. There are no advertising or tracking cookies.</p>

      <h2>Who else handles your information</h2>
      <p>We use a small number of service providers to run Lively. They process information only to provide their service to us.</p>
      <ul>
        <li><b>Vercel</b> hosts the website (servers may be in the United States). Like any website host, it may briefly log technical details such as IP addresses to keep the service running and secure.</li>
        <li><b>Supabase</b> stores the database and uploaded photos and videos, in Canada (Central region).</li>
        <li><b>An email provider</b> (Brevo or Resend) sends account emails such as email confirmation and password reset.</li>
        {helperIsPublic() && <li>If you turn on the helper, <b>Anthropic</b>, the company that makes the AI (in the United States), gets what you ask and the parts of your boards, plans, recipes or diary it needs to answer. We never send your name, email or username with it.</li>}
        <li>If you turn on phone alerts, they are delivered by your browser's own service (<b>Apple</b>, <b>Google</b>, <b>Mozilla</b> or <b>Microsoft</b>). What the alert says is encrypted so only your device can read it.</li>
        <li>Your browser loads photos from <b>Unsplash</b>, map tiles from <b>OpenStreetMap</b>, and photos from <b>Wikimedia</b>, and sometimes preview images from the websites of businesses and event organizers. Those services see a normal web request from your device.</li>
        <li>If you connect a calendar, or tap Add to calendar, <b>Apple</b>, <b>Google</b>, <b>Microsoft</b> or whichever calendar app you pick gets those entries and keeps them under its own privacy policy.</li>
        <li>Map and directions buttons open <b>Google Maps</b> with that place or address, only when you tap them. We leave out the unit number.</li>
        <li>The Music page loads covers and song previews from <b>Apple Music</b>. Official videos on Home and on some swipe cards, and boards that hold a YouTube link, load their picture from <b>YouTube</b>. On Home the player starts by itself, without sound, when a video is on screen, unless your device asks for less motion or less data. Everywhere else it loads when you press play. Both services see a normal web request from your device.</li>
      </ul>
      <p>Some of these providers are outside Canada, so your information may be processed under the laws of other countries. We may also disclose information if the law requires it.</p>

      <h2>How long we keep it</h2>
      <ul>
        <li>Your account and content: until you delete them or your account.</li>
        <li>In-app activity records: 180 days, then deleted automatically.</li>
        <li>Contact form requests: up to two years after we close them. If you delete your account, requests you sent stay for that time, no longer linked to an account.</li>
        <li>Login sessions: 30 days. Password reset links: 60 minutes. Email confirmation links: 7 days.</li>
        <li>When you delete your account we delete your account, your posts and the files you uploaded straight away, apart from the contact requests above. Copies in our providers' backups clear on their normal schedule.</li>
      </ul>

      <h2>Your choices and rights</h2>
      <ul>
        <li><b>See and download:</b> Settings, then "Download my data".</li>
        <li><b>Correct:</b> edit your profile and preferences in Settings at any time.</li>
        <li><b>See or remove what recommendations have learned:</b> Settings, then "What Lively has learned". To clear all of it, "Reset what the feed has learned".</li>
        <li><b>Phone alerts:</b> off unless you turn them on. Settings, then "Phone alerts", to choose which kinds or turn them off.</li>
        <li><b>Delete:</b> Settings, then "Delete my account". This removes your account, posts, board, plans, goals and activity.</li>
        <li><b>Ask or complain:</b> use <Contact />. We answer within 30 days. If you're not satisfied with our answer, you can contact the <a href="https://www.priv.gc.ca/en/report-a-concern/" target="_blank" rel="noopener noreferrer">Office of the Privacy Commissioner of Canada</a>.</li>
      </ul>

      <h2>Security</h2>
      <p>Passwords and login keys are stored only in scrambled form, connections are encrypted, repeated login attempts are blocked, and only our own server and the people who run it can reach the database. No system is perfectly secure, so please use a password you don't use anywhere else. If a breach ever creates a real risk of serious harm to you, we'll tell you and the Privacy Commissioner as the law requires.</p>

      <h2>Age</h2>
      <p>Lively is only for people 18 and older. If we learn that someone under 18 has an account, we'll delete it.</p>

      <h2>Changes</h2>
      <p>If we change this policy in a meaningful way, we'll show you a notice in the app and ask you to agree.</p>

      <p>See also our <Link href="/terms">Terms of Use</Link>.</p>
    </LegalPage>
  );
}
