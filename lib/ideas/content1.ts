// Hand-written descriptions for the master-list ideas (Dec 21, 2026), city-neutral so London
// and Toronto share them. Each entry: [description, English Wikipedia article whose free lead
// photo shows the subject (see lib/wikiphotos.ts), words to search for "near you" when the
// idea has no named place].
export type IdeaText = [desc: string, wiki?: string, search?: string];

export const IDEA_TEXT_1: Record<string, IdeaText> = {
  // Trading cards
  "pok-mon-tcg-collecting": ["Collect Pokémon cards by opening booster packs, trading for the ones you're missing and filling a binder by set. Card shops sell single cards too, so you can pick up a favourite without buying packs.", "Pokémon Trading Card Game", "Pokémon card shop"],
  "pok-mon-tcg-league-play": ["Play the Pokémon card game against real people at weekly league nights. Stores lend or sell beginner decks, and players are used to teaching newcomers the rules.", "Pokémon Trading Card Game", "Pokémon league game store"],
  "magic-the-gathering-commander-draft-friday-night": ["Magic is the original trading card game. Friday Night Magic and draft nights at game stores are the easiest way in: you open packs at the table, build a deck and play a few rounds with strangers who quickly become regulars.", "Magic: The Gathering", "Friday Night Magic"],
  "one-piece-card-game": ["A newer card game based on the One Piece anime, with starter decks that are ready to play out of the box. Local stores run weekly events where new players are common.", "One Piece Card Game", "One Piece card game event"],
  "disney-lorcana": ["Disney's trading card game is known for being easy to learn and friendly at the table. Grab a starter deck and drop in to a store's casual league night.", "Disney Lorcana", "Lorcana league"],
  "yu-gi-oh": ["A long-running card game with fast, combo-heavy duels. Stores run weekly tournaments called locals; watch one first, then bring a structure deck and ask for a casual match.", "Yu-Gi-Oh! Trading Card Game", "Yu-Gi-Oh tournament"],
  "digimon-flesh-and-blood-star-wars-unlimited": ["Smaller card game communities where the regulars know each other and are keen to teach. Ask a game store which of these it runs and borrow a deck for your first night.", "Collectible card game", "card game store events"],
  "sports-cards-hockey-basketball-baseball-football": ["Collect hockey, basketball, baseball or football cards: chase rookie cards, open boxes, join group breaks and get the best ones graded. Card shops will tell you what's worth keeping.", "Trading card", "sports card shop"],
  "card-grading-psa-bgs-cgc": ["Grading companies like PSA, BGS and CGC check a card's condition and seal it in a case with a score, which can raise its value. Learn to spot centring, corner and surface flaws before you pay to submit.", "Trading card", "card grading submission"],
  "card-shows-and-expos": ["Card shows fill a hall with dealer tables where you can buy, sell and trade in person. Bring a list of what you want, cash for small deals, and a binder of trades.", "Trading card", "card show"],

  // Toys
  "lego-building-sets": ["Building LEGO sets is a big adult hobby: detailed display models of cars, buildings and botanicals that take an evening or a month. Start with a mid-size set you'd actually want on a shelf.", "Lego", "LEGO store"],
  "lego-mocs-my-own-creations": ["MOCs are LEGO models you design yourself. Sort the bricks you have, build something small from your own idea, and share photos online for feedback; free tools like Studio let you design digitally first.", "Lego", "LEGO store"],
  "lego-user-group-build-nights": ["Adult LEGO fans meet in user groups to build together, swap bricks and plan public displays. If there isn't one near you, a build night at a café or library is easy to start.", "Lego", "LEGO user group"],
  "funko-pops": ["Collect the vinyl Pop! figures of characters from films, games and shows. Most people pick a theme, like one franchise, so the shelf tells a story; store exclusives are the fun hunt.", "Funko", "Funko Pop store"],
  "action-figures-marvel-legends-star-wars-black-se": ["Collect detailed six-inch figures like Marvel Legends and Star Wars Black Series and pose them on a shelf. Comic and toy shops get new waves regularly, and trades with other fans are common.", "Action figure", "action figure store"],
  "hot-wheels-diecast-cars": ["Hunting for Hot Wheels and other diecast cars costs a couple of dollars a car. Learn to spot rare Treasure Hunts on store pegs, then trade at diecast meets.", "Hot Wheels", "diecast car shop"],
  "blind-boxes-and-designer-toys-pop-mart-labubu-so": ["Designer toys from brands like Pop Mart and Sonny Angel come in sealed blind boxes, so you don't know which figure you'll get. Collectors trade duplicates to finish a series.", "Designer toy", "Pop Mart blind box store"],
  "anime-figures-and-merch": ["Collect scale figures, plushies and merch from your favourite anime. Anime shops and conventions are where to see figures in person before you buy, and to spot fakes.", "Anime", "anime store"],
  "plush-collecting-squishmallows-jellycat": ["Collect soft toys like Squishmallows and Jellycat, which release new characters every season. Gift shops and toy stores restock often, and collectors trade online.", "Stuffed toy", "Jellycat Squishmallows store"],
  "model-kits-gunpla-tamiya": ["Build plastic model kits like Gundam (Gunpla) robots or Tamiya cars and planes, then paint and detail them. Gunpla snaps together without glue, so it's an easy first kit.", "Gunpla", "hobby shop model kits"],
  "model-trains": ["Build a model railway layout with scenery, buildings and running trains. Model railway clubs have big shared layouts you can run trains on before you build your own.", "Rail transport modelling", "model railway club"],
  "rc-cars-boats-and-drones": ["Build, race and fly radio-controlled cars, boats and drones. Hobby shops sell ready-to-run kits, and RC clubs have tracks and ponds where beginners are welcome.", "Radio-controlled car", "RC hobby shop"],

  // Media
  "vinyl-records": ["Dig through crates at record stores for albums to play on a turntable. Used bins are cheap, staff give good recommendations, and Record Store Day each April brings special releases.", "Phonograph record", "record store"],
  "comic-books": ["Read and collect comics: set up a weekly pull list at a comic shop, hunt back issues, or read graphic novels. Free Comic Book Day each May is a good first visit.", "Comic book", "comic shop"],
  "manga-collecting": ["Collect manga series volume by volume. Bookstores and anime shops stock the popular series, and libraries lend manga free if you want to read before you buy.", "Manga", "manga store"],
  "retro-video-games": ["Collect old cartridges and consoles from Nintendo, Sega and PlayStation. Retro game shops test what they sell, which matters when you're starting out.", "Retrogaming", "retro video game store"],
  "rare-and-used-books": ["Browse used bookshops for first editions, old local history and cheap paperbacks. Booksellers love talking about what they have, and library book sales are full of finds.", "Antiquarian book trade", "used bookstore"],
  "movie-collecting-4k-criterion-vhs": ["Collect films on 4K disc, Criterion editions or even VHS. Physical copies don't disappear from streaming, and used shops and thrift stores are where the cheap finds are.", "Criterion Collection", "used movie store"],
  "cassette-tapes": ["Cassettes are back: bands sell new releases on tape, and thrift stores have boxes of old ones. You'll need a cheap player to start.", "Cassette tape", "record store cassettes"],

  // Classic
  "coins-numismatics": ["Collect coins: Canadian circulation coins, error coins, old currency or silver bullion. Start by checking your change for special editions, then visit a coin shop or club meeting.", "Numismatics", "coin shop"],
  "stamps-philately": ["Collect stamps from around the world or one theme you love. Stamp clubs and dealers sell big mixed lots cheaply, which is the easiest way to start an album.", "Philately", "stamp club"],
  "sneakers": ["Collect, clean and resell sneakers. Learn how releases and resale apps work, and look after the pairs you wear; consignment stores are where to see rare pairs in person.", "Sneaker collecting", "sneaker store"],
  "watches": ["Get into watches with an affordable mechanical piece from brands like Seiko or Orient. Learn how movements work, and visit a local watchmaker or watch meetup to see more.", "Watch", "watch shop"],
  "vintage-clothing": ["Hunt for vintage clothing at thrift stores, flea markets and vintage shops. Go often, check fabric and labels, and get to know which shops get the best donations.", "Vintage clothing", "vintage clothing store"],
  "antiques-and-vintage-decor": ["Find antique furniture, dishes and decor at antique malls and flea markets. Haggling is expected, and it's a good way to furnish a place with character for less.", "Antique", "antique market"],
  "rocks-minerals-and-crystals": ["Collect rocks, minerals and crystals, from shop specimens to stones you find yourself. Rock and gem shows sell good pieces cheaply, and local clubs run collecting trips.", "Mineral collecting", "rock and mineral shop"],
  "fossils-and-meteorites": ["Collect fossils and meteorites, or find your own fossils on legal collecting trips. Museums and rock shows are the place to learn what's real.", "Fossil collecting", "fossil shop"],
  "pins-and-enamel-pins": ["Collect enamel pins from artists, bands and parks and display them on a bag, jacket or pin board. They're cheap, and pin trading at conventions is very friendly.", "Lapel pin", "enamel pin shop"],
  "sports-memorabilia": ["Collect jerseys, signed items and game-used gear from your teams. Buy from trusted dealers with authentication, and look out for signing events.", "Sports memorabilia", "sports memorabilia store"],
  "postcards-and-maps": ["Collect old postcards and maps, which are cheap and full of local history. Antique shops and paper shows have boxes to dig through.", "Postcard", "antique shop"],
  "plants-rare-houseplants": ["Collect rare houseplants like aroids, hoyas, succulents and cacti. Start with easier plants, swap cuttings with other collectors, and visit plant shops and plant swaps.", "Houseplant", "plant shop"],
  "fragrances": ["Explore perfumes and colognes by sampling before you buy a full bottle. Department store counters and decant sellers let you try lots of scents cheaply.", "Perfume", "perfume shop"],

  // Clay
  "pottery-wheel-throwing": ["Learn to throw bowls and mugs on a pottery wheel. A beginner course of a few weeks covers centring clay, pulling walls, trimming and glazing; expect your first pieces to be wobbly, which is part of the fun.", "Pottery", "pottery class"],
  "hand-building-pottery": ["Make pottery by hand with pinch, coil and slab techniques, no wheel needed. It's an easier first class than the wheel and works well for planters, plates and sculptures.", "Pottery", "pottery class"],
  "paint-your-own-pottery": ["Pick a plain ceramic piece at a studio, paint it, and they glaze and fire it for you to pick up a week later. No skill needed, which makes it a good date or group night.", "Ceramic painting", "paint your own pottery"],
  "polymer-clay-jewellery": ["Make earrings and charms from polymer clay that bakes hard in a home oven. A starter kit, a blade and earring hooks are all you need.", "Polymer clay", "polymer clay supplies"],

  // Fibre
  "knitting": ["Knit scarves, hats and eventually sweaters with two needles and yarn. Yarn shops run beginner classes, and knit nights at cafés and libraries are full of people happy to fix your mistakes.", "Knitting", "yarn shop knitting class"],
  "crochet": ["Crochet uses one hook to make tops, bags, blankets and small stuffed toys (amigurumi). It's very popular with people in their 20s, and a first project takes an evening.", "Crochet", "crochet class"],
  "embroidery": ["Stitch designs onto fabric in a hoop, or customise jeans and jackets. A beginner kit with a pattern teaches the basic stitches in an afternoon.", "Embroidery", "embroidery class"],
  "cross-stitch": ["Cross-stitch is counted needlework on a grid: follow a pattern one X at a time. It's relaxing, cheap and easy to do in front of the TV.", "Cross-stitch", "craft store cross stitch"],
  "weaving": ["Weave wall hangings, scarves and fabric on a frame or floor loom. Weaving guilds teach classes and often lend or rent looms.", "Weaving", "weaving guild"],
  "spinning-yarn": ["Spin your own yarn from wool with a drop spindle or a spinning wheel. Spinning guilds teach beginners and let you try wheels before you buy one.", "Spinning (textiles)", "spinning guild"],
  "sewing-and-garment-making": ["Sew and alter your own clothes. Start with a simple pattern like pyjama pants or a tote bag; fabric stores and sewing studios run beginner machine classes.", "Sewing", "sewing class"],
  "upcycling-and-visible-mending": ["Rework thrifted clothes and repair worn ones with visible patches and stitching. Repair cafés and sewing studios are good places to learn.", "Visible mending", "repair cafe"],
  "quilting": ["Piece fabric into quilt tops and stitch the layers together, from traditional patterns to modern designs. Quilt shops run beginner classes and guild meetings.", "Quilting", "quilt shop"],
  "macram": ["Tie knots in cord to make plant hangers and wall hangings. Three or four basic knots cover most patterns, and a workshop gets you a finished piece in one sitting.", "Macramé", "macrame workshop"],
  "tufting-rugs": ["Make a rug with a tufting gun that shoots yarn through cloth on a frame. Studios run one-day workshops where you design and take home your own small rug.", "Tufting", "rug tufting workshop"],
  "basket-making": ["Weave baskets from reed, willow or other fibres. Workshops supply the materials and you leave with a finished basket.", "Basket weaving", "basket weaving workshop"],
  "felting-needle-and-wet": ["Shape wool into small figures with a barbed needle, or into fabric with soap and water. Needle felting kits are cheap and a first animal takes an evening.", "Felt", "needle felting workshop"],
  "screen-printing-t-shirts": ["Print your own designs on shirts and tote bags with a screen, ink and a squeegee. Print studios run intro workshops where you burn a screen and print a few shirts.", "Screen printing", "screen printing workshop"],

  // Wood & metal
  "woodworking": ["Make cutting boards, shelves and eventually furniture from wood. Community woodshops and makerspaces have the tools and run safety courses, so you don't need a garage full of gear.", "Woodworking", "woodworking class"],
  "wood-turning-lathe": ["Shape bowls, pens and spindles on a lathe. A short course teaches tool control and safety; pens are the classic first project.", "Woodturning", "woodturning class"],
  "whittling-and-wood-carving": ["Carve small figures and spoons with a knife and a block of soft wood. A sharp knife, a thumb guard and basswood are all you need.", "Whittling", "wood carving class"],
  "spoon-carving": ["Carve a wooden spoon from freshly cut green wood with an axe and knives. Workshops teach safe knife grips and send you home with your first spoon.", "Spoon carving", "spoon carving workshop"],
  "epoxy-resin-river-tables-and-art": ["Pour coloured epoxy resin to make river tables, coasters and art. Resin needs ventilation and careful mixing, so a class is the best place to start.", "Epoxy", "epoxy resin class"],
  "blacksmithing-and-forging": ["Heat steel in a forge and hammer it into hooks, bottle openers or a knife. Intro forging classes put a hammer in your hand on day one.", "Blacksmith", "blacksmithing class"],
  "jewellery-making-silversmithing": ["Make rings and pendants from silver: saw, solder, shape and polish. Jewellery studios run beginner classes where you finish a ring in a day or two.", "Silversmith", "jewellery making class"],
  "welding-basics": ["Learn to join metal with MIG or stick welding, for repairs, art or a path into the trades. College continuing-education courses supply the gear and safety training.", "Welding", "welding course"],
  "leatherworking": ["Cut, stitch and finish leather into wallets, belts and bags. A starter kit with a pattern makes a card wallet your first project.", "Leather crafting", "leathercraft supplies"],

  // Glass & paper
  "stained-glass": ["Cut coloured glass, wrap the edges in copper foil and solder the pieces into a sun catcher or panel. Classes supply the tools and you take home your piece.", "Stained glass", "stained glass class"],
  "glass-blowing": ["Gather molten glass on a pipe and blow and shape it into a vase or ornament with an instructor. Taster sessions let you make a piece in an hour or two.", "Glassblowing", "glass blowing class"],
  "fused-glass": ["Arrange cut glass into designs that melt together in a kiln, for dishes, jewellery and sun catchers. Workshops fire your piece and you collect it later.", "Glass fusing", "fused glass workshop"],
  "bookbinding": ["Fold, stitch and bind your own notebooks and journals. A first stitched pamphlet needs only paper, an awl, thread and a needle.", "Bookbinding", "bookbinding workshop"],
  "calligraphy-and-hand-lettering": ["Learn beautiful lettering with a brush pen or a pointed pen and ink. Practise drills daily for a few weeks and your cards and signs will show it.", "Calligraphy", "calligraphy class"],
  "origami": ["Fold paper into animals, flowers and geometric shapes. All you need is square paper and a free diagram or video.", "Origami", "origami"],
  "scrapbooking-and-junk-journaling": ["Keep memories in a scrapbook or a junk journal of tickets, photos and paper scraps. Craft stores sell supplies, but receipts and wrappers work too.", "Scrapbooking", "craft store scrapbooking"],
  "card-making": ["Make greeting cards with stamps, die-cuts and paper. Craft stores run card-making classes, and handmade cards make the best gifts.", "Greeting card", "card making class"],
  "paper-marbling": ["Float ink or paint on water, swirl it into patterns and lift it onto paper. Suminagashi needs just ink, water and a tray.", "Paper marbling", "paper marbling workshop"],

  // Home
  "candle-making": ["Pour soy or beeswax candles with your own scents and containers. A kit makes your first batch, and candle workshops are a fun group night.", "Candle", "candle making workshop"],
  "soap-making": ["Make bar soap from scratch with oils and lye (cold process), or melt-and-pour soap with no lye at all. Start with melt-and-pour; take a class before handling lye.", "Soap", "soap making class"],
  "terrarium-building": ["Build a small glass garden with layers of stones, soil, moss and plants. Plant shops run terrarium workshops where everything is supplied.", "Terrarium", "terrarium workshop"],
  "flower-arranging-and-dried-flowers": ["Learn to arrange fresh or dried flowers into bouquets and centrepieces. Florists run workshops and you take home what you make.", "Floral design", "flower arranging workshop"],
  "wreath-making-seasonal": ["Make a wreath from greenery, dried flowers or grapevine for the season. Garden centres and florists run wreath workshops in late fall.", "Wreath", "wreath making workshop"],
  "furniture-flipping": ["Buy worn furniture cheaply, then sand, paint or refinish it to keep or sell. Habitat ReStores and online marketplaces are where the bargains are.", "Furniture refinishing", "Habitat ReStore"],
  "mosaics": ["Arrange broken tile and glass into pictures and grout them in. Coasters and stepping stones are good first projects.", "Mosaic", "mosaic workshop"],
  "beading-and-friendship-bracelets": ["Make beaded and string friendship bracelets to wear and trade at concerts. Bead shops and craft stores have everything, and it's easy to do with friends.", "Friendship bracelet", "bead store"],

  // Tabletop crafts
  "miniature-painting-warhammer-d-d-minis": ["Paint and base tabletop miniatures for Warhammer or D&D. Warhammer stores run free painting sessions for beginners and give you a model to try.", "Miniature figure (gaming)", "Warhammer store"],
  "cosplay-making": ["Make costumes and props of characters you love, from sewing to foam armour, then wear them to a convention. Cosplay groups share patterns and tips.", "Cosplay", "comic con"],
  "3d-printing": ["Design objects on a computer and print them in plastic. Library makerspaces often let you print for free or cheaply after a short orientation.", "3D printing", "library makerspace 3D printing"],
  "laser-cutting": ["Design flat pieces on a computer and cut or engrave them from wood and acrylic with a laser. Makerspaces offer training sessions on their laser cutters.", "Laser cutting", "makerspace laser cutter"],

  // Visual
  "drawing-and-sketching": ["Learn to draw from what you see, the base of every visual art. A sketchbook, a pencil and 15 minutes a day go a long way; drop-in classes help with the fundamentals.", "Drawing", "drawing class"],
  "life-drawing-figure-drawing": ["Draw a live model in short timed poses at a drop-in session. Bring paper and charcoal or pencil; everyone is there to practise, so nobody watches your work.", "Figure drawing", "life drawing drop-in"],
  "watercolour": ["Paint with watercolours, which are cheap, portable and good for landscapes and sketches on the go. A small set, one round brush and good paper are enough.", "Watercolor painting", "watercolour class"],
  "acrylic-painting": ["Acrylics dry fast and are easy to fix, so they're the friendliest paint for beginners. Classes walk you through a full painting in a session or two.", "Acrylic painting", "acrylic painting class"],
  "oil-painting": ["Oil paint blends slowly and richly, the classic medium of the old masters. Take a class to learn safe solvents and how to build up layers.", "Oil painting", "oil painting class"],
  "sip-and-paint-nights": ["An instructor walks the room through painting the same picture step by step while you have a drink. No skill needed, and you leave with a finished canvas.", "Paint and sip", "paint and sip"],
  "urban-sketching": ["Draw the city on location: buildings, cafés and street scenes. Urban Sketchers groups meet regularly and share their sketchbooks at the end.", "Urban Sketchers", "urban sketchers"],
  "printmaking-lino-block": ["Carve a design into lino or wood, roll ink on it and print by hand. A beginner kit makes cards and posters; print studios run intro workshops.", "Linocut", "printmaking workshop"],
  "mural-and-street-art": ["Join community mural projects or learn spray-paint and mural techniques at legal walls. Arts councils post calls for volunteers and artists.", "Mural", "community mural project"],
  "digital-illustration-procreate": ["Draw and paint on a tablet with apps like Procreate. Free brushes and tutorials make it easy to learn, and you can undo anything.", "Digital illustration", "digital illustration class"],
  "tattoo-art-flash-design": ["Design tattoo flash: bold, simple drawings made to be tattooed. A strong portfolio of flash is the first step toward an apprenticeship.", "Flash (tattoo)", "tattoo studio"],
  "gallery-hopping": ["Visit galleries and museums to see local and touring art. Most small galleries are free, and openings are social nights with the artists.", "Art gallery", "art gallery"],

  // Photo & video
  "photography-digital": ["Learn to use a camera in manual mode: shutter speed, aperture and ISO, plus composition. Any camera works, including your phone, and photo walks are a good way to practise.", "Photography", "photography class"],
  "film-photography": ["Shoot 35mm film on an old camera, then get your rolls developed and scanned. Thrift-store cameras are cheap, and every roll is a surprise.", "Film photography", "film photo lab"],
  "photo-walks": ["Walk a neighbourhood with a group, each shooting what catches your eye, then share photos afterwards. A phone camera is fine.", "Photowalking", "photo walk"],
  "videography-and-editing": ["Shoot and edit short videos and reels. Learn framing, steady shots and cutting to music on free editors like CapCut or DaVinci Resolve.", "Videography", "videography class"],
  "short-film-making": ["Write, shoot and edit a short film with friends, then enter it in a local film festival. Phones are good enough to start.", "Short film", "film festival"],
  "drone-photography": ["Fly a drone for aerial photos and video. In Canada, drones over 250 g need registration and a Transport Canada pilot certificate, and there are rules about where you can fly.", "Unmanned aerial vehicle", "drone shop"],
  "astrophotography": ["Photograph the Moon, planets and the Milky Way. A camera on a tripod at a dark site is enough to start; astronomy clubs share tips and telescopes.", "Astrophotography", "astronomy club"],

  // Writing
  "creative-writing": ["Write short stories, fiction or personal essays. Writing groups and library workshops give you deadlines and feedback, which is what keeps most people going.", "Creative writing", "writing group"],
  "poetry-and-spoken-word": ["Write poems and perform them at open mics and slams. Go to one as a listener first; sign-up sheets are usually first come, first served.", "Spoken word", "poetry open mic"],
  "journaling": ["Write a few lines a day about what happened and how you felt. It's a cheap habit that helps with stress and remembering the good days.", "Diary", "journaling"],
  "screenwriting": ["Write scripts for films and TV. Read produced scripts, learn the format with free software, and finish a short script before attempting a feature.", "Screenwriting", "screenwriting workshop"],
  "zines": ["Make a zine: a small self-published magazine about anything, photocopied and folded. Zine fairs and library zine collections show what's possible.", "Zine", "zine fair"],
  "blogging-newsletters": ["Write online about something you care about, on a blog or an email newsletter. Free platforms make it easy; posting on a regular schedule matters more than polish.", "Blog", "blogging"],
  "book-clubs": ["Read one book a month and meet to talk about it. Libraries and bookstores run free clubs, or start one with friends.", "Book discussion club", "book club"],
  "nanowrimo-style-writing-sprints": ["Write a whole novel draft in a month by aiming for about 1,700 words a day. Write-ins at cafés and libraries keep everyone on pace.", "National Novel Writing Month", "writing group"],
};
