// Artists to try, by genre: picked by hand, and what each one sounds like in plain words. Their newest
// releases come from Apple Music by themselves (lib/music.ts), so nothing in this list goes out of date.
// "Name | what it sounds like | if you like these | where they're from, for artists from around here".
export const ARTIST_LIST = {
  indie: `
    Alvvays | Bright, fuzzy guitar pop with big sad choruses | The Smiths, Beach House, Snail Mail | Toronto
    Charlotte Cornfield | Warm, funny, very honest songwriting | Big Thief, Lucy Dacus, Leonard Cohen | Toronto
    Status/Non-Status | Heavy, hazy guitars led by Anishinaabe songwriter Adam Sturgeon | Dinosaur Jr., The War on Drugs, Sonic Youth | London
    OMBIIGIZI | Dreamy, loud, and full of family history | Broken Social Scene, Slowdive, The War on Drugs | Ontario
    Big Thief | Raw folk rock that feels like it's happening in the room | Bon Iver, Lucy Dacus, Neil Young |
    Japanese Breakfast | Lush, colourful indie pop | Mitski, Beach House, Phoebe Bridgers |
    MJ Lenderman | Loose guitars and dry one-liners | Neil Young, Wilco, Big Thief |
    Wet Leg | Deadpan, silly and very catchy | The Strokes, Arctic Monkeys, Blondie |
    Bibi Club | Hypnotic Montreal duo singing in French | Stereolab, Beach House, Cocteau Twins | Canada
    Khruangbin | Mostly instrumental grooves, perfect for a long drive | Tame Impala, Mac DeMarco, Thundercat |`,
  pop: `
    Raye | Huge voice, brass, and brutally honest lyrics | Amy Winehouse, Adele, Dua Lipa |
    Magdalena Bay | Shiny synth pop from another planet | Grimes, Charli xcx, Tame Impala |
    Begonia | Big soulful pop from Winnipeg | Adele, Florence + The Machine, Feist | Canada
    Jessie Reyez | A raspy voice that goes from a whisper to a yell | SZA, Amy Winehouse, Billie Eilish | Toronto
    Caroline Polachek | Strange, soaring art pop | Kate Bush, Charli xcx, Björk |
    Rina Sawayama | Pop that swerves into rock without warning | Lady Gaga, Charli xcx, Britney Spears |
    Carly Rae Jepsen | Pure joy, and far more than one big hit | Robyn, Taylor Swift, Dua Lipa | Canada
    MUNA | Big, open-hearted choruses | Robyn, Chappell Roan, Phoebe Bridgers |
    Jade LeMac | Moody pop with a rock edge | Billie Eilish, Olivia Rodrigo, Tate McRae | Canada`,
  hiphop: `
    Little Simz | Sharp storytelling over live bands and strings | Kendrick Lamar, Lauryn Hill, J. Cole |
    Haviah Mighty | Fierce, technical rapping from Brampton | Missy Elliott, Kendrick Lamar, Doechii | Ontario
    Shad | Clever and warm, from a rapper raised in London | Common, J. Cole, A Tribe Called Quest | London
    JID | Dizzying speed, every word clear | Kendrick Lamar, J. Cole, OutKast |
    Doechii | Theatrical, funny and fearless | Missy Elliott, Nicki Minaj, Kendrick Lamar |
    Cadence Weapon | Smart, playful rap over electronic beats | Danny Brown, Kaytranada, A Tribe Called Quest | Canada
    TOBi | Rap and soul in the same breath | Anderson .Paak, Common, Frank Ocean | Ontario
    billy woods | Dense, dark poetry over dusty loops | MF DOOM, Earl Sweatshirt, Danny Brown |
    Noname | Conversational and jazzy, best with the lyrics open | Chance the Rapper, Lauryn Hill, Common |
    Baby Osamaa | Playful, off-the-cuff rap from the Bronx | Ice Spice, Doechii, Cardi B |`,
  rnb: `
    Rochelle Jordan | Sleek R&B built for a dark dance floor | Aaliyah, Kaytranada, Janet Jackson | Toronto
    Daniel Caesar | Gospel-soft love songs | Frank Ocean, H.E.R., D'Angelo | Toronto
    Charlotte Day Wilson | Slow, smoky and close to the microphone | Sade, Frank Ocean, SZA | Toronto
    Cleo Sol | Calm, comforting soul for a Sunday morning | Sade, Erykah Badu, Lauryn Hill |
    Ravyn Lenae | Feather-light vocals and slippery grooves | SZA, Janet Jackson, Solange |
    Aquakultre | Funk and soul rooted in Black Nova Scotia | D'Angelo, Anderson .Paak, Bill Withers | Canada
    Dijon | R&B that sounds like a great jam session | Frank Ocean, Bon Iver, D'Angelo |
    Yaya Bey | Witty, unhurried songs about ordinary life | Erykah Badu, Solange, Jill Scott |
    Jastin Martin | Classic-sounding R&B about love going wrong | Summer Walker, SZA, H.E.R. |`,
  country: `
    Tyler Childers | Appalachian stories, fiddles and grit | Chris Stapleton, Zach Bryan, Johnny Cash |
    Kaitlin Butts | Rowdy red-dirt country with a sense of drama | Miranda Lambert, The Chicks, Dolly Parton |
    Colter Wall | A deep voice singing about the prairies | Johnny Cash, Townes Van Zandt, Willie Nelson | Canada
    Sierra Ferrell | Old-time country with a wild streak | Dolly Parton, Patsy Cline, Tyler Childers |
    Charley Crockett | Vintage honky-tonk and soul | Willie Nelson, Hank Williams, Bill Withers |
    Belle Frantz | Classic country, straight from the barstool | Loretta Lynn, Patsy Cline, Miranda Lambert |
    Orville Peck | A masked crooner with a huge baritone | Roy Orbison, Johnny Cash, Lana Del Rey |
    Brennan Wedl | Indie-leaning country with sharp lyrics | Lucinda Williams, Waxahatchee, MJ Lenderman |
    The Red Clay Strays | Southern rock that sounds like church | Chris Stapleton, Elvis Presley, Lynyrd Skynyrd |`,
  electronic: `
    Kaytranada | Bouncy house made for moving, by a Montrealer | Daft Punk, Disclosure, Channel Tres | Canada
    Caribou | Warm, human dance music from an Ontario producer | Four Tet, Jamie xx, Hot Chip | Ontario
    Jessy Lanza | Whispery vocals over clever club beats, from Hamilton | Kelela, Janet Jackson, Four Tet | Ontario
    Overmono | Breakbeats that hit you in the chest | Fred again.., Bicep, Burial |
    Barry Can't Swim | Sunny, piano-led house | Bonobo, Fred again.., Bicep |
    Floating Points | From ten-minute jazz pieces to pounding techno | Four Tet, Aphex Twin, Jamie xx |
    DJ_Dave | Dance music she makes by writing code live | Charli xcx, Grimes, Aphex Twin |
    Yaeji | Soft-spoken house in English and Korean | Robyn, Kaytranada, Peggy Gou |
    Peaches | Loud, rude electro from a Toronto original | LCD Soundsystem, Lady Gaga, Le Tigre | Toronto`,
  rock: `
    Angine de Poitrine | Masked Quebec duo playing dizzying math rock | King Gizzard & The Lizard Wizard, Primus, King Crimson | Canada
    PUP | Panicky, funny punk to shout along with | Weezer, Green Day, Blink-182 | Toronto
    The Beaches | Swaggering rock with sing-along hooks | The Strokes, Blondie, Olivia Rodrigo | Toronto
    Single Mothers | Ranting, restless punk that started in London | Fugazi, IDLES, The Hold Steady | London
    Arkells | Big-hearted Hamilton rock made for a crowd | Bruce Springsteen, The Killers, Sam Roberts Band | Ontario
    IDLES | Heavy, sweaty, and surprisingly tender | Fontaines D.C., Rage Against the Machine, The Clash |
    Fontaines D.C. | Brooding Dublin rock with a poet up front | Arctic Monkeys, The Cure, Joy Division |
    Turnstile | Hardcore punk with colour and groove | Rage Against the Machine, Deftones, Beastie Boys |
    Geese | Unpredictable, swaggering New York rock | The Strokes, The Rolling Stones, Radiohead |
    Mdou Moctar | Blistering desert guitar from Niger | Jimi Hendrix, Tinariwen, Van Halen |`,
  folk: `
    Basia Bulat | Autoharp, strings and a golden voice | Feist, Joni Mitchell, Florence + The Machine | Canada
    Beverly Glenn-Copeland | Gentle, spiritual songs found by the world decades later | Joni Mitchell, Nina Simone, Enya | Canada
    Adrianne Lenker | Bare, beautiful songs you'll want to sit still for | Nick Drake, Joni Mitchell, Bon Iver |
    Mustafa | Quiet folk songs about grief and Regent Park | Sufjan Stevens, Leonard Cohen, Frank Ocean | Toronto
    Waxahatchee | Sunlit Americana with great lines | Lucinda Williams, Wilco, Bob Dylan |
    The Weather Station | Restless, jazzy folk about the state of the world | Joni Mitchell, Feist, Fleetwood Mac | Toronto
    Madi Diaz | Break-up songs with nowhere to hide | Kacey Musgraves, Lucy Dacus, Phoebe Bridgers |
    Jonah Kagen | Fingerpicked guitar and stadium feelings | Noah Kahan, Zach Bryan, Hozier |
    Medium Build | Plain-spoken songs about growing up | Noah Kahan, Bon Iver, Jason Isbell |`,
  jazz: `
    BADBADNOTGOOD | Jazz players who grew up on hip-hop | Thundercat, MF DOOM, Khruangbin | Toronto
    Nubya Garcia | Big, warm saxophone with dub and Caribbean rhythms | John Coltrane, Ezra Collective, Kamasi Washington |
    Ezra Collective | Jazz you can dance to | Fela Kuti, Nubya Garcia, Kokoroko |
    Kamasi Washington | Epic pieces with choirs and strings | John Coltrane, Kendrick Lamar, Pharoah Sanders |
    Makaya McCraven | Live jazz chopped into beats | J Dilla, Robert Glasper, Madlib |
    Laufey | Old Hollywood romance for right now | Norah Jones, Ella Fitzgerald, Billie Holiday |
    Samara Joy | A voice from the golden age of jazz | Ella Fitzgerald, Sarah Vaughan, Billie Holiday |
    Yussef Dayes | Drums first, and what drums | Tom Misch, Robert Glasper, Thundercat |`,
  afro: `
    Tems | Deep, unhurried voice over soft Afrobeats | Sade, Rihanna, Burna Boy |
    Ayra Starr | Confident pop straight from Lagos | Rihanna, Tems, Wizkid |
    Asake | Choirs, log drums and pure celebration | Burna Boy, Wizkid, Fela Kuti |
    Amaarae | Airy vocals and rule-breaking pop | Kali Uchis, Janet Jackson, Tems |
    Kokoroko | Gentle Afro-jazz for golden hour | Fela Kuti, Ezra Collective, Khruangbin |
    Uncle Waffles | A DJ who makes amapiano feel like an event | Kaytranada, Black Coffee, Tyla |
    Obongjayar | Gravelly soul, Afrobeat and spoken word | Fela Kuti, Little Simz, Burna Boy |
    Tyla | Amapiano made for pop radio | Aaliyah, Rihanna, Ayra Starr |`,
  latin: `
    Rauw Alejandro | R&B, house and reggaeton with great dance moves | Bad Bunny, Usher, Daddy Yankee |
    Kali Uchis | Dreamy soul in Spanish and English | Amy Winehouse, SZA, Rosalía |
    Natalia Lafourcade | Mexican folk sung with total care | Mercedes Sosa, Norah Jones, Caetano Veloso |
    Ca7riel & Paco Amoroso | Funky, ridiculous and brilliant live | Anderson .Paak, Bad Bunny, Red Hot Chili Peppers |
    Silvana Estrada | Just a voice and a small guitar, and it's plenty | Natalia Lafourcade, Joni Mitchell, Mercedes Sosa |
    Rosalía | Flamenco pulled into the future | Björk, Bad Bunny, FKA twigs |
    Aria Vega | Bright pop from Colombia | Shakira, Karol G, Dua Lipa |
    Bomba Estéreo | Colombian cumbia for the dance floor | Shakira, M.I.A., Manu Chao |`,
  kpop: `
    NewJeans | Light, nostalgic and effortless | Aaliyah, PinkPantheress, TLC |
    aespa | Metallic, maximal beats | Blackpink, Charli xcx, Grimes |
    LE SSERAFIM | Slick, athletic dance pop | Blackpink, Rosalía, Dua Lipa |
    ATEEZ | Theatrical, all-out performances | BTS, Stray Kids, Imagine Dragons |
    SEVENTEEN | Thirteen members who help make their own songs | BTS, Bruno Mars, One Direction |
    IU | A storyteller loved across generations in Korea | Taylor Swift, Norah Jones, Adele |
    BIBI | Sly R&B with a dark sense of humour | SZA, Billie Eilish, Kali Uchis |
    The Rose | A band-first rock sound from Seoul | Coldplay, The 1975, Imagine Dragons |`,
  metal: `
    Kittie | Heavy icons who formed in London, Ontario as teenagers | Slipknot, Korn, Deftones | London
    Spiritbox | Crushing riffs and soaring vocals from British Columbia | Deftones, Architects, Evanescence | Canada
    Gojira | Precise, massive and about the planet | Mastodon, Meshuggah, Metallica |
    Blood Incantation | Death metal that drifts into outer space | Pink Floyd, Death, Morbid Angel |
    Zeal & Ardor | Black metal meets spirituals | Tom Waits, Ghost, Rage Against the Machine |
    Knocked Loose | Short, savage and thrilling | Slipknot, Converge, Turnstile |
    Chat Pile | Bleak, noisy and strangely funny | Korn, Nirvana, Godflesh |
    Voivod | Quebec's sci-fi metal pioneers | Metallica, Rush, King Crimson | Canada`,
  classical: `
    Alexandra Stréliski | Simple, cinematic piano from Montreal | Ludovico Einaudi, Yann Tiersen, Philip Glass | Canada
    Max Richter | Slow strings to think or sleep to | Philip Glass, Ludovico Einaudi, Brian Eno |
    Víkingur Ólafsson | Bach on piano, clear as water | Glenn Gould, Philip Glass, Claude Debussy |
    Jeremy Dutcher | Wolastoqiyik songs, classical voice and piano | Björk, Beverly Glenn-Copeland, Radiohead | Canada
    Hania Rani | Rippling piano and quiet electronics | Nils Frahm, Ólafur Arnalds, Ludovico Einaudi |
    Nils Frahm | Piano and synths that build for ages, then bloom | Brian Eno, Max Richter, Jon Hopkins |
    Caroline Shaw | Voices used in ways you've never heard | Björk, Philip Glass, Meredith Monk |
    Tanya Tagaq | Inuit throat singing with fearless force | Björk, Sonic Youth, Diamanda Galás | Canada`,
} as const;

