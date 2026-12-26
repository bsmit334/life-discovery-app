// Lively's own pages and features, so a search like "change my password" or "who can see my board" finds the
// page that does it. A new page or feature that people would look for by name belongs in this list.
// tests/searchAll.test.ts checks that every link opens a real page.

export interface AppPage {
  title: string;
  /** One line on what it does. */
  about: string;
  href: string;
  icon: string;
  /** Other words people use for it. */
  also: string[];
  /** Needs an account: left out for signed-out visitors. */
  member?: true;
  admin?: true;
}

export const APP_PAGES: AppPage[] = [
  // Sections
  { title: "What's on", about: "Events in your city", href: "/events", icon: "calendar", also: ["events", "concerts", "shows", "calendar", "things to do", "tonight", "whats on"] },
  { title: "Plan something", about: "Birthdays, holidays, dates and nights out: ideas, then a plan", href: "/occasions", icon: "calendar", also: ["occasions", "big days", "plan an event", "holidays", "special occasion", "party ideas", "celebrate"] },
  { title: "2027 goals", about: "Set New Year's goals and track them all year, alone or with friends", href: "/2027", icon: "spark", also: ["2027", "2027 board with friends", "goal tracker", "new years goals", "new year's resolutions", "habit tracker", "track my goals", "new years resolutions", "resolutions", "goals", "yearly goals", "bucket list", "vision board", "year board", "goals with friends"] },
  { title: "Plan a birthday", about: "Places and ideas for the birthday person", href: "/occasions/birthday", icon: "star", also: ["birthday", "birthday party", "birthday dinner", "birthday ideas"] },
  { title: "Plan a date night", about: "Dinner and something to do together", href: "/occasions/date", icon: "heartline", also: ["date night", "date ideas", "anniversary", "romantic dinner"] },
  { title: "Find a restaurant", about: "Say what you like, how much and where", href: "/occasions/restaurant", icon: "store", also: ["restaurant finder", "where to eat", "dinner reservation"] },
  { title: "New Year's Eve", about: "Parties, dinners and who's open", href: "/occasions/new-years-eve", icon: "spark", also: ["nye", "new years", "new years eve", "countdown"] },
  { title: "Super Bowl", about: "Where to watch, or host it", href: "/occasions/super-bowl", icon: "play", also: ["superbowl", "super bowl party", "big game"] },
  { title: "Valentine's Day", about: "Plans for two, or for friends", href: "/occasions/valentines-day", icon: "heartline", also: ["valentines", "valentine", "galentines"] },
  { title: "Going out", about: "See where people are going tonight and this weekend", href: "/going", icon: "people", also: ["nightlife", "nights out", "tonight", "bars", "clubs", "im going"] },
  { title: "Watch", about: "Games on TV, new movies and watch parties", href: "/watch", icon: "play", also: ["watch party", "sports on tv", "movies", "game tonight", "hockey game"] },
  { title: "Food", about: "Places to eat and recipes to cook", href: "/food", icon: "store", also: ["restaurants", "eat", "cafes", "places to eat", "dinner", "lunch"] },
  { title: "Recipes", about: "Cook something new, or write your own", href: "/food?tab=cook", icon: "note", also: ["cook", "cooking", "my recipes", "meal ideas"] },
  { title: "Music", about: "New releases in every genre, and artists to try", href: "/music", icon: "sound", also: ["new music", "songs", "albums", "artists", "new releases", "playlist", "apple music", "spotify"] },
  { title: "Live music near you", about: "Upcoming gigs and concerts", href: "/music?tab=live", icon: "ticket", also: ["live music", "gigs", "concerts", "bands"] },
  { title: "Travel", about: "Day trips and bigger trips", href: "/travel", icon: "map", also: ["trips", "day trips", "vacation", "getaway", "road trip"] },
  { title: "Plan a trip", about: "Your own days, stops, budget and packing list, alone or with friends", href: "/trip/new", icon: "map", also: ["trip planner", "itinerary", "my trips", "packing list", "travel plan", "vacation plan"], member: true },
  { title: "Gym and sports", about: "Training programs, classes and places to train", href: "/gym", icon: "trend", also: ["gym", "fitness", "workout", "sports", "training", "exercise"] },
  { title: "Training programs", about: "A program for your goal, sport and days per week", href: "/gym?tab=programs", icon: "trend", also: ["workout plan", "program finder", "workout program", "lifting program"] },
  { title: "Exercise guide", about: "How to do each move", href: "/gym?tab=moves", icon: "note", also: ["exercises", "moves", "how to lift", "form"] },
  { title: "Fitness classes", about: "Boxing, dance, spin and more near you", href: "/gym?tab=classes", icon: "calendar", also: ["classes", "studios", "martial arts", "yoga classes"] },
  { title: "Gyms, pools and rinks", about: "Places to train near you", href: "/gym?tab=places", icon: "pin", also: ["gyms", "pools", "rinks", "arenas", "swimming pool"] },
  { title: "Rec leagues", about: "Adult leagues you can join, with or without a team", href: "/leagues", icon: "people", also: ["league", "join a team", "adult league", "beer league", "hockey league", "basketball league", "volleyball league", "soccer league", "softball", "slo pitch", "dodgeball", "sport and social club"] },
  { title: "Style", about: "Shops, thrift and ideas for what to wear", href: "/style", icon: "store", also: ["fashion", "clothes", "shopping", "outfits"] },
  { title: "Thrift and vintage", about: "Second-hand shops near you", href: "/style?tab=thrift", icon: "store", also: ["thrift", "vintage", "second hand", "used clothes"] },
  { title: "Careers", about: "Explore jobs and how to get into them", href: "/careers", icon: "trend", also: ["jobs", "work", "career quiz", "resume", "career plan"] },
  { title: "All jobs, A to Z", about: "Every occupation in Canada", href: "/careers/all", icon: "grid", also: ["occupations", "job list", "every job"] },
  { title: "Certifications and licences", about: "Tickets, courses and licences that lead to work", href: "/careers/certifications", icon: "ticket", also: ["certificates", "certifications", "licences", "smart serve", "tickets", "courses"] },
  { title: "Side hustles", about: "Ways to earn money, step by step", href: "/hustles", icon: "money", also: ["make money", "side hustle", "side job", "earn money", "extra cash", "reselling"] },
  { title: "Skills", about: "Learn something new, or share a video of what you can do", href: "/skills", icon: "star", also: ["learn", "lessons", "tutorials", "how to", "hobbies", "crafts", "pastimes"] },
  { title: "Swipe things to do", about: "Right to save, left to pass, alone or with friends", href: "/swipe", icon: "stack", also: ["swipe", "tinder", "cards", "help us decide", "what should we do"] },
  { title: "Guide", about: "Tell us your mood and get a plan", href: "/guide", icon: "spark", also: ["ideas for me", "im bored", "bored", "help me choose", "suggestions", "date ideas"] },
  { title: "Map", about: "Everything near you on a map", href: "/map", icon: "map", also: ["near me", "nearby", "directions", "around me"] },
  { title: "Saved places", about: "Every place you've saved, your usual spots, and who's going", href: "/saved", icon: "bookmark", also: ["saved locations", "my places", "saved bars", "favourite places", "favorites", "usual spots", "bookmarks"], member: true },
  { title: "Who's going on the map", about: "Where people are going tonight", href: "/map?mine=tonight", icon: "people", also: ["whos going", "most popular", "popular tonight", "busy tonight", "friends going"] },
  { title: "New here?", about: "New to the city: where people go and what they do", href: "/new-here", icon: "compass", also: ["new to the city", "new in town", "just moved", "visiting", "where do people go", "tourist", "popular places"] },
  { title: "Reels", about: "Videos from people near you", href: "/reels", icon: "reels", also: ["videos", "clips", "shorts"] },
  { title: "Explore", about: "Search and browse everything", href: "/discover", icon: "search", also: ["discover", "browse", "search"] },
  { title: "Ideas picked for you", about: "Things to try, matched to what you like", href: "/discover?all=1", icon: "spark", also: ["for you", "ideas", "recommendations"] },
  { title: "Near me", about: "Places closest to you first", href: "/discover?find=1&near=me", icon: "pin", also: ["nearby", "close by", "around me"] },
  { title: "Free places", about: "Parks, libraries, courts and more that cost nothing", href: "/discover?find=1&only=free", icon: "ticket", also: ["free", "free things to do", "no money"] },
  { title: "Schools and communities", about: "Pages for your campus or group", href: "/c", icon: "people", also: ["school", "campus", "western", "fanshawe", "university", "college", "community"] },
  // Friends and plans
  { title: "Plan a night out", about: "Pick stops, invite friends and vote", href: "/plan/new", icon: "calendar", member: true, also: ["plan", "make a plan", "new plan", "invite friends to a bar", "group plan", "night out", "hang out", "invite to event"] },
  { title: "Ask someone out", about: "Pick a few ideas and send one link they can answer", href: "/plan/date", icon: "heartline", member: true, also: ["date", "plan a date", "date night", "ask out", "dating", "first date"] },
  { title: "Friends and plans", about: "Your friends, invites and plans together", href: "/friends", icon: "people", member: true, also: ["friends", "my plans", "plans", "invites", "invitations", "shared boards"] },
  { title: "Your calendar", about: "Connect Apple, Google or Outlook, and see what's coming up", href: "/calendar", icon: "calendar", member: true, also: ["calendar", "connect calendar", "sync calendar", "google calendar", "apple calendar", "iphone calendar", "outlook", "ical", "my schedule", "upcoming"] },
  { title: "Find friends", about: "Search people by name or username", href: "/people", icon: "adduser", member: true, also: ["add friends", "people", "find people", "search people", "suggestions", "follow people"] },
  { title: "Invite friends", about: "Your link for friends who aren't on Lively", href: "/invite", icon: "share", member: true, also: ["invite", "invite link", "referral", "share lively"] },
  { title: "Following", about: "Posts from people you follow", href: "/feed", icon: "people", member: true, also: ["feed", "friends posts", "following feed"] },
  { title: "Messages", about: "Chats and group chats", href: "/messages", icon: "chat", member: true, also: ["chat", "dm", "dms", "inbox", "group chat", "group chats", "direct messages", "text"] },
  { title: "Notifications", about: "What's new for you", href: "/notifications", icon: "bell", member: true, also: ["alerts", "activity", "requests"] },
  { title: "Host a watch party", about: "Pick a game or movie and invite people", href: "/watch/new", icon: "play", member: true, also: ["watch party", "movie night", "game night"] },
  // Yours
  { title: "Life Board", about: "Everything you've saved and want to do", href: "/board", icon: "board", member: true, also: ["board", "my board", "vision board", "saved", "bookmarks", "bucket list", "goals", "collage", "flow chart", "shared album", "photo album", "customize", "customise", "board colours", "background", "font", "layout"] },
  { title: "Workout plan", about: "Make your own plan, follow it and see your progress", href: "/board?book=workout", icon: "weights", member: true, also: ["make a workout plan", "workout planner", "routine", "gym plan", "training plan", "log a workout", "workout log", "sets and reps", "lifting", "rest timer"] },
  { title: "Cookbook", about: "Your recipes in one place, with a meal plan and shopping list", href: "/board?book=cookbook", icon: "pot", member: true, also: ["make a cookbook", "recipe book", "my recipes", "meal plan", "meal planner", "meal prep", "shopping list", "grocery list", "groceries"] },
  { title: "Your own list", about: "Books, movies, a wish list, gifts or anything you collect", href: "/board?book=collection", icon: "grid", member: true, also: ["collection", "reading list", "books to read", "movies to watch", "watchlist", "wish list", "wishlist", "gift ideas", "plants", "tracker", "my lists"] },
  { title: "Share your board", about: "A picture of it for Instagram and other apps", href: "/board?share=1", icon: "share", member: true, also: ["share board", "share my board", "instagram story", "instagram", "tiktok", "snapchat", "post my board"] },
  { title: "Save photos from your board", about: "One or many, to your phone or computer", href: "/board?save=1", icon: "download", member: true, also: ["save photos", "download photos", "download my photos", "save pictures", "camera roll", "export photos"] },
  { title: "Journal", about: "A private page for every day or week, on your board", href: "/board?journal=open", icon: "book", member: true, also: ["journal", "diary", "daily journal", "weekly journal", "gratitude", "mood", "write", "goal tracker", "habit tracker", "habits", "track my goals", "training log"] },
  { title: "Journey", about: "What you've tried, with your notes and photos", href: "/board?tab=journey", icon: "journey", member: true, also: ["tried", "diary", "memories", "history", "reflections"] },
  { title: "Your weekend picks", about: "Ideas picked for this weekend", href: "/weekend", icon: "calendar", member: true, also: ["weekend", "this weekend", "weekend ideas"] },
  { title: "Your recap", about: "What you did this month, ready to share", href: "/recap", icon: "spark", member: true, also: ["recap", "wrapped", "monthly summary", "stats"] },
  { title: "Your 2026 in Lively", about: "Your year as pages for your Instagram story", href: "/recap/2026", icon: "spark", member: true, also: ["2026", "my 2026", "year in review", "year recap", "yearly recap", "wrapped", "my year", "best of 2026", "new year"] },
  { title: "Your profile", about: "Your posts, photo and page design", href: "/profile", icon: "user", member: true, also: ["profile", "my profile", "my posts", "my account", "design profile", "highlights"] },
  { title: "Food diary", about: "Track calories and macros, only you see it", href: "/food/diary", icon: "note", member: true, also: ["calories", "calorie tracker", "track food", "macros", "macro tracker", "track macros", "log food", "meals", "protein", "carbs", "fat"] },
  { title: "Write a recipe", about: "Add your own recipe", href: "/food/recipes/new", icon: "note", member: true, also: ["add recipe", "new recipe", "create recipe"] },
  { title: "My fitness plans", about: "Plans you've made or saved", href: "/gym?tab=mine", icon: "trend", member: true, also: ["my workouts", "my plan", "my programs"] },
  { title: "Make a fitness plan", about: "Build your own workouts", href: "/gym/plans/new", icon: "trend", member: true, also: ["new workout", "create workout", "custom program"] },
  // Making things
  { title: "Create a post or reel", about: "Share photos or a video", href: "/new", icon: "create", member: true, also: ["post", "new post", "upload", "add photos", "create reel", "share a photo", "upload video"] },
  { title: "Add a story", about: "Share a moment for 24 hours", href: "/stories/new", icon: "camera", member: true, also: ["story", "stories", "new story", "make a story"] },
  { title: "Story archive", about: "Your past stories", href: "/stories/archive", icon: "archive", member: true, also: ["old stories", "past stories"] },
  { title: "Story settings", about: "Close friends and who can reply", href: "/stories/settings", icon: "gear", member: true, also: ["close friends", "hide story", "story replies", "story privacy"] },
  { title: "Add a place or activity", about: "Missing something? Put it on Lively", href: "/add", icon: "plus", member: true, also: ["add place", "add a place", "suggest a place", "missing place", "submit"] },
  { title: "Post an event", about: "Add something that's happening", href: "/events/new", icon: "calendar", member: true, also: ["add event", "create event", "new event", "host event", "promote event"] },
  // Settings and help
  { title: "Settings", about: "Your account and choices", href: "/settings", icon: "gear", member: true, also: ["account", "preferences", "options", "delete account", "download my data", "interests"] },
  { title: "Switch account or log out", about: "Use another account on this device", href: "/settings#accounts", icon: "people", member: true, also: ["log out", "logout", "sign out", "switch account", "change account", "add account", "second account", "multiple accounts", "other account"] },
  { title: "Edit profile", about: "Name, username, bio and photo", href: "/settings#profile", icon: "user", member: true, also: ["change username", "change my username", "new username", "handle", "change name", "bio", "profile picture", "avatar", "change photo"] },
  { title: "Privacy and sharing", about: "Who can see your board and find you", href: "/settings#sharing", icon: "lock", member: true, also: ["privacy", "private", "who can see my board", "hide me", "blocked", "blocked accounts", "unblock", "block someone", "who can find me"] },
  { title: "Phone alerts", about: "Choose what buzzes your phone", href: "/settings#alerts", icon: "bell", member: true, also: ["push notifications", "turn off notifications", "notification settings"] },
  { title: "Email reminders", about: "Reminders about your plans", href: "/settings#reminders", icon: "bell", member: true, also: ["reminders", "emails", "email settings"] },
  { title: "Message settings", about: "Who can message you", href: "/settings#messages", icon: "chat", member: true, also: ["message requests", "who can message me", "read receipts", "seen"] },
  { title: "Reset your password", about: "Get a link by email", href: "/forgot-password", icon: "lock", also: ["password", "change password", "forgot password", "cant log in"] },
  { title: "Creator studio", about: "How your posts and guides are doing", href: "/studio", icon: "trend", member: true, also: ["creator", "views", "insights", "analytics", "earn", "make a guide"] },
  { title: "Lively for creators", about: "How creators can earn and grow", href: "/creators", icon: "star", also: ["creator program", "become a creator", "influencer"] },
  { title: "Business dashboard", about: "Claim your listing, post deals and clips", href: "/business", icon: "store", member: true, also: ["business", "claim listing", "claim my business", "my business", "promote business"] },
  { title: "Advertise on Lively", about: "Ways to feature your business", href: "/advertisers", icon: "store", also: ["ads", "advertise", "advertising", "sponsor", "featured"] },
  { title: "Contact and complaints", about: "Get help or report a problem", href: "/contact", icon: "chat", also: ["help", "support", "contact", "report", "report a problem", "complaint", "customer service", "takedown"] },
  { title: "Give feedback", about: "Tell us what to fix or build", href: "/feedback", icon: "note", member: true, also: ["feedback", "survey", "suggest a feature", "bug"] },
  { title: "Community guidelines", about: "What belongs on Lively", href: "/guidelines", icon: "flag", also: ["rules", "guidelines", "safety"] },
  { title: "Privacy Policy", about: "What we keep and why", href: "/privacy", icon: "lock", also: ["data", "my data", "privacy policy"] },
  { title: "Terms of Use", about: "The agreement for using Lively", href: "/terms", icon: "note", also: ["terms", "legal", "terms of service"] },
  { title: "Admin", about: "Curator tools", href: "/admin", icon: "tools", member: true, admin: true, also: ["moderation", "reports", "analytics"] },
];
