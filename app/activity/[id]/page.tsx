import { LEAGUES_CHECKED, leagueById, leaguesLink } from "@/lib/leagues";
import { WIKI_TITLES } from "@/lib/wikiphotos";
import { CITIES, cityOfId } from "@/lib/cities";
import { currentCityId } from "@/lib/city";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { after } from "next/server";
import { headers } from "next/headers";
import type { Metadata } from "next";
import RefCapture from "@/components/RefCapture";
import { recordRefView } from "@/lib/growth";
import { ensureWikiPhoto, ensureSitePhoto } from "@/lib/sitephoto";
import Nav from "@/components/Nav";
import PhotoCredit from "@/components/PhotoCredit";
import NearbyPlaces from "@/components/NearbyPlaces";
import SafetyNote from "@/components/SafetyNote";
import Img from "@/components/Img";
import VideoStill from "@/components/VideoStill";
import { slidesOf } from "@/lib/postMedia";
import Icon from "@/components/Icon";
import ActionBar, { MinorActions } from "@/components/ActionBar";
import OutLink from "@/components/OutLink";
import ReferralLinks from "@/components/ReferralLinks";
import StarterKit from "@/components/StarterKit";
import PinGrid from "@/components/PinGrid";
import PlanButton from "@/components/PlanButton";
import Avatar from "@/components/Avatar";
import Together from "@/components/Together";
import { stopKindsOf } from "@/lib/nightOut";
import RemoveAddition from "@/components/RemoveAddition";
import GoingButton from "@/components/GoingButton";
import { goingFor, goingNights } from "@/lib/going";
import { isBar } from "@/lib/saved";
import RatingSection from "@/components/RatingSection";
import CreatorGuideCards from "@/components/CreatorGuideCards";
import { guidesWithPlace } from "@/lib/creatorGuides";
import { RatingBadge } from "@/components/Stars";
import { addedBy, isMemberItem, ratingsFor } from "@/lib/community";
import { liveDeals, officialAccount } from "@/lib/business";
import { hasPublicPage } from "@/lib/creators";
import { nextDates, pageSections } from "@/lib/pages";
import { whenLabel } from "@/lib/pageKinds";
import OfficialAccount from "@/components/OfficialAccount";
import ClaimOffer from "@/components/ClaimOffer";
import { myClaims } from "@/lib/offers";
import { flagOn } from "@/lib/flags";
import { pageViewer } from "@/lib/session";
import { allPublished, getActivity, getFeed, listBoard, recordView } from "@/lib/services";
import { postsForActivity, profilePosts, relatedPosts } from "@/lib/social";
import SkillVideos from "@/components/skills/SkillVideos";
import { skillForActivity } from "@/lib/skills";
import { videosForSkill } from "@/lib/skillVideos";
import { guideFor } from "@/lib/guides";
import { programById } from "@/lib/programs";
import { placesFor } from "@/lib/related";
import { mapsSearch } from "@/lib/eateries";
import { webSearchUrl } from "@/lib/placeInfo";

import { GENERIC_TAGS } from "@/lib/tags";
import { demoExtras, ideaExtras } from "@/lib/ideas";
import { freeNote } from "@/lib/price";
import { localizeActivity, localizeGuide, localLinks } from "@/lib/localize";
import { tripMeta } from "@/lib/trips";
import { listTrips, tripsOn } from "@/lib/tripStore";
import { photosFirst } from "@/lib/recommend";
import { unsplash } from "@/lib/photos";
import { CATEGORY_LABELS, type PostView } from "@/lib/types";

export const dynamic = "force-dynamic";

const ENERGY = { low: "Low energy", medium: "Medium energy", high: "High energy" };
const SOCIAL = { solo: "Solo", social: "Social", either: "Solo or social" };

function PostTile({ p }: { p: PostView }) {
  return (
    <Link prefetch={false} href={`/p/${p.id}`} className="tile" aria-label={`Post by ${p.author.username}`}>
      {p.mediaKind === "video" ? <VideoStill s={slidesOf(p)[0]} /> : <img src={p.mediaUrl.replace(/w=\d+/, "w=300")} alt="" loading="lazy" />}
      {p.mediaKind === "video" && <span className="tile-play">▶︎</span>}
    </Link>
  );
}