// Bigger names, by genre. They aren't suggestions: their new releases fill "Just out", and picking one you
// love tells us what else you might like.
export const BIG_NAMES: Record<keyof typeof ARTIST_LIST, string> = {
  indie: "Tame Impala, Mitski, Phoebe Bridgers, Lucy Dacus, Bon Iver, Beach House, Arctic Monkeys, The Strokes, Mac DeMarco, Snail Mail, Gorillaz",
  pop: "Taylor Swift, Billie Eilish, Olivia Rodrigo, Chappell Roan, Charli xcx, Dua Lipa, Lady Gaga, Tate McRae, Sabrina Carpenter, Ariana Grande, Adele, Robyn, Lana Del Rey, Harry Styles, Justin Bieber",
  hiphop: "Kendrick Lamar, J. Cole, Drake, Missy Elliott, Nicki Minaj, Cardi B, Danny Brown, Earl Sweatshirt, Chance the Rapper, Common, Travis Scott, A$AP Rocky, Ice Spice, Anderson .Paak",
  rnb: "SZA, Frank Ocean, Solange, H.E.R., Summer Walker, Erykah Badu, Janet Jackson, Kelela, PARTYNEXTDOOR, Usher, Brent Faiyaz, The Weeknd",
  country: "Zach Bryan, Chris Stapleton, Miranda Lambert, Kacey Musgraves, Morgan Wallen, Luke Combs, Lainey Wilson, Megan Moroney, Ella Langley, Josh Ross",
  electronic: "Fred again.., Four Tet, Jamie xx, Disclosure, Bicep, Bonobo, Peggy Gou, Aphex Twin, LCD Soundsystem, deadmau5, Skrillex",
  rock: "The Killers, King Gizzard & The Lizard Wizard, Green Day, Weezer, The 1975, Coldplay, Imagine Dragons, Foo Fighters, Paramore, The Tragically Hip",
  folk: "Noah Kahan, Hozier, Feist, Sufjan Stevens, Father John Misty, Jason Isbell, Lucinda Williams, Mumford & Sons, The Lumineers, Wilco",
  jazz: "Robert Glasper, Norah Jones, Thundercat, Jon Batiste, Tom Misch, Gregory Porter, Diana Krall",
  afro: "Burna Boy, Wizkid, Rema, Davido, Black Coffee, CKay, Omah Lay, Tiwa Savage",
  latin: "Bad Bunny, Karol G, Shakira, Peso Pluma, Daddy Yankee, J Balvin, Feid, Fuerza Regida",
  kpop: "BTS, BLACKPINK, Stray Kids, TWICE, ENHYPEN, KATSEYE, TOMORROW X TOGETHER, ROSÉ, JENNIE",
  metal: "Metallica, Slipknot, Deftones, Ghost, Sleep Token, Mastodon, Korn, Iron Maiden, Architects",
  classical: "Ludovico Einaudi, Philip Glass, Ólafur Arnalds, Yo-Yo Ma, Hans Zimmer, Joep Beving, Jóhann Jóhannsson",
};
