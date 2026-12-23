import Link from "next/link";
import LegalPage from "@/components/LegalPage";

export const metadata = { title: "Community guidelines and safety · Lively", description: "How to treat people on Lively, and how to stay safe when you meet or try something new." };

export default function Page() {
  return (
    <LegalPage title="Community guidelines and safety" plain>
      <p>Lively is for trying new things with other people. These rules apply to everything you post, send or organize here, and they are part of our <Link href="/terms">Terms</Link>.</p>

      <h2>Be decent</h2>
      <ul>
        <li>No harassment, threats, hate or bullying, and no sexual messages to people who haven&apos;t asked for them.</li>
        <li>No sexual content, and nothing sexual involving anyone under 18. We report that to the authorities.</li>
        <li>Never share intimate images of someone, or their address, phone number or whereabouts, without their consent.</li>
        <li>Don&apos;t post content that encourages violence, self-harm or dangerous stunts.</li>
        <li>Don&apos;t pretend to be someone else, and don&apos;t scam or spam people.</li>
      </ul>

      <h2>Real people, real businesses</h2>
      <p>Lively is for people sharing things they actually do, and local businesses sharing what they offer. Creators are welcome when they make things about a hobby, a craft, food, travel, fitness or their own work.</p>
      <ul>
        <li>Be the person or business you say you are. No fake, bought or AI-made people.</li>
        <li>No meme pages, brainrot, clip accounts (podcast, streamer, TV or movie clips), fan pages or repost pages.</li>
        <li>No engagement bait, follow-for-follow, or uploading the same thing over and over.</li>
        <li>A sense of humour is great. A funny video of your own first pottery class belongs here.</li>
      </ul>
      <p>We look at each new account once before its posts reach Reels, the map and suggestions. Until then, they show on your page and to your followers.</p>

      <h2>See more on posts</h2>
      <ul>
        <li>Use it for what goes with the post: the recipe, tips, where to buy or book what you showed.</li>
        <li>Links have to go where they say. No scams, fake shops or anything illegal to sell.</li>
        <li>If you earn from a link, tick the box that says so. If you were paid for the post, mark it as a paid partnership too.</li>
      </ul>

      <h2>Comments</h2>
      <ul>
        <li>Threats, slurs, sexual harassment, and wishing or joking about sexual violence are blocked before they post.</li>
        <li>Anything we&apos;re not sure about, and comments with links or phone numbers, waits for a person to read it. You&apos;ll see a note when that happens.</li>
        <li>Talking about something you lived through is welcome. It isn&apos;t treated as abuse.</li>
        <li>Three blocked attempts in a week pauses your commenting for a day.</li>
        <li>On your own posts you can choose who comments, hide words, pin and delete.</li>
      </ul>

      <h2>Post what&apos;s yours, and what&apos;s true</h2>
      <ul>
        <li>Only post photos, videos and music you made or have permission to use. Ask people before you post a clear photo of them.</li>
        <li>Rate places you&apos;ve actually been to, and stick to what happened to you. Honest criticism is welcome. Made-up facts about a business or person are not.</li>
        <li>Say so if you were paid, given something free, or work there. Never review your own business or a competitor.</li>
        <li>Don&apos;t sell or promote illegal goods, cannabis, vaping, weapons, gambling or get-rich schemes.</li>
      </ul>

      <h2>Meeting people from Lively</h2>
      <p>We don&apos;t run background checks or confirm who members are. Before you meet someone for the first time:</p>
      <ul>
        <li>Meet in a busy public place, and get there and home on your own.</li>
        <li>Tell a friend where you&apos;ll be, who with, and when you expect to be back.</li>
        <li>Keep your phone charged and your drink with you.</li>
        <li>Don&apos;t send money, or share your home address or banking details.</li>
        <li>Leave whenever you want. You don&apos;t owe anyone an explanation.</li>
      </ul>

      <h2>Trying something new</h2>
      <ul>
        <li>Go with a qualified instructor or an established business for anything risky, and use the right gear.</li>
        <li>Check the weather, ice, trail and water conditions, and any licence you need, on the day.</li>
        <li>Talk to a doctor first if you have a health condition or an injury.</li>
        <li>You must be 19 or older to buy or drink alcohol in Ontario. Never drive after drinking or using cannabis. Plan your ride home first.</li>
      </ul>

      <h2>If something goes wrong</h2>
      <ul>
        <li><b>Emergency:</b> call 911.</li>
        <li><b>Thinking about suicide, or worried about someone:</b> call or text 9-8-8, free, any time, anywhere in Canada.</li>
        <li><b>On Lively:</b> use Report on any post, comment, story, message, event or profile. You can block someone from their profile, and they won&apos;t be told.</li>
        <li><b>Anything else:</b> <Link href="/contact?about=safety">write to us</Link>.</li>
      </ul>

      <h2>What we do about it</h2>
      <p>We may hide or remove content, limit features, or suspend an account. We suspend people who repeatedly break these rules or repeatedly post other people&apos;s work. If you think we got it wrong, <Link href="/contact?about=appeal">you can appeal</Link>.</p>
    </LegalPage>
  );
}