/** "Miami: South Beach + Wynwood" -> "Miami", for travel searches. */
const placeName = (title: string) => title.split(/[:+(]| by | done /)[0].trim() || title;

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ ref?: string }> };

/** Link previews show the place or idea's photo and name. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const found = await getActivity(id).catch(() => null);
  if (!found || found.status !== "published") return { title: "Lively" };
  const own = cityOfId(found.id);
  const a = localizeActivity(found, own === "any" ? await currentCityId() : own);
  const description = a.summary.slice(0, 180);
  const image = `/api/og/activity/${encodeURIComponent(a.id)}`;
  return {
    title: `${a.title} · Lively`, description,
    openGraph: { title: a.title, description, type: "website", images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title: a.title, description, images: [image] },
  };
}

export default async function Page({ params, searchParams }: Props) {
  const { user: u, id: viewer } = await pageViewer();
  const { id } = await params;
  const { ref } = await searchParams;
  // Side hustle guides have their own page with a trackable roadmap.
  if (id.startsWith("gd_hustle-")) redirect(`/hustles/${id.slice("gd_hustle-".length)}`);
  // Training programs too: week by week plan, exercises and tracking.
  if (id.startsWith("gd_workout-") && programById(id.slice("gd_workout-".length))) redirect(`/gym/programs/${id.slice("gd_workout-".length)}`);
  const found = await getActivity(id, viewer);
  if (!found) notFound();
  // A listing that belongs to a city shows that city's places; anything else uses the city being browsed.
  const own = cityOfId(found.id);
  const city = own === "any" ? await currentCityId() : own;
  // Shared guides and ideas read for the city being browsed (no London college in Toronto).
  const a = localizeActivity(found, city);
  if (u && a.status === "published") after(() => recordView(u.id, a.id).catch(() => {}));
  const ua = (await headers()).get("user-agent");
  if (ref) after(() => recordRefView(ref, `activity:${a.id}`, u?.id ?? null, ua));
  // Look up the place's own website photo after the page is sent, so next time it shows.
  if (WIKI_TITLES[a.id] && !a.media.site) after(() => ensureWikiPhoto(a.id).catch(() => {}));
  else if (a.website && !a.media.site && !isMemberItem(a.id)) after(() => ensureSitePhoto(a).catch(() => {}));
  // "I'm going" fits somewhere you can turn up on a night: real places, bars and nights out.
  const league = leagueById(a.id);
  const leagues = leaguesLink(a.id);
  const goable = a.status === "published" && (!!a.address || !!a.placeKind || a.category === "nightlife");
  // A skill people learn (guitar, pottery): members' lessons and videos of it.
  const skill = skillForActivity(a.id);
  const [feed, board, posts, related, all, deals, claimedBy, ratings, adder, going, learn] = await Promise.all([
    getFeed(viewer, city), u ? listBoard(u.id) : Promise.resolve([]), postsForActivity(a.id, viewer), relatedPosts(a, viewer, 12, city), allPublished(city),
    liveDeals(a.id), officialAccount(a.id, viewer), ratingsFor(a.id, u?.id), addedBy(a), goable ? goingFor(a.id, viewer) : Promise.resolve(null),
    skill && a.status === "published" ? videosForSkill(skill, viewer, 36) : Promise.resolve({ on: false, videos: [] }),
  ]);
  // First-timer offers (claim a code) only when switched on; otherwise they read as normal deals.
  const offersOn = deals.some((d) => d.firstTimer) && (await flagOn("first_timer_offers"));
  const claims = offersOn && u ? await myClaims(u.id, deals.filter((d) => d.firstTimer).map((d) => d.id)) : {};
  const guides = a.status === "published" ? await guidesWithPlace(a.id) : [];
  // The business's own account, once its claim is approved: everything it posts shows here, posts about this place first.
  const official = claimedBy && (u || hasPublicPage(claimedBy)) ? claimedBy : null;
  const theirs = official ? (await profilePosts(official.username, viewer)).filter((p) => p.status === "published") : [];
  const officialPosts = [...theirs.filter((p) => p.activityId === a.id), ...theirs.filter((p) => p.activityId !== a.id)].slice(0, 18);
  // Their page sections too: what's next, and a way into each section.
  const pageParts = official ? await pageSections(official.id, viewer) : [];
  const nextOn = nextDates(pageParts, 3);
  // Videos already in the skill's own rows aren't repeated under it.
  const inSkill = new Set(learn.videos.map((v) => v.post.id));
  const memberPosts = posts.filter((p) => p.userId !== official?.id && !inSkill.has(p.id));
  const rec = feed.find((r) => r.activity.id === a.id);
  const item = board.find((b) => b.activityId === a.id);
  const guide = guideFor(a.id);
  const g = guide && localizeGuide(guide, city);
  const trip = tripMeta(a.id);
  const canPlan = (!!trip || g?.kind === "bigtrip") && a.status === "published" && (await tripsOn());
  const myTrip = canPlan && u ? (await listTrips(u.id)).find((t) => t.activityId === a.id) : undefined;
  const places = placesFor(a, all, 8, CITIES[city].name);
  const isEatery = a.placeKind === "eatery";
  // Similar: same category, things sharing a specific tag (not just "indoor") first.
  const specific = a.tags.filter((t) => !GENERIC_TAGS.has(t));
  const sameCat = feed.filter((r) => r.activity.id !== a.id && r.activity.category === a.category);
  const close = sameCat.filter((r) => r.activity.tags.some((t) => specific.includes(t)));
  const more = [...close, ...sameCat.filter((r) => !close.includes(r))].slice(0, 15);
  const idea = ideaExtras(a.id) ?? demoExtras(a.id, CITIES[city].name as "London" | "Toronto");
  const shownRelated = related.filter((p) => p.userId !== official?.id && !inSkill.has(p.id) && !posts.some((q) => q.id === p.id));
  // Everything related, up top, so nobody has to scroll to find it.
  // Only accounts that posted about it or about the same kind of thing (not every "movement" post).
  const byId = new Map(all.map((x) => [x.id, x]));
  const relevant = shownRelated.filter((p) => { const o = p.activityId ? byId.get(p.activityId) : undefined; return !!o && !(a.permission === "listing" && p.isDemo) && o.category === a.category && o.tags.some((t) => specific.includes(t)); });
  const accounts = [...new Map([...learn.videos.map((v) => v.post), ...memberPosts, ...relevant].map((p) => [p.author.username, p.author])).values()].slice(0, 10);
  const links = localLinks(a.id, [
    ...(g?.links ?? []).map((l) => ({ label: l.label, url: l.url })),
    ...(!g && a.bookingUrl && !a.address && !league ? [{ label: "Booking & details", url: a.bookingUrl }] : []),
    ...(idea?.links ?? []),
  ], city).slice(0, 6);
  // Who's going sits right under Save for bars, and anywhere someone is going.
  const goingButton = going && <GoingButton activityId={a.id} initial={going} nights={goingNights()} signedIn={!!u} />;
  const goingFirst = !!going && (isBar(a) || going.total > 0 || going.mine.length > 0);
  const jumps = [
    a.status === "published" && { id: "ratings", label: ratings.count ? `Ratings (${ratings.count})` : "Rate it" },
    learn.on && { id: "learn", label: "Learn it" },
    (officialPosts.length > 0 || memberPosts.length > 0 || relevant.length > 0) && { id: "videos", label: "Videos & posts" },
    places && { id: "places", label: places.heading.startsWith("Can't") ? "Day trips" : "Places" },
    g && { id: "guide", label: g.kind === "recipe" ? "Recipe" : "Guide" },
    !g && a.howToBegin.length > 0 && { id: "begin", label: "How to begin" },
    more.length > 0 && { id: "similar", label: "Similar" },
  ].filter(Boolean) as { id: string; label: string }[];

  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <div className="mid">
        <Link href="/discover" className="icon-btn" aria-label="Back" style={{ marginBottom: 8 }}><Icon name="back" /></Link>
        <article className="closeup">
          <div className="closeup-media">
            <Img media={a.media} large alt={a.title} />
            {a.media.site && <PhotoCredit {...a.media.site} page={`/activity/${a.id}`} />}
            {a.media.mapTile && !a.media.site && <span className="photo-credit">Map of the area. No photo of this place yet.</span>}
          </div>
          <div className="closeup-body">
            <span className="muted small">
              {CATEGORY_LABELS[a.category]}
              {a.isDemo ? " · Idea" : trip ? ` · Trip from ${CITIES[city].name}` : a.tags.includes("festival") ? ` · Yearly event in ${CITIES[city].name}` : a.permission === "listing" ? ` · Real place in ${CITIES[city].name}` : g ? ` · ${{ recipe: "Recipe", bigtrip: "Trip guide", skill: "Skill path", cert: "Certification", business: "Side business", workout: "Workout", outdoor: "Outdoors", team: "Local team", class: "Class guide", style: "Style guide", hobby: "Passion guide", hood: "Neighbourhood guide" }[g.id.startsWith("gd_outdoor-") ? "outdoor" : g.kind]}` : ""}
              {a.status !== "published" ? ` · ${a.status}` : ""}
            </span>
            <h1 className="closeup-title">{a.title}</h1>
            {(ratings.count > 0 || adder) && (
              <div className="closeup-meta">
                {ratings.count > 0 && <a href="#ratings"><RatingBadge avg={ratings.avg} count={ratings.count} /></a>}
                {adder && <span className="muted small">Added by <Link prefetch={false} href={`/u/${adder.username}`} className="linkish">{adder.username}</Link></span>}
              </div>
            )}
            {official && <OfficialAccount p={official} posts={theirs.length} />}
            {official && pageParts.some((s) => s.items.length > 0) && (
              <div className="official-next">
                {nextOn.map((i) => <Link prefetch={false} key={i.id} href={`/u/${official.username}/i/${i.id}`}><b className="ellipsis">{i.title}</b><span className="muted small">{whenLabel(i)}</span></Link>)}
                <div className="quick-scroll">{pageParts.filter((s) => s.items.length > 0 && s.status === "published").map((s) => <Link prefetch={false} key={s.id} href={`/u/${official.username}?section=${s.id}`} className="quick-chip">{s.title}</Link>)}</div>
              </div>
            )}
            <p className="closeup-summary">{a.summary}</p>
            {a.status === "published" && <ActionBar activityId={a.id} onBoard={!!item} guest={!u} title={a.title} />}
            {goingFirst && goingButton}
            <RefCapture source={`activity:${a.id}`} />
            {idea && (
              <div className="cta-box">
                {idea.local && places
                  ? <a className="btn primary sm" href="#places">{places.heading.startsWith("Where to get") ? "See where to get supplies" : places.heading.startsWith("Good places") ? "See who to ask nearby" : "See places near you"}</a>
                  : idea.cta.url.startsWith("/")
                  ? <Link className="btn primary sm" href={idea.cta.url}>{idea.cta.label}</Link>
                  : <OutLink activityId={a.id} className="btn primary sm" href={idea.cta.url}>{idea.cta.label} ↗︎</OutLink>}
                <span className="muted small">{!idea.local ? "A good place to start." : places ? `${places.total ?? places.places.length} on our ${CITIES[city].name} map, listed below.` : <>We don't have a place for this in {CITIES[city].name} yet. Know one? <Link href="/add" className="linkish">Add it</Link></>}</span>
              </div>
            )}
            {deals.map((d) => (
              <div key={d.id} className="deal-box">
                <b>{d.title}</b>
                {d.detail && <span className="small" style={{ display: "block", marginTop: 2 }}>{d.detail}</span>}
                <span className="muted small">
                  Deal from the business{d.endsOn ? ` · until ${new Date(d.endsOn + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" })}` : ""}
                  {d.url && <> · <OutLink activityId={a.id} href={d.url} className="linkish">Details ↗︎</OutLink></>}
                </span>
                {offersOn && d.firstTimer && <ClaimOffer dealId={d.id} initialCode={claims[d.id]?.code} />}
              </div>
            ))}
            {(accounts.length > 0 || places || links.length > 0) && (
              <div className="quick">
                {accounts.length > 0 && (
                  <div className="quick-row">
                    <span className="quick-label">Accounts</span>
                    <div className="quick-scroll">
                      {accounts.map((p) => (
                        <Link prefetch={false} key={p.username} href={`/u/${p.username}`} className="quick-acct">
                          <Avatar p={p} size={44} />
                          <span>{p.username}</span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
                {places && (
                  <div className="quick-row">
                    <span className="quick-label">{places.heading.startsWith("Can't") ? "Day trips" : places.heading === "Nearby" ? "Nearby" : "Places"}</span>
                    <div className="quick-scroll">
                      {places.places.slice(0, 8).map((p) => <Link prefetch={false} key={p.id} href={`/activity/${p.id}`} className="quick-chip">{p.title}</Link>)}
                    </div>
                  </div>
                )}
                {links.length > 0 && (
                  <div className="quick-row">
                    <span className="quick-label">Links</span>
                    <div className="quick-scroll">
                      {links.map((l) => l.url.startsWith("/") ? <Link key={l.url} className="quick-chip" href={l.url}>{l.label}</Link> : <OutLink key={l.url} activityId={a.id} className="quick-chip" href={l.url}>{l.label} ↗︎</OutLink>)}
                    </div>
                  </div>
                )}
              </div>
            )}
            {(item?.state === "tried" || item?.state === "ongoing") && more.length > 0 && (
              <a href="#similar" className="tried-next"><b>You've tried this.</b> See what to try next</a>
            )}
            {u && rec && <div className="why-box"><b>Why you're seeing this:</b> {rec.reasons.join(" · ")}</div>}
            {g ? (
              <dl className="guide-facts">
                {g.facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
              </dl>
            ) : (
              <div className="facts">
                <span className="fact">{a.costText}</span>
                {freeNote(a) && <span className="fact">{freeNote(a)}</span>}
                <span className="fact">{a.timeText}</span>
                {trip && <span className="fact">{trip.driveMins < 60 ? `${trip.driveMins} min` : `${Math.floor(trip.driveMins / 60)} h ${trip.driveMins % 60 || ""}`.trim()} from {CITIES[city].name}</span>}
                {!isEatery && <span className="fact">{ENERGY[a.energy]}</span>}
                {!isEatery && <span className="fact">{SOCIAL[a.social]}</span>}
                {a.location && !a.address && <span className="fact">{a.location}</span>}
              </div>
            )}
            {league && !a.address && (
              <div className="place-box">
                <div><b>{league.solo ? "You can join on your own" : "Join with a team, or ask about open spots"}</b></div>
                <div className="row"><OutLink activityId={a.id} className="btn dark sm" href={league.signup}>Sign up ↗︎</OutLink></div>
                <p className="muted small" style={{ margin: 0 }}>Checked on their site, {LEAGUES_CHECKED}. It has this season&apos;s dates, nights and fees.</p>
              </div>
            )}
            {a.address && (
              <div className="place-box">
                <div><b>{a.address}</b></div>
                <div className="row">
                  {a.website
                    ? <OutLink activityId={a.id} className="btn dark sm" href={a.website}>{league ? "Sign up" : "Website"} ↗︎</OutLink>
                    : !isEatery && <OutLink activityId={a.id} className="btn dark sm" href={webSearchUrl(a, CITIES[city].name)}>Search the web ↗︎</OutLink>}
                  {a.phone && <a className="btn sm" href={`tel:${a.phone.replace(/[^0-9+]/g, "")}`}>Call {a.phone}</a>}
                  {isEatery && <OutLink activityId={a.id} className="btn sm" href={mapsSearch({ name: a.title, address: a.address })}>Menu & reviews ↗︎</OutLink>}
                  {a.lat != null && <OutLink activityId={a.id} className="btn sm" href={`https://www.google.com/maps/dir/?api=1&destination=${a.lat},${a.lng}`}>Directions ↗︎</OutLink>}
                  {a.lat != null && <Link className="btn sm" href={`/map?place=${a.id}`}>See on map</Link>}
                </div>
                <p className="muted small" style={{ margin: 0 }}>{a.tags.includes("festival") ? `Check this year's dates${a.website ? " and prices on the website" : ""} before you go.` : a.website ? "Check the website for current hours and prices." : "We don't have their website yet, so check hours before you go."}</p>
              </div>
            )}
            {(a.category === "travel" || trip || g?.kind === "bigtrip") && (
              <ReferralLinks src="trip" title="Plan the trip" queries={{ stays: trip ? `${trip.region}, Ontario` : a.location ?? placeName(a.title), tours: a.location ?? placeName(a.title) }} />
            )}
            {(g?.kind === "skill" || g?.kind === "cert" || g?.kind === "business") && <ReferralLinks src="guide" title="Learn it online" queries={{ courses: a.title, books: a.title }} />}
            {leagues && <Link href={leagues.href} className="btn">{leagues.label}</Link>}
            <SafetyNote title={a.title} category={a.category} tags={a.tags} />
            <StarterKit src="kit" item={a} />
            <div style={{ flex: 1 }} />
            {!goingFirst && goingButton}
            {canPlan && (myTrip ? <Link className="btn primary" href={`/trip/${myTrip.id}`}>Open your trip plan</Link> : <Link prefetch={false} className="btn primary" href={`/trip/new?from=${a.id}`}>Plan this trip your way</Link>)}
            {(a.category === "travel" || g?.kind === "team" || g?.kind === "recipe" || a.placeKind) && <PlanButton activityId={a.id} planDate={item?.planDate} label={g?.kind === "recipe" ? "Pick a night to cook it" : "Put a date on my board"} />}
            {u && a.status === "published" && <Together activityId={a.id} night={stopKindsOf(a).length > 0} />}
            {g?.kind === "recipe" && <Link className="btn" href={`/food/recipes/new?from=${a.id}`}>Make my own version</Link>}
            {u && a.submittedBy === u.id && !a.businessId && (
              <p className="small own-line"><span className="muted">You added this.</span> <Link prefetch={false} href={`/add?edit=${a.id}`} className="linkish">Edit</Link> <RemoveAddition id={a.id} title={a.title} next="/add" /></p>
            )}
            {a.status === "published" && <MinorActions activityId={a.id} />}
            {a.isDemo && <p className="muted small" style={{ margin: 0 }}>An idea to try anywhere: prices and times are typical, not for one place. Photo via Unsplash.</p>}
            {a.address && !claimedBy && <Link href={`/business?claim=${a.id}`} className="claim-link">Is this your business? Claim this location</Link>}
            {a.permission === "listing" && <p className="muted small" style={{ margin: 0 }}>{a.media.site ? (a.media.site.url.includes("wikimedia.org") ? `Photo: ${a.media.site.label} (free licence).` : `Photo from ${a.media.site.label}, shown with credit. Businesses can ask us to remove it.`) : a.media.mapTile ? "Map of the spot until we have a real photo." : league ? "The photo shows the sport, not this league. Via Unsplash." : "Illustrative photo via Unsplash."} Location © OpenStreetMap contributors.</p>}
            {g && <p className="muted small" style={{ margin: 0 }}>{g.photoNote ?? "Photo via Unsplash."} Check official sites for current prices and rules.</p>}
          </div>
        </article>

        {jumps.length > 1 && (
          <nav className="jump-bar" aria-label="On this page">
            {jumps.map((j) => <a key={j.id} href={`#${j.id}`}>{j.label}</a>)}
          </nav>
        )}

        {a.status === "published" && <RatingSection activityId={a.id} initial={ratings} signedIn={!!u} isPlace={!!a.address} />}

        {skill && <SkillVideos skill={skill} {...learn} guest={!u} id="learn" />}

        {guides.length > 0 && (
          <section className="detail-section">
            <CreatorGuideCards title="In creators' guides" guides={guides.map((g) => ({ id: g.id, title: g.title, photo: g.stops.find((s) => s.photo)?.photo, stops: g.stops.length, kind: g.kind, by: g.author.username }))} />
          </section>
        )}

        {(officialPosts.length > 0 || memberPosts.length > 0 || relevant.length > 0) && (
          <section className="detail-section" id="videos">
            {official && officialPosts.length > 0 && (
              <>
                <h2 className="section-title">From @{official.username}</h2>
                <div className="post-strip">{officialPosts.map((p) => <PostTile key={p.id} p={p} />)}</div>
                {theirs.length > officialPosts.length && <p><Link prefetch={false} href={`/u/${official.username}`} className="linkish small">See all {theirs.length} posts</Link></p>}
              </>
            )}
            {memberPosts.length > 0 && (
              <>
                <h2 className="section-title">{official ? "Posts from visitors" : "Posts from here"}</h2>
                <div className="post-strip">{memberPosts.map((p) => <PostTile key={p.id} p={p} />)}</div>
              </>
            )}
            {relevant.length > 0 && (
              <>
                <h2 className="section-title">Videos and posts like this</h2>
                <div className="post-strip">{relevant.map((p) => <PostTile key={p.id} p={p} />)}</div>
              </>
            )}
            <Link href="/reels" className="linkish small">Watch more in Reels →</Link>
          </section>
        )}

        {places && (
          <NearbyPlaces heading={places.heading} places={places.places} gear={places.gear} total={places.total} cityName={CITIES[city].name} center={CITIES[city].center}
            self={a.lat != null && a.lng != null ? { lat: a.lat, lng: a.lng, title: a.title } : undefined}
            mapHref={places.total ? `/map?for=${encodeURIComponent(a.id)}` : a.lat != null ? `/map?place=${encodeURIComponent(a.id)}` : undefined} />
        )}

        {g && (
          <section className="guide-body" id="guide">
            {g.photos.length > 1 && (
              <div className="guide-gallery">
                {g.photos.slice(1).map((p) => <img key={p} src={unsplash(p, 700, 0.66)} alt="" loading="lazy" />)}
              </div>
            )}
            {g.sections.map((s) => (
              <div key={s.heading} className="guide-section">
                <h2>{s.heading}</h2>
                {s.text && <p>{s.text}</p>}
                {s.items && (s.ordered ? <ol className="steps">{s.items.map((x) => <li key={x}>{x}</li>)}</ol> : <ul className="guide-list">{s.items.map((x) => <li key={x}>{x}</li>)}</ul>)}
              </div>
            ))}
            {g.links.length > 0 && (
              <div className="guide-section">
                <h2>Official links</h2>
                <div className="link-list">
                  {g.links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer">{l.label} ↗︎</a>)}
                </div>
              </div>
            )}
          </section>
        )}

        {!g && a.howToBegin.length > 0 && (
          <section className="detail-section" id="begin">
            <h2 className="section-title">How to begin</h2>
            <ol className="steps">{a.howToBegin.map((s) => <li key={s}>{s}</li>)}</ol>
            {a.accessibility && <p className="small"><b>Accessibility:</b> {a.accessibility}</p>}
            {a.bookingUrl && !a.address && !league && <OutLink activityId={a.id} className="btn" href={a.bookingUrl}>Booking & details ↗︎</OutLink>}
          </section>
        )}
      </div>
      {more.length > 0 && (
        <>
          <h2 className="section-title center" id="similar">{item?.state === "tried" || item?.state === "ongoing" ? "What to try next" : "Similar ideas"}</h2>
          <PinGrid recs={photosFirst(more, 5)} />
        </>
      )}
    </main>
  );
}
